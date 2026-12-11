/**
 * confirm-delivery-received
 * Public endpoint: the customer confirms a delivery arrived. Ownership is proven
 * exactly like get-order-by-token ({ order_number, phone }), with the same
 * IP rate limit and the same not_found response for any mismatch.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { getClientIp } from "../_shared/clientIp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function normalizePhone(p: string): string {
  return p.replace(/\D/g, "").replace(/^972/, "0");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  try {
    const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const ip = getClientIp(req);
    const ACTION = "delivery_confirm";
    const { data: allowed } = await supabase.rpc("check_rate_limit", {
      p_action: ACTION, p_key: ip, p_max_attempts: 10, p_window: "15 minutes",
    });
    if (allowed === false) {
      return json({ error: "rate_limited", message: "יותר מדי ניסיונות. נסו שוב בעוד 15 דקות." }, 429);
    }
    const recordFailure = () =>
      supabase.rpc("record_rate_limit_attempt", { p_action: ACTION, p_key: ip, p_ip_address: ip });

    const body = await req.json().catch(() => ({}));
    const order_number = Number(body?.order_number);
    const phone = body?.phone;
    if (!Number.isInteger(order_number) || order_number <= 0 || typeof phone !== "string" || phone.length > 30) {
      await recordFailure();
      return json({ error: "missing_params" }, 400);
    }

    const digits = (v: string) => v.replace(/\D/g, "");
    const wanted = normalizePhone(phone);
    if (digits(wanted).length < 9) {
      await recordFailure();
      return json({ error: "not_found" }, 404);
    }
    const { data: candidates } = await supabase
      .from("orders").select("id, customer_phone, delivery_request_id")
      .eq("order_number", order_number).order("created_at", { ascending: false }).limit(20);
    const order = (candidates ?? []).find((o) => {
      const stored = normalizePhone(o.customer_phone ?? "");
      return digits(stored).length >= 9 && stored === wanted;
    });
    if (!order || !order.delivery_request_id) {
      await recordFailure();
      return json({ error: "not_found" }, 404);
    }

    await supabase.from("delivery_requests")
      .update({ delivered_at: new Date().toISOString(), delivered_by: "customer" })
      .eq("id", order.delivery_request_id).is("delivered_at", null);
    const { data: dr } = await supabase
      .from("delivery_requests").select("delivered_at").eq("id", order.delivery_request_id).maybeSingle();
    return json({ delivered_at: dr?.delivered_at ?? null });
  } catch (_err) {
    return json({ error: "server_error" }, 500);
  }
});
