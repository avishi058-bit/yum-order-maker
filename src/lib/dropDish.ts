import { RUNTIME_FLAGS } from "@/config/runtimeFlags";
import { canDrawBurger, layersOfCartItem } from "@/lib/burgerStack";
import { drinkPicture, drinkSize, sidePicture } from "@/lib/besideBurger";
import { drinkOptionImages } from "@/data/drinkOptionImages";
import { drinkSubOptions } from "@/data/menu";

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
  basket: () => DOMRect | null, isKiosk: boolean, otherwise: () => void, meal?: { side?: string; drink?: string },
) {
  if (!RUNTIME_FLAGS.BURGER_BUILD || stillMotion() || !canDrawBurger(burgerId)) { otherwise(); return; }
  const { height, maxScale } = buildSize(isKiosk);
  import("@/lib/dropBurger")
    .then(({ dropBurger }) => dropBurger(layersOfCartItem(burgerId, toppings, removals, inStock), basket, meal ? height * 0.82 : height, maxScale, meal))
    .catch(otherwise);
}

/** Pictures with a white background: they fall as a white tile. */
const WHITE = new Set(["beer-malti", "fuze-tea"]);

/** The picture of a fried side or a drink on its way into the basket, at the size it has beside a burger. */
export const fallingPicture = (itemId: string, kind?: string) => {
  const id = (kind && drinkSubOptions[itemId]?.find((s) => s.name === kind)?.id) || itemId;
  const side = sidePicture(id);
  if (side) return id === "friends-mix" ? { src: side, w: 290, h: 184, salt: true } : { src: side, w: 214, h: 136, salt: true };
  const drink = drinkPicture(id) ?? drinkOptionImages[id];
  if (!drink) return null;
  if (WHITE.has(id)) return { src: drink, w: 140, h: 140, tile: true };
  const { scale, sink } = drinkSize(id);
  return { src: drink, w: 168 * scale, h: 168 * scale, sink };
};

/** A fried side, a drink or a beer that was just added falls into the basket like the burger does (the site). Without a picture: the old effect. */
export function dropItem(itemId: string, kind: string | undefined, basket: () => DOMRect | null, otherwise: () => void) {
  const picture = fallingPicture(itemId, kind);
  if (stillMotion() || !picture) { otherwise(); return; }
  import("@/lib/dropBurger").then(({ dropPicture }) => dropPicture(picture, basket)).catch(otherwise);
}
