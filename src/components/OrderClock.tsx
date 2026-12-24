import { useEffect, useState } from "react";

export const clockText = (seconds: number) => {
  const abs = Math.abs(seconds);
  return `${Math.floor(abs / 60)}:${(abs % 60).toString().padStart(2, "0")}`;
};

/** Part of the wait that has passed, 0-1. Never quite full before the kitchen says "ready". */
export const clockFill = (createdAt: string, readyAt: string, now: number) => {
  const start = new Date(createdAt).getTime();
  const total = Math.max(1000, new Date(readyAt).getTime() - start);
  return Math.max(0.02, Math.min(0.97, (now - start) / total));
};

interface Order {
  status: string;
  created_at: string;
  estimated_ready_at?: string | null;
}

/** The round clock of an order. Runs from the moment the order was received:
 *  the ring fills and the minutes go down until the estimated ready time. */
const OrderClock = ({ order, size = 200 }: { order: Order; size?: number }) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const eta = order.estimated_ready_at;
  const left = eta ? Math.max(0, Math.floor((new Date(eta).getTime() - now) / 1000)) : null;
  const passed = Math.max(0, Math.floor((now - new Date(order.created_at).getTime()) / 1000));
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const fill = eta ? clockFill(order.created_at, eta, now) : 0.25;

  return (
    <div className="flex flex-col items-center" dir="rtl">
      <div className="relative" style={{ width: size, height: size }}>
        {/* Without an estimate yet, a quarter ring turns round: alive, but no made-up time */}
        <svg width={size} height={size} className={`-rotate-90 ${eta ? "" : "animate-spin [animation-duration:3s]"}`} aria-hidden>
          <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--muted))" strokeWidth={stroke} />
          <circle
            cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="hsl(var(--primary))" strokeWidth={stroke}
            strokeLinecap="round" strokeDasharray={circ} strokeDashoffset={circ * (1 - fill)}
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <p className="mb-1 text-xs text-muted-foreground">{order.status === "preparing" ? "בהכנה" : "ההזמנה התקבלה"}</p>
          <p className="text-5xl font-black leading-none tabular-nums text-foreground">{left === null ? clockText(passed) : left === 0 ? "🔥" : clockText(left)}</p>
          <p className="mt-2 text-xs text-muted-foreground">{left === null ? "מאז ההזמנה" : left === 0 ? "כמעט מוכן!" : "דקות משוערות"}</p>
        </div>
      </div>
      {left !== null && left > 0 && (
        <p className="mt-3 text-base font-bold text-foreground">
          מוכן בערך ב-{new Date(eta!).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" })}
        </p>
      )}
    </div>
  );
};

export default OrderClock;
