import { afterEach, describe, expect, it } from "vitest";
import { setStripsMeat } from "./stripsMeat";
import {
  buildReceiptHtml,
  buildRoundChefSummaryHtml,
  buildRoundSummaryHtml,
  computeChefSummary,
  type ReceiptOrder,
  type ReceiptOrderItem,
  type RoundOrder,
} from "./kitchenReceipt";
import { buildKitchenBonOps, buildRoundChefOps } from "./btReceiptOps";

const storedItem: ReceiptOrderItem = {
  id: "item-1",
  item_name: "אבישי שחוט לי פרה",
  price: 60,
  quantity: 1,
  toppings: ["רצועות רוסטביף"],
  removals: [],
  with_meal: false,
  meal_side: null,
  meal_drink: null,
  deal_burgers: null,
  deal_drinks: null,
};

const receiptOrder: ReceiptOrder = {
  order_number: 1,
  bon_queue_number: 1,
  customer_name: "בדיקה",
  customer_phone: "",
  notes: null,
  total: 60,
  created_at: new Date().toISOString(),
  payment_method: "credit",
  order_source: "website",
  dine_in: false,
  order_items: [storedItem],
};

const roundOrder: RoundOrder = {
  order_number: 1,
  bon_queue_number: 1,
  customer_name: "בדיקה",
  created_at: receiptOrder.created_at,
  status: "preparing",
  order_items: [storedItem],
};

afterEach(() => setStripsMeat("roastbeef"));

describe("strips wording on stored orders and receipts", () => {
  it("shows רצועות אנטריקוט at display and print time without changing counts", async () => {
    const before = computeChefSummary([storedItem]);
    setStripsMeat("entrecote");
    const after = computeChefSummary([storedItem]);

    expect(after.roastbeef).toBe(before.roastbeef);
    expect(after.roastbeef).toBe(2);
    expect(storedItem.toppings).toEqual(["רצועות רוסטביף"]);

    const html = await buildReceiptHtml(receiptOrder);
    expect(html).toContain("+ רצועות אנטריקוט");
    expect(html).not.toContain("רוסטביף");
    expect(buildRoundSummaryHtml([roundOrder])).toContain("רצועות אנטריקוט");
    expect(buildRoundChefSummaryHtml([roundOrder])).toContain("רצועות אנטריקוט");

    const kitchenOps = JSON.stringify(buildKitchenBonOps(receiptOrder));
    expect(kitchenOps).toContain("+ רצועות אנטריקוט");
    expect(kitchenOps).not.toContain("רוסטביף");
    expect(JSON.stringify(buildRoundChefOps([roundOrder]))).toContain("רצועות אנטריקוט: 2");
  });

  it("restores roastbeef wording when the switch is off", async () => {
    setStripsMeat("roastbeef");

    const html = await buildReceiptHtml(receiptOrder);
    expect(html).toContain("+ רצועות רוסטביף");
    expect(html).not.toContain("אנטריקוט");
    expect(JSON.stringify(buildKitchenBonOps(receiptOrder))).toContain("+ רצועות רוסטביף");
    expect(JSON.stringify(buildRoundChefOps([roundOrder]))).toContain("רוסטביף: 2");
    expect(computeChefSummary([storedItem]).roastbeef).toBe(2);
  });
});
