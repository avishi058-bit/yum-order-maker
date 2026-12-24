import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getTrackedOrder } from "@/components/OrderTopBar";
import { useOrderPoll } from "@/hooks/useOrderPoll";
import { getLocalOrders } from "@/lib/localOrderHistory";
import { currentGameOrder, menuRecipes } from "@/lib/gameOrder";
import { bestRun, closing, enterContest, finishRun, getContest, keepBestRun, ownScore, startRun, type Contest } from "@/lib/gameContest";
import { cameFromGame } from "@/lib/gameOrderMark";

const ContestSheet = lazy(() => import("@/components/ContestSheet"));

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

  // The tractor contest. Everything here is optional: with no answer from the
  // server the game simply plays without it. /tractor opens straight on the game.
  const direct = useLocation().pathname === "/tractor";
  const [contest, setContest] = useState<Contest | null>(null);
  const [joining, setJoining] = useState(false);
  const run = useRef<Promise<string | null | undefined>>(Promise.resolve(null));
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const played = useRef<{ id: string; score: number } | null>(null); // saved, the contest not read again yet
  const refresh = useCallback(async (result?: string) => {
    const c = await getContest();
    if (c === undefined && !result) return;
    if (c !== undefined) setContest(c);
    if (c && played.current) { if (!c.me) keepBestRun(c, played.current.id, played.current.score); played.current = null; }
    frame.current?.contentWindow?.postMessage(
      { type: "habikta-contest", contest: c ? { ...c, until: closing(c.ends), own: ownScore(c) } : c, result },
      window.location.origin,
    );
  }, []);
  useEffect(() => { const t = setInterval(() => void refresh(), 20000); return () => clearInterval(t); }, [refresh]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      if (e.data?.type === "habikta-game-loaded") {
        send();
        if (direct) frame.current?.contentWindow?.postMessage({ type: "habikta-open-tractor" }, window.location.origin);
        void refresh();
      }
      if (e.data?.type === "habikta-tractor-start") run.current = startRun();
      if (e.data?.type === "habikta-tractor-finish") {
        const score = Math.floor(Number(e.data.score) || 0);
        saving.current = run.current.then(async (id) => {
          const result = id ? await finishRun(id, score, e.data.check) : id === undefined ? "offline" : undefined;
          if (id && result === "ok") played.current = { id, score };
          await refresh(result);
        });
      }
      if (e.data?.type === "habikta-contest-join") setJoining(true);
      if (e.data?.type === "habikta-game-close") { if (e.data.order) cameFromGame(e.data.order); navigate("/"); }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate, send, refresh, direct]);

  return (
    <>
    <iframe
      ref={frame}
      src="/games-app/"
      title="המשחקים שלנו"
      className="fixed inset-0 h-[100dvh] w-full border-0 bg-black"
    />
    {joining && contest && (
      <Suspense fallback={null}>
        <ContestSheet
          prize={contest.prize}
          prize2={contest.prize2}
          prize3={contest.prize3}
          until={closing(contest.ends)}
          onEnter={async (name) => {
            await saving.current;
            const problem = await enterContest(name, bestRun(contest)?.id ?? null);
            if (!problem) await refresh();
            return problem;
          }}
          onClose={() => setJoining(false)}
        />
      </Suspense>
    )}
    </>
  );
};

export default Games;
