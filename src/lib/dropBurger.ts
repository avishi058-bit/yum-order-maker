import { LAYERS, type Layer } from "@/lib/burgerStack";
import { layerPicture } from "@/lib/burgerPictures";

const FALL = 0.5, SQUASH = 0.14, IN = 0.22, HOLD = 0.1; // seconds

/**
 * The burger that was just ordered drops into the basket: its layers part a little on the way down,
 * close again as it lands, and it goes in. Decoration only: it never takes a tap, and the dish is
 * already in the basket when it starts.
 * @param basket where the basket button is right now (it may appear only a moment after the first dish)
 */
export function dropBurger(layers: Layer[], basket: () => DOMRect | null) {
  // the sheet is cut at the basket's edge, so the burger sinks behind it
  const sheet = document.createElement("div"), box = document.createElement("div");
  sheet.setAttribute("aria-hidden", "true");
  sheet.dir = "ltr";
  sheet.style.cssText = "position:fixed;left:0;top:0;width:100%;overflow:hidden;z-index:9000;pointer-events:none";
  box.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;will-change:transform,opacity";
  sheet.append(box);
  const pieces = layers.map((l) => {
    const [, x, y, w, h] = LAYERS[l.picture], el = document.createElement("img");
    el.alt = ""; el.src = layerPicture(l.picture);
    el.onerror = () => el.remove();
    el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;max-width:none;will-change:transform`;
    box.append(el);
    return el;
  });
  const rest: number[] = [];
  let tall = 0;
  for (const l of layers) { rest.push(-tall); tall += LAYERS[l.picture][0]; }
  document.body.append(sheet);

  const W = window.innerWidth, H = window.innerHeight;
  const size = Math.min(1.15, (W - 40) / 226, (H * 0.36) / tall);
  const fromY = H * 0.44; // the bottom of the burger, about where it was on the screen
  let start = 0, goal: DOMRect | null = null;

  const frame = (now: number) => {
    start ||= now;
    const t = (now - start) / 1000;
    goal = basket() ?? goal;
    const toX = goal ? goal.left + goal.width / 2 : W / 2, toY = goal ? goal.top + 3 : H - 90;
    const f = Math.min(1, Math.max(0, (t - HOLD) / FALL)), fall = f * f;
    const land = Math.min(1, Math.max(0, (t - HOLD - FALL) / SQUASH));
    const into = Math.min(1, Math.max(0, (t - HOLD - FALL - SQUASH) / IN));
    // apart in the middle of the fall, together again exactly when it lands
    const gap = Math.sin(Math.PI * f ** 1.25) * 20;
    pieces.forEach((el, i) => { el.style.transform = `translate3d(0,${rest[i] - gap * i}px,0)`; });
    const small = size * (1 - 0.45 * fall) * (1 - 0.35 * into);
    const flat = Math.sin(Math.PI * land) * 0.2;
    const x = W / 2 + (toX - W / 2) * fall;
    const y = fromY + (toY - fromY) * fall + (tall + 40) * small * into * into;
    sheet.style.height = `${toY}px`;
    box.style.transform = `translate3d(${x}px,${y}px,0) scale(${small * (1 + flat * 0.6)},${small * (1 - flat)})`;
    box.style.opacity = String(Math.min(1, t / 0.08));
    if (into < 1) requestAnimationFrame(frame); else sheet.remove();
  };
  requestAnimationFrame(frame);
}
