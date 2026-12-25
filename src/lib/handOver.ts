import { stillMotion } from "@/lib/dropDish";

/**
 * "שדרגו לי!": the two hands of the meal offer don't disappear. They carry the fries and the drink they hold
 * to their places beside the burger, let go, and leave. Decoration only: it never takes a tap.
 * Phones only: on a wide screen the arms are not long enough to reach its sides, and MealScene brings things its usual way.
 */
type Place = "side" | "drink";
interface Hand { el: HTMLElement; x: number; y: number; w: number; h: number; src: string }
const waiting = new Map<Place, Hand>();
let sheet: HTMLElement | null = null, forget = 0;

const MOVE = 640, AWAY = 380; // ms
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const drop = (h: Hand) => { h.el.remove(); if (sheet && !sheet.childElementCount) { sheet.remove(); sheet = null; } };
/** Where the thing itself is in its picture's box: as big as it fits, standing on the box's bottom. */
const seat = (r: DOMRect, ratio: number) => { const w = Math.min(r.width, r.height * ratio); return { x: r.left + r.width / 2, y: r.bottom, w, h: w / ratio }; };

/** Takes both hands out of the offer window, just before it closes. False when they stay behind. */
export function takeHands(): boolean {
  endHands();
  if (stillMotion() || window.innerWidth >= 520) return false;
  const held = [...document.querySelectorAll<HTMLElement>("[data-held]")];
  if (held.length < 2) return false;
  sheet = document.createElement("div");
  sheet.setAttribute("aria-hidden", "true");
  sheet.dir = "ltr";
  sheet.style.cssText = "position:fixed;inset:0;overflow:hidden;z-index:9000;pointer-events:none";
  for (const node of held) {
    const img = node.querySelector<HTMLImageElement>("[data-thing]");
    if (!img?.naturalWidth) { endHands(); return false; }
    const s = seat(img.getBoundingClientRect(), img.naturalWidth / img.naturalHeight), at = node.getBoundingClientRect();
    const el = document.createElement("div"), copy = node.cloneNode(true) as HTMLElement;
    copy.style.cssText += `;animation:none;position:absolute;left:${at.left - s.x}px;top:${at.top - s.y}px`;
    el.style.cssText = `position:absolute;left:0;top:0;width:0;height:0;will-change:transform;transform:translate3d(${s.x}px,${s.y}px,0)`;
    el.append(copy); sheet.append(el);
    waiting.set(node.dataset.held as Place, { el, ...s, src: img.src });
  }
  document.body.append(sheet);
  forget = window.setTimeout(endHands, 1800); // nobody came for them
  return true;
}

export function endHands() { clearTimeout(forget); waiting.clear(); sheet?.remove(); sheet = null; }

/** The place beside the burger is there: brings its thing. Null when no hand is on its way with this very thing. */
export function bringTo(place: Place, box: HTMLElement, src: string, landed: () => void): (() => void) | null {
  const h = waiting.get(place);
  if (!h || new URL(src, location.href).href !== h.src) return null;
  waiting.delete(place);
  if (!waiting.size) clearTimeout(forget);
  const dir = place === "drink" ? 1 : -1, ratio = h.w / h.h;
  let begin = 0, raf = 0, down = false;
  const frame = (now: number) => {
    begin ||= now + (place === "drink" ? 110 : 0);
    const t = now - begin, m = ease(Math.min(1, Math.max(0, t / MOVE))), to = seat(box.getBoundingClientRect(), ratio);
    if (t >= MOVE + 60 && !down) { down = true; h.el.querySelector("[data-thing]")?.remove(); landed(); }
    const away = Math.min(1, Math.max(0, (t - MOVE - 60) / AWAY)) ** 2;
    const x = h.x + (to.x - h.x) * m + dir * away * window.innerWidth * 0.75, y = h.y + (to.y - h.y) * m - Math.sin(Math.PI * m) * 14 + away * 26;
    h.el.style.transform = `translate3d(${x}px,${y}px,0) scale(${1 + (to.w / h.w - 1) * m})`;
    if (away < 1) raf = requestAnimationFrame(frame); else drop(h);
  };
  raf = requestAnimationFrame(frame);
  return () => { cancelAnimationFrame(raf); if (!down) { down = true; landed(); } drop(h); };
}
