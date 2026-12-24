import { describe, expect, it } from "vitest";
import { buildReceiptHtml, preorderTimeLabel, type ReceiptOrder } from "./kitchenReceipt";
import { buildKitchenBonOps } from "./btReceiptOps";

const baseOrder: ReceiptOrder = {
  order_number: 1,
  bon_queue_number: 7,
  customer_name: "בדיקה",
  customer_phone: "",
  notes: null,
  total: 60,
  created_at: new Date().toISOString(),
  payment_method: "credit",
  order_source: "website",
  dine_in: false,
  order_items: [
    {
      id: "item-1",
      item_name: "קלאסי",
      price: 60,
      quantity: 1,
      toppings: [],
      removals: [],
      with_meal: false,
      meal_side: null,
      meal_drink: null,
      deal_burgers: null,
      deal_drinks: null,
    },
  ],
};

describe("pre-order header on the kitchen bon", () => {
  it("formats the pickup time in Israel time, with the date only when not today", () => {
    const now = new Date("2026-12-24T10:00:00Z");
    expect(preorderTimeLabel("2026-12-24T16:30:00Z", now)).toBe("לשעה 18:30");
    expect(preorderTimeLabel("2026-12-26T16:30:00Z", now)).toBe("לשעה 26/12 18:30");
    expect(preorderTimeLabel(null, now)).toBeNull();
    expect(preorderTimeLabel("not a date", now)).toBeNull();
  });

  it("prints הזמנה מראש first on the Bluetooth bon, before the customer name", () => {
    const ops = buildKitchenBonOps({ ...baseOrder, scheduled_for: new Date(Date.now() + 3600_000).toISOString() });
    const firstText = ops.find((op) => op.kind === "heb") as { text: string; size: number } | undefined;
    expect(firstText?.text).toBe("הזמנה מראש");
    expect(firstText?.size).toBe(54);
    const preIdx = ops.findIndex((op) => op.kind === "heb" && (op as { text: string }).text === "הזמנה מראש");
    const headerIdx = ops.findIndex((op) => op.kind === "header");
    expect(preIdx).toBeLessThan(headerIdx);
  });

  it("leaves a regular order's bon unchanged", async () => {
    expect(JSON.stringify(buildKitchenBonOps(baseOrder))).not.toContain("הזמנה מראש");
    expect(await buildReceiptHtml(baseOrder)).not.toContain("הזמנה מראש");
  });

  it("puts the header at the top of the printed HTML bon", async () => {
    const html = await buildReceiptHtml({ ...baseOrder, scheduled_for: new Date(Date.now() + 3600_000).toISOString() });
    const body = html.slice(html.indexOf("<body>"));
    expect(body.indexOf("הזמנה מראש")).toBeGreaterThan(0);
    expect(body.indexOf("הזמנה מראש")).toBeLessThan(body.indexOf("בדיקה"));
  });
});
