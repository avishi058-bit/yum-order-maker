import type { CartItem } from "@/components/CartDrawer";
import { repriceSavedCart } from "@/lib/cartPricing";
import { donenessOptions, drinkSubOptions, drinkToAvailabilityId, menuItems, mealDrinkOptions, mealSideOptions, removalDisplayNames } from "@/data/menu";
import type { LocalHistoryItem } from "@/lib/localOrderHistory";
import { findTopping } from "@/lib/toppingsLookup";

const SIDE_STOCK: Record<string, string> = {
  "side-fries": "fries", "side-sweet-potato": "sweet-potato-fries", "side-onion-rings": "onion-rings", "side-tempura": "tempura-onion",
};

/** An order from the history, back in the basket exactly as it was: toppings, changes, side, drink and deal. What is sold out stays out and is named. */
export function reorderItems(items: LocalHistoryItem[], isAvailable: (id: string) => boolean): { lines: CartItem[]; missing: string[] } {
  const lines: CartItem[] = [], missing: string[] = [];
  const inStock = (id: string) => isAvailable(SIDE_STOCK[id] ?? drinkToAvailabilityId[id] ?? id);
  const some = (ids: string[] | null | undefined) => (ids ?? []).filter((id) => {
    if (!findTopping(id)) return false;
    if (!isAvailable(id)) { missing.push(findTopping(id)!.name); return false; }
    return true;
  });
  items.forEach((it, n) => {
    if (!it.item_id || it.item_name === "רטבים") return;
    const m = menuItems.find((mi) => mi.id === it.item_id);
    if (!m) { missing.push(it.item_name); return; }
    const kind = drinkSubOptions[m.id]?.find((s) => it.item_name.endsWith(` - ${s.name}`) || it.item_name.replace("קלסטברג", "קרלסברג").endsWith(` - ${s.name}`));
    const needs = [m.id, kind?.id, it.meal_side, it.meal_drink, ...(it.deal_drinks ?? []).map((d: { id?: string }) => d.id)].filter((x): x is string => !!x);
    if (needs.some((id) => !inStock(id))) { missing.push(it.item_name); return; }
    lines.push({
      id: `${m.id}-${Date.now()}-${n}-${Math.random().toString(36).slice(2, 6)}`,
      menuItemId: m.id,
      name: kind ? `${m.name} - ${kind.name}` : it.item_name || m.name,
      price: m.price,
      quantity: it.quantity,
      toppings: some(it.toppings),
      removals: it.removals ?? [],
      withMeal: !!it.with_meal,
      mealSideId: it.meal_side ?? undefined,
      mealDrinkId: it.meal_drink ?? undefined,
      dealBurgers: it.deal_burgers?.map((b: { toppings?: string[] }) => ({ ...b, toppings: some(b.toppings) })) ?? undefined,
      dealDrinks: it.deal_drinks ?? undefined,
    });
  });
  return { lines: repriceSavedCart(lines), missing: [...new Set(missing)] };
}

/** The history keeps ids; people read names. */
export const historyText = (ids: string[] | null | undefined) =>
  (ids ?? []).filter((id) => !id.startsWith("__")).map((id) =>
    findTopping(id)?.name ?? removalDisplayNames[id] ?? donenessOptions.find((d) => d.id === id)?.label ?? mealSideOptions.find((s) => s.id === id)?.name ?? mealDrinkOptions.find((d) => d.id === id)?.name ?? id).join(", ");
