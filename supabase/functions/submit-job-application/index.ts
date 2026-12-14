import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.25.76";
import { corsHeadersFor } from "../_shared/cors.ts";
import { getClientIp } from "../_shared/clientIp.ts";
import { jobApplicationSchema } from "./schema.ts";

Deno.serve(async (req) => {
  const headers = { ...corsHeaders, ...corsHeadersFor(req), "Content-Type": "application/json" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  try {
    const text = await req.text();
    if (text.length > 8000) return json({ error: "invalid_body" }, 400);
    let body: unknown;
    try { body = JSON.parse(text); } catch { return json({ error: "invalid_body" }, 400); }
    const trap = z.object({ website: z.string().max(200).optional() }).safeParse(body);
    if (trap.success && trap.data.website?.trim()) return json({ ok: true });
    const parsed = jobApplicationSchema.safeParse(body);
    if (!parsed.success) return json({ error: "invalid_body", fields: parsed.error.flatten().fieldErrors }, 400);
    const client = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const ip = getClientIp(req);
    const { data: allowed, error: limitError } = await client.rpc("check_rate_limit", {
      p_action: "job_application", p_key: `ip:${ip}`, p_max_attempts: 5, p_window: "1 hour",
    });
    if (limitError || allowed == null) return json({ error: "temporarily_unavailable" }, 503);
    if (!allowed) return json({ error: "rate_limited" }, 429);
    const { error: attemptError } = await client.rpc("record_rate_limit_attempt", {
      p_action: "job_application", p_key: `ip:${ip}`, p_ip_address: ip,
    });
    if (attemptError) return json({ error: "temporarily_unavailable" }, 503);
    const { website: _website, ...application } = parsed.data;
    const { error } = await client.from("job_applications").insert({ ...application, about: application.about || null });
    if (error) return json({ error: "save_failed" }, 500);
    // An AFTER INSERT trigger notifies active staff owners without failing this insert.
    return json({ ok: true });
  } catch {
    return json({ error: "server_error" }, 500);
  }
});
