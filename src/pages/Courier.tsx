import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";
import { Bell, Bike, Check, X, Loader2, LogOut, MapPin, Phone, Smartphone, Wallet } from "lucide-react";
import { subscribeCourierPush } from "@/lib/courierPush";
import CourierSignup, { saveCourierRegistration, type CourierRegistration } from "@/components/courier/CourierSignup";
import PasswordInput from "@/components/courier/PasswordInput";
import { authErrorHe } from "@/lib/authErrors";
import { ensureServiceWorker, iosNeedsInstall, isPushSupported, isIos } from "@/lib/push";

type Courier = {
  id: string;
  user_id: string;
  name: string;
  phone: string;
  status: "pending" | "approved" | "suspended";
};

type DeliveryReq = {
  id: string;
  address: string;
  customer_name: string | null;
  customer_phone: string | null;
  zone_name: string | null;
  price: number;
  payout: number | null;
  status: string;
  courier_id: string | null;
  lat: number | null;
  lng: number | null;
  claimed_at: string | null;
  delivered_at: string | null;
  courier_called_at: string | null;
  courier_on_way_at: string | null;
  /** Linked order status from courier_my_deliveries(); null = customer has not paid yet */
  order_status?: string | null;
  created_at: string;
};

// "לא יכול": pending deliveries this courier hid on this device only (never touches the row).
const DISMISS_TTL_MS = 24 * 60 * 60 * 1000;
const dismissKey = (courierId: string) => `courier_dismissed_${courierId}`;
const readDismissed = (courierId: string): Record<string, number> => {
  try {
    const raw = JSON.parse(localStorage.getItem(dismissKey(courierId)) ?? "{}") as Record<string, number>;
    const now = Date.now();
    return Object.fromEntries(Object.entries(raw).filter(([, t]) => now - t < DISMISS_TTL_MS));
  } catch {
    return {};
  }
};

const isStandalone = () => {
  if (typeof window === "undefined") return true;
  // @ts-ignore iOS Safari
  const iosStandalone = (window.navigator as any).standalone === true;
  const displayStandalone = window.matchMedia?.("(display-mode: standalone)")?.matches;
  return Boolean(iosStandalone || displayStandalone);
};

const CourierApp = () => {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);
  const [courier, setCourier] = useState<Courier | null>(null);
  const [openReqs, setOpenReqs] = useState<DeliveryReq[]>([]);
  const [myReqs, setMyReqs] = useState<DeliveryReq[]>([]);
  const [pushEnabled, setPushEnabled] = useState(false);
  const pushAttempt = useRef<{ courierId: string; promise: ReturnType<typeof subscribeCourierPush> } | null>(null);
  const [gpsOn, setGpsOn] = useState(true);
  const [installed, setInstalled] = useState<boolean>(() => isStandalone());
  const [dismissed, setDismissed] = useState<Record<string, number>>({});
  // iPhone web apps report "prompt" on every launch even after the courier
  // allowed location, so a past grant on this device is remembered here and
  // only a real "denied" brings the location screen back.
  const [geoState, setGeoState] = useState<PermissionState | "unknown">(() => (geoRemembered() ? "granted" : "unknown"));

  // ─── Watch for install / display mode changes ───
  useEffect(() => {
    const mq = window.matchMedia?.("(display-mode: standalone)");
    const onChange = () => setInstalled(isStandalone());
    mq?.addEventListener?.("change", onChange);
    window.addEventListener("visibilitychange", onChange);
    return () => {
      mq?.removeEventListener?.("change", onChange);
      window.removeEventListener("visibilitychange", onChange);
    };
  }, []);

  // ─── Watch geolocation permission ───
  useEffect(() => {
    if (!installed) return;
    let cancelled = false;
    const check = async () => {
      try {
        // @ts-ignore
        const p = await navigator.permissions?.query?.({ name: "geolocation" as PermissionName });
        if (cancelled || !p) return;
        const apply = () => {
          if (p.state === "denied") forgetGeo();
          setGeoState(p.state === "prompt" && geoRemembered() ? "granted" : p.state);
        };
        apply();
        p.onchange = apply;
      } catch { /* older browsers */ }
    };
    check();
    return () => { cancelled = true; };
  }, [installed]);

  // ─── Auth session tracking ───
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  // A pending courier who registered before the agreement existed signs it now.
  const [hasAgreement, setHasAgreement] = useState<boolean | null>(null);
  const [tab, setTab] = useState<CourierTab>("open");
  useEffect(() => {
    if (!courier || courier.status !== "pending") return;
    let cancelled = false;
    (supabase as unknown as { from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: unknown }> } } } })
      .from("courier_agreements").select("courier_id").eq("courier_id", courier.id).maybeSingle()
      .then(({ data }) => { if (!cancelled) setHasAgreement(!!data); });
    return () => { cancelled = true; };
  }, [courier]);





  // ─── Load courier row when session exists ───
  const loadCourier = async () => {
    if (!session?.user) return;
    const { data } = await supabase
      .from("couriers")
      .select("id, user_id, name, phone, status")
      .eq("user_id", session.user.id)
      .maybeSingle();
    setCourier(data as Courier | null);
  };

  useEffect(() => {
    if (session) loadCourier();
    else setCourier(null);
  }, [session]);

  // ─── Poll courier row for approval status changes ───
  useEffect(() => {
    if (!courier || courier.status === "approved") return;
    const t = setInterval(loadCourier, 5000);
    return () => clearInterval(t);
  }, [courier]);

  // ─── Load deliveries when approved ───
  const loadDeliveries = async () => {
    if (!courier || courier.status !== "approved") return;
    const [openRes, mineRes] = await Promise.all([
      supabase.from("delivery_requests").select("id, customer_name, customer_phone, address, zone_id, zone_name, price, payout, status, order_id, created_at, updated_at, lat, lng, courier_id, claimed_at, delivered_at, courier_called_at, courier_on_way_at").eq("status", "pending").order("created_at", { ascending: false }),
      supabase.from("delivery_requests").select("id, customer_name, customer_phone, address, zone_id, zone_name, price, payout, status, order_id, created_at, updated_at, lat, lng, courier_id, claimed_at, delivered_at, courier_called_at, courier_on_way_at").eq("courier_id", courier.id).order("created_at", { ascending: false }).limit(50),
    ]);
    setOpenReqs((openRes.data as DeliveryReq[]) ?? []);
    const { data: orderInfo } = await supabase.rpc("courier_my_deliveries");
    const statusById = new Map((orderInfo ?? []).map((o) => [o.id, o.order_status]));
    setMyReqs(((mineRes.data as DeliveryReq[]) ?? []).map((d) => ({ ...d, order_status: statusById.get(d.id) ?? null })));
  };

  useEffect(() => {
    if (courier?.status === "approved") {
      loadDeliveries();
      const ch = supabase
        .channel("courier-deliveries")
        .on("postgres_changes", { event: "*", schema: "public", table: "delivery_requests" }, () => loadDeliveries())
        .subscribe();
      return () => { supabase.removeChannel(ch); };
    }
  }, [courier?.id, courier?.status]);

  // ─── GPS tracking ───
  useEffect(() => {
    if (!gpsOn || !courier || courier.status !== "approved") return;
    if (!("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      async (pos) => {
        await supabase.from("courier_locations").upsert({
          courier_id: courier.id,
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          updated_at: new Date().toISOString(),
        });
      },
      (e) => { if (e.code === e.PERMISSION_DENIED) { forgetGeo(); setGeoState("denied"); } },
      { enableHighAccuracy: true, maximumAge: 30000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [gpsOn, courier?.id]);

  const registerPush = (courierId: string, requestPermission: boolean) => {
    if (pushAttempt.current?.courierId === courierId) return pushAttempt.current.promise;
    const promise = subscribeCourierPush(courierId, requestPermission).finally(() => {
      if (pushAttempt.current?.promise === promise) pushAttempt.current = null;
    });
    pushAttempt.current = { courierId, promise };
    return promise;
  };

  // Permission alone is not proof that this device can receive courier pushes.
  useEffect(() => {
    setPushEnabled(false);
    if (courier?.status !== "approved") return;
    let cancelled = false;
    let permission: PermissionStatus | undefined;
    let syncing = false;
    const sync = async () => {
      if (typeof Notification === "undefined" || Notification.permission !== "granted" || syncing) return;
      syncing = true;
      const res = await registerPush(courier.id, false);
      syncing = false;
      if (cancelled) return;
      setPushEnabled(res.ok);
      if (!res.ok) toast({
        title: "לא ניתן להפעיל התראות",
        description: res.reason === "ios_needs_install"
          ? "כדי לקבל התראות באייפון, פתחו את האפליקציה מהאייקון במסך הבית"
          : "ההתראות לא נשמרו. לחצו על הפעל התראות כדי לנסות שוב.",
        variant: "destructive",
      });
    };
    const check = () => {
      if (typeof Notification !== "undefined" && Notification.permission !== "granted") setPushEnabled(false);
      void sync();
    };
    void sync();
    navigator.permissions?.query({ name: "notifications" as PermissionName }).then((p) => {
      if (cancelled) return;
      permission = p;
      p.addEventListener("change", check);
      check();
    }).catch(() => { /* Safari falls back to focus and visibility checks. */ });
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      cancelled = true;
      permission?.removeEventListener("change", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [courier?.id, courier?.status, installed]);

  const enablePush = async () => {
    if (!courier) return;
    const res = await registerPush(courier.id, true);
    setPushEnabled(res.ok);
    if (res.ok) {
      toast({ title: "התראות הופעלו ✅" });
    } else {
      toast({
        title: "לא ניתן להפעיל התראות",
        description: res.reason === "ios_needs_install"
          ? "כדי לקבל התראות באייפון, פתחו את האפליקציה מהאייקון במסך הבית"
          : "בדקו שההתראות מותרות ונסו שוב.",
        variant: "destructive",
      });
    }
  };

  const claim = async (id: string) => {
    if (!courier) return;
    const { data, error } = await supabase
      .from("delivery_requests")
      .update({ status: "approved", courier_id: courier.id, claimed_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "pending")
      .select("id");
    if (error) {
      toast({ title: "שגיאה", description: error.message, variant: "destructive" });
      return;
    }
    if (!data || data.length === 0) {
      toast({ title: "מישהו אחר לקח את זה 😔", variant: "destructive" });
    } else {
      toast({ title: "לקחת את המשלוח! 🛵", description: "ברגע שהלקוח ישלם נעדכן אותך מתי להגיע לבקתה." });
      loadDeliveries();
      setTab("onway");
    }
  };

  const markDelivered = async (id: string) => {
    if (!window.confirm("לאשר שהמשלוח נמסר ללקוח?")) return;
    const { error } = await supabase.rpc("mark_delivery_delivered", { p_request_id: id });
    if (error) {
      toast({ title: "שגיאה", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "המשלוח סומן כנמסר ✅" });
    loadDeliveries();
  };

  const onMyWay = async (id: string) => {
    const { error } = await supabase.rpc("courier_on_my_way", { p_request_id: id });
    if (error) {
      toast({ title: "שגיאה", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "עדכנו את המטבח שאתה בדרך 🛵" });
    loadDeliveries();
  };

  useEffect(() => {
    if (courier?.id) setDismissed(readDismissed(courier.id));
  }, [courier?.id]);

  const dismiss = (id: string) => {
    if (!courier) return;
    const next = { ...readDismissed(courier.id), [id]: Date.now() };
    localStorage.setItem(dismissKey(courier.id), JSON.stringify(next));
    setDismissed(next);
  };

  const signOut = async () => { await supabase.auth.signOut(); };


  // Gates render only after every hook above has run (rules of hooks).
  if (!installed) return <InstallGate />;
  if (geoState !== "granted") return <LocationGate state={geoState} onGranted={() => setGeoState("granted")} />;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (!session) return <CourierAuth />;
  // Signed before the account existed but had to confirm the email first: save it now.
  if (!courier && readPendingReg(session.user.email)) {
    return <PendingRegistrationSaver userId={session.user.id} email={session.user.email} onDone={loadCourier} />;
  }
  // New couriers sign the agreement and upload documents before approval.
  if (!courier) return <CourierSignup userId={session.user.id} onDone={loadCourier} />;

  if (courier.status === "pending" && hasAgreement === false) {
    return <CourierSignup userId={session.user.id} existingCourierId={courier.id} onDone={() => setHasAgreement(true)} />;
  }

  if (courier.status === "pending") {
    return (
      <Screen>
        <Card>
          <CardHeader><CardTitle>ממתין לאישור המנהל</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-muted-foreground">
            <p>ההרשמה שלך התקבלה. המנהל יאשר את החשבון ואחרי זה תוכל לקבל משלוחים.</p>
            <p className="text-sm">שם: {courier.name} · טלפון: {courier.phone}</p>
            <Button variant="outline" onClick={signOut} className="w-full">
              <LogOut className="ml-2 h-4 w-4" />התנתק
            </Button>
          </CardContent>
        </Card>
      </Screen>
    );
  }

  if (courier.status === "suspended") {
    return (
      <Screen>
        <Card><CardHeader><CardTitle>החשבון מושבת</CardTitle></CardHeader>
        <CardContent><p className="text-muted-foreground">פנה למנהל.</p>
        <Button variant="outline" onClick={signOut} className="w-full mt-3">התנתק</Button>
        </CardContent></Card>
      </Screen>
    );
  }

  // Approved
  const now = new Date();
  const monthDeliveries = myReqs.filter(r =>
    r.status === "completed" &&
    r.claimed_at &&
    new Date(r.claimed_at).getMonth() === now.getMonth() &&
    new Date(r.claimed_at).getFullYear() === now.getFullYear()
  );
  const isOnWay = (r: DeliveryReq) => (r.status === "approved" || r.status === "completed") && !r.delivered_at;
  const onWay = myReqs.filter(isOnWay);
  const history = myReqs.filter(r => !isOnWay(r));
  const visibleOpen = openReqs.filter(r => !dismissed[r.id]);
  const monthEarnings = monthDeliveries.reduce((s, r) => s + Number(r.payout ?? r.price ?? 0), 0);

  const firstName = (courier.name || "").trim().split(/\s+/)[0] || "";
  const tabs: { id: CourierTab; label: string; count?: number }[] = [
    { id: "open", label: "משלוחים", count: visibleOpen.length },
    { id: "onway", label: "בדרך", count: onWay.length },
    { id: "history", label: "היסטוריה" },
  ];

  return (
    <main dir="rtl" className="min-h-screen bg-white text-[#2b1a12] pb-24">
      <header className="max-w-lg mx-auto px-5 pt-6 pb-1 flex items-baseline justify-between">
        <h1 className="text-2xl font-black">היי {firstName}</h1>
        <button type="button" onClick={signOut} aria-label="התנתקות"
          className="w-9 h-9 rounded-full bg-[#fff0e6] text-[#e8502f] flex items-center justify-center"><LogOut size={17} /></button>
      </header>

      <nav aria-label="ניווט" className="sticky top-0 z-40 bg-white/95 backdrop-blur px-3 pt-2 pb-2">
        <div className="max-w-lg mx-auto flex gap-0.5 rounded-[18px] bg-[#f7f3f0] p-1">
          {tabs.map((t) => (
            <button key={t.id} type="button" onClick={() => { setTab(t.id); window.scrollTo(0, 0); }} aria-current={tab === t.id ? "page" : undefined}
              className={`relative flex-1 min-w-0 py-2 rounded-[14px] text-[14px] whitespace-nowrap transition-colors ${tab === t.id ? "bg-white text-[#e8502f] font-black shadow-sm" : "text-[#9a8478] font-semibold"}`}>
              {t.label}
              {!!t.count && (
                <span className="absolute -top-1 left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-black flex items-center justify-center">{t.count}</span>
              )}
            </button>
          ))}
        </div>
      </nav>

      <div className="px-4 pt-4 max-w-lg mx-auto space-y-4">
        {tab === "open" && (
          <>
            <section className="rounded-[28px] p-5 bg-[#fff7f0] border border-[#ffe0cc]">
              <p className="text-sm font-semibold text-[#b0705a]">הרווח שלך החודש</p>
              <h2 className="text-4xl font-black mt-1">₪{monthEarnings.toFixed(0)}</h2>
              <p className="text-[15px] text-[#7a5e50] mt-0.5">{monthDeliveries.length} משלוחים</p>
              <div className="grid grid-cols-2 gap-2 mt-4">
                <button type="button" onClick={enablePush} disabled={pushEnabled}
                  className={`h-12 rounded-full font-black flex items-center justify-center gap-1.5 ${pushEnabled ? "bg-white text-[#2f9e5a] border-2 border-[#d6f0de]" : "bg-[#e8502f] text-white"}`}>
                  <Bell size={17} />{pushEnabled ? "התראות פעילות" : "הפעל התראות"}
                </button>
                <button type="button" onClick={() => setGpsOn((v) => !v)}
                  className={`h-12 rounded-full font-black flex items-center justify-center gap-1.5 ${gpsOn ? "bg-white text-[#2f9e5a] border-2 border-[#d6f0de]" : "bg-white text-[#e8502f] border-2 border-[#ffe0cc]"}`}>
                  <MapPin size={17} />{gpsOn ? "מיקום פעיל" : "לשתף מיקום"}
                </button>
              </div>
            </section>

            {visibleOpen.length === 0 ? (
              <section className="rounded-[28px] p-8 border border-[#f0e6df] text-center">
                <p className="text-3xl" aria-hidden>🛵</p>
                <p className="text-lg font-black mt-2">אין משלוחים כרגע</p>
                <p className="text-[#9a8478] text-sm mt-1">כשיהיה משלוח חדש תקבל התראה לטלפון</p>
              </section>
            ) : (
              visibleOpen.map((r) => (
                <section key={r.id} className="rounded-[28px] p-5 bg-white border-2 border-[#ffe0cc]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#b0705a]">משלוח חדש{r.zone_name ? ` · ${r.zone_name}` : ""}</p>
                      <p className="text-xl font-black mt-1 leading-snug">{r.address}</p>
                      <p className="text-[15px] text-[#7a5e50] mt-1">
                        {r.customer_name} · <a href={`tel:${r.customer_phone}`} className="underline">{r.customer_phone}</a>
                      </p>
                    </div>
                    <p className="text-3xl font-black text-[#e8502f]">₪{Number(r.payout ?? r.price)}</p>
                  </div>
                  <div className="flex gap-2 mt-4">
                    <button type="button" onClick={() => claim(r.id)}
                      className="flex-1 h-14 rounded-full bg-[#e8502f] text-white text-lg font-black flex items-center justify-center gap-1.5">
                      <Check size={20} /> אני לוקח
                    </button>
                    <button type="button" onClick={() => dismiss(r.id)}
                      className="h-14 px-5 rounded-full bg-[#f7f3f0] text-[#7a5e50] font-bold flex items-center gap-1">
                      <X size={16} /> לא יכול
                    </button>
                  </div>
                  {r.lat && r.lng ? (
                    <a href={`https://waze.com/ul?ll=${r.lat},${r.lng}&navigate=yes`} target="_blank" rel="noreferrer"
                      className="block text-center text-sm font-bold text-[#e8502f] mt-3">לראות בוויז</a>
                  ) : null}
                </section>
              ))
            )}
          </>
        )}

        {tab === "onway" && (
          onWay.length === 0 ? (
            <section className="rounded-[28px] p-8 border border-[#f0e6df] text-center">
              <p className="text-lg font-black">אין משלוחים בדרך</p>
              <p className="text-[#9a8478] text-sm mt-1">משלוח שתיקח יופיע כאן</p>
            </section>
          ) : (
            onWay.map((r) => <OnWayCard key={r.id} r={r} onDelivered={() => markDelivered(r.id)} onMyWay={() => onMyWay(r.id)} />)
          )
        )}

        {tab === "history" && (
          history.length === 0 ? (
            <section className="rounded-[28px] p-8 border border-[#f0e6df] text-center">
              <p className="text-lg font-black">עוד לא לקחת משלוחים</p>
            </section>
          ) : (
            <section className="rounded-[28px] border border-[#f0e6df] divide-y divide-[#f3ece7] overflow-hidden">
              {history.map((r) => (
                <div key={r.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate">{r.address}</p>
                    <p className="text-[13px] text-[#9a8478]">
                      {r.claimed_at ? new Date(r.claimed_at).toLocaleDateString("he-IL") : ""} · {r.delivered_at ? `נמסר בשעה ${hhmm(r.delivered_at)}` : r.status === "completed" ? "הושלם" : r.status === "approved" ? "בביצוע" : r.status}
                    </p>
                  </div>
                  <p className="font-black">₪{Number(r.payout ?? r.price)}</p>
                </div>
              ))}
            </section>
          )
        )}
      </div>
    </main>
  );
};

type CourierTab = "open" | "onway" | "history";

const hhmm = (iso: string) =>
  new Date(iso).toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });

/** International WhatsApp number: digits only, leading 0 -> 972 */
const waPhone = (p: string) => p.replace(/\D/g, "").replace(/^0/, "972");

const isOut = (s?: string | null) => s === "ready" || s === "completed";

/** One-line stage for the courier: waiting for payment / preparing / called / out */
const CourierStage = ({ r }: { r: DeliveryReq }) => {
  if (isOut(r.order_status)) return <p className="text-sm font-bold text-green-600">ההזמנה אצלך, בדרך ללקוח</p>;
  if (r.courier_called_at) return <p className="text-sm font-bold rounded-md bg-orange-500/15 text-orange-600 px-2 py-1">המטבח קורא לך - צא לבקתה</p>;
  if (r.order_status) return <p className="text-sm text-muted-foreground">ההזמנה בהכנה, נקרא לך כשתהיה כמעט מוכנה</p>;
  return <p className="text-sm text-muted-foreground">ממתין לתשלום הלקוח</p>;
};

const OnWayCard = ({ r, onDelivered, onMyWay }: { r: DeliveryReq; onDelivered: () => void; onMyWay: () => void }) => {
  const waze = r.lat && r.lng
    ? `https://waze.com/ul?ll=${r.lat},${r.lng}&navigate=yes`
    : `https://waze.com/ul?q=${encodeURIComponent(r.address)}&navigate=yes`;
  const soft = "flex-1 h-12 rounded-full bg-[#f7f3f0] text-[#2b1a12] font-bold flex items-center justify-center gap-1.5";
  return (
    <section className="rounded-[28px] p-5 bg-[#fff7f0] border border-[#ffe0cc] space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-[#b0705a]">{r.customer_name}</p>
          <p className="text-xl font-black mt-0.5 leading-snug">{r.address}</p>
        </div>
        <p className="text-3xl font-black text-[#e8502f]">₪{Number(r.payout ?? r.price)}</p>
      </div>
      <div className="rounded-2xl bg-white px-3 py-2"><CourierStage r={r} /></div>
      {r.order_status && !isOut(r.order_status) && (
        r.courier_on_way_at ? (
          <p className="text-sm text-center font-bold text-[#2f9e5a]">עדכנת שאתה בדרך לבקתה ✓</p>
        ) : (
          <button type="button" onClick={onMyWay}
            className="w-full h-14 rounded-full bg-[#e8502f] text-white text-lg font-black flex items-center justify-center gap-1.5">
            <Bike size={20} /> אני בדרך לבקתה
          </button>
        )
      )}
      <div className="flex gap-2">
        {r.customer_phone && (
          <>
            <a href={`tel:${r.customer_phone}`} className={soft}><Phone size={16} /> להתקשר</a>
            <a href={`https://wa.me/${waPhone(r.customer_phone)}`} target="_blank" rel="noreferrer" className={soft}>וואטסאפ</a>
          </>
        )}
        <a href={waze} target="_blank" rel="noreferrer" className={soft}><MapPin size={16} /> וויז</a>
      </div>
      <button type="button" onClick={onDelivered}
        className="w-full h-14 rounded-full bg-[#2f9e5a] text-white text-lg font-black flex items-center justify-center gap-1.5">
        <Check size={20} /> המשלוח נמסר
      </button>
    </section>
  );
};

const Screen = ({ children }: { children: React.ReactNode }) => (
  <div className="min-h-screen bg-background flex items-center justify-center p-4" dir="rtl">
    <div className="w-full max-w-md">{children}</div>
  </div>
);

// ─── Install gate: forces PWA install before use ───
const GEO_KEY = "courier-location-ok";
const geoRemembered = () => { try { return localStorage.getItem(GEO_KEY) === "1"; } catch { return false; } };
const rememberGeo = () => { try { localStorage.setItem(GEO_KEY, "1"); } catch { /* storage off */ } };
const forgetGeo = () => { try { localStorage.removeItem(GEO_KEY); } catch { /* storage off */ } };

// ─── Location gate: forces GPS permission before use ───
const LocationGate = ({ state, onGranted }: { state: PermissionState | "unknown"; onGranted: () => void }) => {
  const [busy, setBusy] = useState(false);
  const request = () => {
    if (!("geolocation" in navigator)) {
      toast({ title: "המכשיר לא תומך במיקום", variant: "destructive" });
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      () => { setBusy(false); rememberGeo(); onGranted(); },
      (err) => {
        setBusy(false);
        toast({
          title: "צריך לאשר גישה למיקום",
          description: err.message || "פתח את הגדרות הטלפון ואפשר מיקום לאפליקציה.",
          variant: "destructive",
        });
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  return (
    <Screen>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><MapPin className="h-5 w-5" /> אשר גישה למיקום</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="text-muted-foreground">
            אפליקציית השליחים חייבת גישה למיקום כדי לשלוח לך משלוחים קרובים ולעדכן את המנהל איפה אתה. ללא אישור מיקום לא ניתן להשתמש באפליקציה.
          </p>
          {state === "denied" ? (
            <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3 space-y-2">
              <p className="font-semibold text-destructive">המיקום חסום</p>
              <p className="text-muted-foreground">
                פתח את הגדרות הטלפון ← הרשאות ← אפשר "מיקום" לאפליקציית הבקתה, ואז חזור לאפליקציה.
              </p>
            </div>
          ) : (
            <Button className="w-full h-12" onClick={request} disabled={busy}>
              {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <><MapPin className="ml-2 h-5 w-5" /> אפשר מיקום</>}
            </Button>
          )}
          <p className="text-xs text-muted-foreground text-center">
            המיקום משמש רק לשליחת משלוחים ולניווט. אין שיתוף עם צד שלישי.
          </p>
        </CardContent>
      </Card>
    </Screen>
  );
};

const InstallGate = () => {

  const [deferred, setDeferred] = useState<any>(null);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    setIsIOS(isIos());
    const onPrompt = (e: any) => { e.preventDefault(); setDeferred(e); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const install = async () => {
    if (!deferred) return;
    deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };

  return (
    <Screen>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Smartphone className="h-5 w-5" /> התקן את האפליקציה
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="text-muted-foreground">
            כדי לקבל התראות על משלוחים חדשים חובה להתקין את אפליקציית השליחים על המסך הראשי של הטלפון. אחרי ההתקנה תפתח אותה מהאייקון בלבד.
          </p>

          {isIOS ? (
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-3 space-y-2">
              <p>כדי לקבל התראות באייפון, פתחו את האפליקציה מהאייקון במסך הבית</p>
              <p className="font-semibold">איך מתקינים באייפון:</p>
              <ol className="list-decimal pr-5 space-y-1 text-muted-foreground">
                <li>לחץ על כפתור השיתוף בתחתית ספארי (ריבוע עם חץ למעלה).</li>
                <li>גלול ובחר <b>"הוסף למסך הבית"</b>.</li>
                <li>לחץ <b>"הוסף"</b>.</li>
                <li>סגור את הדפדפן ופתח את האפליקציה מהאייקון החדש.</li>
              </ol>
            </div>
          ) : deferred ? (
            <Button className="w-full h-12" onClick={install}>
              <Smartphone className="ml-2 h-5 w-5" /> התקן עכשיו
            </Button>
          ) : (
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-3 space-y-2">
              <p className="font-semibold">איך מתקינים באנדרואיד:</p>
              <ol className="list-decimal pr-5 space-y-1 text-muted-foreground">
                <li>פתח את תפריט הדפדפן (שלוש נקודות ⋮).</li>
                <li>בחר <b>"התקן אפליקציה"</b> או <b>"הוסף למסך הבית"</b>.</li>
                <li>אשר, וסגור את הדפדפן.</li>
                <li>פתח את האפליקציה מהאייקון החדש במסך הבית.</li>
              </ol>
            </div>
          )}

          <p className="text-xs text-muted-foreground text-center">
            הכניסה לחשבון והתראות משלוחים יעבדו רק מתוך האפליקציה המותקנת.
          </p>
        </CardContent>
      </Card>
    </Screen>
  );
};

// ─── Auth (login + signup) ───

// Signed agreement waiting for the email confirmation, kept on this device only.
const PENDING_REG_KEY = "courier_pending_registration";
const readPendingReg = (email?: string | null): CourierRegistration | null => {
  try {
    const raw = JSON.parse(localStorage.getItem(PENDING_REG_KEY) ?? "null") as { email: string; reg: CourierRegistration } | null;
    if (!raw || !email || raw.email.toLowerCase() !== email.toLowerCase()) return null;
    return raw.reg;
  } catch {
    return null;
  }
};

const PendingRegistrationSaver = ({ userId, email, onDone }: { userId: string; email?: string | null; onDone: () => void }) => {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const reg = readPendingReg(email);
    if (!reg) { onDone(); return; }
    (async () => {
      try {
        const { data: existing } = await supabase.from("couriers").select("id").eq("user_id", userId).maybeSingle();
        if (!existing) await saveCourierRegistration(userId, reg);
        localStorage.removeItem(PENDING_REG_KEY);
        onDone();
      } catch {
        setFailed(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);
  return (
    <Screen>
      <div className="text-center space-y-3 py-10">
        {failed ? (
          <>
            <p className="font-bold text-destructive">משהו השתבש. נסה שוב.</p>
            <Button onClick={() => window.location.reload()}>נסה שוב</Button>
          </>
        ) : (
          <>
            <Loader2 className="h-8 w-8 animate-spin mx-auto" />
            <p>שומרים את ההרשמה שלך...</p>
          </>
        )}
      </div>
    </Screen>
  );
};

const AuthTabs = ({ mode, setMode }: { mode: "login" | "signup"; setMode: (m: "login" | "signup") => void }) => (
  <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="tablist">
    {(["login", "signup"] as const).map((m) => (
      <button
        key={m}
        type="button"
        role="tab"
        aria-selected={mode === m}
        onClick={() => setMode(m)}
        className={`rounded-lg py-2.5 font-bold transition-colors ${mode === m ? "bg-primary text-primary-foreground shadow" : "text-muted-foreground"}`}
      >
        {m === "login" ? "כניסה" : "הרשמה"}
      </button>
    ))}
  </div>
);

const CourierAuth = () => {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reg, setReg] = useState<CourierRegistration | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);

  const switchMode = (m: "login" | "signup") => { setMode(m); setError(""); setCheckEmail(false); };

  const submit = async () => {
    setError("");
    if (!email || password.length < 6) {
      setError(password.length < 6 && email ? "הסיסמה קצרה מדי. צריך לפחות 6 תווים." : "צריך למלא מייל וסיסמה.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        if (!reg) return;
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: `${window.location.origin}/courier` },
        });
        if (error) throw error;
        // An existing email comes back with no identities instead of an error.
        if (data.user && data.user.identities?.length === 0) {
          setError("המייל הזה כבר רשום. עבור ללשונית כניסה.");
          return;
        }
        if (data.session && data.user) {
          await saveCourierRegistration(data.user.id, reg);
          toast({ title: "ההרשמה נשלחה! המנהל יאשר בקרוב" });
        } else {
          try {
            localStorage.setItem(PENDING_REG_KEY, JSON.stringify({ email, reg }));
          } catch { /* too big for device storage: the details are asked again after login */ }
          setCheckEmail(true);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
      }
    } catch (e) {
      setError(authErrorHe(e));
    } finally {
      setBusy(false);
    }
  };

  const iosInstall = iosNeedsInstall();
  const accountForm = (
    <>
      <Input type="email" placeholder="אימייל" value={email} onChange={e => setEmail(e.target.value)} dir="ltr" autoComplete="email" />
      <PasswordInput
        placeholder="סיסמה (לפחות 6 תווים)"
        value={password}
        onChange={e => setPassword(e.target.value)}
        dir="ltr"
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
      />
      {error && <p className="text-sm font-bold text-destructive">{error}</p>}
      <Button className="w-full" onClick={submit} disabled={busy}>
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "signup" ? "יצירת חשבון" : "כניסה"}
      </Button>
    </>
  );

  return (
    <Screen>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Bike className="h-5 w-5" /> שליח</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <AuthTabs mode={mode} setMode={switchMode} />
          {iosInstall && (
            <div className="bg-primary/10 border border-primary/30 rounded-lg p-3 text-sm">
              <p className="font-semibold flex items-center gap-1"><Smartphone className="h-4 w-4" /> חשוב באייפון</p>
              <p className="text-muted-foreground mt-1">
                כדי לקבל התראות: לחץ על כפתור השיתוף בדפדפן ← "הוסף למסך הבית", ואז פתח את האפליקציה דרך הסמל שהופיע.
              </p>
            </div>
          )}
          {mode === "login" && accountForm}
          {mode === "signup" && checkEmail && (
            <p className="rounded-lg border border-primary/40 bg-primary/10 p-3 font-bold">
              שלחנו לך מייל לאישור. אחרי האישור חזור לכאן והיכנס.
            </p>
          )}
          {mode === "signup" && !checkEmail && !reg && (
            <CourierSignup embedded onSigned={setReg} />
          )}
          {mode === "signup" && !checkEmail && reg && (
            <>
              <p className="text-sm font-bold">החוזה נחתם ✅ עכשיו יוצרים חשבון:</p>
              {accountForm}
              <button type="button" className="w-full text-sm text-muted-foreground underline" onClick={() => setReg(null)}>
                חזרה לחוזה
              </button>
            </>
          )}
        </CardContent>
      </Card>
    </Screen>
  );
};

// ─── Register as courier (after auth) ───
// Same white/orange look as the staff app, over every courier screen
// (install/location gates, sign-in, the agreement wizard, the main screen).
const CourierPage = () => (
  <div className="theme-courier min-h-screen bg-background text-foreground">
    <CourierApp />
  </div>
);

export default CourierPage;
