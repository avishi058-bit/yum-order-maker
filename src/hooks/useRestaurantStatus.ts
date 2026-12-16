import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { israelBusinessDate } from "@/lib/businessDate";
import { setPattyGrams } from "@/lib/pattyGrams";

export interface RestaurantStatus {
  website_open: boolean;
  website_opened_at: string | null;
  closed_tonight_date: string | null;
  station_open: boolean;
  cash_enabled: boolean;
  credit_enabled: boolean;
  kiosk_cash_enabled: boolean;
  kiosk_credit_enabled: boolean;
  kiosk_paybox_enabled: boolean;
  high_load: boolean;
  /** Kitchen still has new/preparing orders (kitchen_has_open_orders RPC). */
  has_open_orders: boolean;
  preorder_enabled: boolean;
  preorder_start_time: string; // "HH:MM" or "HH:MM:SS"
  preorder_end_time: string;
  delivery_enabled: boolean;
  soldier_fund_enabled: boolean;
  patty_grams: number; // 220 or 200, set from the kitchen screen
}

const SELECT_COLS = "website_opened_at, closed_tonight_date, website_open, station_open, cash_enabled, credit_enabled, kiosk_cash_enabled, kiosk_credit_enabled, kiosk_paybox_enabled, high_load, preorder_enabled, preorder_start_time, preorder_end_time, delivery_enabled, soldier_fund_enabled, patty_grams";

const CACHE_KEY = "habakta_restaurant_status";

const DEFAULT_STATUS: RestaurantStatus = { website_opened_at: null, closed_tonight_date: null, website_open: true, station_open: true, cash_enabled: true, credit_enabled: true, kiosk_cash_enabled: true, kiosk_credit_enabled: true, kiosk_paybox_enabled: false, high_load: false, has_open_orders: true, preorder_enabled: false, preorder_start_time: "10:00", preorder_end_time: "22:00", delivery_enabled: false, soldier_fund_enabled: true, patty_grams: 220 };

// Read the last known status synchronously so a closed restaurant never
// flashes as "open" for the ~1.5s the network request takes.
const readCache = (): RestaurantStatus | null => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // Drop stale snapshots (older than 2h or legacy without timestamp) so an
    // old "closed" value can never lock a customer out.
    if (!parsed._ts || Date.now() - parsed._ts > 2 * 60 * 60 * 1000) {
      localStorage.removeItem(CACHE_KEY);
      return null;
    }
    delete parsed._ts;
    return { ...DEFAULT_STATUS, ...parsed } as RestaurantStatus;
  } catch {
    return null;
  }
};

const writeCache = (s: RestaurantStatus) => {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify({ ...s, _ts: Date.now() })); } catch { /* ignore */ }
};

// Apply the last known patty weight before the first render, so the menu
// never flashes 220 g when the kitchen has switched to 200 g.
{
  const initial = readCache();
  if (initial) setPattyGrams(initial.patty_grams);
}

export const useRestaurantStatus = () => {
  const cached = useRef(readCache());
  const [status, setStatus] = useState<RestaurantStatus>(cached.current ?? DEFAULT_STATUS);
  const [loading, setLoading] = useState(true);
  // True until we have a trustworthy value (fresh fetch, or a cached one).
  const [resolved, setResolved] = useState(cached.current !== null);
  const channelId = useRef(`restaurant-status-${Math.random().toString(36).slice(2)}`);


  useEffect(() => {
    const fetch = async () => {
      let data: unknown = null;
      for (let attempt = 0; attempt < 3 && !data; attempt++) {
        const res = await supabase
          .from("restaurant_status")
          .select(SELECT_COLS)
          .limit(1)
          .single();
        data = res.data;
        if (!data) await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
      }
      if (data) {
        // Only asked when the website is closed - it decides "busy" vs "done for today".
        let hasOpen = true;
        if (!(data as RestaurantStatus).website_open) {
          const r = (await supabase.rpc("kitchen_has_open_orders" as never)) as unknown as { data: unknown; error: unknown };
          if (!r.error && typeof r.data === "boolean") hasOpen = r.data;
        }
        const next = { ...(data as RestaurantStatus), has_open_orders: hasOpen };
        setStatus(next);
        writeCache(next);
        setPattyGrams((data as RestaurantStatus).patty_grams);
      }
      setResolved(true);
      setLoading(false);

    };

    fetch();

    // Re-sync when the tab returns to foreground / network reconnects, and
    // periodically - realtime can silently drop on mobile background tabs,
    // leaving a stale "closed" status on screen.
    const onVisible = () => { if (document.visibilityState === "visible") fetch(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", fetch);
    window.addEventListener("online", fetch);
    const poll = setInterval(fetch, 60_000);

    const channel = supabase
      .channel(channelId.current)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "restaurant_status" },
        (payload) => {
          const n = payload.new as Partial<RestaurantStatus>;
          setStatus((prev) => {
            const next: RestaurantStatus = {
              website_opened_at: "website_opened_at" in n ? n.website_opened_at ?? null : prev.website_opened_at,
              closed_tonight_date: "closed_tonight_date" in n ? n.closed_tonight_date ?? null : prev.closed_tonight_date,
              website_open: n.website_open ?? prev.website_open,
              station_open: n.station_open ?? prev.station_open,
              cash_enabled: n.cash_enabled ?? prev.cash_enabled,
              credit_enabled: n.credit_enabled ?? prev.credit_enabled,
              kiosk_cash_enabled: n.kiosk_cash_enabled ?? prev.kiosk_cash_enabled,
              kiosk_credit_enabled: n.kiosk_credit_enabled ?? prev.kiosk_credit_enabled,
              kiosk_paybox_enabled: n.kiosk_paybox_enabled ?? prev.kiosk_paybox_enabled,
              high_load: n.high_load ?? prev.high_load,
              preorder_enabled: n.preorder_enabled ?? prev.preorder_enabled,
              preorder_start_time: n.preorder_start_time ?? prev.preorder_start_time,
              preorder_end_time: n.preorder_end_time ?? prev.preorder_end_time,
              delivery_enabled: n.delivery_enabled ?? prev.delivery_enabled,
              soldier_fund_enabled: n.soldier_fund_enabled ?? prev.soldier_fund_enabled,
              patty_grams: n.patty_grams ?? prev.patty_grams,
              has_open_orders: prev.has_open_orders,
            };
            setPattyGrams(next.patty_grams);
            writeCache(next);
            return next;
          });
          // Website or kiosk just closed: re-check whether the kitchen still has orders.
          if (n.website_open === false || n.station_open === false) fetch();
        }
      )
      .subscribe();

    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", fetch);
      window.removeEventListener("online", fetch);
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, []);


  const notifyReopen = async () => {
    try {
      await supabase.functions.invoke("notify-reopen");
    } catch (e) {
      console.error("notify-reopen failed", e);
    }
  };

  const toggleWebsite = async (open: boolean) => {
    const wasClosed = !status.website_open;
    await supabase.from("restaurant_status").update({ website_open: open }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, website_open: open, ...(open && wasClosed ? { website_opened_at: new Date().toISOString(), closed_tonight_date: null } : {}) }));
    if (open && wasClosed) notifyReopen();
  };

  const toggleStation = async (open: boolean) => {
    await supabase.from("restaurant_status").update({ station_open: open }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, station_open: open }));
  };

  const toggleCash = async (enabled: boolean) => {
    await supabase.from("restaurant_status").update({ cash_enabled: enabled }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, cash_enabled: enabled }));
  };

  const toggleCredit = async (enabled: boolean) => {
    await supabase.from("restaurant_status").update({ credit_enabled: enabled }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, credit_enabled: enabled }));
  };

  const toggleKioskCash = async (enabled: boolean) => {
    await supabase.from("restaurant_status").update({ kiosk_cash_enabled: enabled }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, kiosk_cash_enabled: enabled }));
  };

  const toggleKioskCredit = async (enabled: boolean) => {
    await supabase.from("restaurant_status").update({ kiosk_credit_enabled: enabled }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, kiosk_credit_enabled: enabled }));
  };

  const toggleKioskPaybox = async (enabled: boolean) => {
    await supabase.from("restaurant_status").update({ kiosk_paybox_enabled: enabled }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, kiosk_paybox_enabled: enabled }));
  };

  const closeAll = async () => {
    await supabase.from("restaurant_status").update({ website_open: false, station_open: false }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, website_open: false, station_open: false }));
  };

  const openAll = async () => {
    const wasClosed = !status.website_open;
    await supabase.from("restaurant_status").update({ website_open: true, station_open: true }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, website_open: true, station_open: true, ...(wasClosed ? { website_opened_at: new Date().toISOString(), closed_tonight_date: null } : {}) }));
    if (wasClosed) notifyReopen();
  };

  const setClosedTonight = async (on: boolean) => {
    const updates = on
      ? { website_open: false, station_open: false, closed_tonight_date: israelBusinessDate(new Date()) }
      : { closed_tonight_date: null };
    const { data, error } = await supabase.from("restaurant_status").update(updates as never)
      .neq("id", "00000000-0000-0000-0000-000000000000").select(SELECT_COLS).limit(1).single();
    if (error) throw error;
    if (!data) throw new Error("Restaurant status update returned no row");
    const next = data as unknown as RestaurantStatus;
    setStatus(next);
    writeCache(next);
  };

  const setPattyWeight = async (grams: 200 | 220) => {
    const { error } = await supabase.from("restaurant_status").update({ patty_grams: grams } as never).neq("id", "00000000-0000-0000-0000-000000000000");
    if (error) throw error;
    setStatus((prev) => ({ ...prev, patty_grams: grams }));
    setPattyGrams(grams);
  };

  const toggleHighLoad = async (on: boolean) => {
    await supabase.from("restaurant_status").update({ high_load: on }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, high_load: on }));
  };

  const togglePreorder = async (on: boolean) => {
    await supabase.from("restaurant_status").update({ preorder_enabled: on }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, preorder_enabled: on }));
  };

  const setPreorderWindow = async (start: string, end: string) => {
    await supabase.from("restaurant_status").update({ preorder_start_time: start, preorder_end_time: end }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, preorder_start_time: start, preorder_end_time: end }));
  };

  const toggleDelivery = async (on: boolean) => {
    await supabase.from("restaurant_status").update({ delivery_enabled: on }).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, delivery_enabled: on }));
  };

  const toggleSoldierFund = async (on: boolean) => {
    await supabase.from("restaurant_status").update({ soldier_fund_enabled: on } as any).neq("id", "00000000-0000-0000-0000-000000000000");
    setStatus((prev) => ({ ...prev, soldier_fund_enabled: on }));
  };

  return { status, loading, resolved, setClosedTonight, toggleSoldierFund, toggleWebsite, toggleStation, toggleCash, toggleCredit, toggleKioskCash, toggleKioskCredit, toggleKioskPaybox, toggleHighLoad, togglePreorder, setPreorderWindow, toggleDelivery, closeAll, openAll, setPattyWeight };
};
