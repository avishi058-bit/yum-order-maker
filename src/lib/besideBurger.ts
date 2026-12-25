import type { CartItem } from "@/components/CartDrawer";
import { drinkToAvailabilityId, menuItems } from "@/data/menu";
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
  return mealDrinkImages[avail] || mealDrinkImages[avail.replace(/^drink-(watermelon|mojito)$/, "drink-blu-$1")] || mealDrinkImages[`drink-${id}`];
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
