// Loads what the kitchen needs to print a paid credit order's invoice straight
// from the database (staff can read orders and order_items). The document
// itself was issued by Z-Credit with the charge; we only print its number.
// Mirrors supabase/functions/_shared/invoice.ts buildInvoiceItems.

import { supabase } from "@/integrations/supabase/client";
import type { InvoicePrintData } from "./btReceiptOps";

const TAX_RATE = 18;
const GENERAL = "פריט כללי";
const r2 = (n: number) => Math.round(n * 100) / 100;

type Row = { item_name: string | null; price: number | string; quantity: number | string };

export function buildInvoiceLines(
  rows: Row[],
  order: { total: number | string; soldier_donation?: number | string | null; donation_only?: boolean | null },
): InvoicePrintData["items"] {
  const total = Number(order.total);
  if (order.donation_only) return [{ name: GENERAL, qty: 1, price: total }];
  const items = rows
    .filter((r) => Number(r.price) > 0)
    .map((r) => ({
      name: String(r.item_name ?? "פריט").slice(0, 100),
      qty: Number(r.quantity) || 1,
      price: Number(r.price),
    }));
  const donation = r2(Math.max(0, Number(order.soldier_donation) || 0));
  if (donation > 0) items.push({ name: GENERAL, qty: 1, price: donation });
  const linesSum = items.reduce((s, i) => s + i.price * i.qty, 0);
  const diff = r2(total - linesSum);
  if (items.length === 0) items.push({ name: "רכישה בהבקתה", qty: 1, price: total });
  else if (Math.abs(diff) >= 0.01) items.push({ name: diff > 0 ? "תוספות" : "הנחה", qty: 1, price: diff });
  return items;
}

/** Invoice data from the database, or null when the order has no stored number yet. */
export async function loadInvoiceFromDb(orderId: string): Promise<InvoicePrintData | null> {
  const { data: order, error } = await supabase
    .from("orders")
    .select("total, payment_method, paid_at, created_at, customer_name, customer_phone, invoice_number, invoice_issued_at, soldier_donation, donation_only")
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order || !order.invoice_number) return null;
  if (order.payment_method !== "credit" || !order.paid_at) return null;
  const { data: rows } = await supabase
    .from("order_items")
    .select("item_name, price, quantity")
    .eq("order_id", orderId);
  return {
    invoiceNumber: String(order.invoice_number),
    issuedAt: order.invoice_issued_at ?? order.paid_at ?? order.created_at,
    customerName: order.customer_name || "לקוח",
    customerPhone: order.customer_phone ?? "",
    total: Number(order.total),
    taxRate: TAX_RATE,
    items: buildInvoiceLines((rows ?? []) as Row[], order),
  };
}

/** Short Hebrew reason for a failed issue-invoice call, read from the response. */
export async function describeInvoiceCallError(error: unknown): Promise<string> {
  const ctx = (error as { context?: unknown })?.context;
  if (ctx instanceof Response) {
    let code = "";
    try { code = String((await ctx.clone().json())?.error ?? ""); } catch { /* not json */ }
    if (ctx.status === 401) return "שגיאה בהפקת החשבונית: אין הרשאה, צריך להתחבר מחדש למסך המטבח";
    if (ctx.status === 403) return "שגיאה בהפקת החשבונית: למשתמש הזה אין הרשאת מטבח";
    if (code === "no_invoice_for_order") return "לא נמצא מספר חשבונית להזמנה הזו. אפשר להפיק העתק מהאתר של Z-Credit";
    return `שגיאה בהפקת החשבונית (קוד ${ctx.status}${code ? ` ${code}` : ""})`;
  }
  return "שגיאה בהפקת החשבונית: אין חיבור לשרת";
}
