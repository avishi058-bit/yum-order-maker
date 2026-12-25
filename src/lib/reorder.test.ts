import { describe, expect, it } from "vitest";
import { menuItems } from "@/data/menu";
import { computeCartItemTotal } from "@/lib/cartPricing";
import type { CartItem } from "@/components/CartDrawer";
import type { LocalHistoryItem } from "@/lib/localOrderHistory";
import { historyText, reorderItems } from "./reorder";

const base: Omit<CartItem, "id" | "menuItemId" | "name" | "price"> = { quantity: 1, toppings: [], removals: [], withMeal: false };
const price = (id: string) => menuItems.find((m) => m.id === id)!.price;
const cart: CartItem[] = [
  { ...base, id: "1", menuItemId: "classic", name: "קלאסי", price: price("classic"), quantity: 2, toppings: ["vegan-cheddar"], removals: ["no-onion", "doneness-wd"], withMeal: true, mealSideId: "side-fries", mealDrinkId: "drink-zero" },
  { ...base, id: "2", menuItemId: "can", name: "פחית - זירו", price: price("can") },
  { ...base, id: "3", menuItemId: "friends-deal", name: "דיל חברים", price: price("friends-deal") + 8, dealBurgers: [{ removals: ["no-tomato"], toppings: ["egg"] }, { removals: [], toppings: [] }, { removals: [], toppings: [] }], dealDrinks: [{ id: "deal-cola", name: "קולה", extraCost: 0 }, { id: "deal-goldstar", name: "גולדסטאר", extraCost: 8 }] },
];
/** As CheckoutForm keeps it. */
const kept = (c: CartItem): LocalHistoryItem => ({ item_id: c.menuItemId, item_name: c.name, price: c.price, quantity: c.quantity, toppings: c.toppings, removals: c.removals, with_meal: c.withMeal, meal_side: c.mealSideId ?? null, meal_drink: c.mealDrinkId ?? null, deal_burgers: c.dealBurgers ?? null, deal_drinks: c.dealDrinks ?? null });

describe("order again", () => {
  it("puts back the very same order at the very same price", () => {
    const { lines, missing } = reorderItems(cart.map(kept), () => true);
    expect(missing).toEqual([]);
    expect(lines.map(({ id: _, ...l }) => l)).toEqual(cart.map(({ id: _, ...l }) => expect.objectContaining(l)));
    expect(lines.map(computeCartItemTotal)).toEqual(cart.map(computeCartItemTotal));
  });
  it("leaves out what is sold out, and says so", () => {
    const { lines, missing } = reorderItems(cart.map(kept), (id) => !["drink-zero", "egg"].includes(id));
    expect(lines.map((l) => l.menuItemId)).toEqual(["friends-deal"]);
    expect(lines[0].dealBurgers![0].toppings).toEqual([]);
    expect(missing).toEqual(expect.arrayContaining(["קלאסי", "פחית - זירו"]));
    expect(missing).toHaveLength(3);
  });
  it("shows names, not codes", () => {
    expect(historyText(["no-onion", "doneness-wd", "__OWNER__:דני", "side-fries"])).not.toMatch(/[a-z_]/i);
  });
});
