import { LAYERS, type Layer } from "@/lib/burgerStack";
import { layerPicture } from "@/lib/burgerPictures";
import { drinkPicture, drinkSize, sidePicture, sideSize } from "@/lib/besideBurger";
import { MEAL_SPOTS } from "@/lib/dropDish";
import { openBasketBox, openness, type BasketBox } from "@/lib/basketBox";
import { burgerScale, fallFrom, fallStep, squashScale, squashStep } from "@/lib/burgerFall";

const REST = 0.14, IN = 0.24; // seconds: whole on the basket, then into it

/**
 * The burger that was just ordered falls together on the basket, exactly as it did when the dish
 * opened, and goes in. Decoration only: it never takes a tap, and the dish is already in the basket.
 * On the site the basket opens into a deep box for it (basketBox, the owner's choice); `box` is false on the kiosk.
 * @param basket where the basket button is right now (it may appear only a moment after the first dish)
 */
export function dropBurger(layers: Layer[], basket: () => HTMLElement | null, height: number, maxScale: number, meal?: { side?: string; drink?: string }, inBox = false) {
  // the sheet is cut at the basket's edge, so the burger sinks behind it
  const sheet = document.createElement("div"), box = document.createElement("div");
  sheet.setAttribute("aria-hidden", "true");
  sheet.dir = "ltr";
  sheet.style.cssText = "position:fixed;left:0;top:0;width:100%;overflow:hidden;z-index:9000;pointer-events:none";
  box.style.cssText = "position:absolute;left:0;top:0;width:0;height:0;will-change:transform";
  sheet.append(box);
  let tall = 0;
  const pieces = layers.map((l, i) => {
    const [add, x, y, w, h] = LAYERS[l.picture], el = document.createElement("img");
    el.alt = ""; el.src = layerPicture(l.picture);
    el.onerror = () => el.remove();
    el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;max-width:none;will-change:transform`;
    box.append(el);
    const to = -tall;
    tall += add;
    return { el, x: 0, to, y: to - fallFrom(i), v: 0 };
  });
  const k = burgerScale(height, tall, maxScale), spring = { squash: 0, squashV: 0 };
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
  let last = 0, landed = 0, age = 0, goal: DOMRect | null = null, holder: HTMLElement | null = null, deep: BasketBox | null = null, opened = 0;
  const done = () => { deep?.close(); sheet.remove(); };
  document.body.append(sheet);

  const frame = (now: number) => {
    const dt = last ? Math.min(0.03, Math.max(0.001, (now - last) / 1000)) : 0.001;
    last = now; age += dt;
    const target = basket();
    if (target && !holder) { holder = target; opened = age; if (inBox) deep = openBasketBox(target); }
    if (deep && target !== holder) { done(); return; } // the basket itself was opened
    goal = target?.getBoundingClientRect() ?? goal;
    const x = goal ? goal.left + goal.width / 2 : window.innerWidth / 2;
    let edge = goal ? goal.top + 3 : window.innerHeight - 90;
    let falling = false;
    for (const p of pieces) {
      if (p.y < p.to || p.v < 0) { spring.squashV += fallStep(p, dt); if (p.y < p.to - 4) falling = true; }
    }
    squashStep(spring, dt);
    if (!falling) landed += dt;
    const into = Math.min(1, Math.max(0, (landed - REST) / IN));
    for (const p of pieces) p.el.style.transform = `translate3d(${p.x * (1 - into)}px,${p.y}px,0)`;
    let small = k * (1 - 0.35 * into), sunk = 0;
    if (deep) {
      // it gets smaller on its way down, so that all of it goes inside
      const f = Math.min(1, Math.max(0, (age - 0.2) / 0.42)), near = f * f * (3 - 2 * f);
      small = k * (1 - 0.48 * near) * (1 - 0.12 * into);
      const at = deep.draw(openness(age - opened, (landed - REST - 0.05) / 0.22), near * (1 - into), Math.max(0, Math.min(1, spring.squash * 5)));
      if (!at) { done(); return; }
      edge = at.edge; sunk = 14 * near;
    }
    sheet.style.height = `${edge}px`;
    sheet.style.opacity = String(Math.min(1, age / 0.08));
    box.style.transform = `translate3d(${x + shift * (1 - into)}px,${edge + sunk + (tall + 40) * small * into * into}px,0) ${squashScale(small, spring.squash)}`;
    if (landed < REST + Math.max(IN, deep ? 0.29 : 0)) requestAnimationFrame(frame); else done();
  };
  requestAnimationFrame(frame);
}
