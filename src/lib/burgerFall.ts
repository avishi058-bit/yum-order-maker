/** How a burger falls together: the same fall when a dish opens and when it goes into the basket. */
export interface Falling { y: number; v: number; to: number }

/** Where piece number i starts, above its place. */
export const fallFrom = (i: number) => 110 + i * 62;

/** One step of a falling piece. Returns the knock it gives the burger as it lands (0 = none). */
export function fallStep(p: Falling, dt: number) {
  p.v += 2400 * dt; p.y += p.v * dt;
  if (p.y < p.to) return 0;
  p.y = p.to;
  if (p.v <= 150) { p.v = 0; return 0; }
  const knock = Math.min(2.6, p.v / 260);
  p.v *= -0.14;
  return knock;
}

/** The burger gives and springs back. Returns true while it still moves. */
export function squashStep(s: { squash: number; squashV: number }, dt: number) {
  s.squashV += (-240 * s.squash - 13 * s.squashV) * dt; s.squash += s.squashV * dt;
  if (Math.abs(s.squash) + Math.abs(s.squashV) * 0.05 > 0.002) return true;
  s.squash = s.squashV = 0;
  return false;
}

export const squashScale = (k: number, squash: number) => {
  const s = Math.max(-0.16, Math.min(0.24, squash));
  return `scale(${k * (1 + s * 0.4)},${k * (1 - s)})`;
};

/** How big the burger is drawn in a strip of this height. */
export const burgerScale = (height: number, tall: number, max: number) =>
  Math.min(max, (window.innerWidth - 20) / 226, (height - 14) / (14 + tall));
