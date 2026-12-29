import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { OPEN_TRACKER_KEY, setTrackedOrder } from "@/components/OrderTopBar";
import { confirmLocalOrder } from "@/lib/localOrderHistory";
import { sendGameMark } from "@/lib/gameOrderMark";
import { drinkPaid } from "@/lib/drinkGift";
import { giftPaid } from "@/lib/gameFriends";
import OrderClock from "@/components/OrderClock";
import { useOrderPoll } from "@/hooks/useOrderPoll";
import TowedCard, { TOW_MS } from "@/components/TowedCard";
import { stillMotion } from "@/lib/dropDish";
import ReadySmsBanner from "@/components/ReadySmsBanner";
import { getsReadySms } from "@/lib/readySmsNote";
import PlayWhileWaiting from "@/components/PlayWhileWaiting";
import { EVENT_DEPOSIT_KEY } from "@/lib/eventDeposit";

/**
 * Payment confirmation screen shown after returning from the hosted checkout.
 * The green confirmation only appears once the server confirms the payment
 * actually went through (order left the `pending_payment` state).
 */
const OrderConfirmation = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState<"checking" | "paid" | "failed">("checking");
  const [orderNumber, setOrderNumber] = useState<number | null>(null);

  // Back from paying a payment request: its own thank-you page.
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("habikta_payreq") ?? "{}");
      if (saved.orderId && saved.orderId === orderId && saved.token) navigate(`/pay/${saved.token}?done=1`, { replace: true });
    } catch { /* not a payment request */ }
    // Back from paying a group order: the group page shows who paid.
    try {
      const g = JSON.parse(sessionStorage.getItem("habikta_group_return") ?? "{}");
      if (g.orderId && g.orderId === orderId && g.code) {
        sessionStorage.removeItem("habikta_group_return");
        navigate(`/group/${g.code}?paid=${orderId}`, { replace: true });
      }
    } catch { /* not a group order */ }
    // Back from paying an event deposit: the events page shows what is left to pay.
    try {
      const ev = JSON.parse(sessionStorage.getItem(EVENT_DEPOSIT_KEY) ?? "{}");
      if (ev.orderId && ev.orderId === orderId && ev.bookingId) {
        navigate(`/events?booking=${encodeURIComponent(ev.bookingId)}`, { replace: true });
      }
    } catch { /* not an event deposit */ }
  }, [orderId, navigate]);

  useEffect(() => {
    if (!orderId) return;
    let stopped = false;
    let tries = 0;

    const check = async () => {
      tries += 1;
      const { data, error } = await supabase.functions.invoke("get-payment-status", {
        body: { orderId },
      });
      if (stopped) return;
      // Success screen ONLY when the server confirms a full, completed charge.
      if (!error && data?.paid === true) {
        setOrderNumber(data.orderNumber ?? null);
        confirmLocalOrder(orderId, data.orderNumber ?? null);
        void sendGameMark();
        giftPaid(orderId);
        drinkPaid(orderId);
        setState("paid");
        return;
      }
      if (data?.cancelled === true) {
        setState("failed");
        return;
      }
      if (tries >= 45) {
        setState("failed");
        return;
      }
      setTimeout(check, 2000);
    };


    check();
    return () => { stopped = true; };
  }, [orderId]);

  const lastPhone = () => {
    try {
      const raw = localStorage.getItem("habakta_last_order_customer");
      if (raw) return JSON.parse(raw)?.phone ?? "";
    } catch { /* ignore */ }
    return "";
  };

  const order = useOrderPoll(state === "paid" ? orderNumber : null, lastPhone());

  const startTracking = () => {
    if (orderNumber) {
      setTrackedOrder({
        orderNumber,
        phone: lastPhone() || undefined,
        notificationsEnabled: true,
        soundEnabled: true,
      });
      // The home page opens the large tracker with the clock, not only the thin bar.
      try { sessionStorage.setItem(OPEN_TRACKER_KEY, "1"); } catch { /* the bar is still there */ }
    }
  };

  const goHomeTracking = () => {
    startTracking();
    navigate("/");
  };

  // Once payment is confirmed, show the success screen briefly and then send the
  // customer back to the main page, where the live order tracker takes over.
  useEffect(() => {
    if (state !== "paid") return;
    const t = setTimeout(goHomeTracking, 5000 + (stillMotion() ? 0 : TOW_MS));
    return () => clearTimeout(t);
  }, [state, orderNumber]);


  return (
    <div dir="rtl" className="min-h-screen overflow-x-clip bg-background flex items-center justify-center p-4">
      {state === "checking" && (
        <div className="text-center space-y-3">
          <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
          <p className="text-muted-foreground">מאמתים את התשלום…</p>
        </div>
      )}

      {state === "failed" && (
        <div className="text-center space-y-4 max-w-sm">
          <h1 className="text-2xl font-black text-foreground">לא הצלחנו לאמת את התשלום</h1>
          <p className="text-muted-foreground">
            אם חויבת, ההזמנה תתעדכן תוך רגע. אפשר לרענן את הדף או ליצור איתנו קשר.
          </p>
          <button
            onClick={() => navigate("/")}
            className="rounded-full bg-primary px-8 py-3 font-black text-primary-foreground"
          >
            חזרה לתפריט
          </button>
        </div>
      )}

      {state === "paid" && getsReadySms(orderId) && <ReadySmsBanner />}
      {state === "paid" && (
        <TowedCard
          ready={!orderNumber || !lastPhone() || !!order}
          className="w-full max-w-md rounded-3xl border-2 border-green-500 bg-card p-8 text-center shadow-2xl"
        >
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", damping: 12, delay: 0.1 }}
            className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/15"
          >
            <CheckCircle2 className="h-11 w-11 text-green-500" strokeWidth={2.5} />
          </motion.div>

          <h1 className="text-3xl font-black text-green-500">ההזמנה התקבלה!</h1>
          {order && <div className="mt-5"><OrderClock order={order} /></div>}
          <p className="mt-4 text-base text-foreground">התשלום עבר. חשבונית נשלחה אליך במייל :)</p>

          <button
            onClick={goHomeTracking}
            className="mt-5 w-full rounded-full bg-green-600 py-4 text-lg font-black text-white transition-transform active:scale-95"
          >
            למעקב אחרי ההזמנה לחץ כאן
          </button>
          <PlayWhileWaiting className="mt-3" onClick={startTracking} />
        </TowedCard>
      )}
    </div>
  );
};

export default OrderConfirmation;
