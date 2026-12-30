import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { getTrackedOrder } from "@/components/OrderTopBar";
import { useOrderPoll } from "@/hooks/useOrderPoll";
import { getLocalOrders } from "@/lib/localOrderHistory";
import { currentGameOrder, menuRecipes } from "@/lib/gameOrder";
import { bestRun, closing, enterContest, finishRun, getContest, getTable, keepBestRun, ownScore, startRun, type Contest } from "@/lib/gameContest";
import { cameFromGame } from "@/lib/gameOrderMark";
import { endGamePlay, leaveGamePlay, startGamePlay, type ShiftEnd } from "@/lib/gamePlays";
import { claimGift, getGroup, GIFT_SCORE, groupCode, joinGroup, keepGroup, openGroup, showCode, type Gift, type Group } from "@/lib/gameFriends";
import { claimDrink, drinkState, drinkUntil, keepPlay, PLAY_LEAST, refreshDrink, type DrinkState } from "@/lib/drinkGift";
import { contestEntry } from "@/lib/gameContest";
import { useBonContest } from "@/hooks/useBonContest";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { isStandalonePwa } from "@/lib/push";
import { stillMotion } from "@/lib/stillMotion";
import { browserOf, GAME_APPS, gameAt, gameDocument, type GameId } from "@/lib/tractorInstall";

const ContestSheet = lazy(() => import("@/components/ContestSheet"));
const FriendsSheet = lazy(() => import("@/components/GameSheets").then((m) => ({ default: m.FriendsSheet })));
const GiftSheet = lazy(() => import("@/components/GameSheets").then((m) => ({ default: m.GiftSheet })));
const TractorInstallSheet = lazy(() => import("@/components/TractorInstallSheet"));
const TractorTableSheet = lazy(() => import("@/components/TractorTableSheet"));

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
  // server the game simply plays without it. /tractor opens straight on the game, and /service on the kitchen's.
  const place = useLocation();
  const opened = gameAt(place.pathname);
  const direct = opened === "field";
  const [contest, setContest] = useState<Contest | null>(null);
  const [joining, setJoining] = useState(false);
  const [table, setTable] = useState(false);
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
  const { hear: hearBon, sheets: bonSheets } = useBonContest(frame);       // the kitchen's contest, beside the tractor's
  // A table of friends (/tractor?g=...), and the gift for reaching 400.
  const [friends, setFriends] = useState<{ group: Group | null } | null>(null);
  const [gift, setGift] = useState<{ gift: Gift | "full" | null; run: string } | null>(null);
  const showFriends = useCallback(async (code: string | null) => {
    const g = code ? await getGroup(code) : null;
    if (g && !g.in && contestEntry() && await joinGroup(g.code)) return void showFriends(code);
    if (g?.in) keepGroup(g.code);
    setFriends({ group: g ?? null });
  }, []);
  const invited = useMemo(() => new URLSearchParams(place.search).get("g"), [place.search]);
  useEffect(() => { if (direct && invited) void showFriends(invited); }, [direct, invited, showFriends]);

  // /tractor?table=1 (the owner's story link): the full table opens over the game, once. No table, just the game;
  // and never over a game that has already started.
  const [wantsTable] = useState(() => direct && new URLSearchParams(place.search).get("table") === "1");
  const started = useRef(false);
  useEffect(() => {
    if (!wantsTable) return;
    const rest = new URLSearchParams(window.location.search);
    rest.delete("table");
    navigate({ search: rest.toString() }, { replace: true });
    void Promise.all([getTable(), getContest()]).then(([t, c]) => {
      if (!t?.rows.length || !c || started.current) return;
      setContest(c);
      setTable(true);
    });
  }, [wantsTable, navigate]);

  useEffect(() => { const t = setInterval(() => void refresh(), 20000); return () => clearInterval(t); }, [refresh]);

  // "להוסיף את המשחק למסך הבית": the button is in the game (the tractor's start and end screens, the kitchen's
  // map of shifts), the rest is here.
  const phone = useMemo(() => browserOf(navigator.userAgent, "ontouchend" in document), []);
  const { canPrompt, promptInstall } = useInstallPrompt();
  const [offer, setOffer] = useState(() => {
    const open = (game: GameId) => {
      if (phone.os === "other" || isStandalonePwa()) return false;
      try { return localStorage.getItem(GAME_APPS[game].closed) !== "1"; } catch { return true; }
    };
    return { field: open("field"), bon: open("bon") };
  });
  const [installing, setInstalling] = useState<GameId | null>(() => {
    // forgotten only when the explanation closes: the page may be drawn again while it loads
    const game = gameDocument();
    try { return game && sessionStorage.getItem(GAME_APPS[game].asked) === "1" ? game : null; } catch { return null; }
  });
  const sendOffer = useCallback(() => {
    frame.current?.contentWindow?.postMessage({ type: "habikta-install-offer", show: offer.field, bon: offer.bon, still: stillMotion() }, window.location.origin);
  }, [offer]);
  useEffect(sendOffer, [sendOffer]);
  useEffect(() => {
    const installed = () => { setOffer({ field: false, bon: false }); setInstalling(null); };
    window.addEventListener("appinstalled", installed);
    return () => window.removeEventListener("appinstalled", installed);
  }, []);
  const install = useCallback(async (game: GameId) => {
    // Came from another page: the manifest and the icon on this one are not this game's. Load its address whole first.
    if (gameDocument() !== game) {
      try { sessionStorage.setItem(GAME_APPS[game].asked, "1"); } catch { /* storage blocked: the button is there again */ }
      await saving.current;
      window.location.assign(GAME_APPS[game].path);
      return;
    }
    // Android: the phone's own window, straight from the tap. Anything else gets the explanation.
    if (phone.os === "android" && !phone.inApp && await promptInstall() !== "unavailable") return;
    setInstalling(game);
  }, [phone, promptInstall]);
  // Loaded as a game's app: the rest of the site loads whole, with its own manifest and icon.
  const home = useCallback((dish = "") => {
    const to = dish ? `/?dish=${encodeURIComponent(dish)}` : "/";
    if (gameDocument() && !isStandalonePwa()) window.location.assign(to);
    else navigate(to);
  }, [navigate]);

  // The free can from the kitchen game: the game shows it (public/games-app/bon-gift.js), the phone and the server know about it.
  const bonAt = useRef(0);
  const bonEnd = useRef<Promise<unknown>>(Promise.resolve());
  const sendDrink = useCallback((s: DrinkState, claimed = false) => {
    const code = s.state === "code" ? { code: showCode(s.code), until: drinkUntil(s.until), demo: !!s.demo } : {};
    frame.current?.contentWindow?.postMessage({ type: "habikta-drink", claimed, state: s.state, ...code }, window.location.origin);
  }, []);

  // Left in the middle of a kitchen shift without the game saying so: the tab was closed, or the site moved to another page.
  useLayoutEffect(() => {
    const now = () => (frame.current?.contentWindow as (Window & { habiktaShiftNow?: () => ShiftEnd }) | null | undefined)?.habiktaShiftNow?.();
    // A page that is only put aside (persisted) may come back with the game still on.
    const hidden = (e: PageTransitionEvent) => { const how = !e.persisted && bonAt.current ? now() : undefined; if (how) leaveGamePlay(how); };
    window.addEventListener("pagehide", hidden);
    return () => {
      window.removeEventListener("pagehide", hidden);
      const how = bonAt.current ? now() : undefined;
      if (how) { bonAt.current = 0; void endGamePlay(how); }
    };
  }, []);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.source !== frame.current?.contentWindow) return;
      hearBon(e.data);
      if (e.data?.type === "habikta-game-loaded") {
        send();
        sendOffer();
        if (opened) frame.current?.contentWindow?.postMessage({ type: opened === "bon" ? "habikta-open-service" : "habikta-open-tractor" }, window.location.origin);
        void refresh();
        sendDrink(drinkState());
        void refreshDrink().then((s) => sendDrink(s));
      }
      if (e.data?.type === "habikta-tractor-start") { started.current = true; run.current = startRun(); }
      if (e.data?.type === "habikta-tractor-finish") {
        const score = Math.floor(Number(e.data.score) || 0);
        saving.current = run.current.then(async (id) => {
          const result = id ? await finishRun(id, score, e.data.check) : id === undefined ? "offline" : undefined;
          if (id && result === "ok") played.current = { id, score };
          await refresh(result);
          if (id && result === "ok" && score >= GIFT_SCORE) {
            const won = contestEntry() ? await claimGift(id) : null;
            if (won || !contestEntry()) setGift({ gift: won, run: id });
          }
        });
      }
      if (e.data?.type === "habikta-play-start") { startGamePlay(e.data.game, undefined, e.data); bonAt.current = e.data.game === "bon" ? Date.now() : 0; }
      if (e.data?.type === "habikta-play-end") {
        const long = !!bonAt.current && Date.now() - bonAt.current >= PLAY_LEAST;
        bonAt.current = 0;
        const ended = endGamePlay(e.data);
        if (long && e.data.result === "passed") bonEnd.current = ended.then((id) => { if (id) keepPlay(id); });
      }
      if (e.data?.type === "habikta-drink-claim") void bonEnd.current.then(() => claimDrink()).then((s) => sendDrink(s, true));
      if (e.data?.type === "habikta-contest-join") setJoining(true);
      if (e.data?.type === "habikta-friends") void showFriends(groupCode());
      if (e.data?.type === "habikta-game-close") { if (e.data.order) cameFromGame(e.data.order); home(typeof e.data.dish === "string" ? e.data.dish : ""); }
      if (e.data?.type === "habikta-table") setTable(true);
      // without a game in the message: a games page saved from before there were two
      const game: GameId = e.data?.game === "bon" ? "bon" : "field";
      if (e.data?.type === "habikta-install") void install(game);
      if (e.data?.type === "habikta-install-closed") {
        try { localStorage.setItem(GAME_APPS[game].closed, "1"); } catch { /* storage blocked */ }
        setOffer((o) => ({ ...o, [game]: false }));
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [home, send, sendOffer, install, refresh, opened, showFriends, sendDrink, hearBon]);

  // A name for the contest, with the best game so far. Asked once, wherever the player joins from.
  const enter = async (name: string, played_: string | null) => {
    await saving.current;
    const problem = await enterContest(name, played_);
    if (!problem) await refresh();
    return problem;
  };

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
          onEnter={(name) => enter(name, bestRun(contest)?.id ?? null)}
          onClose={() => setJoining(false)}
        />
      </Suspense>
    )}
    {table && contest && (
      <Suspense fallback={null}>
        <TractorTableSheet
          prizes={[contest.prize, contest.prize2, contest.prize3]}
          onClose={() => { setTable(false); frame.current?.contentWindow?.postMessage({ type: "habikta-table-closed" }, window.location.origin); }}
        />
      </Suspense>
    )}
    {bonSheets}
    {friends && (
      <Suspense fallback={null}>
        <FriendsSheet
          key={`${friends.group?.code}${friends.group?.in}`}
          group={friends.group}
          needName={!contestEntry()}
          onStart={async (name) => {
            if (!contestEntry()) { const problem = await enter(name, bestRun(contest)?.id ?? null); if (problem) return problem; }
            const code = friends.group ? (await joinGroup(friends.group.code) ? friends.group.code : null) : await openGroup();
            if (!code) return "לא הצלחנו, נסו שוב";
            await showFriends(code);
            return null;
          }}
          onClose={() => setFriends(null)}
        />
      </Suspense>
    )}
    {gift && (
      <Suspense fallback={null}>
        <GiftSheet
          gift={gift.gift}
          onEnter={async (name) => {
            const problem = await enter(name, gift.run);
            if (problem) return problem;
            const won = await claimGift(gift.run);
            if (!won) return "כבר יצא קוד מהטלפון הזה בתחרות";
            setGift({ gift: won, run: gift.run });
            return null;
          }}
          onOrder={() => { cameFromGame("gift"); home(); }}
          onClose={() => setGift(null)}
        />
      </Suspense>
    )}
    {installing && (
      <Suspense fallback={null}>
        <TractorInstallSheet
          game={installing}
          os={phone.os}
          inApp={phone.inApp}
          canPrompt={canPrompt}
          onInstall={async () => { if (await promptInstall() !== "unavailable") setInstalling(null); }}
          onClose={() => {
            try { sessionStorage.removeItem(GAME_APPS[installing].asked); } catch { /* storage blocked */ }
            setInstalling(null);
          }}
        />
      </Suspense>
    )}
    </>
  );
};

export default Games;
