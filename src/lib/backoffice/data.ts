// Data for the back office (/pos/office).
//
// Everything is read from tables the kitchen/admin login can already read:
// orders + order_items (all channels: website, kiosk, ordering station, register),
// and the register's own tables (pos_shifts, pos_transactions, pos_documents,
// pos_z_reports). Nothing here writes.
//
// A sale "counts" like in the daily push summary: not cancelled/unpaid, credit
// only once the payment was confirmed, and never a test customer.
import { supabase } from "@/integrations/supabase/client";
import { MENU_ITEMS_PRICING } from "../../../supabase/functions/_shared/menu-pricing";
import { isTestCustomer, loadTestCustomers } from "@/lib/testCustomers";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as { from: (table: string) => any };

export const VAT_RATE = 18;
const PAGE = 1000;

export type Channel = "website" | "kiosk" | "station" | "register" | "caspit";
export const CHANNEL_LABEL: Record<Channel, string> = { website: "אתר", kiosk: "קיוסק", station: "עמדת הזמנות", register: "קופה", caspit: "קופה (כספית)" };
export const PAYMENT_LABEL: Record<string, string> = { cash: "מזומן", credit: "אשראי", counter: "תשלום בקופה", paybox: "פייבוקס", voucher: "שובר (ביט/פייבוקס)", bit: "ביט", other: "אחר" };
export const CATEGORY_LABEL: Record<string, string> = { burger: "המבורגרים", meal: "ארוחות", side: "תוספות", drink: "שתייה", deal: "דילים", other: "אחר" };

export interface Order {
  id: string;
  order_number: number;
  created_at: string;
  paid_at: string | null;
  status: string;
  order_source: string;
  payment_method: string | null;
  total: number;
  delivery_fee: number | null;
  soldier_donation: number;
  donation_only: boolean;
  customer_name: string;
  customer_phone: string;
  invoice_number: string | null;
  dine_in: boolean | null;
  notes: string | null;
  channel: Channel;
  counted: boolean;
  /** Caspit sale this order was also rung up as (counted once, as the order). */
  caspit?: { id: number; invoice: number | null };
  /** Why an order is left out of the totals, when it is. */
  reason?: string;
}

export interface OrderItem {
  order_id: string;
  item_id: string;
  item_name: string;
  price: number;
  quantity: number;
  with_meal: boolean | null;
  created_at: string;
  category: string;
}

export interface PosTx {
  id: string;
  created_at: string;
  shift_id: string | null;
  kind: string;
  payment_method: string | null;
  status: string | null;
  amount: number | null;
  cash_received: number | null;
  change_given: number | null;
  order_id: string | null;
  order_number: string | null;
  invoice_number: string | null;
  card4: string | null;
  note: string | null;
}

export interface PosShift {
  id: string;
  opened_at: string;
  opened_by_name: string | null;
  opening_cash: number;
  opening_note: string | null;
  closed_at: string | null;
}

export interface PosDoc {
  id: string;
  seq: number;
  doc_type: "tax_invoice_receipt" | "credit_invoice";
  doc_number: number;
  issued_at: string;
  order_id: string | null;
  order_number: string | null;
  refers_to: string | null;
  reason: string | null;
  items: { name: string; qty: number; price: number }[];
  total: number;
  before_vat: number;
  vat_amount: number;
  print_count: number;
}

export interface ZRow {
  id: string;
  z_number: number;
  closed_at: string;
  closed_by_name: string | null;
  counted_cash: number | null;
  report: {
    since?: string | null;
    opening_cash?: number;
    expected_cash?: number;
    counted_cash?: number | null;
    difference?: number | null;
    drawer_opens?: number;
    invoices?: { count: number; total: number; before_vat: number; vat: number; first?: number; last?: number };
    credits?: { count: number; total: number; first?: number; last?: number };
    card_sales?: { count: number; total: number };
  };
}

export interface StaffEntry { id: string; staff_id: string; clock_in: string; clock_out: string | null; name: string }

export interface Dataset {
  from: Date;
  to: Date;
  orders: Order[];
  sales: Order[];
  items: OrderItem[];
  tx: PosTx[];
  shifts: PosShift[];
  docs: PosDoc[];
  z: ZRow[];
}

const CATEGORY_BY_ID = new Map<string, string>(MENU_ITEMS_PRICING.map((m) => [m.id, m.category]));
const UNCOUNTED = new Set(["cancelled", "pending_payment", "payment_failed", "declined"]);

const CATEGORY_BY_NAME = new Map<string, string>(MENU_ITEMS_PRICING.map((m) => [m.name.trim(), m.category]));

const categoryOf = (itemId: string, name: string): string => {
  const c = CATEGORY_BY_ID.get(itemId) ?? CATEGORY_BY_NAME.get(name.trim());
  if (c) return c;
  if (/המבורגר|בורגר|סמאש|קלאסי/.test(name)) return "burger";
  if (/ארוח/.test(name)) return "meal";
  if (/צ'יפס|טבעות|תוספת/.test(name)) return "side";
  if (/קולה|בירה|מים|ספרייט|פחית|שתי/.test(name)) return "drink";
  return "other";
};

/** Reads every row of a range query, 1000 at a time. */
const readAll = async <T>(build: (from: number, to: number) => any): Promise<T[]> => { // eslint-disable-line @typescript-eslint/no-explicit-any
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await build(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < PAGE) return out;
  }
};

/** Optional table: an error (no permission) gives an empty list. */
const readSoft = async <T>(build: (from: number, to: number) => any): Promise<T[]> => readAll<T>(build).catch(() => []); // eslint-disable-line @typescript-eslint/no-explicit-any

export const loadDataset = async (from: Date, to: Date): Promise<Dataset> => {
  await loadTestCustomers();
  const f = from.toISOString();
  const t = to.toISOString();
  // Order items are fetched a few hours wider than the orders so a line written a
  // moment after its order is not lost at the edges; they are matched by order id.
  const itemsFrom = new Date(from.getTime() - 6 * 3600_000).toISOString();
  const itemsTo = new Date(to.getTime() + 6 * 3600_000).toISOString();

  // Orders from a few hours before the range are read only to pair them with
  // Caspit sales at the start of the range (see pairing below).
  const ordersFrom = new Date(from.getTime() - MATCH_AFTER_MS).toISOString();
  const [rawOrders, rawItems, tx, shifts, docs, z, caspit, caspitLast] = await Promise.all([
    readAll<Omit<Order, "channel" | "counted">>((a, b) => db.from("orders")
      .select("id, order_number, created_at, paid_at, status, order_source, payment_method, total, delivery_fee, soldier_donation, donation_only, customer_name, customer_phone, invoice_number, dine_in, notes")
      .gte("created_at", ordersFrom).lt("created_at", t).order("created_at", { ascending: true }).range(a, b)),
    readAll<Omit<OrderItem, "category">>((a, b) => db.from("order_items")
      .select("order_id, item_id, item_name, price, quantity, with_meal, created_at")
      .gte("created_at", itemsFrom).lt("created_at", itemsTo).order("created_at", { ascending: true }).range(a, b)),
    readSoft<PosTx>((a, b) => db.from("pos_transactions")
      .select("id, created_at, shift_id, kind, payment_method, status, amount, cash_received, change_given, order_id, order_number, invoice_number, card4, note")
      .gte("created_at", f).lt("created_at", t).order("created_at", { ascending: true }).range(a, b)),
    readSoft<PosShift>((a, b) => db.from("pos_shifts")
      .select("id, opened_at, opened_by_name, opening_cash, opening_note, closed_at")
      .gte("opened_at", new Date(from.getTime() - 24 * 3600_000).toISOString()).lt("opened_at", t).order("opened_at", { ascending: true }).range(a, b)),
    readSoft<PosDoc>((a, b) => db.from("pos_documents")
      .select("id, seq, doc_type, doc_number, issued_at, order_id, order_number, refers_to, reason, items, total, before_vat, vat_amount, print_count")
      .gte("issued_at", f).lt("issued_at", t).order("seq", { ascending: true }).range(a, b)),
    readSoft<ZRow>((a, b) => db.from("pos_z_reports")
      .select("id, z_number, closed_at, closed_by_name, counted_cash, report")
      .gte("closed_at", f).lt("closed_at", t).order("z_number", { ascending: true }).range(a, b)),
    loadCaspit(new Date(from.getTime() - MATCH_BEFORE_MS), new Date(to.getTime() + MATCH_AFTER_MS)),
    lastCaspitSale(),
  ]);

  const registerOrders = new Set(tx.filter((x) => x.order_id).map((x) => x.order_id!));
  const allOrders: Order[] = rawOrders.map((o) => {
    const channel: Channel = registerOrders.has(o.id) ? "register" : (["website", "kiosk", "station"].includes(o.order_source) ? o.order_source as Channel : "website");
    const counted = !UNCOUNTED.has(o.status)
      && !(o.payment_method === "credit" && !o.paid_at)
      && !isTestCustomer(o.customer_name, o.customer_phone);
    return { ...o, total: Number(o.total), soldier_donation: Number(o.soldier_donation ?? 0), channel, counted };
  });

  // ---- one sale, counted once ----
  // While Caspit was the register, website/kiosk orders paid in cash, PayBox or
  // "at the register" were rung up again on Caspit. Each such order is paired
  // with one Caspit sale of the same amount from 20 minutes before to 4 hours
  // after the order (checked on the real data: ~90% pair up, vs ~10% by chance
  // a day later; credit-card orders do not pair beyond chance, so they are not
  // touched). A pair is counted once, as the order. Such an order with no Caspit
  // sale is left out: the money, if it came in, is in a Caspit sale counted on
  // its own. Every other Caspit sale is counted as "קופה (כספית)".
  const caspitUntil = caspitLast ? new Date(caspitLast).getTime() + 3600_000 : 0;
  const taken = new Set<number>();
  const byAmount = new Map<number, CaspitSale[]>();
  for (const c of caspit) {
    const k = Math.round(c.amount * 100);
    byAmount.set(k, [...(byAmount.get(k) ?? []), c]);
  }
  for (const o of allOrders) {
    const t0 = new Date(o.created_at).getTime();
    if (!o.counted || !PAID_AT_CASPIT.has(o.payment_method ?? "") || t0 >= caspitUntil) continue;
    let best: CaspitSale | null = null;
    let bestGap = Infinity;
    for (const c of byAmount.get(Math.round(o.total * 100)) ?? []) {
      if (taken.has(c.caspit_id)) continue;
      const gap = new Date(c.sold_at).getTime() - t0;
      if (gap < -MATCH_BEFORE_MS || gap > MATCH_AFTER_MS) continue;
      if (Math.abs(gap) < bestGap) { best = c; bestGap = Math.abs(gap); }
    }
    if (best) {
      taken.add(best.caspit_id);
      o.caspit = { id: best.caspit_id, invoice: best.invoice_number };
    } else {
      o.counted = false;
      o.reason = "לא נמצא בכספית - לא נספר";
    }
  }

  const inRange = (iso: string) => { const x = new Date(iso).getTime(); return x >= from.getTime() && x < to.getTime(); };
  const orders = allOrders.filter((o) => inRange(o.created_at));
  const caspitOrders: Order[] = [];
  const caspitItems: OrderItem[] = [];
  for (const c of caspit) {
    if (taken.has(c.caspit_id) || !inRange(c.sold_at)) continue;
    const id = `caspit:${c.caspit_id}`;
    const pay = [...caspitPaymentNet(c).entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0]?.[0];
    caspitOrders.push({
      id, order_number: c.invoice_number ?? 0, created_at: c.sold_at, paid_at: c.sold_at, status: c.amount < 0 ? "credit_invoice" : "completed",
      order_source: "caspit", payment_method: pay === "מזומן" ? "cash" : pay === "אשראי" ? "credit" : pay === "שובר" ? "voucher" : "other",
      total: c.amount, delivery_fee: null, soldier_donation: 0, donation_only: false, customer_name: c.customer_name ?? "", customer_phone: c.customer_phone ?? "",
      invoice_number: c.invoice_number != null ? String(c.invoice_number) : null, dine_in: null, notes: c.remarks, channel: "caspit", counted: true,
      caspit: { id: c.caspit_id, invoice: c.invoice_number },
    });
    for (const i of c.items) {
      if (!i.qty) continue;
      caspitItems.push({ order_id: id, item_id: `caspit:${i.code}`, item_name: i.name, price: round2(i.total / i.qty), quantity: i.qty, with_meal: null, created_at: c.sold_at, category: categoryOf(i.code, i.name) });
    }
  }

  const all = [...orders, ...caspitOrders].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const ids = new Set(orders.map((o) => o.id));
  const items: OrderItem[] = [
    ...rawItems.filter((i) => ids.has(i.order_id)).map((i) => ({ ...i, price: Number(i.price), quantity: Number(i.quantity), category: categoryOf(i.item_id, i.item_name) })),
    ...caspitItems,
  ];

  return { from, to, orders: all, sales: all.filter((o) => o.counted), items, tx, shifts, docs, z };
};

const PAID_AT_CASPIT = new Set(["cash", "paybox", "counter"]);
const MATCH_BEFORE_MS = 20 * 60_000;
const MATCH_AFTER_MS = 4 * 3600_000;

let lastCaspitPromise: Promise<string | null> | null = null;
/** Time of the last sale stored from Caspit (the pairing rule applies only before it). */
const lastCaspitSale = () => {
  lastCaspitPromise ??= db.from("caspit_sales").select("sold_at").order("sold_at", { ascending: false }).limit(1)
    .then(({ data }: { data: { sold_at: string }[] | null }) => data?.[0]?.sold_at ?? null, () => null);
  return lastCaspitPromise;
};

// ---------- aggregations ----------

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const sum = <T>(rows: T[], f: (r: T) => number) => round2(rows.reduce((s, r) => s + (f(r) || 0), 0));
export const beforeVat = (gross: number) => round2(gross / (1 + VAT_RATE / 100));

export const dayKey = (iso: string | Date) => {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const kpis = (sales: Order[], items: OrderItem[]) => {
  const total = sum(sales, (o) => o.total);
  const ids = new Set(sales.map((o) => o.id));
  const qty = items.filter((i) => ids.has(i.order_id)).reduce((s, i) => s + i.quantity, 0);
  // Credit invoices (negative) lower the total but are not transactions of their own.
  const count = sales.filter((o) => o.total >= 0).length;
  return { total, count, avg: count ? round2(total / count) : 0, items: qty, itemsPerOrder: count ? round2(qty / count) : 0 };
};

export const byDay = (sales: Order[], from: Date, to: Date) => {
  const map = new Map<string, { total: number; count: number }>();
  for (let d = new Date(from); d < to; d.setDate(d.getDate() + 1)) map.set(dayKey(d), { total: 0, count: 0 });
  for (const o of sales) {
    const k = dayKey(o.created_at);
    const r = map.get(k) ?? { total: 0, count: 0 };
    r.total = round2(r.total + o.total);
    r.count += 1;
    map.set(k, r);
  }
  return [...map.entries()].map(([day, v]) => ({ day, ...v }));
};

/** 24 buckets of sales by hour of day. */
export const byHour = (sales: Order[]) => {
  const rows = Array.from({ length: 24 }, (_, h) => ({ hour: h, total: 0, count: 0 }));
  for (const o of sales) {
    const h = new Date(o.created_at).getHours();
    rows[h].total = round2(rows[h].total + o.total);
    rows[h].count += 1;
  }
  return rows;
};

/** 7 x 24 grid (Sunday first) of sales totals, for the heat map. */
export const heatGrid = (sales: Order[]) => {
  const grid = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => ({ total: 0, count: 0 })));
  for (const o of sales) {
    const d = new Date(o.created_at);
    const c = grid[d.getDay()][d.getHours()];
    c.total = round2(c.total + o.total);
    c.count += 1;
  }
  return grid;
};

export interface ItemRow { key: string; name: string; category: string; qty: number; revenue: number; orders: number; avgPrice: number; share: number }

export const itemTable = (sales: Order[], items: OrderItem[]): ItemRow[] => {
  const ids = new Set(sales.map((o) => o.id));
  const map = new Map<string, ItemRow & { orderSet: Set<string> }>();
  let total = 0;
  for (const i of items) {
    if (!ids.has(i.order_id)) continue;
    const key = i.item_id || i.item_name;
    const r = map.get(key) ?? { key, name: i.item_name, category: i.category, qty: 0, revenue: 0, orders: 0, avgPrice: 0, share: 0, orderSet: new Set<string>() };
    r.qty += i.quantity;
    r.revenue = round2(r.revenue + i.price * i.quantity);
    r.orderSet.add(i.order_id);
    total += i.price * i.quantity;
    map.set(key, r);
  }
  return [...map.values()]
    .map(({ orderSet, ...r }) => ({ ...r, orders: orderSet.size, avgPrice: r.qty ? round2(r.revenue / r.qty) : 0, share: total ? round2((r.revenue / total) * 100) : 0 }))
    .sort((a, b) => b.revenue - a.revenue);
};

export const categoryTable = (rows: ItemRow[]) => {
  const map = new Map<string, { category: string; qty: number; revenue: number }>();
  for (const r of rows) {
    const c = map.get(r.category) ?? { category: r.category, qty: 0, revenue: 0 };
    c.qty += r.qty;
    c.revenue = round2(c.revenue + r.revenue);
    map.set(r.category, c);
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue);
};

export const groupBy = <T>(rows: T[], key: (r: T) => string) => {
  const map = new Map<string, T[]>();
  for (const r of rows) {
    const k = key(r);
    map.set(k, [...(map.get(k) ?? []), r]);
  }
  return map;
};

export const paymentKey = (o: Order) => (o.payment_method && PAYMENT_LABEL[o.payment_method] ? o.payment_method : "other");

/** Per-day VAT summary (ריכוז עסקאות). */
export const vatByDay = (sales: Order[], docs: PosDoc[]) => {
  const days = groupBy(sales, (o) => dayKey(o.created_at));
  const docDays = groupBy(docs, (d) => dayKey(d.issued_at));
  const keys = [...new Set([...days.keys(), ...docDays.keys()])].sort();
  return keys.map((day) => {
    const rows = days.get(day) ?? [];
    const gross = sum(rows, (o) => o.total);
    const dd = docDays.get(day) ?? [];
    const inv = dd.filter((d) => d.doc_type === "tax_invoice_receipt");
    const cr = dd.filter((d) => d.doc_type === "credit_invoice");
    return {
      day,
      count: rows.length,
      gross,
      net: beforeVat(gross),
      vat: round2(gross - beforeVat(gross)),
      cash: sum(rows.filter((o) => o.payment_method === "cash" || o.payment_method === "counter"), (o) => o.total),
      credit: sum(rows.filter((o) => o.payment_method === "credit"), (o) => o.total),
      invoices: inv.length,
      invoicesTotal: sum(inv, (d) => Number(d.total)),
      credits: cr.length,
      creditsTotal: sum(cr, (d) => Number(d.total)),
    };
  });
};

/** Live X for the shift that is open now (or the last one in the data). */
export const xReport = (shift: PosShift | undefined, tx: PosTx[], docs: PosDoc[]) => {
  if (!shift) return null;
  const since = new Date(shift.opened_at).getTime();
  const until = shift.closed_at ? new Date(shift.closed_at).getTime() : Infinity;
  const inShift = <T extends { created_at?: string; issued_at?: string }>(r: T) => {
    const t = new Date((r.created_at ?? r.issued_at)!).getTime();
    return t >= since && t < until;
  };
  const sales = tx.filter((x) => x.kind === "sale" && x.status !== "failed" && inShift(x));
  const cash = sales.filter((x) => x.payment_method === "cash");
  const credit = sales.filter((x) => x.payment_method === "credit");
  const credits = docs.filter((d) => d.doc_type === "credit_invoice" && inShift(d));
  const cashTotal = sum(cash, (x) => Number(x.amount));
  const refunds = sum(credits, (d) => Number(d.total));
  return {
    shift,
    cashCount: cash.length,
    cashTotal,
    creditCount: credit.length,
    creditTotal: sum(credit, (x) => Number(x.amount)),
    refunds,
    refundCount: credits.length,
    drawerOpens: tx.filter((x) => x.kind === "drawer_open" && inShift(x)).length,
    expectedCash: round2(Number(shift.opening_cash) + cashTotal - refunds),
    failed: tx.filter((x) => x.kind === "sale" && x.status === "failed" && inShift(x)).length,
  };
};

export interface Alert { level: "info" | "warn" | "bad"; title: string; detail: string; at?: string }

/**
 * Control checks (בקרה): things worth a second look. Each one is a plain rule, not
 * an accusation - the owner decides.
 */
export const controlAlerts = (ds: Dataset): Alert[] => {
  const out: Alert[] = [];
  // Drawer opened with no sale or refund next to it.
  const saleTimes = ds.tx.filter((x) => x.kind === "sale").map((x) => new Date(x.created_at).getTime());
  const docTimes = ds.docs.map((d) => new Date(d.issued_at).getTime());
  for (const x of ds.tx.filter((t) => t.kind === "drawer_open")) {
    const t = new Date(x.created_at).getTime();
    const near = [...saleTimes, ...docTimes].some((s) => Math.abs(s - t) < 90_000);
    if (!near) out.push({ level: "warn", title: "פתיחת מגירה בלי מכירה", detail: x.note || "המגירה נפתחה ידנית", at: x.created_at });
  }
  for (const d of ds.docs.filter((x) => x.doc_type === "credit_invoice")) {
    out.push({ level: "warn", title: `חשבונית זיכוי ${d.doc_number}`, detail: `${Number(d.total).toFixed(2)} ₪ · ${d.reason ?? ""}`, at: d.issued_at });
  }
  for (const d of ds.docs.filter((x) => x.doc_type === "tax_invoice_receipt" && x.print_count > 2)) {
    out.push({ level: "info", title: `חשבונית ${d.doc_number} הודפסה ${d.print_count} פעמים`, detail: "הרבה העתקים לאותה חשבונית", at: d.issued_at });
  }
  for (const z of ds.z) {
    const diff = Number(z.report?.difference ?? 0);
    if (Math.abs(diff) >= 1) out.push({ level: Math.abs(diff) >= 50 ? "bad" : "warn", title: `הפרש בקופה ב-Z ${z.z_number}`, detail: `${diff > 0 ? "עודף" : "חוסר"} של ${Math.abs(diff).toFixed(2)} ₪`, at: z.closed_at });
  }
  const failed = ds.tx.filter((x) => x.kind === "sale" && x.status === "failed");
  if (failed.length) out.push({ level: "info", title: `${failed.length} חיובי אשראי שנכשלו`, detail: "כרטיס נדחה, הוצא או בוטל במסוף" });
  const cancelled = ds.orders.filter((o) => o.status === "cancelled" && o.paid_at);
  if (cancelled.length) out.push({ level: "warn", title: `${cancelled.length} הזמנות ששולמו ובוטלו`, detail: "כדאי לוודא שיצא זיכוי לכל אחת" });
  return out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
};

/** Manual-actions control (בקרת פעולות ידניות) per day. */
export const manualByDay = (ds: Dataset) => {
  const days = groupBy(ds.docs, (d) => dayKey(d.issued_at));
  const opens = groupBy(ds.tx.filter((x) => x.kind === "drawer_open"), (x) => dayKey(x.created_at));
  const keys = [...new Set([...days.keys(), ...opens.keys()])].sort();
  return keys.map((day) => {
    const dd = days.get(day) ?? [];
    const lines = dd.filter((d) => d.doc_type === "tax_invoice_receipt").flatMap((d) => d.items);
    const general = lines.filter((l) => !ds.items.some((i) => i.item_name === l.name));
    const cr = dd.filter((d) => d.doc_type === "credit_invoice");
    return {
      day,
      lines: lines.reduce((s, l) => s + Number(l.qty), 0),
      general: general.reduce((s, l) => s + Number(l.qty), 0),
      generalTotal: round2(general.reduce((s, l) => s + Number(l.qty) * Number(l.price), 0)),
      credits: cr.length,
      creditsTotal: sum(cr, (d) => Number(d.total)),
      drawerOpens: (opens.get(day) ?? []).length,
    };
  });
};

export const loadStaffOnShift = async (): Promise<StaffEntry[]> => {
  const since = new Date(Date.now() - 18 * 3600_000).toISOString();
  const { data, error } = await db.from("staff_time_entries").select("id, staff_id, clock_in, clock_out").gte("clock_in", since).order("clock_in");
  if (error || !data?.length) return [];
  const { data: staff } = await db.from("staff_members").select("id, display_name");
  const names = new Map<string, string>((staff ?? []).map((s: { id: string; display_name: string }) => [s.id, s.display_name]));
  return (data as Omit<StaffEntry, "name">[]).map((e) => ({ ...e, name: names.get(e.staff_id) ?? "עובד" }));
};

export const loadCatalog = async () => {
  const { data } = await db.from("menu_availability").select("item_id, item_name, category, available, manually_disabled, archived");
  return (data ?? []) as { item_id: string; item_name: string; category: string; available: boolean; manually_disabled: boolean; archived: boolean }[];
};

// ---------- export ----------

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Saves rows as a CSV that opens in Excel with Hebrew intact. */
export const exportCsv = (name: string, head: string[], rows: unknown[][]) => {
  const text = "﻿" + [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
};

// ---------- Caspit archive (previous register) ----------
//
// Sales made on Caspit before the switch. Stored apart (caspit_sales) and shown
// apart: Caspit already issued these documents under its own numbering, so they
// never enter our invoice series, VAT summary or Z reports.

export const CASPIT_ORIGIN = "https://caspitlight.valu.co.il";

export interface CaspitItem { code: string; name: string; qty: number; price: number; total: number; discount: number | null }
export interface CaspitPayment { method: number; name: string; amount: number }
export interface CaspitSale {
  caspit_id: number;
  invoice_number: number | null;
  invoice_type: number | null;
  doc_type: string | null;
  sold_at: string;
  amount: number;
  vatable_amount: number | null;
  vat_rate: number | null;
  discount: number | null;
  pos_number: string | null;
  cashier_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  order_number: number | null;
  remarks: string | null;
  status: string | null;
  items: CaspitItem[];
  payments: CaspitPayment[];
}

export const loadCaspit = async (from: Date, to: Date): Promise<CaspitSale[]> =>
  readSoft<CaspitSale>((a, b) => db.from("caspit_sales")
    .select("caspit_id, invoice_number, invoice_type, doc_type, sold_at, amount, vatable_amount, vat_rate, discount, pos_number, cashier_name, customer_name, customer_phone, order_number, remarks, status, items, payments")
    .gte("sold_at", from.toISOString()).lt("sold_at", to.toISOString()).order("sold_at", { ascending: true }).range(a, b))
    .then((rows) => rows.map((r) => ({ ...r, amount: Number(r.amount) })));

export const caspitStatus = async () => {
  const [{ count }, first, last] = await Promise.all([
    db.from("caspit_sales").select("caspit_id", { count: "exact", head: true }),
    db.from("caspit_sales").select("sold_at").order("sold_at", { ascending: true }).limit(1),
    db.from("caspit_sales").select("sold_at").order("sold_at", { ascending: false }).limit(1),
  ]);
  return { count: (count as number | null) ?? 0, first: first.data?.[0]?.sold_at as string | undefined, last: last.data?.[0]?.sold_at as string | undefined };
};

/** Change (עודף) is recorded by Caspit as a payment line; it is not money received. */
export const caspitPaymentNet = (s: CaspitSale) => {
  const out = new Map<string, number>();
  for (const p of s.payments) {
    const k = p.method === 0 ? "מזומן" : p.name;
    out.set(k, round2((out.get(k) ?? 0) + (p.method === 0 ? -Math.abs(p.amount) : p.amount)));
  }
  return out;
};

const isCaspitRow = (r: unknown): r is CaspitSale => {
  const o = r as Record<string, unknown>;
  return !!o && Number.isFinite(Number(o.caspit_id)) && typeof o.sold_at === "string" && !Number.isNaN(Date.parse(o.sold_at)) && Number.isFinite(Number(o.amount))
    && Array.isArray(o.items) && Array.isArray(o.payments);
};

/** Sends validated rows to the archive in batches. Returns how many were new. */
export const importCaspit = async (rows: unknown[], onProgress?: (done: number) => void): Promise<{ added: number; skipped: number }> => {
  const good = rows.filter(isCaspitRow);
  let added = 0;
  for (let i = 0; i < good.length; i += 250) {
    const { data, error } = await supabase.rpc("caspit_import" as never, { p_rows: good.slice(i, i + 250) } as never);
    if (error) throw new Error(error.message);
    added += Number(data ?? 0);
    onProgress?.(Math.min(i + 250, good.length));
  }
  return { added, skipped: rows.length - good.length };
};
