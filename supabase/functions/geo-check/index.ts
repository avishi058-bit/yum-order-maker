// Geo restriction: allow only visitors whose IP resolves to Israel (IL).
// Returns { country, allowed }. Fails open (allowed=true) on lookup errors
// so a third-party outage never locks legitimate customers out.

import { corsHeadersFor } from "../_shared/cors.ts";
import { isCloudflareIp } from "../_shared/cloudflareIp.ts";

const ALLOWED_COUNTRIES = new Set(["IL"]);

function headerCountry(req: Request): string | null {
  const c = (req.headers.get("cf-ipcountry") ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(c) || c === "XX" || c === "T1") return null;
  return c;
}

function respond(cors: Record<string, string>, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

function clientIpOrNull(req: Request): string | null {
  // Preserve geo-check's existing proxy handling; visitor-IP changes are for rate limits only.
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (cf) return cf === "unknown" ? null : cf;
  const parts = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const ip = parts.length ? parts[parts.length - 1] : "unknown";
  return ip === "unknown" ? null : ip;
}

function isPrivateIp(ip: string): boolean {
  return (
    ip === "127.0.0.1" ||
    ip === "::1" ||
    ip.startsWith("10.") ||
    ip.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

async function lookupCountry(ip: string): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(`https://ipwho.is/${ip}?fields=country_code,success`, {
      signal: ctrl.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    if (data && data.success && typeof data.country_code === "string") {
      return data.country_code.toUpperCase();
    }
    return null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  const cors = corsHeadersFor(req);
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });

  const fromHeader = headerCountry(req);
  if (fromHeader) {
    return respond(cors, { country: fromHeader, allowed: ALLOWED_COUNTRIES.has(fromHeader) });
  }

  const ip = clientIpOrNull(req);
  if (!ip || isPrivateIp(ip)) {
    return new Response(
      JSON.stringify({ country: null, allowed: true, reason: "local" }),
      { headers: { ...cors, "Content-Type": "application/json" } },
    );
  }

  if (isCloudflareIp(ip)) {
    return respond(cors, { country: null, allowed: true, reason: "proxy_ip" });
  }

  const country = await lookupCountry(ip);
  if (!country) {
    // Fail open - don't punish users for a third-party outage.
    return new Response(
      JSON.stringify({ country: null, allowed: true, reason: "lookup_failed" }),
      { headers: { ...cors, "Content-Type": "application/json" } },
    );
  }

  const allowed = ALLOWED_COUNTRIES.has(country);
  return new Response(
    JSON.stringify({ country, allowed }),
    { headers: { ...cors, "Content-Type": "application/json" } },
  );
});
