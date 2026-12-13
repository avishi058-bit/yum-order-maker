import { afterEach, describe, expect, it, vi } from "vitest";
import { getClientIp } from "./clientIp.ts";
import { isCloudflareIp } from "./cloudflareIp.ts";

const proxy = "2a06:98c0:3600::103";
const visitor = "85.250.169.158";
const request = (headers: Record<string, string> = {}) => new Request("https://example.com", { headers });

describe("visitor IP selection", () => {
  it.each([visitor, "2001:db8::1234", "::1", "::ffff:192.0.2.1"])("uses valid visitor %s behind the proxy", (ip) => {
    expect(getClientIp(request({ "cf-connecting-ip": proxy, "sb-forwarded-for": ip }))).toBe(ip);
  });
  it("trims and uses only the first forwarded visitor", () => {
    expect(getClientIp(request({ "cf-connecting-ip": ` ${proxy} `, "sb-forwarded-for": ` ${visitor} , 1.2.3.4` }))).toBe(visitor);
  });
  it.each(["", "not-an-ip", "256.2.3.4", "01.2.3.4", "1.2.3.4:80", "[2001:db8::1]", "[2001:db8::1]:80", "2001:db8::1%eth0", "1::2::3", "1:2:3:4:5:6:7", "1:2:3:4:5:6:7:8::", ":::1", "::ffff:256.1.1.1"])("retains proxy for invalid visitor %s", (ip) => {
    expect(getClientIp(request({ "cf-connecting-ip": proxy, "sb-forwarded-for": `${ip}, ${visitor}` }))).toBe(proxy);
  });
  it("ignores forwarded visitors on direct non-Cloudflare calls", () => {
    expect(getClientIp(request({ "cf-connecting-ip": visitor, "sb-forwarded-for": "1.2.3.4" }))).toBe(visitor);
  });
  it("accepts a validated visitor when cf is absent", () => {
    expect(getClientIp(request({ "sb-forwarded-for": visitor }))).toBe(visitor);
  });
  it("returns unknown without headers", () => {
    expect(getClientIp(request())).toBe("unknown");
  });
  it("keeps the right-most nonempty x-forwarded-for fallback", () => {
    expect(getClientIp(request({ "sb-forwarded-for": "invalid", "x-forwarded-for": "5.6.7.8, 9.10.11.12, " }))).toBe("9.10.11.12");
  });
  it("separates two visitors using the same proxy", () => {
    const headers = { "cf-connecting-ip": proxy };
    expect(getClientIp(request({ ...headers, "sb-forwarded-for": visitor }))).not.toBe(getClientIp(request({ ...headers, "sb-forwarded-for": "1.2.3.4" })));
  });
});

describe("unchanged Cloudflare ranges", () => {
  it.each([proxy, "104.16.0.1", "2606:4700::1"])("recognizes %s", (ip) => expect(isCloudflareIp(ip)).toBe(true));
  it("excludes an Israeli visitor", () => expect(isCloudflareIp(visitor)).toBe(false));
});

describe("unchanged geo-check behavior", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("still fails open for proxy cf even with a real visitor header", async () => {
    let handler: (req: Request) => Promise<Response>;
    vi.stubGlobal("Deno", { env: { get: () => undefined }, serve: (callback: typeof handler) => { handler = callback; } });
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await import("../geo-check/index.ts");
    const response = await handler!(request({ "cf-connecting-ip": proxy, "sb-forwarded-for": visitor }));
    expect(await response.json()).toEqual({ country: null, allowed: true, reason: "proxy_ip" });
    expect(fetchMock).not.toHaveBeenCalled();
    const noCf = await handler!(request({ "sb-forwarded-for": visitor }));
    expect(await noCf.json()).toEqual({ country: null, allowed: true, reason: "local" });
    const unknown = await handler!(request({ "cf-connecting-ip": "unknown" }));
    expect(await unknown.json()).toEqual({ country: null, allowed: true, reason: "local" });
  });
});