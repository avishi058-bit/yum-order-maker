// Geo restriction: allow only visitors whose IP resolves to Israel (IL).
// Returns { country, allowed }. Fails open (allowed=true) on lookup errors
// so a third-party outage never locks legitimate customers out.

import { corsHeadersFor } from "../_shared/cors.ts";
import { getClientIp } from "../_shared/clientIp.ts";

const ALLOWED_COUNTRIES = new Set(["IL"]);

// Cloudflare's own ranges: behind the lovable.cloud proxy the "client" IP is
// Cloudflare's egress address, whose lookup would give the wrong country.
const CF_V4 = [
  "104.16.0.0/13", "104.24.0.0/14", "172.64.0.0/13", "162.158.0.0/15",
  "141.101.64.0/18", "108.162.192.0/18", "190.93.240.0/20", "188.114.96.0/20",
  "197.234.240.0/22", "198.41.128.0/17", "173.245.48.0/20", "103.21.244.0/22",
  "103.22.200.0/22", "103.31.4.0/22", "131.0.72.0/22",
];
const CF_V6 = ["2a06:98c0::/29", "2606:4700::/32"];

function v4ToInt(ip: string): number | null {
  const p = ip.split(".");
  if (p.length !== 4) return null;
  let n = 0;
  for (const x of p) {
    const v = Number(x);
    if (!/^\d{1,3}$/.test(x) || v > 255) return null;
    n = n * 256 + v;
  }
  return n;
}

function v6ToBig(ip: string): bigint | null {
  if (!ip.includes(":")) return null;
  const [head, tail] = ip.split("::");
  const h = head ? head.split(":") : [];
  const t = tail !== undefined && tail ? tail.split(":") : [];
  const fill = ip.includes("::") ? 8 - h.length - t.length : 0;
  const parts = [...h, ...Array(Math.max(fill, 0)).fill("0"), ...t];
  if (parts.length !== 8) return null;
  let n = 0n;
  for (const x of parts) {
    if (!/^[0-9a-f]{1,4}$/i.test(x)) return null;
    n = (n << 16n) + BigInt(parseInt(x, 16));
  }
  return n;
}

export function isCloudflareIp(ip: string): boolean {
  const v4 = v4ToInt(ip);
  if (v4 !== null) {
    return CF_V4.some((c) => {
      const [base, bits] = c.split("/");
      const size = 2 ** (32 - Number(bits));
      const start = Math.floor(v4ToInt(base)! / size) * size;
      return v4 >= start && v4 < start + size;
    });
  }
  const v6 = v6ToBig(ip);
  if (v6 === null) return false;
  return CF_V6.some((c) => {
    const [base, bits] = c.split("/");
    const shift = BigInt(128 - Number(bits));
    return (v6 >> shift) === (v6ToBig(base)! >> shift);
  });
}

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
  const ip = getClientIp(req);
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
