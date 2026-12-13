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

