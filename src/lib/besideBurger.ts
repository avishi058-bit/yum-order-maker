import type { CartItem } from "@/components/CartDrawer";
import { drinkToAvailabilityId, mealDrinkOptions, menuItems } from "@/data/menu";
import { trayPicture } from "@/lib/carry";
import { friendsMixTrioImg, mealDrinkImages, mealSideImages } from "@/lib/customizerImages";

/** What was added to a burger on its own, without making it a meal ("להוסיף רק צ׳יפס" / "רק שתייה"). */
export interface SideItem { itemId: string; subId?: string; qty: number; label?: string }

/** The same dish as a side of its own and as part of a meal. */
const MEAL_SIDE: Record<string, string> = {
  fries: "side-fries", "sweet-potato-fries": "side-sweet-potato", "onion-rings": "side-onion-rings", "tempura-onion": "side-tempura",
};

/** A side beside the burger, by its meal id or its menu id. */
export const sidePicture = (id?: string): string | undefined => {
  if (!id) return undefined;
  if (id === "friends-mix") return trayPicture(id) || friendsMixTrioImg;
  const meal = MEAL_SIDE[id] || id;
  return trayPicture(meal) || mealSideImages[meal];
};

/** A drink beside the burger, by its meal id or its menu id (the kind of can, or the bottle itself). */
export const drinkPicture = (id?: string): string | undefined => {
  if (!id) return undefined;
  const avail = drinkToAvailabilityId[id] || id;
  const deal = id.replace(/^(deal|fam)-/, "drink-");
  return (deal !== id && mealDrinkImages[deal]) || mealDrinkImages[avail] || mealDrinkImages[avail.replace(/^drink-(watermelon|mojito)$/, "drink-blu-$1")] || mealDrinkImages[`drink-${id}`];
};

/**
 * How a drink's picture is sized beside the burger, next to a can. Beer bottles are narrow, so they are taller
 * to look as big as the can, and the half-liter Weihenstephan is the biggest (owner's choice). Some pictures have an empty margin around the bottle:
 * [how much of the picture's height the bottle takes, the empty part under it].
 */
const MARGINS: Record<string, [number, number]> = {
  "drink-hoegaarden": [0.925, 0.0375], "drink-unfiltered": [0.928, 0.0373], "drink-maccabi": [0.927, 0.0317],
  "drink-shapira": [0.935, 0.0335], "drink-fuze-tea": [0.944, 0.029],
};
const BEER = 1.15, HALF_LITER = 1.45;
const beers = new Set(mealDrinkOptions.filter((d) => d.category === "beer").map((d) => d.id));
/** `scale` makes the picture's box bigger; `sink` is how far below the table it goes, as a part of that box. */
export const drinkSize = (id?: string) => {
  const avail = (id && drinkToAvailabilityId[id]) || id || "";
  const [takes, under] = MARGINS[avail] || MARGINS[`drink-${avail}`] || [1, 0];
  return { scale: (avail === "drink-weiss" ? HALF_LITER : beers.has(avail) ? BEER : 1) / takes, sink: under };
};

/**
 * How big a side stands beside the burger, and how far everything moves to the right to make room for it.
 * "מיקס חברים" is about three portions, so it is clearly bigger than the fries (owner's choice).
 */
export const sideSize = (id?: string) => {
  const wide = id === "friends-mix";
  return { wide, sink: 0, scale: wide ? 1.65 : 1.17, shift: !id ? 0 : wide ? 46 : 16 };
};

/** The side and the drink to show beside the burger: the last one picked of each. */
export const besideOf = (items?: SideItem[]) => {
  let side: string | undefined, drink: string | undefined;
  for (const s of items ?? []) {
    const id = s.subId || s.itemId;
    if (sidePicture(id)) side = id; else if (drinkPicture(id)) drink = id;
  }
  return side || drink ? { side, drink } : undefined;
};

/** Basket lines for what was added with a burger. They stay lines of their own, and remember their burger for its picture. */
export const extraLines = (items: SideItem[] | undefined, burgerLineId: string): CartItem[] =>
  (items ?? []).flatMap((s) => {
    const m = menuItems.find((mi) => mi.id === s.itemId);
    if (!m) return [];
    return [{
      id: `${m.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: m.id,
      name: s.label ? `${m.name} - ${s.label}` : m.name,
      price: m.price,
      quantity: s.qty,
      toppings: [],
      removals: [],
      withMeal: false,
      besideLine: burgerLineId,
      besideId: s.subId || s.itemId,
    }];
  });

/** What stands beside this burger in the basket now. A line that was removed is gone from the picture too. */
export const besideInBasket = (item: CartItem, basket: CartItem[]) =>
  item.withMeal
    ? { side: item.mealSideId, drink: item.mealDrinkId }
    : besideOf(basket.filter((l) => l.besideLine === item.id && l.besideId).map((l) => ({ itemId: l.besideId!, qty: l.quantity })));

/**
 * The drinks that share a line with their burger on the site ("קלאסי + פאנטה", owner's choice): bought with it, one for each burger.
 * Any other number of them stays on a line of its own. Display only: in the order they are always lines of their own.
 */
export const drinksWith = (burger: CartItem, basket: CartItem[]) =>
  burger.withMeal || burger.dealBurgers ? [] : basket.filter((l) => l.besideLine === burger.id && !sidePicture(l.besideId) && !!drinkPicture(l.besideId) && l.quantity === burger.quantity);
