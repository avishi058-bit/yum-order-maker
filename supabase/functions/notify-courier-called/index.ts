// Push to ONE courier: the kitchen called him to come to the restaurant.
// INTERNAL-ONLY: invoked by call_delivery_courier() via pg_net with x-internal-secret.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import webpush from "npm:web-push@3.6.7";
import { internalCorsHeaders as corsHeaders } from "../_shared/cors.ts";

const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:contact@example.com";
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const provided = req.headers.get("x-internal-secret");
    const { data: expected } = await supabase.rpc("get_webhook_secret");
    if (!provided || !expected || provided !== expected) return json({ error: "unauthorized" }, 401);

    const body = await req.json().catch(() => ({}));
    const requestId = typeof body?.request_id === "string" ? body.request_id : "";
    if (!/^[0-9a-f-]{36}$/i.test(requestId)) return json({ error: "request_id required" }, 400);

    const { data: row } = await supabase
      .from("delivery_requests").select("id, courier_id, customer_name, status")
      .eq("id", requestId).maybeSingle();
    if (!row?.courier_id || !["approved", "completed"].includes(row.status)) return json({ ok: true, sent: 0 });

    const { data: subs } = await supabase
      .from("courier_push_subscriptions").select("id, endpoint, p256dh, auth").eq("courier_id", row.courier_id);
    if (!subs?.length) return json({ ok: true, sent: 0 });

    const payload = JSON.stringify({
      title: "🛵 קוראים לך לבקתה",
      body: `ההזמנה של ${row.customer_name ?? "הלקוח"} כמעט מוכנה. צא לבקתה.`,
      tag: `courier-called-${row.id}`,
      url: "/courier",
      requireInteraction: true,
    });
    let sent = 0;
    const expired: string[] = [];
    await Promise.all(subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload);
        sent++;
      } catch (err: any) {
        if (err?.statusCode === 404 || err?.statusCode === 410) expired.push(s.id);
      }
    }));
    if (expired.length) await supabase.from("courier_push_subscriptions").delete().in("id", expired);
    return json({ ok: true, sent });
  } catch (_e) {
    return json({ error: "server_error" }, 500);
  }
});
