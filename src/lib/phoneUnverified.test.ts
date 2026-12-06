import { describe, expect, it } from "vitest";
import { isPhoneUnverified, PHONE_UNVERIFIED_TEXT } from "./phoneUnverified";
import type { ReceiptOrderItem } from "./kitchenReceipt";

const item: ReceiptOrderItem = {
  id: "x", item_name: "סמאש של מושבניקים", price: 50, quantity: 1, toppings: [], removals: [], with_meal: false,
  meal_side: null, meal_drink: null, deal_burgers: null, deal_drinks: null,
};
const base = {
  order_number: 1, bon_queue_number: 1, customer_name: "בדיקה", customer_phone: "0500000000", notes: null, total: 50,
  created_at: new Date().toISOString(), order_source: "website", dine_in: false, order_items: [item],
};

describe("phone unverified flag", () => {
  it("only on unpaid cash / counter orders", () => {
    expect(isPhoneUnverified({ payment_method: "counter", phone_unverified: true })).toBe(true);
    expect(isPhoneUnverified({ payment_method: "cash", phone_unverified: true })).toBe(true);
    expect(isPhoneUnverified({ payment_method: "counter", phone_unverified: true, queue_number: 7 })).toBe(false);
    expect(isPhoneUnverified({ payment_method: "credit", phone_unverified: true })).toBe(false);
    expect(isPhoneUnverified({ payment_method: "counter", phone_unverified: false })).toBe(false);
    expect(isPhoneUnverified({ payment_method: "counter" })).toBe(false);
  });

  it("browser ticket prints the warning only when flagged", async () => {
    const { buildReceiptHtml } = await import("./kitchenReceipt");
    const flagged = await buildReceiptHtml({ ...base, payment_method: "counter", phone_unverified: true } as never);
    const normal = await buildReceiptHtml({ ...base, payment_method: "counter", phone_unverified: false } as never);
    expect(flagged).toContain(PHONE_UNVERIFIED_TEXT);
    expect(normal).not.toContain(PHONE_UNVERIFIED_TEXT);
  });

  it("Bluetooth ticket prints the warning only when flagged", async () => {
    const { buildKitchenBonOps } = await import("./btReceiptOps");
    const text = (o: unknown) => JSON.stringify(buildKitchenBonOps(o as never));
    expect(text({ ...base, payment_method: "counter", phone_unverified: true })).toContain(PHONE_UNVERIFIED_TEXT);
    expect(text({ ...base, payment_method: "cash", phone_unverified: true })).toContain(PHONE_UNVERIFIED_TEXT);
    expect(text({ ...base, payment_method: "counter", phone_unverified: false })).not.toContain(PHONE_UNVERIFIED_TEXT);
  });
});
