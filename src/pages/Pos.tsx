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
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { menuItems, drinkSubOptions, mealSideOptions, mealDrinkOptions, donenessOptions, DEFAULT_DONENESS, type MenuItem } from "@/data/menu";
import { isRegisterDevice, openCashDrawer, printReceipt, registerDeviceName, type ReceiptLine } from "@/lib/posDevice";
import { Banknote, CreditCard, History, Inbox, Minus, Plus, Printer, ShoppingCart, Trash2, X } from "lucide-react";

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
  const [view, setView] = useState<"sale" | "history">("sale");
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
      .select("id, created_at, kind, payment_method, status, amount, cash_received, change_given, order_number, invoice_number, approval_number, card4, items, note")
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) { toast.error("לא הצלחנו לטעון את ההיסטוריה"); return; }
    setHistory((data ?? []) as PosTx[]);
  }, []);

  useEffect(() => { void loadShift(); }, [loadShift]);
  useEffect(() => { if (view === "history") void loadHistory(); }, [view, loadHistory]);

  const total = useMemo(() => cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0), [cart]);
  const count = useMemo(() => cart.reduce((s, l) => s + l.quantity, 0), [cart]);

  const logTx = async (row: Record<string, unknown>) => {
    const { error } = await db.from("pos_transactions").insert({ shift_id: shift?.id ?? null, ...row });
    if (error) console.error("[POS] transaction log failed", error);
  };

  const addLine = (line: Omit<CartLine, "key" | "quantity">) => {
    const key = [line.item.id, line.name, line.doneness, line.mealSideId, line.mealDrinkId].join("|");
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
        items: cart.map((l) => ({
          itemId: l.item.id,
          nameOverride: l.name,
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
      const order = await createOrder("cash");
      const { error: paidErr } = await supabase.rpc("mark_order_paid", { p_order_id: order.orderId });
      if (paidErr) throw new Error("ההזמנה נוצרה אך סימון התשלום נכשל - סמנו 'שולם' במטבח");
      const orderTotal = Number(order.total) || total;
      const change = Math.max(0, Math.round((received - orderTotal) * 100) / 100);
      openCashDrawer();
      await logTx({ kind: "sale", payment_method: "cash", amount: orderTotal, cash_received: received, change_given: change, order_id: order.orderId, order_number: String(order.orderNumber ?? ""), items });
      await logTx({ kind: "drawer_open", note: `מכירה במזומן ${order.orderNumber ?? ""}`.trim() });
      if (device) printCashSlip({ orderNumber: order.orderNumber, total: orderTotal, received, change, items });
      toast.success(change > 0 ? `שולם במזומן - עודף ${money(change)}` : "שולם במזומן ✅");
      finishSale();
    } catch (e) {
      toast.error((e as Error).message || "המכירה נכשלה");
    } finally {
      setBusy(false);
    }
  };

  const payCredit = async () => {
    if (busy || cart.length === 0) return;
    setBusy(true);
    const items = receiptItems(cart);
    supabase.functions.invoke("pinpad-charge", { body: { warmup: true } }).catch(() => {});
    try {
      const order = await createOrder("credit");
      const { data: pin, error: pinErr } = await supabase.functions.invoke("pinpad-charge", {
        body: { orderId: order.orderId, invoiceName: (customerName.trim() || "").slice(0, 100) || undefined },
      });
      if (pinErr || !pin?.success) {
        const msg = pin?.message || (pinErr ? await fnErrorMessage(pinErr, "שגיאה בתקשורת עם המסוף") : "העסקה לא אושרה במסוף");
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
    else printCashSlip({ orderNumber: t.order_number, total: Number(t.amount), received: Number(t.cash_received ?? t.amount), change: Number(t.change_given ?? 0), items, at: t.created_at, copy: true });
  };

  if (loadingShift) {
    return <div dir="rtl" className="theme-sand min-h-screen bg-background flex items-center justify-center text-muted-foreground">טוען קופה…</div>;
  }

  if (!shift) return <OpenShift onOpened={(s) => setShift(s)} />;

  const visible = menuItems.filter((m) => m.category === category && m.id !== "terminal-test");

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
          <button onClick={manualDrawer} className="h-10 px-4 rounded-xl bg-muted hover:bg-secondary font-bold text-sm flex items-center gap-2">
            <Inbox size={18} /> פתח מגירה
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

      {view === "history" ? (
        <HistoryView rows={history} onReprint={reprint} onRefresh={loadHistory} />
      ) : (
        <div className="flex-1 flex min-h-0">
          {/* Menu */}
          <div className="flex-1 flex flex-col min-w-0 p-3 gap-3">
            <div className="flex gap-2">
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
                <button disabled={cart.length === 0 || busy} onClick={() => setPaying("credit")} className="h-16 rounded-2xl bg-primary text-primary-foreground font-black text-xl flex items-center justify-center gap-2 disabled:opacity-40">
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
      <span className="sr-only">{registerDeviceName()}</span>
    </div>
  );
};

const Modal = ({ children, onClose }: { children: React.ReactNode; onClose: () => void }) => (
  <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
    <div className="relative w-full max-w-md rounded-3xl bg-card border border-border p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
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

const BILLS = [200, 100, 50, 20];
const COINS = [10, 5, 2, 1, 0.5];

/** Cash: tap the bills and coins the customer handed over; shows the change to give back. */
const CashDialog = ({ total, busy, onClose, onPay }: { total: number; busy: boolean; onClose: () => void; onPay: (received: number) => void }) => {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const received = Math.round(Object.entries(counts).reduce((s, [v, n]) => s + Number(v) * n, 0) * 100) / 100;
  const change = Math.round((received - total) * 100) / 100;
  const add = (v: number) => setCounts((c) => ({ ...c, [v]: (c[v] ?? 0) + 1 }));
  const remove = (v: number) => setCounts((c) => {
    const n = (c[v] ?? 0) - 1;
    const next = { ...c };
    if (n > 0) next[v] = n; else delete next[v];
    return next;
  });
  const exact = () => setCounts({});
  const paidExact = received === 0;
  const pay = () => onPay(paidExact ? total : received);
  const Money = ({ v, coin }: { v: number; coin?: boolean }) => (
    <button
      onClick={() => add(v)}
      className={`relative h-16 font-black text-xl active:scale-95 transition border-2 ${
        coin ? "rounded-full bg-amber-100 border-amber-300 text-amber-900" : "rounded-xl bg-emerald-50 border-emerald-300 text-emerald-900"
      }`}
    >
      {v < 1 ? "50 אג׳" : `₪${v}`}
      {(counts[v] ?? 0) > 0 && (
        <span className="absolute -top-2 -left-2 min-w-7 h-7 px-1.5 rounded-full bg-primary text-primary-foreground text-sm flex items-center justify-center">{counts[v]}</span>
      )}
    </button>
  );
  return (
    <Modal onClose={onClose}>
      <div className="space-y-3">
        <div className="flex items-baseline justify-between"><span className="text-muted-foreground font-bold">לתשלום</span><span className="text-3xl font-black">{money(total)}</span></div>
        <div className="text-xs font-bold text-muted-foreground">לחצו על השטרות והמטבעות שקיבלתם</div>
        <div className="grid grid-cols-4 gap-2">{BILLS.map((v) => <Money key={v} v={v} />)}</div>
        <div className="grid grid-cols-5 gap-2">{COINS.map((v) => <Money key={v} v={v} coin />)}</div>
        {received > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(counts).sort((x, y) => Number(y[0]) - Number(x[0])).map(([v, n]) => (
              <button key={v} onClick={() => remove(Number(v))} className="h-8 px-2.5 rounded-full bg-muted text-xs font-bold flex items-center gap-1">
                {n}×{Number(v) < 1 ? "50 אג׳" : `₪${v}`} <X size={12} />
              </button>
            ))}
            <button onClick={exact} className="h-8 px-2.5 rounded-full text-xs font-bold text-muted-foreground underline">נקה</button>
          </div>
        )}
        <div className="rounded-2xl bg-muted/60 p-3 space-y-1">
          <div className="flex items-baseline justify-between"><span className="font-bold text-muted-foreground">התקבל</span><span className="text-xl font-black">{paidExact ? "סכום מדויק" : money(received)}</span></div>
          {!paidExact && (
            <div className={`flex items-baseline justify-between ${change < 0 ? "text-destructive" : "text-green-700"}`}>
              <span className="font-black text-lg">{change < 0 ? "חסר" : "להחזיר עודף"}</span>
              <span className="text-4xl font-black">{money(Math.abs(change))}</span>
            </div>
          )}
        </div>
        <button disabled={busy || change < 0 && !paidExact} onClick={pay} className="w-full h-16 rounded-2xl bg-green-600 text-white font-black text-xl disabled:opacity-40">
          {busy ? "מעדכן…" : paidExact ? "קיבלתי סכום מדויק - פתח מגירה" : change > 0 ? `פתח מגירה - להחזיר ${money(change)}` : "פתח מגירה"}
        </button>
      </div>
    </Modal>
  );
};

/** Opening declaration: how much cash is in the drawer when the till opens. */
const OpenShift = ({ onOpened }: { onOpened: (s: Shift) => void }) => {
  const [cash, setCash] = useState("");
  const [name, setName] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    const amount = Number(cash);
    if (!(cash.trim() !== "" && amount >= 0)) { toast.error("רשמו כמה מזומן יש במגירה"); return; }
    if (!name.trim()) { toast.error("רשמו מי פותח את הקופה"); return; }
    setSaving(true);
    const { data, error } = await db.from("pos_shifts")
      .insert({ opening_cash: amount, opened_by_name: name.trim().slice(0, 80), opening_note: note.trim().slice(0, 500) || null, device: registerDeviceName() })
      .select("id, opened_at, opened_by_name, opening_cash")
      .single();
    setSaving(false);
    if (error || !data) { toast.error("פתיחת הקופה נכשלה"); return; }
    toast.success("הקופה נפתחה");
    onOpened(data as Shift);
  };
  return (
    <div dir="rtl" className="theme-sand min-h-screen bg-background text-foreground flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-card border border-border p-6 space-y-4">
        <div>
          <h1 className="text-2xl font-black">הצהרת פתיחת קופה</h1>
          <p className="text-sm text-muted-foreground mt-1">{new Date().toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" })}</p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">כמה מזומן יש במגירה עכשיו? (₪)</span>
          <input inputMode="decimal" value={cash} onChange={(e) => setCash(e.target.value.replace(/[^0-9.]/g, ""))} className="w-full h-14 rounded-xl bg-muted px-4 text-2xl font-black outline-none focus:ring-2 focus:ring-primary" placeholder="0" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">מי פותח?</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} className="w-full h-12 rounded-xl bg-muted px-4 outline-none focus:ring-2 focus:ring-primary" />
        </label>
        <label className="block space-y-1.5">
          <span className="text-sm font-bold">הערה (לא חובה)</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} className="w-full h-12 rounded-xl bg-muted px-4 outline-none focus:ring-2 focus:ring-primary" />
        </label>
        <button disabled={saving} onClick={save} className="w-full h-14 rounded-2xl bg-primary text-primary-foreground font-black text-lg disabled:opacity-50">
          {saving ? "שומר…" : "אני מצהיר/ה - פתח קופה"}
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

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-2xl bg-card border border-border p-4">
    <div className="text-xs font-bold text-muted-foreground">{label}</div>
    <div className="text-2xl font-black mt-1">{value}</div>
  </div>
);

export default Pos;
