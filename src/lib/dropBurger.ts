import { LAYERS, type Layer } from "@/lib/burgerStack";
import { layerPicture } from "@/lib/burgerPictures";
import { drinkPicture, drinkSize, sidePicture, sideSize } from "@/lib/besideBurger";
import { MEAL_SPOTS } from "@/lib/dropDish";
import { SALTING, saltOver } from "@/lib/saltHand";
import { burgerScale, fallFrom, fallStep, squashScale, squashStep } from "@/lib/burgerFall";

const REST = 0.14, IN = 0.24; // seconds: whole on the basket, then into it

interface Piece { el: HTMLElement; x: number; to: number; y: number; v: number }

/** The sheet is cut at the basket's edge, so what goes in sinks behind it. */
const stage = () => {
  const sheet = document.createElement("div"), box = document.createElement("div");
  sheet.setAttribute("aria-hidden", "true");
  sheet.dir = "ltr";
  sheet.style.cssText = "position:fixed;left:0;top:0;width:100%;overflow:hidden;z-index:9000;pointer-events:none";
  box.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;will-change:transform";
  const zoom = parseFloat(document.body.style.zoom) || 1; // page zoom from the accessibility menu
  if (zoom !== 1) sheet.style.setProperty("zoom", String(1 / zoom));
  sheet.append(box);
  return { sheet, box };
};

/**
 * The burger that was just ordered falls together on the basket, exactly as it did when the dish
 * opened, and goes in. Decoration only: it never takes a tap, and the dish is already in the basket.
 * @param basket where the basket button is right now (it may appear only a moment after the first dish)
 */
export function dropBurger(layers: Layer[], basket: () => DOMRect | null, height: number, maxScale: number, meal?: { side?: string; drink?: string }) {
  const { sheet, box } = stage();
  let tall = 0;
  const pieces: Piece[] = layers.map((l, i) => {
    const [add, x, y, w, h] = LAYERS[l.picture], el = document.createElement("img");
    el.alt = ""; el.src = layerPicture(l.picture);
    el.onerror = () => el.remove();
    el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;max-width:none;will-change:transform`;
    box.append(el);
    const to = -tall;
    tall += add;
    return { el, x: 0, to, y: to - fallFrom(i), v: 0 };
  });
  const k = burgerScale(height, tall, maxScale);
  // what comes with it stands where it stood beside the burger
  const beside = (src: string | undefined, spot: { x: number; w: number; h: number }, i: number, { scale, sink }: { scale: number; sink: number }, behind = false) => {
    if (!src) return;
    const el = document.createElement("img"), u = height / 150 / k, w = spot.w * u * scale, h = spot.h * u * scale;
    el.alt = ""; el.src = src;
    el.onerror = () => el.remove();
    el.style.cssText = `position:absolute;left:${-w / 2}px;top:${-h * (1 - sink)}px;width:${w}px;height:${h}px;object-fit:contain;object-position:bottom;max-width:none;will-change:transform`;
    if (behind) box.prepend(el); else box.append(el);
    pieces.push({ el, x: spot.x * u, to: 0, y: -fallFrom(i), v: 0 });
  };
  const big = sideSize(meal?.side), shift = big.shift * (height / 150);
  if (meal?.side) beside(sidePicture(meal.side), MEAL_SPOTS.side, 2, big, true);
  if (meal?.drink) beside(drinkPicture(meal.drink), MEAL_SPOTS.drink, 4, drinkSize(meal.drink));
  fall(sheet, box, pieces, basket, tall, k, shift);
}

/** One picture that isn't a burger (fries, a can, a beer): it falls on the basket and goes in, the same way. `sink` is the empty part under it in the picture. */
export function dropPicture({ src, w, h, sink = 0, tile, salt }: { src: string; w: number; h: number; sink?: number; tile?: boolean; /** a hand salts it on the way */ salt?: boolean }, basket: () => DOMRect | null) {
  const { sheet, box } = stage(), el = document.createElement("img");
  el.alt = ""; el.src = src;
  el.onerror = () => sheet.remove();
  el.style.cssText = `position:absolute;left:${-w / 2}px;top:${-h * (1 - sink)}px;width:${w}px;height:${h}px;object-fit:contain;object-position:bottom;max-width:none;will-change:transform${tile ? ";background:#fff;border-radius:18px;padding:8px" : ""}`;
  box.append(el);
  const go = () => fall(sheet, box, [{ el, x: 0, to: 0, y: -fallFrom(0), v: 0 }], basket, h, 1, 0, over);
  const over = salt ? saltOver(sheet, el, w, h) : null;
  // the menu shows other pictures, so this one may still be on its way
  if (el.complete) go(); else el.onload = go;
}

function fall(sheet: HTMLElement, box: HTMLElement, pieces: Piece[], basket: () => DOMRect | null, tall: number, k: number, shift: number, over: ReturnType<typeof saltOver> = null) {
  const spring = { squash: 0, squashV: 0 };
  let last = 0, landed = 0, age = 0, goal: DOMRect | null = null;
  document.body.append(sheet);

  const frame = (now: number) => {
    const dt = last ? Math.min(0.03, Math.max(0.001, (now - last) / 1000)) : 0.001;
    last = now; age += dt;
    goal = basket() ?? goal;
    const x = goal ? goal.left + goal.width / 2 : window.innerWidth / 2, edge = goal ? goal.top + 3 : window.innerHeight - 90;
    let falling = false;
    for (const p of pieces) {
      if (p.y < p.to || p.v < 0) { spring.squashV += fallStep(p, dt); if (p.y < p.to - 4) falling = true; }
    }
    squashStep(spring, dt);
    if (!falling) landed += dt;
    const into = Math.min(1, Math.max(0, (landed - (over ? SALTING : REST)) / IN));
    for (const p of pieces) p.el.style.transform = `translate3d(${p.x * (1 - into)}px,${p.y}px,0)`;
    const small = k * (1 - 0.35 * into);
    sheet.style.height = `${edge}px`;
    sheet.style.opacity = String(Math.min(1, age / 0.08));
    box.style.transform = `translate3d(${x + shift * (1 - into)}px,${edge + (tall + 40) * small * into * into}px,0) ${squashScale(small, spring.squash)}`;
    if (landed > 0) over?.(landed, dt, x, edge, small, (tall + 40) * small * into * into);
    if (into < 1) requestAnimationFrame(frame); else sheet.remove();
  };
  requestAnimationFrame(frame);
}
