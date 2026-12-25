import { RUNTIME_FLAGS } from "@/config/runtimeFlags";
import { canDrawBurger, layersOfCartItem } from "@/lib/burgerStack";

/** The strip the burger is built in, on the dish sheet. The fall into the basket is drawn at the same size. */
export const buildSize = (isKiosk: boolean) => {
  const h = typeof window === "undefined" ? 800 : window.innerHeight;
  if (isKiosk) return { height: Math.round(Math.min(380, Math.max(184, h * 0.21))), maxScale: 2 };
  return { height: h < 640 ? 120 : 184, maxScale: 1 };
};

/** Drops the burger that was just added into the basket. Anything that isn't a burger we can draw gets the old effect. */
export function dropDish(
  burgerId: string, toppings: string[], removals: string[], inStock: (id: string) => boolean,
  basket: () => DOMRect | null, isKiosk: boolean, otherwise: () => void,
) {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!document.querySelector(".accessibility-stop-animations");
  if (!RUNTIME_FLAGS.BURGER_BUILD || still || !canDrawBurger(burgerId)) { otherwise(); return; }
  const { height, maxScale } = buildSize(isKiosk);
  import("@/lib/dropBurger")
    .then(({ dropBurger }) => dropBurger(layersOfCartItem(burgerId, toppings, removals, inStock), basket, height, maxScale))
    .catch(otherwise);
}
