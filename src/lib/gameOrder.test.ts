import { describe, expect, it } from "vitest";
import { currentGameOrder, gameOrderFromItems, menuRecipes, recipesFromItems } from "./gameOrder";
import type { LocalHistoryItem, LocalHistoryOrder } from "./localOrderHistory";

const item = (o: Partial<LocalHistoryItem>): LocalHistoryItem => ({
  item_id: null, item_name: "", price: 0, quantity: 1, toppings: null, removals: null,
  with_meal: null, meal_side: null, meal_drink: null, deal_burgers: null, deal_drinks: null, ...o,
});

describe("gameOrder", () => {
  it("reads a business meal as burger, fries and cola", () => {
    expect(gameOrderFromItems([item({ item_id: "classic", with_meal: true, meal_side: "side-fries", meal_drink: "drink-cola" })]))
      .toEqual({ burgers: 1, kinds: ["burger", "fries", "cola"] });
  });
  it("counts quantities and deal burgers", () => {
    const r = gameOrderFromItems([item({ item_id: "double", quantity: 2 }), item({ item_id: "friends-deal", deal_burgers: [{}, {}, {}] })]);
    expect(r.burgers).toBe(5);
  });
  it("tells sprite zero from cola zero", () => {
    expect(gameOrderFromItems([item({ item_id: "meal-double", meal_side: "side-tempura", meal_drink: "drink-sprite-zero" })]).kinds)
      .toEqual(["burger", "drink", "rings"]);
    expect(gameOrderFromItems([item({ item_id: "meal-double", meal_drink: "drink-zero" })]).kinds).toContain("cola");
  });
  it("builds each burger with the customer's own changes", () => {
    const [classic] = recipesFromItems([item({ item_id: "meal-classic", removals: ["no-onion"], toppings: ["egg"] })]);
    expect(classic).toEqual({ name: "קלאסי", parts: ["patty", "egg", "aioli", "lettuce", "tomato", "pickles"] });
    const [smash] = recipesFromItems([item({ item_id: "smash-moshavnikim", removals: ["add-onion"] })]);
    expect(smash.parts).toEqual(["patty", "patty", "aioli", "lettuce", "onion", "pickles"]);
    expect(recipesFromItems([item({ item_id: "classic", removals: ["dry"] })])[0].parts).toEqual(["patty"]);
    expect(recipesFromItems([item({ item_id: "friends-deal", deal_burgers: [{ removals: ["no-tomato"] }, { removals: [] }] })])).toHaveLength(2);
  });
  it("has menu dishes for players without an order", () => {
    expect(menuRecipes().every((r) => r.name && r.parts.length > 2)).toBe(true);
  });
  it("only uses the tracked, recent order", () => {
    const now = Date.parse("2026-12-24T18:00:00Z");
    const row = (created_at: string): LocalHistoryOrder => ({ id: "a", order_number: 7, created_at, total: 0, payment_method: null, notes: null, confirmed: true, items: [item({ item_id: "classic" })] });
    expect(currentGameOrder([row("2026-12-24T17:50:00Z")], 7, now)?.burgers).toBe(1);
    expect(currentGameOrder([row("2026-12-24T17:50:00Z")], 8, now)).toBeNull();
    expect(currentGameOrder([row("2026-12-23T17:50:00Z")], 7, now)).toBeNull();
    expect(currentGameOrder([], null, now)).toBeNull();
  });
});
