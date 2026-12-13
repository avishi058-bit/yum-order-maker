import { isCloudflareIp } from "./cloudflareIp.ts";

function isIpv4(ip: string): boolean {
  const parts = ip.split(".");
  return parts.length === 4 && parts.every((part) =>
    /^(0|[1-9]\d{0,2})$/.test(part) && Number(part) <= 255
  );
}

function isIpAddress(ip: string): boolean {
  if (isIpv4(ip)) return true;
  if (!ip.includes(":") || !/^[0-9a-f:.]+$/i.test(ip)) return false;
  // IPv4-mapped IPv6 addresses use two groups for their dotted suffix.
  let address = ip;
  if (address.includes(".")) {
    const lastColon = address.lastIndexOf(":");
    if (!isIpv4(address.slice(lastColon + 1))) return false;
    address = `${address.slice(0, lastColon + 1)}0:0`;
  }
  const halves = address.split("::");
  if (halves.length > 2) return false;
  const groups = halves.flatMap((half) => half ? half.split(":") : []);
  if (!groups.every((group) => /^[0-9a-f]{1,4}$/i.test(group))) return false;
  return halves.length === 2 ? groups.length < 8 : groups.length === 8;
}

/**
 * Trustworthy client IP for rate limits.
 * Behind the lovable.cloud gateway, cf-connecting-ip can be Cloudflare's
 * shared egress IP. The gateway overwrites sb-forwarded-for with the visitor
 * IP; use its first entry only when cf is absent or in Cloudflare's ranges,
 * and only if it is a strict IPv4/IPv6 address (no ports or brackets).
 * Otherwise preserve cf, then the LAST x-forwarded-for entry appended by
 * our proxy; earlier x-forwarded-for entries can be forged by the caller.
 */
export function getClientIp(req: Request): string {
  const cf = req.headers.get("cf-connecting-ip")?.trim();
  if (!cf || isCloudflareIp(cf)) {
    const visitor = (req.headers.get("sb-forwarded-for") ?? "").split(",")[0].trim();
    if (isIpAddress(visitor)) return visitor;
  }
  if (cf) return cf;
  const parts = (req.headers.get("x-forwarded-for") ?? "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length) return parts[parts.length - 1];
  return "unknown";
}
