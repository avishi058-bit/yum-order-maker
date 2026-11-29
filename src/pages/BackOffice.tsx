// Back office (/pos/office): reports and control for the register and all sales
// channels. Covers the Caspit back-office reports (sales, item sales, payments,
// VAT summary, X/Z, cash declarations, manual-action and suspicious-action
// control, catalog, staff on shift) in one light, fast screen, plus extras:
// period-over-period deltas, a day x hour heat map, channel split, smart
// insights and a live "today" pulse.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Activity, AlertTriangle, Archive, Upload, ArrowDownRight, ArrowUpRight, Banknote, BookOpen, ChevronLeft, ClipboardCheck, CreditCard,
  Download, FileText, LayoutDashboard, Package, Printer, Receipt, RotateCw, Search, ShieldAlert, ShoppingBag, Users, X,
} from "lucide-react";
import {
  CATEGORY_LABEL, CHANNEL_LABEL, PAYMENT_LABEL, beforeVat, byDay, byHour, categoryTable, controlAlerts, dayKey, exportCsv,
  heatGrid, itemTable, kpis, loadCatalog, loadDataset, loadStaffOnShift, manualByDay, paymentKey, round2, sum, vatByDay, xReport,
  type Channel, type Dataset, type Order, type StaffEntry,
  CASPIT_ORIGIN, caspitPaymentNet, caspitStatus, importCaspit, loadCaspit, type CaspitSale,
} from "@/lib/backoffice/data";
import { downloadBackup, openDocumentsReport } from "@/lib/posExport";
import { menuItems } from "@/data/menu";
import { supabase } from "@/integrations/supabase/client";

// ---------- helpers ----------

const ils = (n: number, digits = 0) => `₪${Number(n || 0).toLocaleString("he-IL", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
const ils2 = (n: number) => ils(n, 2);
const num = (n: number) => Number(n || 0).toLocaleString("he-IL");
const time = (iso: string) => new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" });
const dateTime = (iso: string) => new Date(iso).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
const shortDay = (k: string) => { const [, m, d] = k.split("-"); return `${Number(d)}.${Number(m)}`; };
const DAYS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

const CHANNEL_COLOR: Record<Channel, string> = { website: "#E8613C", kiosk: "#F2A541", station: "#4F8A8B", register: "#3D3B8E", caspit: "#7A5AF8" };
const PAY_COLOR: Record<string, string> = { cash: "#2F9E6B", credit: "#3D3B8E", counter: "#F2A541", paybox: "#1FB5C9", voucher: "#2A9FD6", bit: "#2A9FD6", other: "#9AA0A6" };
const CAT_COLOR = ["#E8613C", "#F2A541", "#4F8A8B", "#3D3B8E", "#C0497A", "#9AA0A6"];

type PresetId = "today" | "yesterday" | "7d" | "30d" | "month" | "prevMonth" | "custom";
const PRESETS: { id: PresetId; label: string }[] = [
  { id: "today", label: "היום" }, { id: "yesterday", label: "אתמול" }, { id: "7d", label: "7 ימים" },
  { id: "30d", label: "30 יום" }, { id: "month", label: "החודש" }, { id: "prevMonth", label: "חודש קודם" },
];

const rangeFor = (p: PresetId, custom: { from: string; to: string }): { from: Date; to: Date } => {
  const today = startOfDay(new Date());
  switch (p) {
    case "today": return { from: today, to: addDays(today, 1) };
    case "yesterday": return { from: addDays(today, -1), to: today };
    case "7d": return { from: addDays(today, -6), to: addDays(today, 1) };
    case "30d": return { from: addDays(today, -29), to: addDays(today, 1) };
    case "month": return { from: new Date(today.getFullYear(), today.getMonth(), 1), to: addDays(today, 1) };
    case "prevMonth": return { from: new Date(today.getFullYear(), today.getMonth() - 1, 1), to: new Date(today.getFullYear(), today.getMonth(), 1) };
    case "custom": {
      const f = new Date(`${custom.from}T00:00:00`);
      const t = addDays(new Date(`${custom.to}T00:00:00`), 1);
      return { from: f, to: t > f ? t : addDays(f, 1) };
    }
  }
};

const pct = (cur: number, prev: number) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);

type SectionId = "caspit" | "home" | "sales" | "items" | "payments" | "xz" | "cash" | "control" | "docs" | "catalog" | "staff";
const SECTIONS: { id: SectionId; label: string; icon: typeof LayoutDashboard; hint: string }[] = [
  { id: "home", label: "ראשי", icon: LayoutDashboard, hint: "תמונת מצב" },
  { id: "sales", label: "מכירות", icon: ShoppingBag, hint: "איתור עסקה" },
  { id: "items", label: "פריטים", icon: Package, hint: "מה נמכר" },
  { id: "payments", label: "תשלומים ומע\"מ", icon: CreditCard, hint: "ריכוז עסקאות" },
  { id: "xz", label: "X ו-Z", icon: Receipt, hint: "משמרת וסגירות" },
  { id: "cash", label: "מזומן", icon: Banknote, hint: "הצהרות וספירות" },
  { id: "control", label: "בקרה", icon: ShieldAlert, hint: "פעולות חריגות" },
  { id: "docs", label: "מסמכים", icon: FileText, hint: "חשבוניות וגיבוי" },
  { id: "catalog", label: "קטלוג", icon: BookOpen, hint: "פריטים ומחירים" },
  { id: "staff", label: "עובדים", icon: Users, hint: "מי במשמרת" },
  { id: "caspit", label: "כספית (ארכיון)", icon: Archive, hint: "הקופה הקודמת" },
];

// ---------- small UI ----------

const Card = ({ title, action, children, className = "" }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) => (
  <section className={`rounded-3xl bg-card border border-border/70 shadow-[0_1px_0_rgba(0,0,0,0.02),0_8px_24px_-18px_rgba(60,30,10,0.25)] ${className}`}>
    {(title || action) && (
      <header className="flex items-center justify-between gap-3 px-5 pt-4">
        <h3 className="text-sm font-black tracking-tight">{title}</h3>
        {action}
      </header>
    )}
    <div className="p-5 pt-3">{children}</div>
  </section>
);

const Delta = ({ value, invert = false }: { value: number | null; invert?: boolean }) => {
  if (value == null) return <span className="text-xs text-muted-foreground">אין השוואה</span>;
  const good = invert ? value < 0 : value > 0;
  const Icon = value >= 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-bold rounded-full px-2 py-0.5 ${value === 0 ? "bg-muted text-muted-foreground" : good ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
      <Icon size={13} /> {Math.abs(value)}%
    </span>
  );
};

const Kpi = ({ label, value, delta, sub, accent }: { label: string; value: string; delta?: number | null; sub?: string; accent?: string }) => (
  <div className="rounded-3xl bg-card border border-border/70 p-4 relative overflow-hidden">
    <div className="absolute -left-6 -top-6 h-20 w-20 rounded-full opacity-[0.12]" style={{ background: accent ?? "hsl(var(--primary))" }} />
    <div className="text-xs font-bold text-muted-foreground">{label}</div>
    <div className="mt-1 text-2xl md:text-[28px] font-black tabular-nums tracking-tight">{value}</div>
    <div className="mt-1 flex items-center gap-2">
      {delta !== undefined && <Delta value={delta} />}
      {sub && <span className="text-xs text-muted-foreground">{sub}</span>}
    </div>
  </div>
);

const ExportBtn = ({ onClick }: { onClick: () => void }) => (
  <button onClick={onClick} className="h-8 px-3 rounded-full bg-muted hover:bg-secondary text-xs font-bold inline-flex items-center gap-1.5">
    <Download size={14} /> אקסל
  </button>
);

const Empty = ({ text = "אין נתונים בתקופה הזו" }: { text?: string }) => (
  <div className="py-10 text-center text-sm text-muted-foreground">{text}</div>
);

type Col<T> = { key: string; label: string; get: (r: T) => React.ReactNode; sort?: (r: T) => number | string; num?: boolean; className?: string };

function DataTable<T>({ rows, cols, initialSort, onRow, limit = 200, footer }: { rows: T[]; cols: Col<T>[]; initialSort?: { key: string; dir: 1 | -1 }; onRow?: (r: T) => void; limit?: number; footer?: React.ReactNode }) {
  const [sort, setSort] = useState(initialSort);
  const [shown, setShown] = useState(limit);
  const sorted = useMemo(() => {
    const c = cols.find((x) => x.key === sort?.key);
    if (!c?.sort || !sort) return rows;
    return [...rows].sort((a, b) => {
      const va = c.sort!(a); const vb = c.sort!(b);
      return (va > vb ? 1 : va < vb ? -1 : 0) * sort.dir;
    });
  }, [rows, cols, sort]);
  if (!rows.length) return <Empty />;
  return (
    <div className="overflow-x-auto -mx-5">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-xs text-muted-foreground">
            {cols.map((c) => (
              <th
                key={c.key}
                onClick={() => c.sort && setSort((s) => ({ key: c.key, dir: s?.key === c.key ? (s.dir === 1 ? -1 : 1) : -1 }))}
                className={`px-3 first:pr-5 last:pl-5 py-2 font-bold whitespace-nowrap ${c.num ? "text-left" : "text-right"} ${c.sort ? "cursor-pointer select-none hover:text-foreground" : ""}`}
              >
                {c.label}{sort?.key === c.key ? (sort.dir === -1 ? " ↓" : " ↑") : ""}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, shown).map((r, i) => (
            <tr key={i} onClick={() => onRow?.(r)} className={`border-t border-border/60 ${onRow ? "cursor-pointer hover:bg-secondary/60" : ""}`}>
              {cols.map((c) => (
                <td key={c.key} className={`px-3 first:pr-5 last:pl-5 py-2.5 whitespace-nowrap ${c.num ? "text-left tabular-nums" : ""} ${c.className ?? ""}`}>{c.get(r)}</td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot className="border-t-2 border-border font-black">{footer}</tfoot>}
      </table>
      {sorted.length > shown && (
        <div className="text-center pt-3">
          <button onClick={() => setShown((s) => s + limit)} className="h-9 px-4 rounded-full bg-muted text-xs font-bold">טען עוד ({sorted.length - shown})</button>
        </div>
      )}
    </div>
  );
}

const ChartTip = ({ active, payload, label, fmt = ils2, labelFmt }: { active?: boolean; payload?: { name: string; value: number; color?: string }[]; label?: string | number; fmt?: (n: number) => string; labelFmt?: (l: string | number) => string }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl bg-foreground text-background px-3 py-2 text-xs shadow-lg" dir="rtl">
      {label !== undefined && <div className="font-bold mb-1">{labelFmt ? labelFmt(label) : label}</div>}
      {payload.map((p) => <div key={p.name} className="flex gap-2 justify-between"><span>{p.name}</span><b className="tabular-nums">{fmt(p.value)}</b></div>)}
    </div>
  );
};

// ---------- page ----------

export default function BackOffice() {
  const importing = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("import") === "caspit";
  const [section, setSection] = useState<SectionId>(() => {
    if (importing) return "caspit";
    try { return (sessionStorage.getItem("bo.section") as SectionId) || "home"; } catch { return "home"; }
  });
  const [preset, setPreset] = useState<PresetId>("today");
  const [custom, setCustom] = useState(() => ({ from: dayKey(addDays(new Date(), -6)), to: dayKey(new Date()) }));
  const [ds, setDs] = useState<Dataset | null>(null);
  const [prev, setPrev] = useState<Dataset | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openOrder, setOpenOrder] = useState<Order | null>(null);
  const [stamp, setStamp] = useState(Date.now());

  const range = useMemo(() => rangeFor(preset, custom), [preset, custom]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const len = range.to.getTime() - range.from.getTime();
      const pFrom = new Date(range.from.getTime() - len);
      const [cur, before] = await Promise.all([loadDataset(range.from, range.to), loadDataset(pFrom, range.from)]);
      setDs(cur);
      setPrev(before);
      setStamp(Date.now());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => { void load(); }, [load]);
  // Today refreshes itself every 2 minutes.
  useEffect(() => {
    if (preset !== "today") return;
    const id = setInterval(() => void load(), 120_000);
    return () => clearInterval(id);
  }, [preset, load]);
  useEffect(() => { try { sessionStorage.setItem("bo.section", section); } catch { /* private mode */ } }, [section]);

  const current = SECTIONS.find((s) => s.id === section)!;
  const rangeText = `${range.from.toLocaleDateString("he-IL")}${addDays(range.from, 1).getTime() === range.to.getTime() ? "" : ` - ${addDays(range.to, -1).toLocaleDateString("he-IL")}`}`;

  return (
    <div dir="rtl" className="theme-sand min-h-screen bg-background text-foreground flex">
      {/* Side rail */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col border-l border-border/70 bg-card/70 backdrop-blur sticky top-0 h-screen">
        <div className="px-5 pt-5 pb-4">
          <div className="text-[11px] font-bold text-muted-foreground tracking-widest">הבקתה</div>
          <div className="text-xl font-black">בק אופיס</div>
        </div>
        <nav className="flex-1 overflow-y-auto px-3 space-y-0.5">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              onClick={() => setSection(s.id)}
              className={`w-full flex items-center gap-3 rounded-2xl px-3 py-2.5 text-right transition ${section === s.id ? "bg-foreground text-background shadow" : "hover:bg-secondary"}`}
            >
              <s.icon size={18} className="shrink-0" />
              <span className="flex-1">
                <span className="block text-sm font-bold leading-tight">{s.label}</span>
                <span className={`block text-[11px] leading-tight ${section === s.id ? "opacity-70" : "text-muted-foreground"}`}>{s.hint}</span>
              </span>
            </button>
          ))}
        </nav>
        <div className="p-3 space-y-2">
          <Link to="/pos" className="flex items-center justify-center gap-2 h-10 rounded-2xl bg-primary text-primary-foreground text-sm font-bold">
            <ChevronLeft size={16} className="rotate-180" /> חזרה לקופה
          </Link>
        </div>
      </aside>

      <main className="flex-1 min-w-0 pb-24 lg:pb-8">
        {/* Top bar */}
        <div className="sticky top-0 z-20 bg-background/85 backdrop-blur border-b border-border/60">
          <div className="px-4 md:px-8 py-3 flex flex-wrap items-center gap-3">
            <div className="min-w-0">
              <h1 className="text-xl md:text-2xl font-black leading-tight">{current.label}</h1>
              <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                {preset === "today" && <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>}
                {rangeText} · עודכן {new Date(stamp).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit" })}
              </div>
            </div>
            <div className="mr-auto flex flex-wrap items-center gap-1.5">
              {PRESETS.map((p) => (
                <button key={p.id} onClick={() => setPreset(p.id)} className={`h-9 px-3.5 rounded-full text-sm font-bold transition ${preset === p.id ? "bg-foreground text-background" : "bg-card border border-border/70 hover:bg-secondary"}`}>{p.label}</button>
              ))}
              <div className={`flex items-center gap-1 h-9 rounded-full px-2 text-sm border ${preset === "custom" ? "border-foreground" : "border-border/70 bg-card"}`}>
                <input type="date" value={custom.from} onChange={(e) => { setCustom((c) => ({ ...c, from: e.target.value })); setPreset("custom"); }} className="bg-transparent text-xs outline-none" aria-label="מתאריך" />
                <span className="text-muted-foreground">-</span>
                <input type="date" value={custom.to} onChange={(e) => { setCustom((c) => ({ ...c, to: e.target.value })); setPreset("custom"); }} className="bg-transparent text-xs outline-none" aria-label="עד תאריך" />
              </div>
              <button onClick={() => void load()} className="h-9 w-9 rounded-full bg-card border border-border/70 flex items-center justify-center hover:bg-secondary" aria-label="רענן">
                <RotateCw size={16} className={loading ? "animate-spin" : ""} />
              </button>
            </div>
          </div>
        </div>

        <div className="px-4 md:px-8 pt-5 space-y-5">
          {error && <div className="rounded-2xl bg-rose-50 text-rose-800 p-4 text-sm font-bold">הטעינה נכשלה: {error}</div>}
          {!ds ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">{Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-28 rounded-3xl bg-muted animate-pulse" />)}</div>
          ) : (
            <div className={loading ? "opacity-60 transition" : "transition"}>
              {section === "home" && <Home ds={ds} prev={prev} onOrder={setOpenOrder} preset={preset} />}
              {section === "sales" && <Sales ds={ds} onOrder={setOpenOrder} />}
              {section === "items" && <Items ds={ds} prev={prev} />}
              {section === "payments" && <Payments ds={ds} />}
              {section === "xz" && <XZ ds={ds} />}
              {section === "cash" && <Cash ds={ds} />}
              {section === "control" && <Control ds={ds} />}
              {section === "docs" && <Docs ds={ds} range={range} />}
              {section === "catalog" && <Catalog ds={ds} />}
              {section === "staff" && <Staff />}
              {section === "caspit" && <Caspit range={range} importing={importing} />}
            </div>
          )}
        </div>
      </main>

      {/* Bottom tabs on phone/tablet */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-card/95 backdrop-blur border-t border-border/70 px-2 py-1.5 flex gap-1 overflow-x-auto">
        <Link to="/pos" className="shrink-0 flex flex-col items-center justify-center w-16 h-12 rounded-xl text-[11px] font-bold text-primary"><ChevronLeft size={18} className="rotate-180" />קופה</Link>
        {SECTIONS.map((s) => (
          <button key={s.id} onClick={() => setSection(s.id)} className={`shrink-0 flex flex-col items-center justify-center w-16 h-12 rounded-xl text-[11px] font-bold ${section === s.id ? "bg-foreground text-background" : "text-muted-foreground"}`}>
            <s.icon size={18} />{s.label.split(" ")[0]}
          </button>
        ))}
      </nav>

      {openOrder && ds && <OrderSheet order={openOrder} ds={ds} onClose={() => setOpenOrder(null)} />}
    </div>
  );
}

// ---------- ראשי ----------

const insights = (ds: Dataset, prev: Dataset | null) => {
  const out: string[] = [];
  const k = kpis(ds.sales, ds.items);
  const p = prev ? kpis(prev.sales, prev.items) : null;
  if (p && p.total) {
    const d = pct(k.total, p.total)!;
    out.push(d >= 0 ? `המכירות גבוהות ב-${d}% מהתקופה הקודמת` : `המכירות נמוכות ב-${Math.abs(d)}% מהתקופה הקודמת`);
  }
  const hours = byHour(ds.sales);
  const peak = hours.reduce((a, b) => (b.total > a.total ? b : a), hours[0]);
  if (peak.total > 0) out.push(`שעת השיא: ${peak.hour}:00-${peak.hour + 1}:00 עם ${ils(peak.total)} ב-${peak.count} עסקאות`);
  const top = itemTable(ds.sales, ds.items)[0];
  if (top) out.push(`הכוכב: ${top.name} - ${num(top.qty)} יחידות, ${top.share}% מהפדיון`);
  const ch = [...new Set(ds.sales.map((o) => o.channel))].map((c) => ({ c, t: sum(ds.sales.filter((o) => o.channel === c), (o) => o.total) })).sort((a, b) => b.t - a.t)[0];
  if (ch && k.total) out.push(`${Math.round((ch.t / k.total) * 100)}% מהמכירות הגיעו מ${CHANNEL_LABEL[ch.c]}`);
  if (k.items) out.push(`בממוצע ${k.itemsPerOrder} פריטים בהזמנה`);
  return out;
};

const Home = ({ ds, prev, onOrder, preset }: { ds: Dataset; prev: Dataset | null; onOrder: (o: Order) => void; preset: PresetId }) => {
  const k = kpis(ds.sales, ds.items);
  const p = prev ? kpis(prev.sales, prev.items) : null;
  const singleDay = ds.to.getTime() - ds.from.getTime() <= 86_400_000 + 3_600_000;
  const trend = useMemo(() => {
    if (singleDay) {
      const a = byHour(ds.sales); const b = prev ? byHour(prev.sales) : [];
      return a.map((r, i) => ({ label: `${r.hour}:00`, current: r.total, previous: b[i]?.total ?? 0 })).filter((r, i, arr) => r.current || r.previous || (i > 9 && i < 23 && arr.length));
    }
    const a = byDay(ds.sales, ds.from, ds.to); const b = prev ? byDay(prev.sales, prev.from, prev.to) : [];
    return a.map((r, i) => ({ label: shortDay(r.day), current: r.total, previous: b[i]?.total ?? 0 }));
  }, [ds, prev, singleDay]);
  const channels = (Object.keys(CHANNEL_LABEL) as Channel[]).map((c) => ({ name: CHANNEL_LABEL[c], key: c, value: sum(ds.sales.filter((o) => o.channel === c), (o) => o.total) })).filter((c) => c.value > 0);
  const pays = Object.entries(PAYMENT_LABEL).map(([key, name]) => ({ key, name, value: sum(ds.sales.filter((o) => paymentKey(o) === key), (o) => o.total) })).filter((x) => x.value > 0);
  const top = itemTable(ds.sales, ds.items).slice(0, 8);
  const latest = [...ds.sales].reverse().slice(0, 8);
  const tips = insights(ds, prev);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi label="סה״כ מכירות" value={ils(k.total)} delta={p ? pct(k.total, p.total) : null} sub={`לפני מע״מ ${ils(beforeVat(k.total))}`} accent="#E8613C" />
        <Kpi label="עסקאות" value={num(k.count)} delta={p ? pct(k.count, p.count) : null} accent="#3D3B8E" />
        <Kpi label="ממוצע לעסקה" value={ils2(k.avg)} delta={p ? pct(k.avg, p.avg) : null} accent="#2F9E6B" />
        <Kpi label="פריטים שנמכרו" value={num(k.items)} delta={p ? pct(k.items, p.items) : null} sub={`${k.itemsPerOrder} להזמנה`} accent="#F2A541" />
      </div>

      {tips.length > 0 && (
        <div className="rounded-3xl p-5 text-background bg-[radial-gradient(120%_140%_at_100%_0%,#3D3B8E_0%,#1f1d4a_55%,#120f2b_100%)] relative overflow-hidden">
          <div className="absolute -left-10 -bottom-16 h-48 w-48 rounded-full bg-[#E8613C] opacity-30 blur-2xl" />
          <div className="flex items-center gap-2 text-xs font-bold opacity-80"><Activity size={14} /> תובנות</div>
          <ul className="mt-2 grid md:grid-cols-2 gap-x-6 gap-y-1.5 relative">
            {tips.map((t) => <li key={t} className="text-sm md:text-[15px] font-bold">• {t}</li>)}
          </ul>
        </div>
      )}

      <div className="grid xl:grid-cols-3 gap-5">
        <Card title={singleDay ? "מכירות לפי שעה - מול התקופה הקודמת" : "מכירות לפי יום - מול התקופה הקודמת"} className="xl:col-span-2">
          {k.total || (p?.total ?? 0) ? (
            <div className="h-64" dir="ltr">
              <ResponsiveContainer>
                <AreaChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gCur" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E8613C" stopOpacity={0.35} /><stop offset="1" stopColor="#E8613C" stopOpacity={0} /></linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} reversed />
                  <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={48} orientation="right" tickFormatter={(v) => `₪${v}`} />
                  <Tooltip content={<ChartTip />} />
                  <Area type="monotone" dataKey="previous" name="תקופה קודמת" stroke="#9AA0A6" strokeDasharray="5 5" fill="none" strokeWidth={2} />
                  <Area type="monotone" dataKey="current" name="תקופה נוכחית" stroke="#E8613C" fill="url(#gCur)" strokeWidth={3} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : <Empty />}
        </Card>

        <Card title="ערוצי מכירה">
          {channels.length ? (
            <div className="flex items-center gap-4">
              <div className="h-40 w-40 shrink-0" dir="ltr">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={channels} dataKey="value" nameKey="name" innerRadius={44} outerRadius={70} paddingAngle={3} stroke="none">
                      {channels.map((c) => <Cell key={c.key} fill={CHANNEL_COLOR[c.key as Channel]} />)}
                    </Pie>
                    <Tooltip content={<ChartTip />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 space-y-2">
                {channels.map((c) => (
                  <li key={c.key} className="flex items-center gap-2 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: CHANNEL_COLOR[c.key as Channel] }} />
                    <span className="flex-1 font-bold">{c.name}</span>
                    <span className="tabular-nums">{ils(c.value)}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : <Empty />}
          {pays.length > 0 && (
            <div className="mt-4">
              <div className="text-xs font-bold text-muted-foreground mb-1.5">אמצעי תשלום</div>
              <div className="flex h-3 rounded-full overflow-hidden">
                {pays.map((x) => <div key={x.key} style={{ width: `${(x.value / k.total) * 100}%`, background: PAY_COLOR[x.key] }} title={`${x.name} ${ils(x.value)}`} />)}
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-xs">
                {pays.map((x) => <span key={x.key} className="flex items-center gap-1"><span className="h-2 w-2 rounded-full" style={{ background: PAY_COLOR[x.key] }} />{x.name} <b className="tabular-nums">{ils(x.value)}</b></span>)}
              </div>
            </div>
          )}
        </Card>
      </div>

      <div className="grid xl:grid-cols-3 gap-5">
        <Card title="המובילים" className="xl:col-span-1">
          {top.length ? (
            <ul className="space-y-2.5">
              {top.map((r, i) => (
                <li key={r.key}>
                  <div className="flex items-center gap-2 text-sm">
                    <span className="w-5 text-xs font-black text-muted-foreground">{i + 1}</span>
                    <span className="flex-1 font-bold truncate">{r.name}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{num(r.qty)} יח׳</span>
                    <span className="w-16 text-left font-bold tabular-nums">{ils(r.revenue)}</span>
                  </div>
                  <div className="mr-7 mt-1 h-1.5 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full bg-primary" style={{ width: `${(r.revenue / top[0].revenue) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          ) : <Empty />}
        </Card>

        <Card title="מתי קונים - יום ושעה" className="xl:col-span-2">
          <HeatMap ds={ds} />
        </Card>
      </div>

      <div className="grid xl:grid-cols-3 gap-5">
        <Card title={preset === "today" ? "עסקאות אחרונות - חי" : "עסקאות אחרונות"} className="xl:col-span-2">
          {latest.length ? (
            <ul className="divide-y divide-border/60">
              {latest.map((o) => (
                <li key={o.id} onClick={() => onOrder(o)} className="py-2.5 flex items-center gap-3 cursor-pointer hover:bg-secondary/50 rounded-xl px-2 -mx-2">
                  <span className="h-9 w-9 rounded-2xl flex items-center justify-center text-white text-xs font-black" style={{ background: CHANNEL_COLOR[o.channel] }}>{CHANNEL_LABEL[o.channel].slice(0, 2)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-bold truncate">#{o.order_number} · {o.customer_name || "לקוח"}</div>
                    <div className="text-xs text-muted-foreground">{time(o.created_at)} · {PAYMENT_LABEL[paymentKey(o)]}</div>
                  </div>
                  <b className="tabular-nums">{ils2(o.total)}</b>
                </li>
              ))}
            </ul>
          ) : <Empty />}
        </Card>
        <StaffMini />
      </div>
    </div>
  );
};

const HeatMap = ({ ds }: { ds: Dataset }) => {
  const grid = heatGrid(ds.sales);
  const hours = Array.from({ length: 24 }, (_, h) => h).filter((h) => grid.some((row) => row[h].count > 0));
  const span = hours.length ? Array.from({ length: Math.max(...hours) - Math.min(...hours) + 1 }, (_, i) => Math.min(...hours) + i) : [];
  const max = Math.max(1, ...grid.flat().map((c) => c.total));
  if (!span.length) return <Empty />;
  return (
    <div className="overflow-x-auto">
      <div className="inline-grid gap-1" style={{ gridTemplateColumns: `28px repeat(${span.length}, minmax(26px, 1fr))` }}>
        <div />
        {span.map((h) => <div key={h} className="text-[10px] text-center text-muted-foreground">{h}</div>)}
        {grid.map((row, d) => (
          <div key={d} className="contents">
            <div className="text-xs font-bold text-muted-foreground flex items-center">{DAYS[d]}</div>
            {span.map((h) => {
              const c = row[h];
              const a = c.total / max;
              return (
                <div
                  key={h}
                  title={`${DAYS[d]} ${h}:00 · ${ils(c.total)} · ${c.count} עסקאות`}
                  className="h-7 rounded-md"
                  style={{ background: c.total ? `rgba(232,97,60,${0.12 + a * 0.88})` : "hsl(var(--muted))" }}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-2 text-xs text-muted-foreground">ככל שהמשבצת כהה יותר - יותר מכירות. שימושי לתכנון משמרות.</div>
    </div>
  );
};

const StaffMini = () => {
  const [rows, setRows] = useState<StaffEntry[] | null>(null);
  useEffect(() => { void loadStaffOnShift().then(setRows); }, []);
  const on = (rows ?? []).filter((r) => !r.clock_out);
  return (
    <Card title="עובדים במשמרת עכשיו">
      {rows === null ? <div className="h-20 rounded-2xl bg-muted animate-pulse" /> : on.length ? (
        <ul className="space-y-2">
          {on.map((r) => (
            <li key={r.id} className="flex items-center gap-3">
              <span className="h-9 w-9 rounded-full bg-secondary flex items-center justify-center font-black">{r.name.slice(0, 1)}</span>
              <span className="flex-1 font-bold text-sm">{r.name}</span>
              <span className="text-xs text-muted-foreground">מ-{time(r.clock_in)} · {Math.floor((Date.now() - new Date(r.clock_in).getTime()) / 3_600_000)}:{String(Math.floor(((Date.now() - new Date(r.clock_in).getTime()) % 3_600_000) / 60_000)).padStart(2, "0")} ש׳</span>
            </li>
          ))}
        </ul>
      ) : <Empty text="אף אחד לא החתים כניסה" />}
    </Card>
  );
};

// ---------- מכירות ----------

const Sales = ({ ds, onOrder }: { ds: Dataset; onOrder: (o: Order) => void }) => {
  const [q, setQ] = useState("");
  const [channel, setChannel] = useState<Channel | "all">("all");
  const [pay, setPay] = useState<string>("all");
  const [min, setMin] = useState("");
  const [max, setMax] = useState("");
  const [showAll, setShowAll] = useState(false);
  const itemsByOrder = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of ds.items) m.set(i.order_id, `${m.get(i.order_id) ?? ""} ${i.item_name}`);
    return m;
  }, [ds.items]);
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (showAll ? ds.orders : ds.sales).filter((o) =>
      (channel === "all" || o.channel === channel)
      && (pay === "all" || paymentKey(o) === pay)
      && (!min || o.total >= Number(min))
      && (!max || o.total <= Number(max))
      && (!s || String(o.order_number).includes(s) || (o.customer_name ?? "").toLowerCase().includes(s) || (o.customer_phone ?? "").includes(s) || (o.invoice_number ?? "").includes(s) || (itemsByOrder.get(o.id) ?? "").toLowerCase().includes(s)),
    ).reverse();
  }, [ds, q, channel, pay, min, max, showAll, itemsByOrder]);
  const total = sum(rows.filter((o) => o.counted), (o) => o.total);

  return (
    <div className="space-y-4">
      <Card>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש: מספר הזמנה, שם, טלפון, חשבונית או פריט" className="w-full h-11 rounded-2xl bg-muted pr-9 pl-3 text-sm outline-none focus:ring-2 focus:ring-primary" />
          </div>
          <select value={channel} onChange={(e) => setChannel(e.target.value as Channel | "all")} className="h-11 rounded-2xl bg-muted px-3 text-sm font-bold">
            <option value="all">כל הערוצים</option>
            {(Object.keys(CHANNEL_LABEL) as Channel[]).map((c) => <option key={c} value={c}>{CHANNEL_LABEL[c]}</option>)}
          </select>
          <select value={pay} onChange={(e) => setPay(e.target.value)} className="h-11 rounded-2xl bg-muted px-3 text-sm font-bold">
            <option value="all">כל אמצעי התשלום</option>
            {Object.entries(PAYMENT_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <input value={min} onChange={(e) => setMin(e.target.value.replace(/[^\d.]/g, ""))} placeholder="מסכום" inputMode="decimal" className="w-24 h-11 rounded-2xl bg-muted px-3 text-sm" />
          <input value={max} onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ""))} placeholder="עד סכום" inputMode="decimal" className="w-24 h-11 rounded-2xl bg-muted px-3 text-sm" />
          <label className="flex items-center gap-2 text-xs font-bold px-2"><input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> כולל מבוטלות ולא משולמות</label>
        </div>
      </Card>
      <Card
        title={`${num(rows.length)} עסקאות · ${ils2(total)}`}
        action={<ExportBtn onClick={() => exportCsv(`מכירות_${dayKey(ds.from)}`, ["מספר", "תאריך", "ערוץ", "תשלום", "סטטוס", "לקוח", "טלפון", "חשבונית", "סה\"כ", "פריטים"],
          rows.map((o) => [o.order_number, dateTime(o.created_at), CHANNEL_LABEL[o.channel], PAYMENT_LABEL[paymentKey(o)], o.status, o.customer_name, o.customer_phone, o.invoice_number, o.total, (itemsByOrder.get(o.id) ?? "").trim()]))} />}
      >
        <DataTable
          rows={rows}
          onRow={onOrder}
          cols={[
            { key: "n", label: "מס׳", get: (o) => <b>#{o.order_number}</b>, sort: (o) => o.order_number },
            { key: "t", label: "זמן", get: (o) => dateTime(o.created_at), sort: (o) => o.created_at },
            { key: "c", label: "ערוץ", get: (o) => <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: CHANNEL_COLOR[o.channel] }} />{CHANNEL_LABEL[o.channel]}</span>, sort: (o) => o.channel },
            { key: "p", label: "תשלום", get: (o) => PAYMENT_LABEL[paymentKey(o)], sort: (o) => paymentKey(o) },
            { key: "cu", label: "לקוח", get: (o) => o.customer_name || "-", sort: (o) => o.customer_name ?? "" },
            { key: "s", label: "סטטוס", get: (o) => !o.counted ? <span className="text-rose-700 text-xs font-bold">{o.reason ?? o.status}</span>
              : o.channel !== "caspit" && o.caspit ? <span className="text-xs font-bold" style={{ color: CHANNEL_COLOR.caspit }}>נספרה · גם בכספית {o.caspit.invoice}</span>
              : o.total < 0 ? <span className="text-rose-700 text-xs font-bold">זיכוי</span>
              : <span className="text-emerald-700 text-xs font-bold">נספרה</span> },
            { key: "tt", label: "סה״כ", num: true, get: (o) => <b>{ils2(o.total)}</b>, sort: (o) => o.total },
          ]}
        />
      </Card>
    </div>
  );
};

const OrderSheet = ({ order, ds, onClose }: { order: Order; ds: Dataset; onClose: () => void }) => {
  const items = ds.items.filter((i) => i.order_id === order.id);
  const docs = ds.docs.filter((d) => d.order_id === order.id);
  const tx = ds.tx.filter((t) => t.order_id === order.id);
  return (
    <div className="fixed inset-0 z-50 flex" dir="rtl" onClick={onClose}>
      <div className="flex-1 bg-black/30 backdrop-blur-[2px]" />
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md h-full bg-card shadow-2xl overflow-y-auto animate-in slide-in-from-left duration-200">
        <div className="p-5 flex items-start justify-between border-b border-border/60">
          <div>
            <div className="text-xs text-muted-foreground">{CHANNEL_LABEL[order.channel]} · {dateTime(order.created_at)}</div>
            <div className="text-2xl font-black">{order.channel === "caspit" ? `כספית - חשבונית ${order.order_number}` : `הזמנה #${order.order_number}`}</div>
            {order.channel !== "caspit" && order.caspit && <div className="text-xs font-bold mt-1" style={{ color: CHANNEL_COLOR.caspit }}>נרשמה גם בכספית (חשבונית {order.caspit.invoice}) - נספרת פעם אחת</div>}
            {order.reason && <div className="text-xs font-bold mt-1 text-rose-700">{order.reason}</div>}
            <div className="text-sm">{order.customer_name || "לקוח"} {order.customer_phone ? `· ${order.customer_phone}` : ""}</div>
          </div>
          <button onClick={onClose} className="h-9 w-9 rounded-full bg-muted flex items-center justify-center" aria-label="סגור"><X size={18} /></button>
        </div>
        <div className="p-5 space-y-5">
          <div>
            <div className="text-xs font-bold text-muted-foreground mb-2">פריטים</div>
            {items.length ? items.map((i, k) => (
              <div key={k} className="flex justify-between text-sm py-1"><span>{i.quantity > 1 ? `${i.quantity}× ` : ""}{i.item_name}</span><span className="tabular-nums">{ils2(i.price * i.quantity)}</span></div>
            )) : <div className="text-sm text-muted-foreground">אין שורות פריטים</div>}
            {Number(order.delivery_fee) > 0 && <div className="flex justify-between text-sm py-1"><span>משלוח</span><span>{ils2(Number(order.delivery_fee))}</span></div>}
            {order.soldier_donation > 0 && <div className="flex justify-between text-sm py-1"><span>תרומה לחיילים</span><span>{ils2(order.soldier_donation)}</span></div>}
            <div className="flex justify-between font-black text-lg border-t border-border/60 mt-2 pt-2"><span>סה״כ</span><span>{ils2(order.total)}</span></div>
          </div>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <Info k="תשלום" v={PAYMENT_LABEL[paymentKey(order)]} />
            <Info k="סטטוס" v={order.status} />
            <Info k="שולם" v={order.paid_at ? time(order.paid_at) : "לא"} />
            <Info k={order.channel === "caspit" ? "חשבונית כספית" : "חשבונית Z-Credit"} v={order.invoice_number ?? "-"} />
          </div>
          {docs.length > 0 && (
            <div>
              <div className="text-xs font-bold text-muted-foreground mb-2">מסמכי קופה</div>
              {docs.map((d) => <div key={d.id} className="text-sm py-1">{d.doc_type === "credit_invoice" ? "זיכוי" : "חשבונית מס קבלה"} {d.doc_number} · {ils2(Number(d.total))} · הודפס {d.print_count}</div>)}
            </div>
          )}
          {tx.length > 0 && (
            <div>
              <div className="text-xs font-bold text-muted-foreground mb-2">פעולות בקופה</div>
              {tx.map((t) => <div key={t.id} className="text-sm py-1">{time(t.created_at)} · {t.kind === "sale" ? `מכירה ${PAYMENT_LABEL[t.payment_method ?? "other"]}` : "פתיחת מגירה"}{t.card4 ? ` · ****${t.card4}` : ""}{t.status === "failed" ? " · נכשל" : ""}</div>)}
            </div>
          )}
          {order.notes && <Info k="הערות" v={order.notes} />}
        </div>
      </div>
    </div>
  );
};

const Info = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="rounded-2xl bg-muted/70 px-3 py-2"><div className="text-[11px] text-muted-foreground font-bold">{k}</div><div className="font-bold">{v}</div></div>
);

// ---------- פריטים ----------

const Items = ({ ds, prev }: { ds: Dataset; prev: Dataset | null }) => {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const rows = itemTable(ds.sales, ds.items);
  const prevMap = new Map((prev ? itemTable(prev.sales, prev.items) : []).map((r) => [r.key, r]));
  const cats = categoryTable(rows);
  const shown = rows.filter((r) => (cat === "all" || r.category === cat) && (!q || r.name.includes(q)));
  return (
    <div className="space-y-5">
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">
        <Card title="פדיון לפי קטגוריה" className="xl:col-span-2">
          {cats.length ? (
            <div className="h-56" dir="ltr">
              <ResponsiveContainer>
                <BarChart data={cats.map((c) => ({ ...c, name: CATEGORY_LABEL[c.category] ?? c.category }))} layout="vertical" margin={{ left: 8, right: 8 }}>
                  <XAxis type="number" hide reversed />
                  <YAxis type="category" dataKey="name" orientation="right" tickLine={false} axisLine={false} width={80} tick={{ fontSize: 12, fontWeight: 700 }} />
                  <Tooltip content={<ChartTip />} cursor={{ fill: "hsl(var(--muted))" }} />
                  <Bar dataKey="revenue" name="פדיון" radius={[8, 0, 0, 8]}>
                    {cats.map((c, i) => <Cell key={c.category} fill={CAT_COLOR[i % CAT_COLOR.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <Empty />}
        </Card>
        <Card title="כמויות לפי קטגוריה">
          <ul className="space-y-2">
            {cats.map((c, i) => (
              <li key={c.category} className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: CAT_COLOR[i % CAT_COLOR.length] }} />
                <span className="flex-1 font-bold">{CATEGORY_LABEL[c.category] ?? c.category}</span>
                <span className="tabular-nums">{num(c.qty)} יח׳</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <Card
        title="דוח מכר לפי פריט"
        action={<div className="flex items-center gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש פריט" className="h-8 w-36 rounded-full bg-muted px-3 text-xs outline-none" />
          <select value={cat} onChange={(e) => setCat(e.target.value)} className="h-8 rounded-full bg-muted px-2 text-xs font-bold">
            <option value="all">כל הקטגוריות</option>
            {cats.map((c) => <option key={c.category} value={c.category}>{CATEGORY_LABEL[c.category] ?? c.category}</option>)}
          </select>
          <ExportBtn onClick={() => exportCsv(`מכר_פריטים_${dayKey(ds.from)}`, ["פריט", "קטגוריה", "כמות", "פדיון", "פדיון לפני מע\"מ", "מחיר ממוצע", "הזמנות", "% מהפדיון"], shown.map((r) => [r.name, CATEGORY_LABEL[r.category] ?? r.category, r.qty, r.revenue, beforeVat(r.revenue), r.avgPrice, r.orders, r.share]))} />
        </div>}
      >
        <DataTable
          rows={shown}
          initialSort={{ key: "rev", dir: -1 }}
          cols={[
            { key: "name", label: "פריט", get: (r) => <b>{r.name}</b>, sort: (r) => r.name },
            { key: "cat", label: "קטגוריה", get: (r) => CATEGORY_LABEL[r.category] ?? r.category, sort: (r) => r.category },
            { key: "qty", label: "כמות", num: true, get: (r) => num(r.qty), sort: (r) => r.qty },
            { key: "rev", label: "פדיון", num: true, get: (r) => <b>{ils(r.revenue)}</b>, sort: (r) => r.revenue },
            { key: "avg", label: "מחיר ממוצע", num: true, get: (r) => ils2(r.avgPrice), sort: (r) => r.avgPrice },
            { key: "share", label: "% מהפדיון", num: true, get: (r) => `${r.share}%`, sort: (r) => r.share },
            { key: "d", label: "מול קודם", num: true, get: (r) => <Delta value={prevMap.get(r.key) ? pct(r.qty, prevMap.get(r.key)!.qty) : null} />, sort: (r) => pct(r.qty, prevMap.get(r.key)?.qty ?? 0) ?? -999 },
          ]}
        />
      </Card>
    </div>
  );
};

// ---------- תשלומים ומע"מ ----------

const Payments = ({ ds }: { ds: Dataset }) => {
  const days = vatByDay(ds.sales, ds.docs);
  const gross = sum(days, (d) => d.gross);
  const methods = Object.entries(PAYMENT_LABEL).map(([key, name]) => {
    const rows = ds.sales.filter((o) => paymentKey(o) === key);
    return { key, name, count: rows.length, total: sum(rows, (o) => o.total) };
  }).filter((m) => m.count);
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi label="מחזור כולל מע״מ" value={ils2(gross)} accent="#E8613C" />
        <Kpi label="חייב במע״מ (לפני מע״מ)" value={ils2(beforeVat(gross))} accent="#3D3B8E" />
        <Kpi label={`מע״מ (18%)`} value={ils2(round2(gross - beforeVat(gross)))} accent="#C0497A" />
        <Kpi label="ממוצע ליום" value={ils2(days.length ? gross / days.length : 0)} accent="#2F9E6B" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {methods.map((m) => (
          <div key={m.key} className="rounded-3xl bg-card border border-border/70 p-4 flex items-center gap-3">
            <span className="h-10 w-10 rounded-2xl flex items-center justify-center text-white" style={{ background: PAY_COLOR[m.key] }}>{m.key === "cash" ? <Banknote size={18} /> : <CreditCard size={18} />}</span>
            <div><div className="text-xs font-bold text-muted-foreground">{m.name} · {m.count}</div><div className="text-lg font-black tabular-nums">{ils2(m.total)}</div></div>
          </div>
        ))}
      </div>
      <Card
        title="ריכוז עסקאות לפי יום"
        action={<ExportBtn onClick={() => exportCsv(`ריכוז_עסקאות_${dayKey(ds.from)}`, ["תאריך", "עסקאות", "כולל מע\"מ", "לפני מע\"מ", "מע\"מ", "מזומן", "אשראי", "חשבוניות קופה", "סה\"כ חשבוניות", "זיכויים", "סה\"כ זיכויים"], days.map((d) => [d.day, d.count, d.gross, d.net, d.vat, d.cash, d.credit, d.invoices, d.invoicesTotal, d.credits, d.creditsTotal]))} />}
      >
        <DataTable
          rows={days}
          initialSort={{ key: "day", dir: -1 }}
          cols={[
            { key: "day", label: "תאריך", get: (d) => <b>{new Date(`${d.day}T00:00:00`).toLocaleDateString("he-IL", { weekday: "short", day: "numeric", month: "numeric" })}</b>, sort: (d) => d.day },
            { key: "count", label: "עסקאות", num: true, get: (d) => num(d.count), sort: (d) => d.count },
            { key: "gross", label: "כולל מע״מ", num: true, get: (d) => <b>{ils2(d.gross)}</b>, sort: (d) => d.gross },
            { key: "net", label: "לפני מע״מ", num: true, get: (d) => ils2(d.net), sort: (d) => d.net },
            { key: "vat", label: "מע״מ", num: true, get: (d) => ils2(d.vat), sort: (d) => d.vat },
            { key: "cash", label: "מזומן", num: true, get: (d) => ils2(d.cash), sort: (d) => d.cash },
            { key: "credit", label: "אשראי", num: true, get: (d) => ils2(d.credit), sort: (d) => d.credit },
            { key: "inv", label: "חשבוניות קופה", num: true, get: (d) => d.invoices ? `${d.invoices} · ${ils2(d.invoicesTotal)}` : "-", sort: (d) => d.invoicesTotal },
            { key: "cr", label: "זיכויים", num: true, get: (d) => d.credits ? <span className="text-rose-700">{d.credits} · -{ils2(d.creditsTotal)}</span> : "-", sort: (d) => d.creditsTotal },
          ]}
          footer={<tr><td className="px-3 pr-5 py-2.5">סה״כ</td><td className="px-3 text-left tabular-nums">{num(sum(days, (d) => d.count))}</td><td className="px-3 text-left tabular-nums">{ils2(gross)}</td><td className="px-3 text-left tabular-nums">{ils2(beforeVat(gross))}</td><td className="px-3 text-left tabular-nums">{ils2(round2(gross - beforeVat(gross)))}</td><td className="px-3 text-left tabular-nums">{ils2(sum(days, (d) => d.cash))}</td><td className="px-3 text-left tabular-nums">{ils2(sum(days, (d) => d.credit))}</td><td /><td className="pl-5" /></tr>}
        />
        <p className="text-xs text-muted-foreground mt-3">המע״מ מחושב מהמחיר הכולל (18%). המספרים לדיווח הרשמי - לפי המסמכים שהופקו ודוחות ה-Z.</p>
      </Card>
    </div>
  );
};

// ---------- X ו-Z ----------

const XZ = ({ ds }: { ds: Dataset }) => {
  const openShift = [...ds.shifts].reverse().find((s) => !s.closed_at) ?? [...ds.shifts].reverse()[0];
  const x = xReport(openShift, ds.tx, ds.docs);
  const [pick, setPick] = useState<number[]>([]);
  const zs = [...ds.z].reverse();
  const compare = pick.length === 2 ? pick.map((n) => ds.z.find((z) => z.z_number === n)!) : null;
  return (
    <div className="space-y-5">
      <Card title={x ? `X נוכחי - משמרת מ-${dateTime(x.shift.opened_at)}${x.shift.closed_at ? " (נסגרה)" : ""}` : "X נוכחי"}>
        {x ? (
          <div className="grid md:grid-cols-2 gap-5">
            <div>
              <div className="text-xs font-bold text-muted-foreground mb-2">תשלומים</div>
              <Line k={`מזומן (${x.cashCount})`} v={ils2(x.cashTotal)} />
              <Line k={`אשראי (${x.creditCount})`} v={ils2(x.creditTotal)} />
              <Line k={`זיכויים (${x.refundCount})`} v={`-${ils2(x.refunds)}`} />
              <Line k="סה״כ" v={ils2(round2(x.cashTotal + x.creditTotal - x.refunds))} bold />
              {x.failed > 0 && <div className="text-xs text-muted-foreground mt-2">{x.failed} חיובים שנכשלו לא נספרו</div>}
            </div>
            <div>
              <div className="text-xs font-bold text-muted-foreground mb-2">ניהול מזומן</div>
              <Line k={`קרן פתיחה${x.shift.opened_by_name ? ` (${x.shift.opened_by_name})` : ""}`} v={ils2(Number(x.shift.opening_cash))} />
              <Line k="עסקאות מזומן" v={ils2(x.cashTotal)} />
              <Line k="החזרים במזומן" v={`-${ils2(x.refunds)}`} />
              <Line k="צפוי במגירה" v={ils2(x.expectedCash)} bold />
              <Line k="פתיחות מגירה" v={String(x.drawerOpens)} />
            </div>
          </div>
        ) : <Empty text="לא נפתחה קופה בתקופה הזו" />}
      </Card>

      <Card title="דוחות Z" action={<span className="text-xs text-muted-foreground">סמנו שני דוחות להשוואה</span>}>
        {zs.length ? (
          <DataTable
            rows={zs}
            onRow={(z) => setPick((p) => p.includes(z.z_number) ? p.filter((n) => n !== z.z_number) : [...p.slice(-1), z.z_number])}
            cols={[
              { key: "sel", label: "", get: (z) => <input type="checkbox" readOnly checked={pick.includes(z.z_number)} /> },
              { key: "n", label: "Z", get: (z) => <b>{z.z_number}</b>, sort: (z) => z.z_number },
              { key: "t", label: "נסגר", get: (z) => dateTime(z.closed_at), sort: (z) => z.closed_at },
              { key: "by", label: "ע״י", get: (z) => z.closed_by_name ?? "-" },
              { key: "inv", label: "חשבוניות", num: true, get: (z) => `${z.report.invoices?.count ?? 0} · ${ils2(Number(z.report.invoices?.total ?? 0))}`, sort: (z) => Number(z.report.invoices?.total ?? 0) },
              { key: "card", label: "אשראי", num: true, get: (z) => ils2(Number(z.report.card_sales?.total ?? 0)) },
              { key: "exp", label: "צפוי", num: true, get: (z) => ils2(Number(z.report.expected_cash ?? 0)) },
              { key: "cnt", label: "נספר", num: true, get: (z) => z.counted_cash == null ? "-" : ils2(Number(z.counted_cash)) },
              { key: "diff", label: "הפרש", num: true, get: (z) => { const d = Number(z.report.difference ?? 0); return <b className={Math.abs(d) >= 1 ? "text-rose-700" : "text-emerald-700"}>{d.toFixed(2)}</b>; }, sort: (z) => Math.abs(Number(z.report.difference ?? 0)) },
            ]}
          />
        ) : <Empty text="אין דוחות Z בתקופה" />}
      </Card>

      {compare && (
        <Card title={`השוואה: Z ${compare[0].z_number} מול Z ${compare[1].z_number}`}>
          {([
            ["חשבוניות", (z: typeof compare[0]) => Number(z.report.invoices?.total ?? 0)],
            ["אשראי", (z: typeof compare[0]) => Number(z.report.card_sales?.total ?? 0)],
            ["זיכויים", (z: typeof compare[0]) => Number(z.report.credits?.total ?? 0)],
            ["מזומן צפוי", (z: typeof compare[0]) => Number(z.report.expected_cash ?? 0)],
          ] as const).map(([k, f]) => (
            <div key={k} className="grid grid-cols-4 gap-2 py-1.5 border-b border-border/50 text-sm">
              <span className="font-bold">{k}</span>
              <span className="tabular-nums text-left">{ils2(f(compare[0]))}</span>
              <span className="tabular-nums text-left">{ils2(f(compare[1]))}</span>
              <span className="text-left"><Delta value={pct(f(compare[1]), f(compare[0]))} /></span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
};

const Line = ({ k, v, bold }: { k: string; v: string; bold?: boolean }) => (
  <div className={`flex justify-between py-1.5 border-b border-border/50 text-sm ${bold ? "font-black text-base" : ""}`}><span>{k}</span><span className="tabular-nums">{v}</span></div>
);

// ---------- מזומן ----------

const Cash = ({ ds }: { ds: Dataset }) => {
  const rows = [
    ...ds.shifts.filter((s) => new Date(s.opened_at) >= ds.from).map((s) => ({ at: s.opened_at, kind: "פתיחת קופה", who: s.opened_by_name, amount: Number(s.opening_cash), note: s.opening_note, diff: null as number | null })),
    ...ds.z.map((z) => ({ at: z.closed_at, kind: `סגירה - Z ${z.z_number}`, who: z.closed_by_name, amount: z.counted_cash == null ? null : Number(z.counted_cash), note: `צפוי ${Number(z.report.expected_cash ?? 0).toFixed(2)}`, diff: z.report.difference == null ? null : Number(z.report.difference) })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  const diffs = ds.z.map((z) => Number(z.report.difference ?? 0));
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi label="פתיחות קופה" value={num(ds.shifts.filter((s) => new Date(s.opened_at) >= ds.from).length)} accent="#3D3B8E" />
        <Kpi label="סגירות Z" value={num(ds.z.length)} accent="#E8613C" />
        <Kpi label="סה״כ הפרשים" value={ils2(round2(diffs.reduce((a, b) => a + b, 0)))} accent="#C0497A" />
        <Kpi label="סגירות בלי הפרש" value={`${diffs.filter((d) => Math.abs(d) < 1).length}/${diffs.length}`} accent="#2F9E6B" />
      </div>
      <Card title="הצהרות מזומן" action={<ExportBtn onClick={() => exportCsv(`הצהרות_מזומן_${dayKey(ds.from)}`, ["זמן", "סוג", "ע\"י", "סכום", "פירוט", "הפרש"], rows.map((r) => [dateTime(r.at), r.kind, r.who, r.amount, r.note, r.diff]))} />}>
        <DataTable
          rows={rows}
          cols={[
            { key: "t", label: "זמן", get: (r) => dateTime(r.at), sort: (r) => r.at },
            { key: "k", label: "סוג", get: (r) => <b>{r.kind}</b> },
            { key: "w", label: "ע״י", get: (r) => r.who ?? "-" },
            { key: "a", label: "סכום", num: true, get: (r) => r.amount == null ? "-" : ils2(r.amount) },
            { key: "n", label: "פירוט", get: (r) => <span className="text-xs text-muted-foreground whitespace-normal">{r.note ?? ""}</span>, className: "max-w-[320px]" },
            { key: "d", label: "הפרש", num: true, get: (r) => r.diff == null ? "" : <b className={Math.abs(r.diff) >= 1 ? "text-rose-700" : "text-emerald-700"}>{r.diff.toFixed(2)}</b> },
          ]}
        />
      </Card>
    </div>
  );
};

// ---------- בקרה ----------

const Control = ({ ds }: { ds: Dataset }) => {
  const alerts = controlAlerts(ds);
  const manual = manualByDay(ds);
  const style = { bad: "bg-rose-50 border-rose-200 text-rose-900", warn: "bg-amber-50 border-amber-200 text-amber-900", info: "bg-sky-50 border-sky-200 text-sky-900" };
  return (
    <div className="space-y-5">
      <Card title={`פעולות לבדיקה (${alerts.length})`}>
        {alerts.length ? (
          <ul className="space-y-2">
            {alerts.map((a, i) => (
              <li key={i} className={`rounded-2xl border px-4 py-3 flex items-start gap-3 ${style[a.level]}`}>
                <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                <div className="flex-1"><div className="font-bold text-sm">{a.title}</div><div className="text-xs opacity-80">{a.detail}</div></div>
                {a.at && <span className="text-xs opacity-70 whitespace-nowrap">{dateTime(a.at)}</span>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="py-8 text-center"><ClipboardCheck className="mx-auto text-emerald-600" size={36} /><div className="mt-2 font-bold">הכל נקי - אין פעולות חריגות</div></div>
        )}
      </Card>
      <Card title="בקרת פעולות ידניות" action={<ExportBtn onClick={() => exportCsv(`בקרה_${dayKey(ds.from)}`, ["תאריך", "שורות בחשבוניות", "פריטים כלליים", "סה\"כ כלליים", "זיכויים", "סה\"כ זיכויים", "פתיחות מגירה"], manual.map((m) => [m.day, m.lines, m.general, m.generalTotal, m.credits, m.creditsTotal, m.drawerOpens]))} />}>
        <DataTable
          rows={manual}
          initialSort={{ key: "day", dir: -1 }}
          cols={[
            { key: "day", label: "תאריך", get: (m) => <b>{shortDay(m.day)}</b>, sort: (m) => m.day },
            { key: "g", label: "פריטים כלליים", num: true, get: (m) => `${m.general} מתוך ${m.lines}`, sort: (m) => m.general },
            { key: "gp", label: "% כלליים", num: true, get: (m) => m.lines ? `${Math.round((m.general / m.lines) * 100)}%` : "-", sort: (m) => (m.lines ? m.general / m.lines : 0) },
            { key: "gt", label: "סה״כ כלליים", num: true, get: (m) => ils2(m.generalTotal), sort: (m) => m.generalTotal },
            { key: "c", label: "זיכויים", num: true, get: (m) => m.credits ? `${m.credits} · ${ils2(m.creditsTotal)}` : "-", sort: (m) => m.creditsTotal },
            { key: "d", label: "פתיחות מגירה", num: true, get: (m) => m.drawerOpens, sort: (m) => m.drawerOpens },
          ]}
        />
      </Card>
    </div>
  );
};

// ---------- מסמכים ----------

const Docs = ({ ds, range }: { ds: Dataset; range: { from: Date; to: Date } }) => {
  const [busy, setBusy] = useState(false);
  const inv = ds.docs.filter((d) => d.doc_type === "tax_invoice_receipt");
  const cr = ds.docs.filter((d) => d.doc_type === "credit_invoice");
  return (
    <div className="space-y-5">
      <div className="grid md:grid-cols-2 gap-5">
        <Card title="רשימת מסמכים להדפסה">
          <p className="text-sm text-muted-foreground">כל המסמכים בתקופה לפי סדר הפקה, עם בדיקת רצף, מספרי עמודים וסימן סוף - כפי שנדרש בהוראות ניהול ספרים.</p>
          <button onClick={() => openDocumentsReport(dayKey(range.from), dayKey(addDays(range.to, -1))).catch((e: Error) => toast.error(e.message))} className="mt-4 h-11 px-5 rounded-2xl bg-foreground text-background font-bold inline-flex items-center gap-2"><Printer size={16} /> פתח להדפסה</button>
        </Card>
        <Card title="גיבוי מלא להורדה">
          <p className="text-sm text-muted-foreground">כל המסמכים, דוחות ה-Z, המשמרות והעסקאות - קובץ גיבוי וקובץ אקסל. מומלץ פעם בשבוע, ולשמור עותק בענן.</p>
          <button disabled={busy} onClick={async () => { setBusy(true); try { const n = await downloadBackup(); toast.success(`הגיבוי ירד (${n} מסמכים)`); } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); } }} className="mt-4 h-11 px-5 rounded-2xl bg-primary text-primary-foreground font-bold inline-flex items-center gap-2 disabled:opacity-50"><Download size={16} /> {busy ? "מכין…" : "הורד גיבוי"}</button>
        </Card>
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
        <Kpi label="חשבוניות מס קבלה" value={num(inv.length)} sub={inv.length ? `${inv[0].doc_number}-${inv[inv.length - 1].doc_number}` : undefined} accent="#3D3B8E" />
        <Kpi label="סה״כ חשבוניות" value={ils2(sum(inv, (d) => Number(d.total)))} accent="#E8613C" />
        <Kpi label="חשבוניות זיכוי" value={num(cr.length)} accent="#C0497A" />
        <Kpi label="סה״כ זיכויים" value={ils2(sum(cr, (d) => Number(d.total)))} accent="#9AA0A6" />
      </div>
      <Card title="מסמכים בתקופה">
        <DataTable
          rows={[...ds.docs].reverse()}
          cols={[
            { key: "n", label: "מסמך", get: (d) => <b>{d.doc_type === "credit_invoice" ? "זיכוי" : "חשבונית"} {d.doc_number}</b>, sort: (d) => d.seq },
            { key: "t", label: "זמן", get: (d) => dateTime(d.issued_at), sort: (d) => d.issued_at },
            { key: "o", label: "הזמנה", get: (d) => d.order_number ? `#${d.order_number}` : "-" },
            { key: "i", label: "פריטים", get: (d) => <span className="text-xs">{d.items.map((x) => (x.qty > 1 ? `${x.qty}× ${x.name}` : x.name)).join(", ")}{d.reason ? ` · ${d.reason}` : ""}</span>, className: "max-w-[340px] truncate" },
            { key: "p", label: "הודפס", num: true, get: (d) => d.print_count },
            { key: "s", label: "סה״כ", num: true, get: (d) => <b className={d.doc_type === "credit_invoice" ? "text-rose-700" : ""}>{d.doc_type === "credit_invoice" ? "-" : ""}{ils2(Number(d.total))}</b>, sort: (d) => Number(d.total) },
          ]}
        />
      </Card>
    </div>
  );
};

// ---------- קטלוג ----------

const Catalog = ({ ds }: { ds: Dataset }) => {
  const [avail, setAvail] = useState<Awaited<ReturnType<typeof loadCatalog>>>([]);
  const [q, setQ] = useState("");
  useEffect(() => { void loadCatalog().then(setAvail); }, []);
  const sold = new Map(itemTable(ds.sales, ds.items).map((r) => [r.key, r]));
  const status = new Map(avail.map((a) => [a.item_id, a]));
  const rows = menuItems.filter((m) => !q || m.name.includes(q)).map((m) => ({ m, a: status.get(m.id), s: sold.get(m.id) }));
  return (
    <Card
      title={`${rows.length} פריטים בתפריט`}
      action={<div className="flex items-center gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש" className="h-8 w-32 rounded-full bg-muted px-3 text-xs outline-none" />
        <ExportBtn onClick={() => exportCsv("קטלוג", ["קוד", "שם", "קטגוריה", "מחיר", "מחיר לפני מע\"מ", "זמין", "נמכר בתקופה"], rows.map(({ m, a, s }) => [m.id, m.name, CATEGORY_LABEL[m.category] ?? m.category, m.price, beforeVat(m.price), a ? (a.available && !a.manually_disabled ? "כן" : "לא") : "כן", s?.qty ?? 0]))} />
      </div>}
    >
      <DataTable
        rows={rows}
        cols={[
          { key: "id", label: "קוד", get: (r) => <span className="text-xs text-muted-foreground font-mono">{r.m.id}</span>, sort: (r) => r.m.id },
          { key: "n", label: "שם", get: (r) => <b>{r.m.name}</b>, sort: (r) => r.m.name },
          { key: "c", label: "קטגוריה", get: (r) => CATEGORY_LABEL[r.m.category] ?? r.m.category, sort: (r) => r.m.category },
          { key: "p", label: "מחיר", num: true, get: (r) => ils2(r.m.price), sort: (r) => r.m.price },
          { key: "nv", label: "לפני מע״מ", num: true, get: (r) => ils2(beforeVat(r.m.price)) },
          { key: "a", label: "זמינות", get: (r) => (!r.a || (r.a.available && !r.a.manually_disabled)) ? <span className="text-xs font-bold text-emerald-700">זמין</span> : <span className="text-xs font-bold text-rose-700">לא זמין</span> },
          { key: "s", label: "נמכר בתקופה", num: true, get: (r) => num(r.s?.qty ?? 0), sort: (r) => r.s?.qty ?? 0 },
        ]}
      />
      <p className="text-xs text-muted-foreground mt-3">מחירים משתנים בקובץ התפריט של האתר; זמינות - במסך המטבח (מלאי).</p>
    </Card>
  );
};

// ---------- עובדים ----------

const Staff = () => {
  const [rows, setRows] = useState<StaffEntry[] | null>(null);
  useEffect(() => { void loadStaffOnShift().then(setRows); }, []);
  const hours = (r: StaffEntry) => ((r.clock_out ? new Date(r.clock_out).getTime() : Date.now()) - new Date(r.clock_in).getTime()) / 3_600_000;
  return (
    <div className="space-y-5">
      <Card title="נוכחות - 18 השעות האחרונות" action={<Link to="/admin/shifts" className="h-8 px-3 rounded-full bg-muted text-xs font-bold inline-flex items-center">סידור עבודה ודוח שעות</Link>}>
        {rows === null ? <div className="h-24 rounded-2xl bg-muted animate-pulse" /> : (
          <DataTable
            rows={rows}
            cols={[
              { key: "n", label: "עובד", get: (r) => <b>{r.name}</b>, sort: (r) => r.name },
              { key: "i", label: "כניסה", get: (r) => time(r.clock_in), sort: (r) => r.clock_in },
              { key: "o", label: "יציאה", get: (r) => r.clock_out ? time(r.clock_out) : <span className="text-emerald-700 font-bold text-xs">במשמרת</span> },
              { key: "h", label: "שעות", num: true, get: (r) => hours(r).toFixed(2), sort: hours },
            ]}
          />
        )}
      </Card>
    </div>
  );
};

// ---------- כספית (ארכיון) ----------

const CASPIT_COLOR = "#7A5AF8";

type ImportState = { phase: "idle" | "waiting" | "importing" | "done" | "error"; received: number; done: number; added: number; message?: string };

const Caspit = ({ range, importing }: { range: { from: Date; to: Date }; importing: boolean }) => {
  const [rows, setRows] = useState<CaspitSale[] | null>(null);
  const [status, setStatus] = useState<Awaited<ReturnType<typeof caspitStatus>> | null>(null);
  const [imp, setImp] = useState<ImportState>({ phase: importing ? "waiting" : "idle", received: 0, done: 0, added: 0 });
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<CaspitSale | null>(null);
  const [importKey, setImportKey] = useState<string | null>(null);
  const makeKey = async () => {
    const { data, error } = await supabase.rpc("caspit_import_key" as never);
    if (error || !data) { toast.error(error?.message || "יצירת המפתח נכשלה"); return; }
    setImportKey(String(data));
  };

  const reload = useCallback(async () => {
    setRows(null);
    const [r, st] = await Promise.all([loadCaspit(range.from, range.to), caspitStatus().catch(() => null)]);
    setRows(r);
    setStatus(st);
  }, [range]);
  useEffect(() => { void reload(); }, [reload]);

  // Import handshake with the Caspit back office tab that opened this page.
  // Only messages from Caspit's exact origin are read; each batch is validated
  // and sent through caspit_import (insert-only, duplicates ignored).
  useEffect(() => {
    if (!importing) return;
    let busy = Promise.resolve();
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== CASPIT_ORIGIN) return;
      const d = e.data as { type?: string; rows?: unknown[]; final?: boolean; total?: number };
      if (d?.type !== "caspit-batch" || !Array.isArray(d.rows)) return;
      const src = e.source as Window | null;
      busy = busy.then(async () => {
        setImp((s) => ({ ...s, phase: "importing", received: s.received + d.rows!.length }));
        try {
          const r = await importCaspit(d.rows!);
          setImp((s) => ({ ...s, done: s.done + d.rows!.length, added: s.added + r.added, phase: d.final ? "done" : "importing" }));
          src?.postMessage({ type: "habikta-ack", added: r.added }, CASPIT_ORIGIN);
          if (d.final) { toast.success("הייבוא מכספית הסתיים"); void reload(); }
        } catch (err) {
          setImp((s) => ({ ...s, phase: "error", message: (err as Error).message }));
          src?.postMessage({ type: "habikta-error", message: (err as Error).message }, CASPIT_ORIGIN);
        }
      });
    };
    window.addEventListener("message", onMsg);
    window.opener?.postMessage({ type: "habikta-ready" }, CASPIT_ORIGIN);
    return () => window.removeEventListener("message", onMsg);
  }, [importing, reload]);

  const onFile = async (f: File) => {
    try {
      const parsed = JSON.parse(await f.text());
      const list: unknown[] = Array.isArray(parsed) ? parsed : parsed?.rows;
      if (!Array.isArray(list)) throw new Error("זה לא קובץ ייצוא של כספית");
      setImp({ phase: "importing", received: list.length, done: 0, added: 0 });
      const r = await importCaspit(list, (n) => setImp((s) => ({ ...s, done: n })));
      setImp((s) => ({ ...s, phase: "done", added: r.added, done: list.length, message: r.skipped ? `${r.skipped} שורות לא תקינות דולגו` : undefined }));
      void reload();
    } catch (e) {
      setImp((s) => ({ ...s, phase: "error", message: (e as Error).message }));
    }
  };

  const shown = useMemo(() => {
    const s = q.trim();
    return (rows ?? []).filter((r) => !s || String(r.invoice_number ?? "").includes(s) || (r.customer_name ?? "").includes(s) || (r.customer_phone ?? "").includes(s) || r.items.some((i) => i.name.includes(s))).reverse();
  }, [rows, q]);

  const total = sum(rows ?? [], (r) => r.amount);
  const count = rows?.length ?? 0;
  const qty = (rows ?? []).reduce((a, r) => a + r.items.reduce((b, i) => b + Number(i.qty), 0), 0);
  const pays = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) for (const [k, v] of caspitPaymentNet(r)) m.set(k, round2((m.get(k) ?? 0) + v));
    return [...m.entries()].map(([name, value]) => ({ name, value })).filter((x) => Math.abs(x.value) > 0.001).sort((a, b) => b.value - a.value);
  }, [rows]);
  const items = useMemo(() => {
    const m = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const r of rows ?? []) for (const i of r.items) {
      const k = i.name;
      const x = m.get(k) ?? { name: k, qty: 0, revenue: 0 };
      x.qty += Number(i.qty);
      x.revenue = round2(x.revenue + Number(i.total));
      m.set(k, x);
    }
    return [...m.values()].sort((a, b) => b.revenue - a.revenue);
  }, [rows]);
  const long = range.to.getTime() - range.from.getTime() > 62 * 86_400_000;
  const chart = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows ?? []) {
      const k = long ? r.sold_at.slice(0, 7) : dayKey(r.sold_at);
      m.set(k, round2((m.get(k) ?? 0) + r.amount));
    }
    return [...m.entries()].sort().map(([k, v]) => ({ label: long ? `${Number(k.slice(5, 7))}/${k.slice(2, 4)}` : shortDay(k), total: v }));
  }, [rows, long]);
  const vatDays = useMemo(() => [...groupByDay(rows ?? []).entries()].sort().map(([day, list]) => {
    const gross = sum(list, (r) => r.amount);
    return { day, count: list.length, gross, net: beforeVat(gross), vat: round2(gross - beforeVat(gross)), first: Math.min(...list.map((r) => r.invoice_number ?? Infinity)), last: Math.max(...list.map((r) => r.invoice_number ?? 0)) };
  }), [rows]);

  return (
    <div className="space-y-5">
      <div className="rounded-3xl p-5 border-2 border-dashed" style={{ borderColor: CASPIT_COLOR, background: "rgba(122,90,248,0.06)" }}>
        <div className="flex items-start gap-3">
          <span className="h-10 w-10 rounded-2xl flex items-center justify-center text-white shrink-0" style={{ background: CASPIT_COLOR }}><Archive size={18} /></span>
          <div className="flex-1 text-sm">
            <div className="font-black text-base">ארכיון מכספית - הקופה הקודמת</div>
            <p className="mt-1 text-muted-foreground">
              אלה מסמכים שכספית כבר הפיקה, במספור שלה. הם מוצגים כאן רק לעיון ונשמרים בנפרד:
              הם לא נכנסים למספור החשבוניות של הקופה החדשה, לא לריכוז המע״מ ולא לדוחות ה-Z - כך שאין כפילות.
              הדיווח הרשמי על התקופה של כספית נשאר מכספית.
            </p>
            {status && (
              <p className="mt-2 font-bold">
                {status.count ? `${num(status.count)} מכירות בארכיון · ${new Date(status.first!).toLocaleDateString("he-IL")} עד ${new Date(status.last!).toLocaleDateString("he-IL")}` : "הארכיון עדיין ריק"}
              </p>
            )}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          {imp.phase === "waiting" && <span className="text-sm font-bold">מחכה לנתונים מכספית…</span>}
          {imp.phase === "importing" && (
            <div className="flex-1 min-w-[220px]">
              <div className="text-sm font-bold">מייבא… {num(imp.done)} מתוך {num(imp.received)}</div>
              <div className="mt-1 h-2 rounded-full bg-muted overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${imp.received ? (imp.done / imp.received) * 100 : 0}%`, background: CASPIT_COLOR }} /></div>
            </div>
          )}
          {imp.phase === "done" && <span className="text-sm font-bold text-emerald-700">הייבוא הסתיים: {num(imp.added)} מכירות חדשות נוספו (כפילויות דולגו){imp.message ? ` · ${imp.message}` : ""}</span>}
          {imp.phase === "error" && <span className="text-sm font-bold text-rose-700">הייבוא נעצר: {imp.message}</span>}
          <button onClick={() => void makeKey()} className="h-9 px-4 rounded-full bg-card border border-border/70 text-xs font-bold hover:bg-secondary">מפתח ייבוא חד-פעמי</button>
          {importKey && <span className="text-xs">מפתח (תקף שעתיים, רק להוספה לארכיון): <code data-caspit-key className="font-mono font-bold select-all">{importKey}</code></span>}
          <label className="h-9 px-4 rounded-full bg-card border border-border/70 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer hover:bg-secondary">
            <Upload size={14} /> ייבוא מקובץ
            <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])} />
          </label>
        </div>
      </div>

      {rows === null ? <div className="h-28 rounded-3xl bg-muted animate-pulse" /> : (
        <>
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            <Kpi label="מכירות בכספית" value={ils(total)} sub={`לפני מע״מ ${ils(beforeVat(total))}`} accent={CASPIT_COLOR} />
            <Kpi label="עסקאות" value={num(count)} accent={CASPIT_COLOR} />
            <Kpi label="ממוצע לעסקה" value={ils2(count ? total / count : 0)} accent={CASPIT_COLOR} />
            <Kpi label="פריטים" value={num(qty)} accent={CASPIT_COLOR} />
          </div>

          <div className="grid xl:grid-cols-3 gap-5">
            <Card title={long ? "מכירות לפי חודש - כספית" : "מכירות לפי יום - כספית"} className="xl:col-span-2">
              {chart.length ? (
                <div className="h-60" dir="ltr">
                  <ResponsiveContainer>
                    <BarChart data={chart} margin={{ left: 0, right: 8, top: 8 }}>
                      <CartesianGrid strokeDasharray="3 6" vertical={false} stroke="hsl(var(--border))" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} reversed />
                      <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} width={56} orientation="right" tickFormatter={(v) => `₪${Math.round(v / 1000)}K`} />
                      <Tooltip content={<ChartTip />} cursor={{ fill: "hsl(var(--muted))" }} />
                      <Bar dataKey="total" name="מכירות" fill={CASPIT_COLOR} radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <Empty />}
            </Card>
            <Card title="אמצעי תשלום (אחרי עודף)">
              {pays.length ? (
                <ul className="space-y-2">
                  {pays.map((p) => <li key={p.name} className="flex justify-between text-sm"><span className="font-bold">{p.name}</span><span className="tabular-nums">{ils2(p.value)}</span></li>)}
                </ul>
              ) : <Empty />}
            </Card>
          </div>

          <Card title="מכר לפי פריט - כספית" action={<ExportBtn onClick={() => exportCsv(`כספית_פריטים_${dayKey(range.from)}`, ["פריט", "כמות", "פדיון"], items.map((i) => [i.name, i.qty, i.revenue]))} />}>
            <DataTable
              rows={items}
              initialSort={{ key: "r", dir: -1 }}
              limit={50}
              cols={[
                { key: "n", label: "פריט", get: (i) => <b>{i.name}</b>, sort: (i) => i.name },
                { key: "q", label: "כמות", num: true, get: (i) => num(i.qty), sort: (i) => i.qty },
                { key: "r", label: "פדיון", num: true, get: (i) => ils(i.revenue), sort: (i) => i.revenue },
                { key: "s", label: "% מהפדיון", num: true, get: (i) => total ? `${round2((i.revenue / total) * 100)}%` : "-" },
              ]}
            />
          </Card>

          <Card title="ריכוז לפי יום - כספית" action={<ExportBtn onClick={() => exportCsv(`כספית_ריכוז_${dayKey(range.from)}`, ["תאריך", "עסקאות", "כולל מע\"מ", "לפני מע\"מ", "מע\"מ", "חשבונית ראשונה", "חשבונית אחרונה"], vatDays.map((d) => [d.day, d.count, d.gross, d.net, d.vat, d.first, d.last]))} />}>
            <DataTable
              rows={vatDays}
              initialSort={{ key: "d", dir: -1 }}
              limit={60}
              cols={[
                { key: "d", label: "תאריך", get: (d) => <b>{new Date(`${d.day}T00:00:00`).toLocaleDateString("he-IL", { weekday: "short", day: "numeric", month: "numeric", year: "2-digit" })}</b>, sort: (d) => d.day },
                { key: "c", label: "עסקאות", num: true, get: (d) => num(d.count), sort: (d) => d.count },
                { key: "g", label: "כולל מע״מ", num: true, get: (d) => <b>{ils2(d.gross)}</b>, sort: (d) => d.gross },
                { key: "n", label: "לפני מע״מ", num: true, get: (d) => ils2(d.net) },
                { key: "v", label: "מע״מ", num: true, get: (d) => ils2(d.vat) },
                { key: "i", label: "חשבוניות כספית", num: true, get: (d) => Number.isFinite(d.first) ? `${d.first}-${d.last}` : "-" },
              ]}
            />
          </Card>

          <Card
            title={`${num(shown.length)} מכירות בכספית`}
            action={<div className="flex items-center gap-2">
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="חשבונית, לקוח או פריט" className="h-8 w-44 rounded-full bg-muted px-3 text-xs outline-none" />
              <ExportBtn onClick={() => exportCsv(`כספית_מכירות_${dayKey(range.from)}`, ["מקור", "חשבונית כספית", "סוג מסמך", "תאריך", "קופה", "קופאי", "לקוח", "טלפון", "סה\"כ", "תשלום", "פריטים"],
                shown.map((r) => ["כספית", r.invoice_number, r.doc_type, dateTime(r.sold_at), r.pos_number, r.cashier_name, r.customer_name, r.customer_phone, r.amount, [...caspitPaymentNet(r)].map(([k, v]) => `${k} ${v}`).join("; "), r.items.map((i) => `${i.qty}× ${i.name}`).join("; ")]))} />
            </div>}
          >
            <DataTable<CaspitSale>
              rows={shown}
              onRow={(r) => setOpen(r)}
              cols={[
                { key: "i", label: "חשבונית כספית", get: (r) => <b>{r.invoice_number ?? "-"}</b>, sort: (r) => r.invoice_number ?? 0 },
                { key: "t", label: "זמן", get: (r) => dateTime(r.sold_at), sort: (r) => r.sold_at },
                { key: "d", label: "מסמך", get: (r) => <span className="text-xs">{r.doc_type ?? ""}</span> },
                { key: "p", label: "תשלום", get: (r) => [...caspitPaymentNet(r).keys()].join(" + ") },
                { key: "it", label: "פריטים", get: (r) => <span className="text-xs">{r.items.map((i) => (i.qty > 1 ? `${i.qty}× ${i.name}` : i.name)).join(", ")}</span>, className: "max-w-[300px] truncate" },
                { key: "a", label: "סה״כ", num: true, get: (r) => <b>{ils2(r.amount)}</b>, sort: (r) => r.amount },
              ]}
            />
          </Card>
        </>
      )}

      {open && (
        <div className="fixed inset-0 z-50 flex" dir="rtl" onClick={() => setOpen(null)}>
          <div className="flex-1 bg-black/30 backdrop-blur-[2px]" />
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-md h-full bg-card shadow-2xl overflow-y-auto">
            <div className="p-5 flex items-start justify-between border-b border-border/60">
              <div>
                <div className="inline-flex items-center gap-1 text-xs font-bold text-white rounded-full px-2 py-0.5" style={{ background: CASPIT_COLOR }}><Archive size={12} /> מכספית</div>
                <div className="text-2xl font-black mt-1">{open.doc_type ?? "מסמך"} {open.invoice_number}</div>
                <div className="text-sm text-muted-foreground">{dateTime(open.sold_at)} · קופה {open.pos_number ?? "-"} · {open.cashier_name ?? ""}</div>
              </div>
              <button onClick={() => setOpen(null)} className="h-9 w-9 rounded-full bg-muted flex items-center justify-center" aria-label="סגור"><X size={18} /></button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                {open.items.map((i, k) => (
                  <div key={k} className="flex justify-between text-sm py-1"><span>{i.qty > 1 ? `${i.qty}× ` : ""}{i.name}{i.discount ? ` (הנחה ${i.discount})` : ""}</span><span className="tabular-nums">{ils2(i.total)}</span></div>
                ))}
                <div className="flex justify-between font-black text-lg border-t border-border/60 mt-2 pt-2"><span>סה״כ</span><span>{ils2(open.amount)}</span></div>
              </div>
              <div>
                <div className="text-xs font-bold text-muted-foreground mb-1">תשלומים</div>
                {open.payments.map((p, k) => <div key={k} className="flex justify-between text-sm py-0.5"><span>{p.name}</span><span className="tabular-nums">{ils2(p.amount)}</span></div>)}
              </div>
              {(open.customer_name || open.customer_phone) && <Info k="לקוח" v={`${open.customer_name ?? ""} ${open.customer_phone ?? ""}`} />}
              {open.remarks && <Info k="הערות" v={open.remarks} />}
              <p className="text-xs text-muted-foreground">המסמך המקורי שמור בכספית. כאן מוצג עותק לעיון בלבד.</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const groupByDay = (rows: CaspitSale[]) => {
  const m = new Map<string, CaspitSale[]>();
  for (const r of rows) {
    const k = dayKey(r.sold_at);
    m.set(k, [...(m.get(k) ?? []), r]);
  }
  return m;
};
