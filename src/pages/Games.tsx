import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getTrackedOrder } from "@/components/OrderTopBar";
import { useOrderPoll } from "@/hooks/useOrderPoll";
import { getLocalOrders } from "@/lib/localOrderHistory";
import { currentGameOrder, menuRecipes } from "@/lib/gameOrder";
import { finishRun, getRecord, pendingWin, savedPrize, startRun } from "@/lib/gameRecord";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";

const FriesPrizeSheet = lazy(() => import("@/components/FriesPrizeSheet"));

/**
 * The waiting games. The games themselves are one static file
 * (public/games-app/index.html); this page tells them what was ordered and
 * when it is ready. Without an active order anyone can still play.
 */
const Games = () => {
  const navigate = useNavigate();
  const frame = useRef<HTMLIFrameElement>(null);
  const tracked = useMemo(getTrackedOrder, []);
  const live = useOrderPoll(tracked?.orderNumber, tracked?.phone);
  const order = useMemo(() => currentGameOrder(getLocalOrders(), tracked?.orderNumber), [tracked]);

  const done = live?.status === "completed" || live?.status === "cancelled";
  const status = !order || done ? null : live?.status === "ready" ? "ready" : "waiting";
  const delivery = !!live?.is_delivery;

  const send = useCallback(() => {
    frame.current?.contentWindow?.postMessage(
      { type: "habikta-game-order", order: status ? order : null, status, delivery, recipes: status && order?.recipes?.length ? order.recipes : menuRecipes() },
      window.location.origin,
    );
  }, [order, status, delivery]);

  useEffect(send, [send]);

  // The tractor's record for all customers. Everything here is optional: with no
  // answer from the server the game simply plays without a record.
  const { customer } = useCustomerAuth();
  const [prizeOpen, setPrizeOpen] = useState(false);
  const run = useRef<Promise<string | undefined>>(Promise.resolve(undefined));
  const tellRecord = useCallback((record: number | null, more: object = {}) => {
    frame.current?.contentWindow?.postMessage(
      { type: "habikta-game-record", record, prize: !!(pendingWin() || savedPrize()), ...more },
      window.location.origin,
    );
  }, []);
  const refreshRecord = useCallback(() => { void getRecord().then((r) => tellRecord(r)); }, [tellRecord]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "habikta-game-loaded") { send(); refreshRecord(); }
      if (e.data?.type === "habikta-tractor-start") {
        run.current = startRun().then((r) => { if (r?.record != null) tellRecord(r.record); return r?.run; });
      }
      if (e.data?.type === "habikta-tractor-finish") {
        const score = Math.floor(Number(e.data.score) || 0);
        void run.current.then(async (id) => {
          const r = id ? await finishRun(id, score) : null;
          if (r?.record != null) tellRecord(r.record, { won: !!r.won, score });
        });
      }
      if (e.data?.type === "habikta-prize-open") setPrizeOpen(true);
      if (e.data?.type === "habikta-game-close") navigate("/");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate, send, refreshRecord, tellRecord]);

  return (
    <>
    <iframe
      ref={frame}
      src="/games-app/"
      title="המשחקים שלנו"
      className="fixed inset-0 h-[100dvh] w-full border-0 bg-black"
    />
    {prizeOpen && (
      <Suspense fallback={null}>
        <FriesPrizeSheet defaultPhone={customer?.phone ?? ""} onClose={() => { setPrizeOpen(false); refreshRecord(); }} />
      </Suspense>
    )}
    </>
  );
};

export default Games;
