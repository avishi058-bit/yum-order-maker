import { useCallback, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getTrackedOrder } from "@/components/OrderTopBar";
import { useOrderPoll } from "@/hooks/useOrderPoll";
import { getLocalOrders } from "@/lib/localOrderHistory";
import { currentGameOrder, menuRecipes } from "@/lib/gameOrder";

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

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "habikta-game-loaded") send();
      if (e.data?.type === "habikta-game-close") navigate("/");
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate, send]);

  return (
    <iframe
      ref={frame}
      src="/games-app/"
      title="המשחקים שלנו"
      className="fixed inset-0 h-[100dvh] w-full border-0 bg-black"
    />
  );
};

export default Games;
