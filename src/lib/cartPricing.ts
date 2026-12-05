import { menuItems, mealSideOptions, mealDrinkOptions } from "@/data/menu";
import { findTopping } from "@/lib/toppingsLookup";
import type { CartItem } from "@/components/CartDrawer";
import { splitFamilyDealDrinks } from "@/lib/familyDealDrinks";

export const MEAL_UPGRADE_PRICE = 25;

/**
 * Returns true if the +23 meal upgrade should be charged on top of the item's
 * base price. Items that are themselves a "meal" (category === "meal") already
 * include the upgrade in their price - charging again would double-bill.
 */
export const shouldChargeMealUpgrade = (item: CartItem): boolean => {
  if (!item.withMeal) return false;
  const lookupId = item.menuItemId || item.id;
  const menuItem =
    menuItems.find((m) => m.id === lookupId) ||
    menuItems.find((m) => m.name === item.name) ||
    menuItems.find((m) => lookupId.startsWith(m.id));
  // Only burgers can be upgraded. Meals already priced as a meal => no extra.
  return menuItem?.category === "burger";
};

/** Single source of truth for per-line cart pricing (matches server logic). */
export const computeCartItemUnitPrice = (item: CartItem): number => {
  if (item.dealBurgers) {
    // Deal: base (drinks already baked-in) + per-burger paid toppings.
    const dealToppingsCost = item.dealBurgers.reduce((sum, b) => {
      return (
        sum +
        (b.toppings ?? []).reduce((s, tId) => {
          const t = findTopping(tId);
          return s + (t?.price || 0);
        }, 0)
      );
    }, 0);
    return item.price + dealToppingsCost;
  }
  const toppingsCost = item.toppings.reduce((sum, tId) => {
    const t = findTopping(tId);
    return sum + (t?.price || 0);
  }, 0);
  const mealCost = shouldChargeMealUpgrade(item) ? MEAL_UPGRADE_PRICE : 0;
  const sideCost = item.mealSideId
    ? mealSideOptions.find((s) => s.id === item.mealSideId)?.price || 0
    : 0;
  const drinkCost = item.mealDrinkId
    ? mealDrinkOptions.find((d) => d.id === item.mealDrinkId)?.price || 0
    : 0;
  return item.price + toppingsCost + mealCost + sideCost + drinkCost;
};

export const computeCartItemTotal = (item: CartItem): number =>
  computeCartItemUnitPrice(item) * item.quantity;

/**
 * A cart saved earlier keeps the prices of that day. Before it is put back,
 * take each line's base price from today's menu (the server charges today's
 * price), so the customer never sees a total that differs from the charge.
 */
export const repriceSavedCart = (items: CartItem[]): CartItem[] =>
  splitFamilyDealDrinks(items).map((it) => {
    const menuItem = menuItems.find((m) => m.id === it.menuItemId);
    if (!menuItem) return it;
    if (it.dealBurgers) {
      const drinks = (it.dealDrinks ?? []).reduce((sum, d) => sum + (d.extraCost || 0), 0);
      return { ...it, price: menuItem.price + drinks };
    }
    return { ...it, price: menuItem.price };
  });
