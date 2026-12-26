import AccessibilitySlot from "@/components/AccessibilitySlot";
import { siteOpenState } from "@/lib/siteOpenState";
import { Button } from "@/components/ui/button";
import { useEffect, useRef, useState } from "react";
import { Clock, ChevronDown } from "lucide-react";
import { useBusinessHours, DAY_NAMES_HE, formatCountdown } from "@/hooks/useBusinessHours";
import { useRestaurantStatus } from "@/hooks/useRestaurantStatus";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const BusinessStatusBar = () => {
  const { status: restaurantStatus, resolved } = useRestaurantStatus();
  const { comingDays, status, now, loading } = useBusinessHours({ closedTonightDate: restaurantStatus.closed_tonight_date });
  const state = resolved ? siteOpenState(restaurantStatus, status, now) : "outsideHours";
  const isOpen = resolved && state === "open";
  const label = !resolved ? "בודקים זמינות" : ({ open: "פתוחים עכשיו להזמנות", closedTonight: "סגורים הערב", busy: "סגור זמנית עקב עומס", opening: "עוד רגע פותחים", outsideHours: "כרגע סגור" })[state];
  const [open, setOpen] = useState(false);
  // Publish this sticky bar's height, so the menu's sticky category chips sit
  // right under it instead of being covered by it.
  const barRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = barRef.current;
    const root = document.documentElement;
    if (!el) return;
    const set = () => root.style.setProperty("--status-bar-h", `${el.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(el);
    return () => { ro.disconnect(); root.style.setProperty("--status-bar-h", "0px"); };
  }, [loading]);

  // Until the hours arrive: the same bar, empty, so the page doesn't jump and the
  // accessibility button is in its place from the first moment.
  if (loading) {
    return (
      <div dir="rtl" className="status-bar sticky top-0 z-40 w-full border-b border-border bg-card/95 backdrop-blur-md">
        <div className="mx-auto flex min-h-[53px] max-w-screen-lg items-center justify-end px-3 py-1.5">
          <AccessibilitySlot page className="h-9 w-9" />
        </div>
      </div>
    );
  }

  const todayLabel = status.todayHours.open
    ? `היום ${status.todayHours.from}-${status.todayHours.to}`
    : "היום סגור";

  return (
    <div ref={barRef} dir="rtl" className="status-bar sticky top-0 z-40 w-full">
      {restaurantStatus.high_load && (
        <div className="w-full bg-amber-50 text-amber-900 border-b border-amber-200 px-3 py-2 text-center text-xs sm:text-sm font-semibold">
          המטבח בעומס - ההזמנות יוצאות בקצב, אבל ייתכן שתחכו קצת יותר מהרגיל 😉
        </div>
      )}
      <div className="w-full border-b border-border bg-card/95 backdrop-blur-md">

      <div className="large-wrap mx-auto flex max-w-screen-lg items-center justify-between gap-2 px-3 py-1.5 text-xs sm:text-sm">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-block h-2 w-2 shrink-0 rounded-full ${
              isOpen ? "bg-green animate-pulse" : state === "opening" ? "bg-primary" : "bg-destructive"
            }`}
            aria-hidden
          />
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className={`font-bold ${isOpen ? "text-green" : state === "opening" ? "text-primary" : "text-destructive"}`}>
              {label}
            </span>
            {resolved && (state === "outsideHours" || state === "closedTonight") && status.minutesUntilOpen !== null && (
              <span className="text-muted-foreground">
                · נפתח בעוד {formatCountdown(status.minutesUntilOpen)}
              </span>
            )}
            <span className="text-muted-foreground truncate">· {todayLabel}</span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button
              variant="outline"
              type="button"
              className="flex shrink-0 items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-foreground transition-colors hover:bg-accent"
            >
              <Clock size={12} />
              <span>שעות פעילות</span>
              <ChevronDown size={12} className={`transition-transform ${open ? "rotate-180" : ""}`} />
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-sm" dir="rtl">
            <DialogHeader>
              <DialogTitle>שעות פעילות</DialogTitle>
            </DialogHeader>
            <ul className="divide-y divide-border">
              {comingDays.map(({ date, dayIndex, hours: day, isToday }) => {
                const name = DAY_NAMES_HE[dayIndex];
                return (
                  <li
                    key={date}
                    className={`flex items-center justify-between py-2.5 text-sm ${
                      isToday ? "font-bold text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    <span>
                      {name}
                      {isToday && <span className="mr-2 text-xs text-primary">(היום)</span>}
                    </span>
                    <span>
                      {day.open ? `${day.from} - ${day.to}` : "סגור"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </DialogContent>
        </Dialog>
        <AccessibilitySlot page className="h-9 w-9" />
        </div>
      </div>
      </div>
    </div>
  );
};

export default BusinessStatusBar;
