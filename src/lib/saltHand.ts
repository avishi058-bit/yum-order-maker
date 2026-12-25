import { trayPicture } from "@/lib/carry";

/** The owner's picture: a gloved hand with a salt shaker. Its size, and where the holes are. */
const HAND = { w: 565, h: 386, x: 500, y: 356, show: 0.46 };
const IN = 0.2, SHAKE = 0.54, OUT = 0.2, BEAT = 0.135; // seconds; one shake of the hand
/** How long the salting takes before the side goes into the basket. */
export const SALTING = IN + SHAKE + 0.17;

export const readySalt = () => { const src = trayPicture("salt-hand"); if (src) new Image().src = src; };

const ease = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, from: number, long: number) => Math.min(1, Math.max(0, (t - from) / long));

/** Where salt can stay: spots on the food itself (not on the tray), from the picture. From the middle of its bottom, in screen pixels. */
function foodSpots(img: HTMLImageElement, w: number, h: number) {
  const spots: { x: number; y: number }[] = [];
  try {
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight), W = Math.round(img.naturalWidth * scale), H = Math.round(img.naturalHeight * scale);
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    for (let y = 0; y < H * 0.68; y++) for (let x = 0; x < W; x++) {
      const p = (y * W + x) * 4;
      // lit, golden: the upper sides of the fries. The brown paper is duller.
      if (d[p + 3] > 220 && d[p] > 185 && d[p] - d[p + 2] > 85) spots.push({ x: x - W / 2, y: y - H });
    }
  } catch { /* a picture that can't be read: the salt just falls */ }
  return spots;
}

interface Grain { x: number; y: number; vx: number; vy: number; r: number; a: number; to: { x: number; y: number } | null; on: boolean; hops: number }

/** Salt over a side that stands on the basket. Draws into the falling sheet; call `step` every frame. */
export function saltOver(sheet: HTMLElement, food: HTMLImageElement, w: number, h: number) {
  const src = trayPicture("salt-hand");
  if (!src) return null;
  const hand = document.createElement("img"), c = document.createElement("canvas"), cw = w + 80, ch = h + 90, k = Math.min(3, window.devicePixelRatio || 1);
  hand.alt = ""; hand.src = src;
  hand.style.cssText = `position:absolute;left:0;top:0;max-width:none;width:${HAND.w * HAND.show}px;height:${HAND.h * HAND.show}px;opacity:0;will-change:transform;transform-origin:20% 40%`;
  c.width = cw * k; c.height = ch * k;
  c.style.cssText = `position:absolute;left:0;top:0;width:${cw}px;height:${ch}px`;
  sheet.append(c, hand);
  const g = c.getContext("2d");
  let grains: Grain[] = [], due = 0, columns: Map<number, { x: number; y: number }[]> | null = null;
  const spotNear = (x: number) => {
    if (!columns) {
      columns = new Map();
      for (const s of foodSpots(food, w, h)) { const i = Math.round(s.x / 6); const l = columns.get(i); if (l) l.push(s); else columns.set(i, [s]); }
    }
    const l = columns.get(Math.round(x / 6));
    return l ? l[Math.floor(Math.random() * l.length)] : null;
  };

  /** @param t seconds since it landed, x/edge the middle of the basket and its top, small/sink how the side goes in */
  return (t: number, dt: number, x: number, edge: number, small: number, sink: number) => {
    const come = ease(part(t, 0, IN)), go = ease(part(t, IN + SHAKE, OUT)), p = part(t, IN, SHAKE), shake = p > 0 && p < 1;
    // each shake: a quick stroke down, a slower one back
    const beat = ((t - IN) / BEAT) % 1, stroke = shake ? (beat < 0.38 ? ease(beat / 0.38) : 1 - ease((beat - 0.38) / 0.62)) : 0;
    const tx = x + (p - 0.5) * w * 0.5, ty = edge - h - 34 + stroke * 13;
    const off = (1 - come + go) * (HAND.w * HAND.show + 60);
    hand.style.opacity = String(Math.min(1, come * 2) * (1 - go));
    hand.style.transform = `translate3d(${tx - HAND.x * HAND.show - off}px,${ty - HAND.y * HAND.show - off * 0.2}px,0) rotate(${stroke * 4}deg)`;
    if (!g) return;
    // the salt leaves the holes as the hand stops at the bottom of a stroke
    if (shake && beat > 0.2 && beat < 0.62) for (due += dt * 1150; due > 1; due--) {
      const gx = tx - x + (Math.random() - 0.5) * 17, vx = (Math.random() + Math.random() - 1) * 75 + 12, land = gx + vx * 0.2;
      grains.push({ x: gx, y: ty - edge - 2, vx, vy: 130 + Math.random() * 150, r: 0.32 + Math.random() ** 2 * 0.4, a: 0.65 + Math.random() * 0.35, to: spotNear(land), on: false, hops: Math.random() < 0.3 ? 1 : 0 });
    }
    c.style.transform = `translate3d(${x - cw / 2}px,${edge - ch}px,0)`;
    g.setTransform(k, 0, 0, k, (cw / 2) * k, ch * k);
    g.clearRect(-cw / 2, -ch, cw, ch);
    g.lineCap = "round";
    grains = grains.filter((s) => s.on || s.y < 10);
    for (const s of grains) {
      if (!s.on) {
        s.vy += 1500 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.to && s.vy > 0 && s.y >= s.to.y) {
          if (s.hops) { s.hops--; s.y = s.to.y; s.vy *= -0.22; s.vx = (Math.random() - 0.5) * 70; s.to = spotNear(s.x + s.vx * 0.1); }
          else { s.on = true; s.x = s.to.x; s.y = s.to.y; s.r = Math.max(0.5, s.r); }
        }
      }
      if (s.on) {
        const X = s.x * small, Y = s.y * small + sink;
        g.fillStyle = "rgba(90,45,5,.35)"; g.fillRect(X - s.r + 0.3, Y - s.r + 0.45, 2 * s.r, 2 * s.r); // its little shadow, so it sits on the food
        g.fillStyle = `rgba(255,255,255,${s.a})`; g.fillRect(X - s.r, Y - s.r, 2 * s.r, 2 * s.r);
      } else { // a falling grain is a short thin streak
        g.strokeStyle = `rgba(255,255,255,${s.a * 0.8 * Math.max(0, 1 - sink / 14)})`; g.lineWidth = s.r * 1.7;
        g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 0.006, s.y - s.vy * 0.006); g.stroke();
      }
    }
  };
}
