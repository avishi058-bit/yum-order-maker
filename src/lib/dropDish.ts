import { RUNTIME_FLAGS } from "@/config/runtimeFlags";
import { canDrawBurger, layersOfCartItem } from "@/lib/burgerStack";
import { drinkPicture, drinkSize, sidePicture } from "@/lib/besideBurger";
import { drinkOptionImages } from "@/data/drinkOptionImages";
import { menuImages } from "@/data/menuImages";
import { drinkSubOptions } from "@/data/menu";
import type { Thing } from "@/lib/dropBurger";

/** The strip the burger is built in, on the dish sheet. The fall into the basket is drawn at the same size. */
export const buildSize = (isKiosk: boolean) => {
  const h = typeof window === "undefined" ? 800 : window.innerHeight;
  if (isKiosk) return { height: Math.round(Math.min(380, Math.max(184, h * 0.21))), maxScale: 2 };
  return { height: h < 640 ? 120 : 184, maxScale: 1 };
};

/** The customer asked for less movement: on the phone, or in the accessibility menu. */
export const stillMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!document.querySelector(".accessibility-stop-animations");

/** Where the side dish and the drink stand, from the middle of a burger 150 px high.
 * The can is a little taller than the burger (owner's choice). */
export const MEAL_SPOTS = { side: { x: -122, w: 118, h: 75 }, drink: { x: 117, w: 143, h: 143 } };

/** Drops the burger that was just added into the basket. Anything that isn't a burger we can draw gets the old effect. */
export function dropDish(
  burgerId: string, toppings: string[], removals: string[], inStock: (id: string) => boolean,
  basket: () => HTMLElement | null, isKiosk: boolean, otherwise: () => void, meal?: { side?: string; drink?: string },
) {
  if (!RUNTIME_FLAGS.BURGER_BUILD || stillMotion() || !canDrawBurger(burgerId)) { otherwise(); return; }
  const { height, maxScale } = buildSize(isKiosk);
  import("@/lib/dropBurger")
    .then(({ dropBurger }) => dropBurger(layersOfCartItem(burgerId, toppings, removals, inStock), basket, meal ? height * 0.82 : height, maxScale, meal, !isKiosk))
    .catch(otherwise);
}

/** Pictures with a white background: they fall as a tile. */
const WHITE = new Set(["beer-malti", "fuze-tea"]);

/** Fries, a drink, arayes: the picture that falls. The one without a background when there is one, else the photo as a tile. */
const thingOf = (itemId: string, kind?: string): Thing | null => {
  const sub = kind ? drinkSubOptions[itemId]?.find((s) => s.name === kind)?.id : undefined, id = sub ?? itemId;
  const side = sidePicture(id);
  if (side) return id === "friends-mix" ? { src: side, x: 0, w: 290, h: 184 } : { src: side, x: 0, w: 214, h: 136 };
  const drink = drinkPicture(id) ?? drinkOptionImages[id];
  if (drink && WHITE.has(id)) return { src: drink, x: 0, w: 140, h: 140, photo: true };
  if (drink) { const { scale, sink } = drinkSize(id); return { src: drink, x: 0, w: 168 * scale, h: 168 * scale, sink }; }
  const photo = menuImages[id] ?? menuImages[itemId];
  return photo ? { src: photo, x: 0, w: 156, h: 136, photo: true } : null;
};

/** Everything that isn't a burger falls into the basket too (the site only). */
export function dropItem(itemId: string, kind: string | undefined, basket: () => HTMLElement | null, otherwise: () => void) {
  const thing = thingOf(itemId, kind);
  if (stillMotion() || !thing) { otherwise(); return; }
  import("@/lib/dropBurger").then(({ dropThings }) => dropThings([thing], basket)).catch(otherwise);
}

/** A deal: its burgers fall in one after the other, each as it was ordered. */
export function dropDeal(burgers: { removals: string[]; toppings?: string[] }[], inStock: (id: string) => boolean, basket: () => HTMLElement | null, otherwise: () => void) {
  if (stillMotion() || !burgers.length) { otherwise(); return; }
  const n = burgers.length, gap = n > 3 ? 88 : 118, w = n > 3 ? 104 : 128;
  const things: Thing[] = burgers.map((b, i) => ({ layers: layersOfCartItem("classic", b.toppings ?? [], b.removals, inStock), x: (i - (n - 1) / 2) * gap, w, h: 170 * (w / 184) }));
  import("@/lib/dropBurger").then(({ dropThings }) => dropThings(things, basket)).catch(otherwise);
}
