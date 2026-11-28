// Bills and coins for the register (opening declaration and cash payment).
// Drawn in the colours of the Israeli notes and coins so the cashier finds them
// at a glance; they are simple illustrations, not copies of the real notes.
import { Minus, Plus } from "lucide-react";

export const DENOMINATIONS = [200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.1] as const;
export type Counts = Record<string, number>;

export const countsTotal = (c: Counts) =>
  Math.round(Object.entries(c).reduce((s, [v, n]) => s + Number(v) * n, 0) * 100) / 100;

export const countsSummary = (c: Counts) =>
  DENOMINATIONS.filter((d) => (c[d] ?? 0) > 0).map((d) => `${c[d]}×${label(d)}`).join(", ");

export const label = (v: number) => (v === 0.5 ? "½ ₪" : v === 0.1 ? "10 אג׳" : `₪${v}`);

const BILL_COLORS: Record<number, { bg: string; ink: string; accent: string }> = {
  200: { bg: "#3B82C4", ink: "#0B2E59", accent: "#9CCBF0" },
  100: { bg: "#E8A92B", ink: "#6B3D00", accent: "#F8DB8A" },
  50: { bg: "#4DAF5A", ink: "#14451D", accent: "#B4E39B" },
  20: { bg: "#D9534F", ink: "#5C1310", accent: "#F4B2A1" },
};

export const BillArt = ({ v, className = "" }: { v: number; className?: string }) => {
  const c = BILL_COLORS[v];
  return (
    <svg viewBox="0 0 64 120" className={className} role="img" aria-label={`שטר ${v} שקלים`}>
      <defs>
        <linearGradient id={`b${v}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={c.accent} />
          <stop offset="0.55" stopColor={c.bg} />
          <stop offset="1" stopColor={c.ink} stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <rect x="1" y="1" width="62" height="118" rx="5" fill={`url(#b${v})`} stroke={c.ink} strokeOpacity="0.35" />
      <circle cx="32" cy="70" r="17" fill={c.accent} opacity="0.55" />
      <circle cx="32" cy="64" r="8" fill={c.ink} opacity="0.35" />
      <path d="M18 88c3-10 25-10 28 0" fill={c.ink} opacity="0.3" />
      <text x="32" y="26" textAnchor="middle" fontSize="20" fontWeight="900" fill={c.ink}>{v}</text>
      <text x="32" y="40" textAnchor="middle" fontSize="8" fontWeight="700" fill={c.ink} opacity="0.8">שקלים חדשים</text>
      <text x="52" y="112" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">{v}</text>
    </svg>
  );
};

export const CoinArt = ({ v, className = "" }: { v: number; className?: string }) => {
  // 10 ₪ is bimetal (gold centre, silver ring); ½ ₪ and 10 agorot are gold; 1/2/5 ₪ are silver.
  const gold = { face: "#E3C25C", edge: "#A9862A", ink: "#5E4410" };
  const silver = { face: "#D7DBE0", edge: "#8C939C", ink: "#3B4148" };
  const ring = v === 10 ? silver : v < 1 ? gold : silver;
  const center = v === 10 ? gold : ring;
  const text = v === 0.5 ? "½" : v === 0.1 ? "10" : String(v);
  // 10 agorot is small and gold; 10 ₪ is the bimetal coin.
  const sub = v === 0.1 ? "אגורות" : v === 10 ? "שקלים" : "שקל";
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={label(v)}>
      <circle cx="32" cy="32" r="30" fill={ring.face} stroke={ring.edge} strokeWidth="3" />
      {v === 5 && <polygon points="32,6 54,16 58,40 44,58 20,58 6,40 10,16" fill="none" stroke={ring.edge} strokeWidth="1.5" opacity="0.6" />}
      <circle cx="32" cy="32" r={v === 10 ? 20 : 24} fill={center.face} stroke={center.edge} strokeWidth="1.2" opacity="0.95" />
      <text x="32" y="37" textAnchor="middle" fontSize={text.length > 1 ? 18 : 22} fontWeight="900" fill={center.ink}>{text}</text>
      <text x="32" y="49" textAnchor="middle" fontSize="7" fontWeight="700" fill={center.ink}>{sub}</text>
    </svg>
  );
};

/**
 * Tray of all bills and coins. Tap the picture to add one, use - / + or type the
 * count. `compact` makes it fit inside the payment dialog.
 */
export const CashTray = ({ counts, onChange, compact = false }: { counts: Counts; onChange: (c: Counts) => void; compact?: boolean }) => {
  const set = (v: number, n: number) => {
    const next = { ...counts };
    if (n > 0) next[v] = Math.min(n, 999); else delete next[v];
    onChange(next);
  };
  const cell = (v: number) => {
    const n = counts[v] ?? 0;
    const isBill = v >= 20;
    return (
      <div key={v} className="flex flex-col items-center gap-1.5">
        <button
          type="button"
          onClick={() => set(v, n + 1)}
          className={`relative active:scale-95 transition ${n > 0 ? "drop-shadow-[0_0_6px_hsl(var(--primary)/0.6)]" : ""}`}
          aria-label={`הוסף ${label(v)}`}
        >
          {isBill
            ? <BillArt v={v} className={compact ? "h-24 w-auto" : "h-32 w-auto"} />
            : <CoinArt v={v} className={v === 0.1 ? (compact ? "h-10 w-10 my-1" : "h-12 w-12 my-2") : compact ? "h-12 w-12" : "h-16 w-16"} />}
          {n > 0 && (
            <span className="absolute -top-2 -left-2 min-w-7 h-7 px-1.5 rounded-full bg-primary text-primary-foreground text-sm font-black flex items-center justify-center shadow">{n}</span>
          )}
        </button>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => set(v, n - 1)} disabled={n === 0} className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center disabled:opacity-30" aria-label={`הפחת ${label(v)}`}><Minus size={14} /></button>
          {!compact && (
            <input
              inputMode="numeric"
              value={n || ""}
              placeholder="0"
              onChange={(e) => set(v, Number(e.target.value.replace(/\D/g, "")) || 0)}
              className="w-12 h-8 rounded-lg bg-muted text-center font-bold outline-none focus:ring-2 focus:ring-primary"
              aria-label={`כמות ${label(v)}`}
            />
          )}
          <button type="button" onClick={() => set(v, n + 1)} className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center" aria-label={`הוסף ${label(v)}`}><Plus size={14} /></button>
        </div>
        {!compact && <span className="text-xs text-muted-foreground font-bold">{(Math.round(v * n * 100) / 100).toFixed(2)} ₪</span>}
      </div>
    );
  };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2 justify-items-center">{DENOMINATIONS.filter((d) => d >= 20).map(cell)}</div>
      <div className="grid grid-cols-6 gap-2 justify-items-center">{DENOMINATIONS.filter((d) => d < 20).map(cell)}</div>
    </div>
  );
};
