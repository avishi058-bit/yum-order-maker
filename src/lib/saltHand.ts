import { trayPicture } from "@/lib/carry";

/** The owner's picture: a gloved hand with a salt shaker. Its size, and where the holes are. */
const HAND = { w: 565, h: 386, x: 500, y: 356, show: 0.46 };
const IN = 0.32, SHAKE = 0.85, OUT = 0.3; // seconds
/** How long the salting takes before the side goes into the basket. */
export const SALTING = IN + SHAKE + 0.12;

export const readySalt = () => { const src = trayPicture("salt-hand"); if (src) new Image().src = src; };

const ease = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, from: number, long: number) => Math.min(1, Math.max(0, (t - from) / long));

/** Salt over a side that stands on the basket. Draws into the falling sheet; call `step` every frame. */
export function saltOver(sheet: HTMLElement, w: number, h: number) {
  const src = trayPicture("salt-hand");
  if (!src) return null;
  const hand = document.createElement("img"), c = document.createElement("canvas"), cw = w + 60, ch = h + 90, k = Math.min(3, window.devicePixelRatio || 1);
  hand.alt = ""; hand.src = src;
  hand.style.cssText = `position:absolute;left:0;top:0;max-width:none;width:${HAND.w * HAND.show}px;height:${HAND.h * HAND.show}px;opacity:0;will-change:transform;transform-origin:${HAND.x * HAND.show}px ${HAND.y * HAND.show}px`;
  c.width = cw * k; c.height = ch * k;
  c.style.cssText = `position:absolute;left:0;top:0;width:${cw}px;height:${ch}px`;
  sheet.append(c, hand);
  const g = c.getContext("2d"), grains: { x: number; y: number; vx: number; vy: number; r: number; stop: number; on: boolean }[] = [];
  let due = 0;

  /** @param t seconds since it landed, x/edge the middle of the basket and its top, small/into how the side goes in */
  return (t: number, dt: number, x: number, edge: number, small: number, sink: number) => {
    const shake = t > IN && t < IN + SHAKE, come = ease(part(t, 0.02, IN)), go = ease(part(t, IN + SHAKE, OUT));
    const p = part(t, IN, SHAKE), jolt = shake ? Math.sin((t - IN) * 44) : 0;
    const tx = x + (shake || go ? (p - 0.5) * w * 0.42 : -w * 0.21), ty = edge - h - 30 + jolt * 5;
    const off = (1 - come + go) * (HAND.w * HAND.show + 60);
    hand.style.opacity = String(Math.min(1, come * 2) * (1 - go));
    hand.style.transform = `translate3d(${tx - HAND.x * HAND.show - off}px,${ty - HAND.y * HAND.show - off * 0.25}px,0) rotate(${jolt * 3}deg)`;
    if (!g) return;
    if (shake) for (due += dt * 190; due > 1; due--) {
      const gx = tx - x + (Math.random() - 0.5) * 20, side = Math.min(1, Math.abs(gx) / (w / 2)), top = h * (0.93 - 0.5 * side * side);
      grains.push({ x: gx, y: ty - edge, vx: (Math.random() - 0.4) * 36, vy: 40 + Math.random() * 70, r: 0.7 + Math.random() * 0.8, stop: -(h * 0.4 + Math.random() * (top - h * 0.4)), on: false });
    }
    c.style.transform = `translate3d(${x - cw / 2}px,${edge - ch}px,0)`;
    g.setTransform(k, 0, 0, k, (cw / 2) * k, ch * k);
    g.clearRect(-cw / 2, -ch, cw, ch);
    g.fillStyle = "#fff";
    for (const s of grains) {
      if (!s.on) { s.vy += 1100 * dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.y >= s.stop) { if (Math.abs(s.x) < w * 0.46) { s.on = true; s.y = s.stop; } else if (s.y > 20) continue; } }
      g.beginPath(); g.arc(s.on ? s.x * small : s.x, s.on ? s.y * small + sink : s.y, s.r, 0, 7); g.fill();
    }
  };
}
