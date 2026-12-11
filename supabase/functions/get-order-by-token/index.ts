/**
 * get-order-by-token
 * Public endpoint for guest order tracking. Returns an order ONLY when the
 * caller proves ownership via { order_number, phone } match.
 *
 * SECURITY:
 * - Rate limited per IP (10 attempts / 15 minutes) to prevent brute-force
 *   enumeration of order_number × phone combinations.
 * - Wrong phone or missing order returns the SAME "not_found" response so an
 *   attacker cannot distinguish between the two.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { getClientIp } from "../_shared/clientIp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

interface Body {
  order_number?: number;
  phone?: string;
  /** "on_way" = the customer confirmed they saw the order is ready and are on the way */
  action?: string;
}

function normalizePhone(p: string): string {
  return p.replace(/\D/g, "").replace(/^972/, "0");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // ── Rate limit by IP ────────────────────────────────────────────────
    const ip =
      getClientIp(req);

    const { data: allowed } = await supabase.rpc("check_rate_limit", {
      p_action: "order_lookup",
      p_key: ip,
      p_max_attempts: 10,
      p_window: "15 minutes",
    });
    if (allowed === false) {
      return new Response(
        JSON.stringify({ error: "rate_limited", message: "יותר מדי ניסיונות. נסו שוב בעוד 15 דקות." }),
        { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    // NOTE: attempts are recorded ONLY for failed lookups (below). Successful
    // lookups must not consume the budget - the tracking page polls every 8s
    // and would otherwise rate-limit a legitimate customer within ~80 seconds.
    const recordFailure = () =>
      supabase.rpc("record_rate_limit_attempt", {
        p_action: "order_lookup",
        p_key: ip,
        p_ip_address: ip,
      });

    const { order_number, phone, action } = (await req.json()) as Body;

    if (!order_number || !phone || typeof phone !== "string") {
      await recordFailure();
      return new Response(
        JSON.stringify({ error: "missing_params" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // NOTE: order_number restarts daily, so the same number can exist on many
    // days. Fetch the recent candidates and pick the newest one matching the
    // caller's phone - `.maybeSingle()` used to error out on duplicates, which
    // broke tracking, status updates and the "I'm on the way" confirmation.
    const { data: candidates } = await supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, status, total, estimated_ready_at, updated_at, created_at, customer_phone, customer_on_way_at, delivery_request_id",
      )
      .eq("order_number", order_number)
      .order("created_at", { ascending: false })
      .limit(20);

    const wanted = normalizePhone(phone);
    // A real phone has 9+ digits. Orders without a phone (kiosk, stored as
    // "-" or empty) can never be matched by phone.
    const digits = (v: string) => v.replace(/\D/g, "");
    if (digits(wanted).length < 9) {
      await recordFailure();
      return new Response(
        JSON.stringify({ error: "not_found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const order = (candidates ?? []).find((o) => {
      const stored = normalizePhone(o.customer_phone ?? "");
      return digits(stored).length >= 9 && stored === wanted;
    });

    if (!order) {
      await recordFailure();
      return new Response(
        JSON.stringify({ error: "not_found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Customer tapped "I saw it - I'm on the way"
    if (action === "on_way" && !order.customer_on_way_at) {
      const nowIso = new Date().toISOString();
      await supabase.from("orders").update({ customer_on_way_at: nowIso }).eq("id", order.id);
      order.customer_on_way_at = nowIso;
    }

    // Strip the phone from the response - caller already knows it
    const { customer_phone: _omit, delivery_request_id, ...safe } = order;

    // Additive: delivery status of the linked delivery request
    let delivered_at: string | null = null;
    let courier_called_at: string | null = null;
    if (delivery_request_id) {
      const { data: dr } = await supabase
        .from("delivery_requests").select("delivered_at, courier_called_at").eq("id", delivery_request_id).maybeSingle();
      delivered_at = dr?.delivered_at ?? null;
      courier_called_at = dr?.courier_called_at ?? null;
    }
    const out_for_delivery = !!delivery_request_id && (order.status === "ready" || order.status === "completed");

    return new Response(
      JSON.stringify({ order: { ...safe, is_delivery: !!delivery_request_id, delivered_at, courier_called_at, out_for_delivery } }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("get-order-by-token error:", err);
    return new Response(
      JSON.stringify({ error: "server_error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
