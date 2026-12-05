// Regression: a real takeaway order (5.12, names removed) whose ticket said
// 15 regular patties and 8 Zero, and skipped Sprite Zero and Fuze tea.
import { describe, expect, it } from "vitest";
import { computeChefSummary, computeDrinkSummary, computeDonenessSummary, isNumberableDish, type ReceiptOrderItem } from "./kitchenReceipt";

const mk = (r: Partial<ReceiptOrderItem>): ReceiptOrderItem => ({
  id: "x", item_name: "", price: 1, quantity: 1, toppings: [], removals: [], with_meal: false,
  meal_side: null, meal_drink: null, deal_burgers: null, deal_drinks: null, ...r,
});
const smash = (r: Partial<ReceiptOrderItem> = {}) => mk({ item_name: "סמאש של מושבניקים", ...r });
const dbl = (r: Partial<ReceiptOrderItem> = {}) => mk({ item_name: "כפולה", removals: ["doneness-mw"], ...r });
const deal = (name: string, n: number, drinks: string[]) => mk({
  item_name: name,
  deal_burgers: Array.from({ length: n }, () => ({ removals: ["doneness-mw"] })),
  deal_drinks: drinks.map((d) => ({ name: d })),
});

const order = [
  dbl(),
  deal("דיל משפחתי", 5, ["זירו", "זירו", "זירו", "זירו", "קולה"]),
  smash({ with_meal: true, meal_drink: "זירו", meal_side: "צ׳יפס רגיל" }),
  smash(), mk({ item_name: "פחית - זירו" }), smash(), mk({ item_name: "פחית - זירו" }), smash(), smash(),
  mk({ item_name: "פיוז טי" }),
  dbl(),
  dbl({ with_meal: true, meal_drink: "סודה (בקבוק)", meal_side: "צ׳יפס רגיל" }),
  deal("דיל חברים", 3, ["קולה", "קולה", "קולה"]),
  smash({ with_meal: true, meal_drink: "ספרייט זירו", meal_side: "צ׳יפס רגיל" }),
  mk({ item_name: "רטבים", toppings: ["קטשופ × 21"] }),
];

describe("kitchen summary", () => {
  it("counts patties right (Fuze tea is not a burger)", () => {
    const c = computeChefSummary(order);
    expect(c.regularPatties).toBe(14);
    expect(c.smashPatties).toBe(6);
  });
  it("counts drinks right (Sprite Zero is not Zero, Fuze tea counted)", () => {
    const d = Object.fromEntries(computeDrinkSummary(order).drinks);
    expect(d).toEqual({ "זירו": 7, "קולה": 4, "ספרייט זירו": 1, "סודה": 1, "פיוז טי": 1 });
  });
  it("drinks and non-food lines never count as burgers", () => {
    for (const n of ["פיוז טי", "בירת שפירא", "בירה מכבי 7.9%", "סודה (בקבוק)", "בדיקת מסוף"]) {
      const c = computeChefSummary([mk({ item_name: n })]);
      expect(c.regularPatties + c.regularBuns).toBe(0);
      expect(isNumberableDish(n)).toBe(false);
    }
  });
  it("register lines 'ארוחת כפולה · וופל צ׳יפס, קולה · MW' count as the meal", () => {
    const line = mk({ item_name: "ארוחת כפולה · וופל צ׳יפס, קולה · MW", meal_side: "וופל צ׳יפס", meal_drink: "קולה", removals: ["doneness-mw"] });
    const c = computeChefSummary([line]);
    expect(c.regularPatties).toBe(2);
    expect(c.regularBuns).toBe(1);
    expect(c.sweetPotatoFries).toBe(1);
    expect(Object.fromEntries(computeDrinkSummary([line]).drinks)).toEqual({ "קולה": 1 });
    expect(isNumberableDish(line.item_name)).toBe(true);
    expect(computeDonenessSummary([line]).get("MW")).toBe(2);
  });
});

describe("browser ticket", () => {
  it("deal burgers show doneness, not 'doneness-mw'; cans only in the summary", async () => {
    const { buildReceiptHtml } = await import("./kitchenReceipt");
    const html = await buildReceiptHtml({
      order_number: 1, bon_queue_number: 1, customer_name: "בדיקה", customer_phone: "", notes: null, total: 1,
      created_at: new Date().toISOString(), payment_method: "credit", order_source: "website", dine_in: false,
      order_items: order,
    });
    expect(html).not.toContain("doneness-");
    expect(html).not.toContain("פחית - זירו");
    expect(html).toContain("סיכום שתייה");
  });
});
