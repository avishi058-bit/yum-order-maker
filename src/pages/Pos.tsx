// Counter register (קופה) for the Sunmi T2 Mini.
//
// - Opening declaration: cash in the drawer when the till opens (pos_shifts).
// - Sale: menu grid -> cart -> cash or credit.
//   * Credit: same flow as the kiosk - create-order (pending_payment) then
//     pinpad-charge, which pushes the charge to the Z-Credit PinPad and issues
//     the tax invoice. The invoice is printed on the register printer.
//   * Cash: create-order + mark_order_paid, the drawer opens, a cash slip prints.
// - Every sale and every drawer opening is kept in pos_transactions (history).
// Orders are sent as "station" orders, so the kitchen sees them like the
// ordering station's orders (needs "עמדת הזמנות" open in the kitchen menu).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { menuItems, drinkSubOptions, mealSideOptions, mealDrinkOptions, orderedName, donenessOptions, DEFAULT_DONENESS, type MenuItem } from "@/data/menu";
import { isRegisterDevice, openCashDrawer, printReceipt, registerDeviceName, type ReceiptLine } from "@/lib/posDevice";
import { CashTray, countsSummary, countsTotal, type Counts } from "@/components/pos/CashMoney";
import { downloadBackup, openDocumentsReport } from "@/lib/posExport";
import { BarChart3, Download, FileText, RotateCw, Banknote, CreditCard, History, Inbox, Minus, Plus, Printer, ShoppingCart, Trash2, X } from "lucide-react";

// The POS tables are not in the generated Supabase types (never edited by hand),
// so they are reached through this loosely typed handle.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabase as unknown as { from: (table: string) => any };

const BUSINESS = {
  name: "הבקתה",
  address: "דרך ערבי נחל 21, תושיה (כפר מימון)",
  dealer: "עוסק מורשה 213877103",
};

type Category = "burger" | "meal" | "side" | "drink";
const CATEGORIES: { id: Category; label: string }[] = [
  { id: "burger", label: "המבורגרים" },
  { id: "meal", label: "ארוחות" },
  { id: "side", label: "תוספות" },
  { id: "drink", label: "שתייה" },
];

interface Shift {
  id: string;
  opened_at: string;
  opened_by_name: string | null;
  opening_cash: number;
}

interface CartLine {
  key: string;
  item: MenuItem;
  name: string;
  unitPrice: number;
  quantity: number;
  doneness?: string;
  mealSideId?: string;
  mealDrinkId?: string;
  /** "פריט כללי": typed price, cash only, not sent to the kitchen. */
  general?: boolean;
}

interface PosTx {
  id: string;
  created_at: string;
  kind: "sale" | "drawer_open";
  payment_method: "cash" | "credit" | null;
  status: "ok" | "failed";
  amount: number;
  cash_received: number | null;
  change_given: number | null;
  order_number: string | null;
  invoice_number: string | null;
  approval_number: string | null;
  card4: string | null;
  items: { name: string; qty: number; price: number }[] | null;
  note: string | null;
}

interface PosDoc {
  id: string;
  doc_type: "tax_invoice_receipt" | "credit_invoice";
  doc_number: number;
  issued_at: string;
  order_id: string | null;
  order_number: string | null;
  refers_to: string | null;
  reason: string | null;
  business: { name: string; dealer_id: string; address: string };
  customer_name: string | null;
  items: { name: string; qty: number; price: number }[];
  vat_rate: number;
  total: number;
  before_vat: number;
  vat_amount: number;
  cash_received: number | null;
  change_given: number | null;
  print_count: number;
}

interface ZReport {
  z_number: number;
  closed_at: string;
  closed_by_name: string | null;
  counted_cash: number | null;
  report: {
    since: string | null;
    invoices: { count: number; first: number | null; last: number | null; total: number; before_vat: number; vat: number };
    credits: { count: number; first: number | null; last: number | null; total: number };
    card_sales: { count: number; total: number };
    drawer_opens: number;
    opening_cash: number;
    expected_cash: number;
    counted_cash: number | null;
    difference: number | null;
  };
}

const DOC_TITLE: Record<PosDoc["doc_type"], string> = { tax_invoice_receipt: "חשבונית מס קבלה", credit_invoice: "חשבונית זיכוי" };

const money = (n: number) => `₪${(Math.round(n * 100) / 100).toLocaleString("he-IL", { maximumFractionDigits: 2 })}`;
const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d.toISOString(); };
const isBurgerLike = (m: MenuItem) => m.category === "burger" || m.category === "meal";
const fnErrorMessage = async (error: unknown, fallback: string) => {
  try {
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      const body = await ctx.json();
      if (body?.error) return String(body.error);
    }
  } catch { /* ignore */ }
  return fallback;
};

const Pos = () => {
  const [shift, setShift] = useState<Shift | null>(null);
  const [loadingShift, setLoadingShift] = useState(true);
  const [view, setView] = useState<"sale" | "history" | "docs">("sale");
  const [docs, setDocs] = useState<PosDoc[]>([]);
  const [crediting, setCrediting] = useState<PosDoc | null>(null);
  const [closingDay, setClosingDay] = useState(false);
  const [generalOpen, setGeneralOpen] = useState(false);
  const [category, setCategory] = useState<Category>("burger");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [picking, setPicking] = useState<MenuItem | null>(null);
  const [paying, setPaying] = useState<null | "cash" | "credit">(null);
  const [busy, setBusy] = useState(false);
  const [history, setHistory] = useState<PosTx[]>([]);
  const device = isRegisterDevice();

  const loadShift = useCallback(async () => {
    setLoadingShift(true);
    const { data, error } = await db.from("pos_shifts")
      .select("id, opened_at, opened_by_name, opening_cash")
      .gte("opened_at", startOfToday())
      .is("closed_at", null)
      .order("opened_at", { ascending: false })
      .limit(1);
    if (error) toast.error("לא הצלחנו לטעון את מצב הקופה");
    setShift((data?.[0] as Shift) ?? null);
    setLoadingShift(false);
  }, []);

  const loadHistory = useCallback(async () => {
    const { data, error } = await db.from("pos_transactions")
      .select("id, created_at, kind, payment_method, status, amount, cash_received, change_given, order_id, order_number, invoice_number, approval_number, card4, items, note")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) { toast.error("לא הצלחנו לטעון את ההיסטוריה"); return; }
    setHistory((data ?? []) as PosTx[]);
  }, []);

  useEffect(() => { void loadShift(); }, [loadShift]);
  const loadDocs = useCallback(async () => {
    const { data, error } = await db.from("pos_documents")
      .select("id, doc_type, doc_number, issued_at, order_id, order_number, refers_to, reason, business, customer_name, items, vat_rate, total, before_vat, vat_amount, cash_received, change_given, print_count")
      .order("seq", { ascending: false })
      .limit(300);
    if (error) { toast.error("לא הצלחנו לטעון את המסמכים"); return; }
    setDocs((data ?? []) as PosDoc[]);
  }, []);

  useEffect(() => { if (view === "history") void loadHistory(); if (view === "docs") void loadDocs(); }, [view, loadHistory, loadDocs]);

  const total = useMemo(() => cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0), [cart]);
  const count = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  const logTx = async (row: Record<string, unknown>) => {
    const { error } = await db.from("pos_transactions").insert({ shift_id: shift?.id ?? null, ...row });
    if (error) console.error("[POS] transaction log failed", error);
  };

  const addLine = (line: Omit<CartLine, "key" | "quantity">) => {
    const key = [line.item.id, line.name, line.unitPrice, line.doneness, line.mealSideId, line.mealDrinkId].join("|");
    setCart((c) => {
      const found = c.find((l) => l.key === key);
      if (found) return c.map((l) => (l.key === key ? { ...l, quantity: l.quantity + 1 } : l));
      return [...c, { ...line, key, quantity: 1 }];
    });
  };

  const tapItem = (m: MenuItem) => {
    if (isBurgerLike(m) || drinkSubOptions[m.id]) setPicking(m);
    else addLine({ item: m, name: m.name, unitPrice: m.price });
  };

  const changeQty = (key: string, d: number) =>
    setCart((c) => c.flatMap((l) => (l.key !== key ? [l] : l.quantity + d <= 0 ? [] : [{ ...l, quantity: l.quantity + d }])));

  const receiptItems = (lines: CartLine[]) => lines.map((l) => ({ name: l.name, qty: l.quantity, price: l.unitPrice }));

  // A declined/cancelled card leaves its order waiting for payment; the next try
  // charges the SAME order instead of creating a new one (no new order, no 10-second block).
  const pendingCredit = useRef<{ key: string; orderId: string; orderNumber: number | string; total: number } | null>(null);
  const cartKey = () => JSON.stringify([customerName.trim(), cart.map((l) => [l.key, l.quantity])]);

  /** The order server blocks a second order from the same connection within 10 seconds
   *  (the kiosk shares this connection), so wait it out once and try again. */
  const createOrderSafe = async (paymentMethod: "cash" | "credit") => {
    try {
      return await createOrder(paymentMethod);
    } catch (e) {
      if (!/הזמנה זהה כרגע/.test((e as Error).message)) throw e;
      toast.message("הזמנה נשלחה ממש עכשיו מהקופה או מהקיוסק - ממתין 10 שניות ושולח שוב…");
      await new Promise((r) => setTimeout(r, 10500));
      return await createOrder(paymentMethod);
    }
  };

  const createOrder = async (paymentMethod: "cash" | "credit") => {
    const { data, error } = await supabase.functions.invoke("create-order", {
      body: {
        customerName: customerName.trim() || "קופה",
        customerPhone: "",
        notes: null,
        paymentMethod,
        orderSource: "station",
        dineIn: null,
        status: paymentMethod === "credit" ? "pending_payment" : "new",
        termsAcceptedAt: new Date().toISOString(),
        allowDuplicate: true,
        items: cart.filter((l) => !l.general).map((l) => ({
          itemId: l.item.id,
          nameOverride: orderedName(l.name),
          quantity: l.quantity,
          toppings: [],
          removals: l.doneness ? [l.doneness] : [],
          removalNames: l.doneness ? [l.doneness] : [],
          withMeal: false,
          mealSideId: l.mealSideId ?? null,
          mealDrinkId: l.mealDrinkId ?? null,
          dealBurgers: null,
          dealDrinks: null,
        })),
      },
    });
    if (error || !data?.orderId) throw new Error(await fnErrorMessage(error, data?.error || "יצירת ההזמנה נכשלה"));
    return data as { orderId: string; orderNumber: number | string; total: number };
  };

  const header = (): ReceiptLine[] => [
    { kind: "title", text: BUSINESS.name },
    { kind: "text", text: BUSINESS.address, align: "center", size: 22 },
    { kind: "text", text: BUSINESS.dealer, align: "center", size: 22 },
    { kind: "divider" },
  ];
  const itemLines = (items: { name: string; qty: number; price: number }[]): ReceiptLine[] =>
    items.map((it) => ({ kind: "row", right: it.qty > 1 ? `${it.qty} x ${it.name}` : it.name, left: (it.qty * it.price).toFixed(2) }));
  const when = (iso?: string | null) => new Date(iso ?? Date.now()).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const printCreditInvoice = (p: { invoiceNumber: string | null; orderNumber: string | number | null; total: number; items: { name: string; qty: number; price: number }[]; card4?: string | null; approval?: string | null; at?: string; copy?: boolean }) => {
    const vatRate = 18;
    const before = p.total / (1 + vatRate / 100);
    return printReceipt([
      ...header(),
      { kind: "text", text: p.copy ? "חשבונית מס קבלה - העתק" : "חשבונית מס קבלה", bold: true, size: 34, align: "center" },
      ...(p.invoiceNumber ? [{ kind: "text", text: `מסמך ${p.invoiceNumber}`, bold: true, align: "center" } as ReceiptLine] : []),
      { kind: "text", text: when(p.at), align: "center", size: 22 },
      ...(p.orderNumber != null ? [{ kind: "text", text: `הזמנה ${p.orderNumber}`, align: "center", size: 22 } as ReceiptLine] : []),
      { kind: "divider" },
      ...itemLines(p.items),
      { kind: "divider" },
      { kind: "row", right: `סה"כ לפני מע"מ`, left: before.toFixed(2) },
      { kind: "row", right: `מע"מ ${vatRate}%`, left: (p.total - before).toFixed(2) },
      { kind: "row", right: `סה"כ לתשלום`, left: p.total.toFixed(2), bold: true },
      { kind: "text", text: `שולם באשראי${p.card4 ? ` - כרטיס ${p.card4}` : ""}${p.approval ? ` - אישור ${p.approval}` : ""}`, align: "center", size: 22 },
      { kind: "space", px: 10 },
      { kind: "text", text: "תודה ולהתראות!", align: "center" },
    ]);
  };

  const printCashSlip = (p: { orderNumber: string | number | null; total: number; received: number; change: number; items: { name: string; qty: number; price: number }[]; at?: string; copy?: boolean }) =>
    printReceipt([
      ...header(),
      { kind: "text", text: p.copy ? "אישור תשלום במזומן - העתק" : "אישור תשלום במזומן", bold: true, size: 32, align: "center" },
      { kind: "text", text: when(p.at), align: "center", size: 22 },
      ...(p.orderNumber != null ? [{ kind: "text", text: `הזמנה ${p.orderNumber}`, align: "center", size: 22 } as ReceiptLine] : []),
      { kind: "divider" },
      ...itemLines(p.items),
      { kind: "divider" },
      { kind: "row", right: `סה"כ`, left: p.total.toFixed(2), bold: true },
      { kind: "row", right: "התקבל", left: p.received.toFixed(2) },
      { kind: "row", right: "עודף", left: p.change.toFixed(2) },
      { kind: "space", px: 10 },
      { kind: "text", text: "תודה ולהתראות!", align: "center" },
    ]);

  const docLines = (d: PosDoc, original: boolean, credited?: PosDoc): ReceiptLine[] => {
    const lines: ReceiptLine[] = [
      { kind: "title", text: d.business.name },
      { kind: "text", text: d.business.address, align: "center", size: 22 },
      { kind: "text", text: `עוסק מורשה ${d.business.dealer_id}`, align: "center", size: 22 },
      { kind: "divider" },
      { kind: "text", text: `${DOC_TITLE[d.doc_type]} מס' ${d.doc_number}`, bold: true, size: 34, align: "center" },
      { kind: "text", text: original ? "מקור" : "העתק נאמן למקור", bold: true, size: 30, align: "center" },
      { kind: "text", text: when(d.issued_at), align: "center", size: 22 },
    ];
    if (d.order_number) lines.push({ kind: "text", text: `הזמנה ${d.order_number}`, align: "center", size: 22 });
    if (d.customer_name) lines.push({ kind: "text", text: `לכבוד: ${d.customer_name}`, size: 24 });
    if (d.doc_type === "credit_invoice") {
      if (credited) lines.push({ kind: "text", text: `זיכוי לחשבונית מס קבלה מס' ${credited.doc_number}`, bold: true, size: 24 });
      if (d.reason) lines.push({ kind: "text", text: `סיבה: ${d.reason}`, size: 22 });
    }
    lines.push({ kind: "divider" }, ...itemLines(d.items), { kind: "divider" },
      { kind: "row", right: `סה"כ לפני מע"מ`, left: Number(d.before_vat).toFixed(2) },
      { kind: "row", right: `מע"מ ${Number(d.vat_rate)}%`, left: Number(d.vat_amount).toFixed(2) },
      { kind: "row", right: d.doc_type === "credit_invoice" ? `סה"כ זיכוי` : `סה"כ לתשלום`, left: Number(d.total).toFixed(2), bold: true });
    if (d.doc_type === "tax_invoice_receipt") {
      lines.push({ kind: "row", right: "שולם במזומן", left: Number(d.cash_received ?? d.total).toFixed(2) });
      if (Number(d.change_given) > 0) lines.push({ kind: "row", right: "עודף", left: Number(d.change_given).toFixed(2) });
    } else {
      lines.push({ kind: "row", right: "הוחזר במזומן", left: Number(d.total).toFixed(2) });
    }
    lines.push({ kind: "space", px: 10 }, { kind: "text", text: "תודה ולהתראות!", align: "center" });
    return lines;
  };

  /** Prints a document: the first print is the original, every later one a true copy. */
  const printDoc = async (d: PosDoc, credited?: PosDoc) => {
    if (!device) { toast.error("הדפסה עובדת רק במכשיר הקופה"); return false; }
    const { data: before, error } = await supabase.rpc("pos_mark_printed" as never, { p_document_id: d.id } as never);
    if (error) { toast.error("לא הצלחנו לרשום את ההדפסה"); return false; }
    const ok = printReceipt(docLines(d, Number(before) === 0, credited));
    if (!ok) toast.error("ההדפסה נכשלה - אפשר להדפיס העתק מ'מסמכים'");
    return ok;
  };

  const issueCredit = async (orig: PosDoc, reason: string) => {
    const { data, error } = await supabase.rpc("pos_issue_credit_invoice" as never, { p_document_id: orig.id, p_reason: reason } as never);
    if (error || !data) { toast.error((error as { message?: string } | null)?.message || "הפקת חשבונית הזיכוי נכשלה"); return; }
    const credit = data as unknown as PosDoc;
    openCashDrawer();
    await logTx({ kind: "drawer_open", note: `זיכוי ${credit.doc_number} לחשבונית ${orig.doc_number}` });
    await printDoc(credit, orig);
    toast.success(`חשבונית זיכוי ${credit.doc_number} הופקה - להחזיר ${money(Number(credit.total))}`);
    setCrediting(null);
    void loadDocs();
  };

  const printZ = (z: ZReport) => {
    const r = z.report;
    return printReceipt([
      ...header(),
      { kind: "text", text: `דוח Z מס' ${z.z_number}`, bold: true, size: 34, align: "center" },
      { kind: "text", text: when(z.closed_at), align: "center", size: 22 },
      ...(r.since ? [{ kind: "text", text: `מאז ${when(r.since)}`, align: "center", size: 22 } as ReceiptLine] : []),
      { kind: "divider" },
      { kind: "row", right: `חשבוניות מס קבלה (${r.invoices.count})`, left: Number(r.invoices.total).toFixed(2), bold: true },
      ...(r.invoices.count ? [{ kind: "text", text: `מס' ${r.invoices.first} עד ${r.invoices.last}`, size: 22 } as ReceiptLine] : []),
      { kind: "row", right: `לפני מע"מ`, left: Number(r.invoices.before_vat).toFixed(2) },
      { kind: "row", right: `מע"מ`, left: Number(r.invoices.vat).toFixed(2) },
      { kind: "row", right: `חשבוניות זיכוי (${r.credits.count})`, left: (-Number(r.credits.total)).toFixed(2) },
      ...(r.credits.count ? [{ kind: "text", text: `מס' ${r.credits.first} עד ${r.credits.last}`, size: 22 } as ReceiptLine] : []),
      { kind: "row", right: `אשראי Z-Credit (${r.card_sales.count})`, left: Number(r.card_sales.total).toFixed(2) },
      { kind: "divider" },
      { kind: "row", right: "מזומן בפתיחה", left: Number(r.opening_cash).toFixed(2) },
      { kind: "row", right: "מזומן צפוי במגירה", left: Number(r.expected_cash).toFixed(2), bold: true },
      ...(r.counted_cash != null ? [
        { kind: "row", right: "נספר בפועל", left: Number(r.counted_cash).toFixed(2) } as ReceiptLine,
        { kind: "row", right: "הפרש", left: Number(r.difference ?? 0).toFixed(2), bold: true } as ReceiptLine,
      ] : []),
      { kind: "row", right: "פתיחות מגירה", left: String(r.drawer_opens) },
      ...(z.closed_by_name ? [{ kind: "text", text: `נסגר ע"י ${z.closed_by_name}`, size: 22 } as ReceiptLine] : []),
    ]);
  };

  const closeDay = async (counted: number, name: string) => {
    const { data, error } = await supabase.rpc("pos_close_day" as never, { p_counted_cash: counted, p_closed_by_name: name, p_note: null } as never);
    if (error || !data) { toast.error((error as { message?: string } | null)?.message || "סגירת היום נכשלה"); return; }
    const z = data as unknown as ZReport;
    if (device) printZ(z);
    toast.success(`דוח Z מס' ${z.z_number} הופק`);
    setClosingDay(false);
    setShift(null);
  };

  const finishSale = () => {
    setCart([]);
    setCustomerName("");
    setPaying(null);
  };

  const payCash = async (received: number) => {
    if (busy || cart.length === 0) return;
    setBusy(true);
    const items = receiptItems(cart);
    try {
      const general = cart.filter((l) => l.general);
      const generalTotal = general.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
      let order: { orderId: string | null; orderNumber: number | string | null; total: number } = { orderId: null, orderNumber: null, total: 0 };
      if (cart.some((l) => !l.general)) {
        order = await createOrderSafe("cash");
        const { error: paidErr } = await supabase.rpc("mark_order_paid", { p_order_id: order.orderId! });
        if (paidErr) throw new Error("ההזמנה נוצרה אך סימון התשלום נכשל - סמנו 'שולם' במטבח");
      }
      const orderTotal = Math.round(((order.orderId ? Number(order.total) : 0) + generalTotal) * 100) / 100 || total;
      const change = Math.max(0, Math.round((received - orderTotal) * 100) / 100);
      openCashDrawer();
      const { data: docData, error: docErr } = await supabase.rpc("pos_issue_cash_invoice" as never, { p_order_id: order.orderId, p_extra_items: general.map((l) => ({ name: l.name, qty: l.quantity, price: l.unitPrice })), p_cash_received: received, p_shift_id: shift?.id ?? null } as never);
      const doc = docErr ? null : (docData as unknown as PosDoc);
      await logTx({ kind: "sale", payment_method: "cash", amount: orderTotal, cash_received: received, change_given: change, order_id: order.orderId, order_number: order.orderNumber != null ? String(order.orderNumber) : null, invoice_number: doc ? String(doc.doc_number) : null, items });
      await logTx({ kind: "drawer_open", note: `מכירה במזומן ${order.orderNumber ?? ""}`.trim() });
      if (doc) { if (device) await printDoc(doc); }
      else toast.error("התשלום נרשם, אבל החשבונית לא הופקה - נסו שוב מ'מסמכים'");
      toast.success(change > 0 ? `שולם במזומן - עודף ${money(change)}` : "שולם במזומן ✅");
      finishSale();
    } catch (e) {
      toast.error((e as Error).message || "המכירה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  const hasGeneral = cart.some((l) => l.general);
  const payCredit = async () => {
    if (busy || cart.length === 0) return;
    if (hasGeneral) { toast.error("פריט כללי אפשר לשלם רק במזומן"); return; }
    setBusy(true);
    const items = receiptItems(cart);
    supabase.functions.invoke("pinpad-charge", { body: { warmup: true } }).catch(() => {});
    try {
      const key = cartKey();
      let order = pendingCredit.current?.key === key ? pendingCredit.current : null;
      if (!order) {
        const created = await createOrderSafe("credit");
        order = { key, orderId: created.orderId, orderNumber: created.orderNumber, total: Number(created.total) || total };
        pendingCredit.current = order;
      }
      const { data: pin, error: pinErr } = await supabase.functions.invoke("pinpad-charge", {
        body: { orderId: order.orderId, invoiceName: (customerName.trim() || "").slice(0, 100) || undefined },
      });
      if (pinErr || !pin?.success) {
        const raw = pin?.message || (pinErr ? await fnErrorMessage(pinErr, "שגיאה בתקשורת עם המסוף") : "העסקה לא אושרה במסוף");
        // Outcome unknown / order already taken: never retry this order - the next try starts a new one.
        if (/charge_in_progress|order_not_payable|order_not_found/.test(raw) || pin?.charged) pendingCredit.current = null;
        const msg = raw === "charge_in_progress" ? "החיוב הקודם עדיין בטיפול במסוף - בדקו במסוף לפני שמנסים שוב"
          : raw === "order_not_payable" ? "ההזמנה הזאת כבר לא ממתינה לתשלום - נסו שוב" : raw;
        await logTx({ kind: "sale", payment_method: "credit", status: "failed", amount: Number(order.total) || total, order_id: order.orderId, order_number: String(order.orderNumber ?? ""), items, note: String(msg).slice(0, 500) });
        throw new Error(msg);
      }
      const orderTotal = Number(order.total) || total;
      await logTx({
        kind: "sale", payment_method: "credit", amount: orderTotal, order_id: order.orderId,
        order_number: String(order.orderNumber ?? ""), invoice_number: pin.invoiceNumber ?? null,
        approval_number: pin.approvalNumber ?? null, card4: /^[0-9]{4}$/.test(String(pin.card4 ?? "")) ? String(pin.card4) : null, items,
      });
      if (device) printCreditInvoice({ invoiceNumber: pin.invoiceNumber ?? null, orderNumber: order.orderNumber, total: orderTotal, items, card4: pin.card4, approval: pin.approvalNumber });
      pendingCredit.current = null;
      if (!pin.invoiceCreated) toast.warning("התשלום עבר, אבל החשבונית לא הופקה - אפשר להפיק העתק מ-Z-Credit");
      toast.success("שולם באשראי ✅");
      finishSale();
    } catch (e) {
      toast.error((e as Error).message || "החיוב נכשל");
    } finally {
      setBusy(false);
    }
  };

  const manualDrawer = async () => {
    const ok = openCashDrawer();
    if (!ok) { toast.error("פתיחת מגירה עובדת רק במכשיר הקופה"); return; }
    await logTx({ kind: "drawer_open", note: "פתיחה ידנית" });
    toast.success("המגירה נפתחה");
  };

  const reprint = (t: PosTx) => {
    if (!device) { toast.error("הדפסה עובדת רק במכשיר הקופה"); return; }
    const items = t.items ?? [];
    if (t.payment_method === "credit") printCreditInvoice({ invoiceNumber: t.invoice_number, orderNumber: t.order_number, total: Number(t.amount), items, card4: t.card4, approval: t.approval_number, at: t.created_at, copy: true });
    else void (async () => {
      const { data } = await db.from("pos_documents").select("*").eq("order_id", (t as PosTx & { order_id?: string }).order_id ?? "").eq("doc_type", "tax_invoice_receipt").maybeSingle();
      if (data) await printDoc(data as PosDoc);
      else printCashSlip({ orderNumber: t.order_number, total: Number(t.amount), received: Number(t.cash_received ?? t.amount), change: Number(t.change_given ?? 0), items, at: t.created_at, copy: true });
    })();
  };

  if (loadingShift) {
    return <div dir="rtl" className="theme-sand min-h-screen bg-background flex items-center justify-center text-muted-foreground">טוען קופה…</div>;
  }

  if (!shift) return <OpenShift onOpened={(s) => setShift(s)} />;

  // "בדיקת מסוף" (₪0.10) is shown last under תוספות, for testing the terminal and the invoice print.
  const visible = menuItems
    .filter((m) => m.category === category)
    .sort((a, b) => Number(a.id === "terminal-test") - Number(b.id === "terminal-test"));

  return (
    <div dir="rtl" className="theme-sand h-screen bg-background text-foreground flex flex-col overflow-hidden select-none">
      {/* Top bar */}
      <div className="h-14 shrink-0 border-b border-border bg-card px-4 flex items-center gap-3">
        <h1 className="text-lg font-black">קופה - הבקתה</h1>
        <span className="text-xs text-muted-foreground">
          נפתחה {new Date(shift.opened_at).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}
          {shift.opened_by_name ? ` · ${shift.opened_by_name}` : ""} · פתיחה {money(Number(shift.opening_cash))}
        </span>
        {!device && <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">לא במכשיר הקופה - בלי מגירה והדפסה</span>}
        <div className="mr-auto flex items-center gap-2">
          <button onClick={() => window.location.reload()} className="h-10 w-10 rounded-xl bg-muted hover:bg-secondary flex items-center justify-center" title="רענן - טוען את הגרסה האחרונה" aria-label="רענן">
            <RotateCw size={18} />
          </button>
          <button onClick={manualDrawer} className="h-10 px-4 rounded-xl bg-muted hover:bg-secondary font-bold text-sm flex items-center gap-2">
            <Inbox size={18} /> פתח מגירה
          </button>
          <button
            onClick={() => setView(view === "docs" ? "sale" : "docs")}
            className={`h-10 px-4 rounded-xl font-bold text-sm flex items-center gap-2 ${view === "docs" ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-secondary"}`}
          >
            <FileText size={18} /> מסמכים
          </button>
          <a href="/pos/office" className="h-10 px-4 rounded-xl bg-muted hover:bg-secondary font-bold text-sm flex items-center gap-2">
            <BarChart3 size={18} /> בק אופיס
          </a>
          <button onClick={() => setClosingDay(true)} className="h-10 px-4 rounded-xl bg-muted hover:bg-secondary font-bold text-sm">
            סגירת יום Z
          </button>
          <button
            onClick={() => setView(view === "sale" ? "history" : "sale")}
            className={`h-10 px-4 rounded-xl font-bold text-sm flex items-center gap-2 ${view === "history" ? "bg-primary text-primary-foreground" : "bg-muted hover:bg-secondary"}`}
          >
            {view === "history" ? <ShoppingCart size={18} /> : <History size={18} />}
            {view === "history" ? "חזרה למכירה" : "היסטוריה"}
          </button>
        </div>
      </div>

      {view === "docs" ? (
        <DocsView docs={docs} onCopy={(d) => void printDoc(d, docs.find((x) => x.id === d.refers_to))} onCredit={setCrediting} onRefresh={loadDocs} />
      ) : view === "history" ? (
        <HistoryView rows={history} onReprint={reprint} onRefresh={loadHistory} />
      ) : (
        <div className="flex-1 flex min-h-0">
          {/* Menu */}
          <div className="flex-1 flex flex-col min-w-0 p-3 gap-3">
            <div className="flex gap-2">
              <button onClick={() => setGeneralOpen(true)} className="h-12 px-5 rounded-xl font-bold text-base bg-amber-100 text-amber-900 hover:bg-amber-200">
                פריט כללי
              </button>
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCategory(c.id)}
                  className={`h-12 px-5 rounded-xl font-bold text-base ${category === c.id ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-secondary"}`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto grid grid-cols-3 xl:grid-cols-4 auto-rows-[96px] gap-2.5 content-start">
              {visible.map((m) => (
                <button
                  key={m.id}
                  onClick={() => tapItem(m)}
                  className="rounded-2xl bg-card border border-border hover:border-primary/60 active:scale-[0.98] transition p-3 flex flex-col justify-between text-right"
                >
                  <span className="font-bold leading-tight line-clamp-2">{m.name}</span>
                  <span className="text-primary font-black">{money(m.price)}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Cart */}
          <div className="w-[380px] shrink-0 border-r border-border bg-card flex flex-col">
            <div className="p-3 border-b border-border">
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="שם הלקוח (לא חובה)"
                maxLength={60}
                className="w-full h-11 rounded-xl bg-muted px-3 text-base outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
              {cart.length === 0 && <p className="text-center text-muted-foreground py-16">בחרו פריטים מהתפריט</p>}
              {cart.map((l) => (
                <div key={l.key} className="rounded-xl bg-muted/50 px-3 py-2 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm leading-tight">{l.name}</div>
                    <div className="text-xs text-muted-foreground">{money(l.unitPrice)} ליחידה</div>
                  </div>
                  <button onClick={() => changeQty(l.key, -1)} className="h-9 w-9 rounded-lg bg-background flex items-center justify-center" aria-label="הפחת"><Minus size={16} /></button>
                  <span className="w-6 text-center font-black">{l.quantity}</span>
                  <button onClick={() => changeQty(l.key, 1)} className="h-9 w-9 rounded-lg bg-background flex items-center justify-center" aria-label="הוסף"><Plus size={16} /></button>
                </div>
              ))}
            </div>
            <div className="p-3 border-t border-border space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground font-bold">{count} פריטים</span>
                <span className="text-3xl font-black">{money(total)}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button disabled={cart.length === 0 || busy} onClick={() => setPaying("cash")} className="h-16 rounded-2xl bg-green-600 text-white font-black text-xl flex items-center justify-center gap-2 disabled:opacity-40">
                  <Banknote size={22} /> מזומן
                </button>
                <button disabled={cart.length === 0 || busy || hasGeneral} title={hasGeneral ? "פריט כללי - מזומן בלבד" : undefined} onClick={() => setPaying("credit")} className="h-16 rounded-2xl bg-primary text-primary-foreground font-black text-xl flex items-center justify-center gap-2 disabled:opacity-40">
                  <CreditCard size={22} /> אשראי
                </button>
              </div>
              <button disabled={cart.length === 0 || busy} onClick={() => setCart([])} className="w-full h-10 rounded-xl text-muted-foreground hover:text-destructive flex items-center justify-center gap-1.5 text-sm disabled:opacity-40">
                <Trash2 size={15} /> נקה עגלה
              </button>
            </div>
          </div>
        </div>
      )}

      {picking && (
        <ItemOptions
          item={picking}
          onClose={() => setPicking(null)}
          onAdd={(line) => { addLine(line); setPicking(null); }}
        />
      )}

      {paying === "cash" && (
        <CashDialog total={total} busy={busy} onClose={() => !busy && setPaying(null)} onPay={payCash} />
      )}
      {paying === "credit" && (
        <Modal onClose={() => !busy && setPaying(null)}>
          <div className="text-center space-y-4 py-2">
            <CreditCard size={44} className="mx-auto text-primary" />
            <div className="text-4xl font-black">{money(total)}</div>
            {busy ? (
              <p className="text-lg font-bold animate-pulse">ממתין לכרטיס במסוף…</p>
            ) : (
              <>
                <p className="text-muted-foreground">החיוב יישלח למסוף של העמדה. הלקוח מעביר כרטיס שם.</p>
                <button onClick={payCredit} className="w-full h-16 rounded-2xl bg-primary text-primary-foreground font-black text-xl">שלח למסוף</button>
              </>
            )}
          </div>
        </Modal>
      )}
      {crediting && <CreditDialog doc={crediting} onClose={() => setCrediting(null)} onConfirm={(reason) => issueCredit(crediting, reason)} />}
      {generalOpen && (
        <GeneralItemDialog
          onClose={() => setGeneralOpen(false)}
          onAdd={(name, price) => {
            addLine({ item: { id: "general", name, price, category: "side", description: "" } as MenuItem, name, unitPrice: price, general: true });
            setGeneralOpen(false);
          }}
        />
      )}
      {closingDay && <CloseDayDialog onClose={() => setClosingDay(false)} onConfirm={closeDay} />}
      <span className="sr-only">{registerDeviceName()}</span>
    </div>
  );
};

const Modal = ({ children, onClose, wide = false }: { children: React.ReactNode; onClose: () => void; wide?: boolean }) => (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
    <div className={`relative w-full ${wide ? "max-w-3xl" : "max-w-md"} max-h-[96vh] overflow-y-auto rounded-3xl bg-card border border-border p-5 shadow-2xl`} onClick={(e) => e.stopPropagation()}>
      <button onClick={onClose} className="absolute top-3 left-3 h-9 w-9 rounded-full bg-muted flex items-center justify-center" aria-label="סגור"><X size={18} /></button>
      {children}
    </div>
  </div>
);

const Choice = ({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button onClick={onClick} className={`min-h-12 px-3 py-2 rounded-xl text-sm font-bold border ${active ? "bg-primary text-primary-foreground border-primary" : "bg-muted border-transparent hover:border-border"}`}>
    {children}
  </button>
);

/** Doneness for burgers/meals, side and drink for meals, flavour for drinks. */
const ItemOptions = ({ item, onClose, onAdd }: { item: MenuItem; onClose: () => void; onAdd: (l: Omit<CartLine, "key" | "quantity">) => void }) => {
  const subs = drinkSubOptions[item.id];
  const isMeal = item.category === "meal";
  const [doneness, setDoneness] = useState(DEFAULT_DONENESS);
  const [side, setSide] = useState(mealSideOptions[0]?.id);
  const [drink, setDrink] = useState(mealDrinkOptions[0]?.id);
  const sideOpt = mealSideOptions.find((s) => s.id === side);
  const drinkOpt = mealDrinkOptions.find((d) => d.id === drink);
  const price = item.price + (isMeal ? (sideOpt?.price ?? 0) + (drinkOpt?.price ?? 0) : 0);

  const add = () => {
    const d = donenessOptions.find((o) => o.id === doneness);
    const parts = [item.name];
    if (isMeal) parts.push(`${sideOpt?.name ?? ""}, ${drinkOpt?.name ?? ""}`);
    if (d) parts.push(d.shortLabel);
    onAdd({
      item,
      name: isBurgerLike(item) ? parts.join(" · ") : item.name,
      unitPrice: price,
      doneness: isBurgerLike(item) && item.id !== "crispy-chicken" && item.id !== "meal-crispy-chicken" ? doneness : undefined,
      mealSideId: isMeal ? side : undefined,
      mealDrinkId: isMeal ? drink : undefined,
    });
  };

  return (
    <Modal onClose={onClose}>
      <h2 className="text-xl font-black mb-1">{item.name}</h2>
      <p className="text-primary font-black mb-4">{money(price)}</p>
      {subs ? (
        <div className="grid grid-cols-3 gap-2">
          {subs.map((s) => (
            <Choice key={s.id} active={false} onClick={() => onAdd({ item, name: `${item.name} - ${s.name}`, unitPrice: item.price })}>{s.name}</Choice>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {item.id !== "crispy-chicken" && item.id !== "meal-crispy-chicken" && (
            <div>
              <div className="text-xs font-bold text-muted-foreground mb-1.5">מידת עשייה</div>
              <div className="grid grid-cols-3 gap-2">
                {donenessOptions.map((d) => <Choice key={d.id} active={doneness === d.id} onClick={() => setDoneness(d.id)}>{d.label}</Choice>)}
              </div>
            </div>
          )}
          {isMeal && (
            <>
              <div>
                <div className="text-xs font-bold text-muted-foreground mb-1.5">תוספת</div>
                <div className="grid grid-cols-2 gap-2">
                  {mealSideOptions.map((s) => <Choice key={s.id} active={side === s.id} onClick={() => setSide(s.id)}>{s.name}{s.price ? ` +${s.price}` : ""}</Choice>)}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-muted-foreground mb-1.5">שתייה</div>
                <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto">
                  {mealDrinkOptions.map((d) => <Choice key={d.id} active={drink === d.id} onClick={() => setDrink(d.id)}>{d.name}{d.price ? ` +${d.price}` : ""}</Choice>)}
                </div>
              </div>
            </>
          )}
          <button onClick={add} className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-black text-lg">הוסף לעגלה</button>
        </div>
      )}
    </Modal>
  );
};

/** Cash: tap the bills and coins the customer handed over; shows the change to give back. */
const CashDialog = ({ total, busy, onClose, onPay }: { total: number; busy: boolean; onClose: () => void; onPay: (received: number) => void }) => {
  const [counts, setCounts] = useState<Counts>({});
  const received = countsTotal(counts);
  const change = Math.round((received - total) * 100) / 100;
  const paidExact = received === 0;
  return (
    <Modal onClose={onClose} wide>
      <div className="space-y-3">
        <div className="flex items-baseline justify-between pl-10"><span className="text-muted-foreground font-bold">לתשלום</span><span className="text-3xl font-black">{money(total)}</span></div>
        <div className="text-xs font-bold text-muted-foreground">לחצו על השטרות והמטבעות שקיבלתם מהלקוח</div>
        <CashTray counts={counts} onChange={setCounts} compact />
        <div className="rounded-2xl bg-muted/60 p-3 space-y-1">
          <div className="flex items-baseline justify-between">
            <span className="font-bold text-muted-foreground">התקבל</span>
            <span className="text-xl font-black">{paidExact ? "סכום מדויק" : money(received)}</span>
          </div>
          {!paidExact && (
            <div className={`flex items-baseline justify-between ${change < 0 ? "text-destructive" : "text-green-700"}`}>
              <span className="font-black text-lg">{change < 0 ? "חסר" : "להחזיר עודף"}</span>
              <span className="text-4xl font-black">{money(Math.abs(change))}</span>
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {!paidExact && <button onClick={() => setCounts({})} className="h-16 px-5 rounded-2xl bg-muted font-bold">נקה</button>}
          <button disabled={busy || (change < 0 && !paidExact)} onClick={() => onPay(paidExact ? total : received)} className="flex-1 h-16 rounded-2xl bg-green-600 text-white font-black text-xl disabled:opacity-40">
            {busy ? "מעדכן…" : paidExact ? "קיבלתי סכום מדויק - פתח מגירה" : change > 0 ? `פתח מגירה - להחזיר ${money(change)}` : "פתח מגירה"}
          </button>
        </div>
      </div>
    </Modal>
  );
};

/** Opening declaration: how much cash is in the drawer when the till opens. */
const OpenShift = ({ onOpened }: { onOpened: (s: Shift) => void }) => {
  const [counts, setCounts] = useState<Counts>({});
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const amount = countsTotal(counts);
  const save = async () => {
    if (!name.trim()) { toast.error("רשמו מי פותח את הקופה"); return; }
    setSaving(true);
    const breakdown = countsSummary(counts);
    const fullNote = [note.trim(), breakdown ? `פירוט: ${breakdown}` : "מגירה ריקה"].filter(Boolean).join(" | ").slice(0, 500);
    const { data, error } = await db.from("pos_shifts")
      .insert({ opening_cash: amount, opened_by_name: name.trim().slice(0, 80), opening_note: fullNote, device: registerDeviceName() })
      .select("id, opened_at, opened_by_name, opening_cash")
      .single();
    setSaving(false);
    if (error || !data) { toast.error("פתיחת הקופה נכשלה"); return; }
    toast.success("הקופה נפתחה");
    onOpened(data as Shift);
  };
  return (
    <div dir="rtl" className="theme-sand min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-3xl bg-card border border-border p-6 space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black">הצהרת פתיחת קופה</h1>
            <p className="text-sm text-muted-foreground mt-1">{new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" })} · ספרו את מה שיש במגירה</p>
          </div>
          <div className="text-left">
            <div className="text-xs font-bold text-muted-foreground">מזומן בקופה</div>
            <div className="text-4xl font-black">{money(amount)}</div>
          </div>
        </div>
        <CashTray counts={counts} onChange={setCounts} />
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">מי פותח?</span>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full h-12 rounded-xl bg-muted px-4 outline-none focus:ring-2 focus:ring-primary" />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm font-bold">הערה (לא חובה)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="w-full h-12 rounded-xl bg-muted px-4 outline-none focus:ring-2 focus:ring-primary" />
          </label>
        </div>
        <button disabled={saving} onClick={save} className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-black text-lg disabled:opacity-50">
          {saving ? "שומר…" : `אני מצהיר/ה - פתח קופה עם ${money(amount)}`}
        </button>
      </div>
    </div>
  );
};

const HistoryView = ({ rows, onReprint, onRefresh }: { rows: PosTx[]; onReprint: (t: PosTx) => void; onRefresh: () => void }) => {
  const today = rows.filter((r) => r.created_at >= startOfToday() && r.kind === "sale" && r.status === "ok");
  const sum = (m: "cash" | "credit") => today.filter((r) => r.payment_method === m).reduce((s, r) => s + Number(r.amount), 0);
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="מזומן היום" value={money(sum("cash"))} />
        <Stat label="אשראי היום" value={money(sum("credit"))} />
        <Stat label="עסקאות היום" value={String(today.length)} />
      </div>
      <div className="flex justify-end"><button onClick={onRefresh} className="h-9 px-3 rounded-lg bg-muted text-sm font-bold">רענן</button></div>
      <div className="rounded-2xl border border-border overflow-hidden">
        {rows.length === 0 && <p className="p-8 text-center text-muted-foreground">אין עדיין פעולות</p>}
        {rows.map((r) => (
          <div key={r.id} className="px-4 py-3 border-b border-border/60 last:border-b-0 flex items-center gap-3 bg-card">
            <div className="w-28 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm">
                {r.kind === "drawer_open" ? `פתיחת מגירה${r.note ? ` - ${r.note}` : ""}` : `${r.payment_method === "credit" ? "אשראי" : "מזומן"}${r.order_number ? ` · הזמנה ${r.order_number}` : ""}${r.invoice_number ? ` · חשבונית ${r.invoice_number}` : ""}`}
              </div>
              {r.kind === "sale" && <div className="text-xs text-muted-foreground truncate">{(r.items ?? []).map((i) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name)).join(", ")}</div>}
              {r.status === "failed" && <div className="text-xs font-bold text-destructive">נכשל{r.note ? `: ${r.note}` : ""}</div>}
            </div>
            {r.kind === "sale" && <div className={`font-black ${r.status === "failed" ? "line-through text-muted-foreground" : ""}`}>{money(Number(r.amount))}</div>}
            {r.kind === "sale" && r.status === "ok" && (
              <button onClick={() => onReprint(r)} className="h-9 w-9 rounded-lg bg-muted flex items-center justify-center" title="הדפס העתק" aria-label="הדפס העתק"><Printer size={16} /></button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const DocsView = ({ docs, onCopy, onCredit, onRefresh }: { docs: PosDoc[]; onCopy: (d: PosDoc) => void; onCredit: (d: PosDoc) => void; onRefresh: () => void }) => {
  const creditedIds = new Set(docs.filter((d) => d.refers_to).map((d) => d.refers_to));
  return (
    <div className="flex-1 overflow-y-auto p-4 space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">מסמכים שהופקו אינם ניתנים לשינוי או למחיקה. ביטול - רק בחשבונית זיכוי.</p>
        <button onClick={onRefresh} className="h-9 px-3 rounded-lg bg-muted text-sm font-bold">רענן</button>
      </div>
      <RecordsPanel />
      <div className="rounded-2xl border border-border overflow-hidden">
        {docs.length === 0 && <p className="p-8 text-center text-muted-foreground">עוד לא הופקו מסמכים</p>}
        {docs.map((d) => (
          <div key={d.id} className="px-4 py-3 border-b border-border/60 last:border-b-0 flex items-center gap-3 bg-card">
            <div className="w-28 text-xs text-muted-foreground">{new Date(d.issued_at).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
            <div className="flex-1 min-w-0">
              <div className="font-bold text-sm">
                {DOC_TITLE[d.doc_type]} מס' {d.doc_number}
                {d.doc_type === "credit_invoice" && d.refers_to && ` · לחשבונית ${docs.find((x) => x.id === d.refers_to)?.doc_number ?? ""}`}
                {creditedIds.has(d.id) && <span className="mr-2 text-xs font-bold text-destructive">זוכתה</span>}
              </div>
              <div className="text-xs text-muted-foreground truncate">
                {d.order_number ? `הזמנה ${d.order_number} · ` : ""}{d.items.map((i) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name)).join(", ")}
                {d.reason ? ` · סיבה: ${d.reason}` : ""} · הודפס {d.print_count} פעמים
              </div>
            </div>
            <div className={`font-black ${d.doc_type === "credit_invoice" ? "text-destructive" : ""}`}>{d.doc_type === "credit_invoice" ? "-" : ""}{money(Number(d.total))}</div>
            <button onClick={() => onCopy(d)} className="h-9 px-3 rounded-lg bg-muted text-xs font-bold flex items-center gap-1" title={d.print_count === 0 ? "הדפס מקור" : "הדפס העתק"}>
              <Printer size={14} /> {d.print_count === 0 ? "מקור" : "העתק"}
            </button>
            {d.doc_type === "tax_invoice_receipt" && !creditedIds.has(d.id) && (
              <button onClick={() => onCredit(d)} className="h-9 px-3 rounded-lg bg-destructive/10 text-destructive text-xs font-bold">זיכוי</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Printout of all documents in a date range, and a backup file to keep. Run from a computer/phone browser. */
const RecordsPanel = () => {
  const [from, setFrom] = useState(() => localDay(new Date(new Date().getFullYear(), new Date().getMonth(), 1)));
  const [to, setTo] = useState(() => localDay());
  const [saving, setSaving] = useState(false);
  const inApp = isRegisterDevice();
  const report = () => {
    if (from > to) { toast.error("תאריך ההתחלה אחרי תאריך הסיום"); return; }
    openDocumentsReport(from, to).catch((e: Error) => toast.error(e.message));
  };
  const backup = async () => {
    setSaving(true);
    try {
      const n = await downloadBackup();
      toast.success(`הגיבוי ירד (${n} מסמכים) - שמרו את הקבצים במחשב ובענן`);
    } catch (e) {
      toast.error(`הגיבוי נכשל: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  };
  return (
    <div className="rounded-2xl border border-border bg-card p-4 flex flex-wrap items-end gap-3">
      <label className="text-xs font-bold text-muted-foreground flex flex-col gap-1">מתאריך
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="h-10 rounded-lg bg-muted px-3 text-sm text-foreground" />
      </label>
      <label className="text-xs font-bold text-muted-foreground flex flex-col gap-1">עד תאריך
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="h-10 rounded-lg bg-muted px-3 text-sm text-foreground" />
      </label>
      <button onClick={report} disabled={inApp} className="h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-bold flex items-center gap-2 disabled:opacity-40">
        <Printer size={16} /> רשימת מסמכים להדפסה
      </button>
      <button onClick={() => void backup()} disabled={inApp || saving} className="h-10 px-4 rounded-lg bg-muted text-sm font-bold flex items-center gap-2 disabled:opacity-40">
        <Download size={16} /> {saving ? "מכין גיבוי…" : "הורד גיבוי מלא"}
      </button>
      <p className="basis-full text-xs text-muted-foreground">
        {inApp
          ? "הדפסת הרשימה והגיבוי עובדים מהמחשב או מהטלפון: היכנסו ל-habikta-burger.com/pos בדפדפן."
          : "הגיבוי מוריד את כל המסמכים, דוחות ה-Z, המשמרות והעסקאות (JSON + Excel). מומלץ פעם בשבוע, ולשמור עותק גם בענן."}
      </p>
    </div>
  );
};

const CreditDialog = ({ doc, onClose, onConfirm }: { doc: PosDoc; onClose: () => void; onConfirm: (reason: string) => Promise<void> }) => {
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  return (
    <Modal onClose={() => !saving && onClose()}>
      <div className="space-y-4">
        <h2 className="text-xl font-black pl-10">חשבונית זיכוי לחשבונית {doc.doc_number}</h2>
        <p className="text-sm text-muted-foreground">יופק מסמך זיכוי על כל הסכום ({money(Number(doc.total))}), המגירה תיפתח להחזר במזומן. אי אפשר לבטל את הפעולה.</p>
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="סיבת הזיכוי (חובה)" className="w-full h-12 rounded-xl bg-muted px-4 outline-none focus:ring-2 focus:ring-primary" />
        <button
          disabled={saving || !reason.trim()}
          onClick={async () => { setSaving(true); await onConfirm(reason.trim()); setSaving(false); }}
          className="w-full h-14 rounded-2xl bg-destructive text-destructive-foreground font-black text-lg disabled:opacity-40"
        >
          {saving ? "מפיק…" : `הפק זיכוי והחזר ${money(Number(doc.total))}`}
        </button>
      </div>
    </Modal>
  );
};

const CloseDayDialog = ({ onClose, onConfirm }: { onClose: () => void; onConfirm: (counted: number, name: string) => Promise<void> }) => {
  const [counts, setCounts] = useState<Counts>({});
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const counted = countsTotal(counts);
  return (
    <Modal onClose={() => !saving && onClose()} wide>
      <div className="space-y-4">
        <div className="flex items-start justify-between pl-10">
          <div>
            <h2 className="text-xl font-black">סגירת יום - דוח Z</h2>
            <p className="text-sm text-muted-foreground">ספרו את המזומן שבמגירה. אחרי הסגירה הקופה תבקש הצהרת פתיחה חדשה.</p>
          </div>
          <div className="text-left"><div className="text-xs font-bold text-muted-foreground">נספר</div><div className="text-3xl font-black">{money(counted)}</div></div>
        </div>
        <CashTray counts={counts} onChange={setCounts} compact />
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="מי סוגר?" className="w-full h-12 rounded-xl bg-muted px-4 outline-none focus:ring-2 focus:ring-primary" />
        <button
          disabled={saving || !name.trim()}
          onClick={async () => { setSaving(true); await onConfirm(counted, name.trim()); setSaving(false); }}
          className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-black text-lg disabled:opacity-40"
        >
          {saving ? "סוגר…" : "סגור יום והדפס דוח Z"}
        </button>
      </div>
    </Modal>
  );
};

/** "פריט כללי": type a price on the keypad (and an optional name). Cash only. */
const GeneralItemDialog = ({ onClose, onAdd }: { onClose: () => void; onAdd: (name: string, price: number) => void }) => {
  const [input, setInput] = useState("");
  const [name, setName] = useState("");
  const price = Number(input) || 0;
  const press = (k: string) => setInput((v) => {
    if (k === "del") return v.slice(0, -1);
    if (k === ".") return v.includes(".") ? v : (v || "0") + ".";
    if (v.includes(".") && v.split(".")[1].length >= 2) return v;
    return (v === "0" ? k : v + k).slice(0, 8);
  });
  return (
    <Modal onClose={onClose}>
      <div className="space-y-3">
        <h2 className="text-xl font-black pl-10">פריט כללי</h2>
        <div className="h-16 rounded-2xl bg-muted flex items-center justify-end px-4 text-4xl font-black" dir="ltr">₪{input || "0"}</div>
        <div className="grid grid-cols-3 gap-2" dir="ltr">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"].map((k) => (
            <button key={k} onClick={() => press(k)} className="h-14 rounded-xl bg-muted text-2xl font-bold active:scale-95">{k === "del" ? "⌫" : k}</button>
          ))}
        </div>
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="שם הפריט (לא חובה)" className="w-full h-12 rounded-xl bg-muted px-4 outline-none focus:ring-2 focus:ring-primary" />
        <p className="text-xs text-muted-foreground">פריט כללי לא נשלח למטבח, ואפשר לשלם עליו רק במזומן.</p>
        <button disabled={price <= 0} onClick={() => onAdd(name.trim() || "פריט כללי", Math.round(price * 100) / 100)} className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-black text-lg disabled:opacity-40">
          הוסף פריט כללי {price > 0 ? money(price) : ""}
        </button>
      </div>
    </Modal>
  );
};

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-card border border-border p-4">
    <div className="text-xs font-bold text-muted-foreground">{label}</div>
    <div className="text-2xl font-black mt-1">{value}</div>
  </div>
);

export default Pos;
