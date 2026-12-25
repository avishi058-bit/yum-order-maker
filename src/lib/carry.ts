const REACH = 0.26, HOLD = 0.08, MOVE = 0.5, AWAY = 0.3; // seconds

const files = import.meta.glob("../assets/meal/*.webp", { eager: true, query: "?url", import: "default" }) as Record<string, string>;
/** A side dish in its tray, or undefined when there is no such picture. */
export const trayPicture = (id: string) => files[`../assets/meal/${id}.webp`];
/**
 * The hand, in two pictures so that it really holds: the whole of it goes behind the thing, the palm
 * and thumb in front. In the picture's pixels: its size, the edge of what it holds, and where the front starts.
 */
export const HAND = { back: files["../assets/meal/hand.webp"], front: files["../assets/meal/hand-front.webp"], w: 2072, h: 255, x: 1868, y: 140, frontX: 1700, frontW: 372 };

const ease = (t: number) => t * t * (3 - 2 * t);
const part = (t: number, from: number, long: number) => Math.min(1, Math.max(0, (t - from) / long));

/** How much of the picture's width and height the thing itself takes (bottles are narrow in a square picture). */
const shapes = new Map<string, { l: number; r: number }>();
export function shape(img: HTMLImageElement) {
  const known = shapes.get(img.src);
  if (known) return known;
  const c = document.createElement("canvas"), n = 60;
  c.width = c.height = n;
  let l = 0, r = 1;
  try {
    const g = c.getContext("2d", { willReadFrequently: true })!;
    g.drawImage(img, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data;
    let a = n, b = -1;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      if (d[i + 3] > 120 && d[i] + d[i + 1] + d[i + 2] < 720) { a = Math.min(a, x); b = Math.max(b, x); }
    }
    if (b >= a) { l = a / n; r = (b + 1) / n; }
  } catch { /* a picture from elsewhere can't be read: the whole of it is held */ }
  const s = { l, r };
  shapes.set(img.src, s);
  return s;
}

const image = (src: string, css: string) => {
  const el = document.createElement("img");
  el.alt = ""; el.src = src;
  el.style.cssText = `position:absolute;left:0;top:0;max-width:none;will-change:transform;transform-origin:0 0;${css}`;
  return el;
};

/** So the hand is there for the first pick. */
export const readyHand = () => { for (const f of [HAND.back, HAND.front]) if (f) new Image().src = f; };

/**
 * A hand takes what was picked off its row and sets it down beside the burger.
 * Decoration only: it never takes a tap. Returns a function that ends it at once.
 * @param unit 1 on the phone, bigger on the kiosk
 */
export function carry(from: HTMLImageElement, to: HTMLElement, src: string, fromRight: boolean, unit: number, landed: () => void) {
  const a = from.getBoundingClientRect(), b0 = to.getBoundingClientRect(), dir = fromRight ? -1 : 1;
  const start = { x: a.left + a.width / 2, y: Math.min(window.innerHeight + 40, a.top + a.height / 2) };
  const sheet = document.createElement("div");
  sheet.setAttribute("aria-hidden", "true");
  sheet.dir = "ltr";
  sheet.style.cssText = "position:fixed;inset:0;overflow:hidden;z-index:9000;pointer-events:none";
  const px = 0.34 * unit;
  const back = image(HAND.back, `width:${HAND.w * px}px;height:${HAND.h * px}px`);
  const front = image(HAND.front, `width:${HAND.frontW * px}px;height:${HAND.h * px}px`);
  const thing = image(src, "");
  sheet.append(back, thing, front);
  document.body.append(sheet);
  const was = from.style.opacity;
  let begin = 0, raf = 0, down = false;

  const finish = () => { cancelAnimationFrame(raf); from.style.opacity = was; sheet.remove(); };
  const frame = (now: number) => {
    // the picture's own proportions, once it is there
    if (!thing.naturalWidth && !begin && !thing.complete) { raf = requestAnimationFrame(frame); return; }
    begin ||= now;
    const t = (now - begin) / 1000, b = to.getBoundingClientRect();
    const nat = (thing.naturalWidth || 1) / (thing.naturalHeight || 1);
    const w = Math.min(b0.width, b0.height * nat), h = w / nat;
    const reach = ease(part(t, 0, REACH)), m = ease(part(t, REACH + HOLD, MOVE)), away = part(t, REACH + HOLD + MOVE + HOLD, AWAY) ** 2;
    const s = Math.min(1, a.width / w, a.height / h), k = s + (1 - s) * m;
    const lift = Math.sin(Math.PI * m) * 22 * unit;
    const x = start.x + (b.left + b.width / 2 - start.x) * m, y = start.y + (b.bottom - h / 2 - start.y) * m - lift;
    thing.style.width = `${w}px`; thing.style.height = `${h}px`;
    thing.style.transform = `translate3d(${x - (w * k) / 2}px,${y - (h * k) / 2}px,0) scale(${k})`;
    if (!down) from.style.opacity = t < REACH + HOLD ? "0" : "0.15"; else from.style.opacity = was;
    // the hand holds the near edge, and comes and goes along its own arm
    const e = shape(thing), edge = fromRight ? e.r : e.l, hx = x + (edge - 0.5) * w * k;
    const off = (1 - reach + away) * ((fromRight ? window.innerWidth - hx : hx) + 90 * unit) * dir;
    const top = y + h * k * 0.08 - HAND.y * px;
    back.style.transform = `translate3d(${hx - off - HAND.x * px * dir}px,${top}px,0) scaleX(${dir})`;
    front.style.transform = `translate3d(${hx - off - (HAND.x - HAND.frontX) * px * dir}px,${top}px,0) scaleX(${dir})`;
    if (m >= 1 && !down && t >= REACH + HOLD + MOVE) { down = true; landed(); }
    if (away < 1) raf = requestAnimationFrame(frame); else finish();
  };
  raf = requestAnimationFrame(frame);
  return () => { if (!down) { down = true; landed(); } finish(); };
}
