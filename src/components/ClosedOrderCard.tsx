import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell, Check, ChevronLeft } from "lucide-react";
import type { SiteOpenState } from "@/lib/siteOpenState";
import { DAY_NAMES_HE } from "@/hooks/useBusinessHours";

interface ClosedOrderCardProps {
  state: SiteOpenState;
  nextOpenTime?: number | null;
  minutesUntilOpen: number | null;
  nextOpenDay: number | null;
  nextOpenAt: string | null;
  todayIndex: number;
  onBuildOrder: () => void;
  /** Omitted on the station: the "notify me" button is customer-only. */
  onNotifyMe?: () => void;
  /** Already on the list for the opening SMS. */
  notified?: boolean;
}

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Exact time of the next opening, in the same (browser-local) clock that
 * useBusinessHours uses for minutesUntilOpen, so both always agree.
 */
const nextOpeningTime = (day: number, hm: string, now: Date): Date => {
  const [h, m] = hm.split(":").map((v) => parseInt(v, 10) || 0);
  const t = new Date(now);
  t.setHours(h, m, 0, 0);
  t.setDate(t.getDate() + ((day - now.getDay() + 7) % 7));
  if (t.getTime() <= now.getTime()) t.setDate(t.getDate() + 7);
  return t;
};

/** One digit that slides in from above when it changes. */
const Digit = ({ value, reduce }: { value: string; reduce: boolean }) => (
  <span className="relative inline-block h-[1.1em] w-[0.62em] overflow-hidden">
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span
        key={value}
        initial={reduce ? false : { y: "-100%", opacity: 0 }}
        animate={{ y: "0%", opacity: 1 }}
        exit={reduce ? undefined : { y: "100%", opacity: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="absolute inset-0 flex items-center justify-center"
      >
        {value}
      </motion.span>
    </AnimatePresence>
  </span>
);

/** When the kitchen is closed: when it opens, a live countdown, SMS on opening, and saving an order to send later. */
const ClosedOrderCard = ({
  state,
  nextOpenTime,
  minutesUntilOpen,
  nextOpenDay,
  nextOpenAt,
  todayIndex,
  onBuildOrder,
  onNotifyMe,
  notified = false,
}: ClosedOrderCardProps) => {
  const reduce = useReducedMotion() ?? false;
  const opensLabel =
    nextOpenAt && nextOpenDay !== null
      ? nextOpenDay === todayIndex
        ? `נפתחים היום ב-${nextOpenAt}`
        : nextOpenDay === (todayIndex + 1) % 7
          ? `נפתחים מחר ב-${nextOpenAt}`
          : `נפתחים ביום ${DAY_NAMES_HE[nextOpenDay]} ב-${nextOpenAt}`
      : null;

  const showCountdown = state !== "busy" && state !== "opening" && minutesUntilOpen !== null && nextOpenAt !== null && nextOpenDay !== null;

  const target = useMemo(
    () => (showCountdown && nextOpenDay !== null && nextOpenAt !== null ? nextOpenTime ?? nextOpeningTime(nextOpenDay, nextOpenAt, new Date()).getTime() : null),
    [showCountdown, nextOpenDay, nextOpenAt, nextOpenTime],
  );

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (target === null) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [target]);

  const left = target === null ? 0 : Math.max(0, Math.floor((target - now) / 1000));
  const days = Math.floor(left / 86400);
  const clock = [Math.floor((left % 86400) / 3600), Math.floor((left % 3600) / 60), left % 60];
  const daysText = days === 1 ? "יום אחד ועוד" : days === 2 ? "יומיים ועוד" : days > 2 ? `${days} ימים ועוד` : null;

  // One line says why we're closed, the big one says when we open.
  const status = state === "busy" ? "סגור כרגע עקב עומס" : state === "opening" ? "המטבח מתארגן לערב" : state === "closedTonight" ? "הבקתה סגורה הערב" : "סגור כרגע";
  const headline = state === "busy" ? "נחזור בקרוב" : state === "opening" ? "עוד רגע פותחים!" : opensLabel;

  return (
    <section dir="rtl" className="mx-4 my-8 max-w-md sm:mx-auto overflow-hidden rounded-[28px] bg-card shadow-[0_12px_32px_rgba(0,0,0,0.35)]">
      <div className="bg-[radial-gradient(120%_100%_at_50%_0%,hsl(32_95%_52%/0.2),transparent_70%)] px-6 pb-6 pt-7 text-center">
        <p className="text-sm font-medium text-muted-foreground">{status}</p>
        {headline && <h2 className="mt-1 text-[27px] font-black leading-tight text-foreground">{headline}</h2>}

        {showCountdown && (left > 0 ? (
          <div className="mt-4 flex items-center justify-center gap-2.5" role="timer" aria-label={`נפתחים בעוד ${days > 0 ? `${days} ימים ` : ""}${clock[0]} שעות ${clock[1]} דקות`}>
            {daysText && <span className="text-sm font-semibold text-muted-foreground">{daysText}</span>}
            <span dir="ltr" className="flex text-[34px] font-black leading-none tabular-nums text-primary" aria-hidden>
              {clock.map((n, i) => (
                <span key={i} className="flex">
                  {i > 0 && <span className="px-0.5 opacity-45">:</span>}
                  {pad(n).split("").map((d, j) => <Digit key={j} value={d} reduce={reduce} />)}
                </span>
              ))}
            </span>
          </div>
        ) : (
          <p className="mt-3 text-2xl font-black text-primary">נפתחים ממש עכשיו! 🎉</p>
        ))}

        <button
          type="button"
          onClick={onBuildOrder}
          className="mt-6 h-[52px] w-full rounded-full bg-primary text-[17px] font-black text-primary-foreground transition-transform active:scale-[0.98]"
        >
          הרכיבו ושמרו הזמנה
        </button>
        <p className="mt-2.5 text-[13px] leading-snug text-muted-foreground">כשנפתחים, חוזרים לאתר ושולחים אותה בלחיצה</p>
      </div>

      {onNotifyMe && (
        <button
          type="button"
          onClick={onNotifyMe}
          disabled={notified}
          className="flex min-h-[64px] w-full items-center gap-3 border-t border-border px-6 py-3 text-right transition-colors enabled:hover:bg-secondary/60 enabled:active:bg-secondary"
        >
          <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${notified ? "bg-green-600 text-white" : "bg-green-600/15 text-green-500"}`}>
            {notified ? <Check size={20} strokeWidth={3} aria-hidden /> : <Bell size={19} aria-hidden />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold leading-tight text-foreground">{notified ? "נעדכן אותך ב-SMS כשנפתח" : "עדכנו אותי ב-SMS כשנפתח"}</span>
            <span className="mt-0.5 block text-xs text-muted-foreground">הודעה אחת בלבד, ברגע שפותחים</span>
          </span>
          {!notified && <ChevronLeft size={18} aria-hidden className="shrink-0 text-muted-foreground" />}
        </button>
      )}
    </section>
  );
};

export default ClosedOrderCard;
