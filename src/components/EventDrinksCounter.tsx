import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- same untyped client pattern as EventsKitchenPanel
const supa = supabase as any;

type TodayEvent = { id: string; customer_name: string; guests_count: number; start_time: string | null };

const storageKey = (id: string) => `eventDrinks:${id}`;
const readCount = (id: string) => {
  try {
    const n = Number(localStorage.getItem(storageKey(id)) || 0);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
};
const writeCount = (id: string, n: number) => {
  try {
    localStorage.setItem(storageKey(id), String(n));
  } catch {
    /* storage full or blocked: the count still shows for this visit */
  }
};

/**
 * Small 🥤 icon button on the kitchen screen. It shows only on a day that
 * has a signed or deposit-paid event, and opens a counter for the drinks each
 * event's guests take (tap +1, minus for mistakes, reset with confirm).
 * The count is kept on this device per event, so a reload doesn't lose it.
 */
const EventDrinksCounter = () => {
  const [events, setEvents] = useState<TodayEvent[]>([]);
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState<Record<string, number>>({});

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const today = format(new Date(), "yyyy-MM-dd");
      const { data } = await supa
        .from("event_bookings")
        .select("id, customer_name, guests_count, start_time")
        .eq("event_date", today)
        .in("status", ["signed", "deposit_paid"])
        .order("start_time", { ascending: true });
      if (!alive) return;
      const list: TodayEvent[] = data || [];
      setEvents(list);
      setCounts(Object.fromEntries(list.map((e) => [e.id, readCount(e.id)])));
    };
    load();
    // Re-check every 10 minutes so the button appears or goes at midnight.
    const t = window.setInterval(load, 10 * 60 * 1000);
    return () => { alive = false; window.clearInterval(t); };
  }, []);

  if (events.length === 0) return null;

  const change = (id: string, delta: number) => {
    setCounts((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      writeCount(id, next);
      return { ...prev, [id]: next };
    });
  };
  const reset = (id: string, name: string) => {
    if (!window.confirm(`לאפס את ספירת השתייה של ${name}?`)) return;
    writeCount(id, 0);
    setCounts((prev) => ({ ...prev, [id]: 0 }));
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="p-2 rounded-lg text-base leading-none transition-colors bg-sky-500/20 hover:bg-sky-500/30"
        title="מונה שתייה לאירוע של היום"
        aria-label="מונה שתייה לאירוע של היום"
      >
        🥤
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="max-w-md">
          <DialogHeader>
            <DialogTitle>🥤 מונה שתייה לאירוע</DialogTitle>
          </DialogHeader>
          <div className="space-y-5">
            {events.map((e) => (
              <div key={e.id} className="rounded-xl border p-4 space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <div className="font-bold">{e.customer_name}</div>
                  <div className="text-xs text-muted-foreground">
                    {e.guests_count} סועדים{e.start_time ? ` · ${e.start_time}` : ""}
                  </div>
                </div>
                <button
                  onClick={() => change(e.id, 1)}
                  className="w-full rounded-2xl bg-sky-600 hover:bg-sky-500 active:scale-[0.98] transition text-white py-8"
                  aria-label={`הוספת שתייה אחת ל${e.customer_name}`}
                >
                  <div className="text-6xl font-black leading-none">{counts[e.id] || 0}</div>
                  <div className="text-sm mt-2 opacity-90">לחיצה = עוד שתייה אחת</div>
                </button>
                <div className="flex gap-2">
                  <button
                    onClick={() => change(e.id, -1)}
                    disabled={!counts[e.id]}
                    className="flex-1 rounded-xl border py-3 font-bold disabled:opacity-40"
                  >
                    − הורד אחת
                  </button>
                  <button
                    onClick={() => reset(e.id, e.customer_name)}
                    disabled={!counts[e.id]}
                    className="rounded-xl border px-4 py-3 text-sm disabled:opacity-40"
                  >
                    איפוס
                  </button>
                </div>
              </div>
            ))}
            <p className="text-xs text-muted-foreground">הספירה נשמרת במכשיר הזה לכל אירוע.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default EventDrinksCounter;
