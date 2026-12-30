// The contest of the kitchen game's endless shift, between the game (public/games-app/bon-contest.js) and the database
// (docs/sql/bon_contest.sql). It runs beside the tractor's contest in Games.tsx and shares nothing with it but the forms.
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { bestRun, claimHeldRun, closingDate, enterContest, finishBonRun, getBonContest, heldRun, keepBestRun, keepHeldRun, ownScore, startRun, waitsForOwner, type Contest } from "@/lib/gameContest";

const ContestSheet = lazy(() => import("@/components/ContestSheet"));
const TractorTableSheet = lazy(() => import("@/components/TractorTableSheet"));

type Sheet = "join" | "table" | null;

export const useBonContest = (frame: RefObject<HTMLIFrameElement>) => {
  const [contest, setContest] = useState<Contest | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const run = useRef<Promise<string | null | undefined>>(Promise.resolve(null));
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const played = useRef<{ id: string; score: number; held: boolean } | null>(null); // saved, the contest not read again yet
  const near = useRef(false); // the kitchen game is what is on the screen
  const known = useRef<Contest | null>(null);
  const asked = useRef(0);
  const read = useRef(0);

  const post = useCallback((data: object) => frame.current?.contentWindow?.postMessage(data, window.location.origin), [frame]);
  const refresh = useCallback(async (result?: string) => {
    const mine = ++asked.current;
    read.current = Date.now();
    const c = await getBonContest();
    if (mine !== asked.current && !result) return;             // a newer question is on its way
    if (c === undefined && !result) return;
    if (c !== undefined) { known.current = c; setContest(c); }
    const now = known.current;
    if (now && played.current) {
      const { id, score, held } = played.current;
      if (!now.me && held) keepHeldRun(now, id, score);
      else if (!now.me) keepBestRun(now, id, score, "bon");
      played.current = null;
    }
    post({
      type: "habikta-bon-contest", result,
      contest: now && { prize: now.prize, until: closingDate(now.ends), over: now.over, pending: waitsForOwner(now), top: now.leaders ?? now.top, me: now.me, own: ownScore(now, "bon"), waits: !now.me && !!heldRun(now) },
    });
  }, [post]);

  useEffect(() => { const t = setInterval(() => { if (near.current) void refresh(); }, 20000); return () => clearInterval(t); }, [refresh]);

  const hear = useCallback((data: { type?: string; score?: unknown; play?: unknown; game?: unknown } | null) => {
    switch (data?.type) {
      case "habikta-game-loaded": near.current = false; void refresh(); break;
      case "habikta-bon-contest-ask": near.current = true; if (Date.now() - read.current > 10000) void refresh(); break;       // the map is drawn often
      case "habikta-play-start": near.current = data.game === "bon"; break;
      case "habikta-bon-run-start": run.current = startRun("bon"); break;
      case "habikta-bon-run-finish": {
        const score = Math.floor(Number(data.score) || 0);
        saving.current = run.current.then(async (id) => {
          const result = id ? await finishBonRun(id, score, data.play) : id === undefined ? "offline" : "refused";
          if (id && (result === "ok" || result === "held")) played.current = { id, score, held: result === "held" };
          await refresh(result);
        });
        break;
      }
      case "habikta-bon-join": setSheet("join"); break;
      case "habikta-bon-table": setSheet("table"); break;
    }
  }, [refresh]);

  const own = contest ? ownScore(contest, "bon") : 0;
  const sheets = contest && sheet && (
    <Suspense fallback={null}>
      {sheet === "join" ? (
        <ContestSheet
          game="bon"
          prize={contest.prize}
          prize2={contest.prize2}
          prize3={contest.prize3}
          until={closingDate(contest.ends)}
          onEnter={async (name) => {
            await saving.current;
            const problem = await enterContest(name, bestRun(contest, "bon")?.id ?? null, "bon");
            if (!problem) { await claimHeldRun(contest); await refresh(); }
            return problem;
          }}
          onClose={() => setSheet(null)}
        />
      ) : (
        <TractorTableSheet
          game="bon"
          prizes={[contest.prize, contest.prize2, contest.prize3]}
          closed={waitsForOwner(contest)}
          note={waitsForOwner(contest) ? "התחרות נגמרה. בודקים את התוצאות" : contest.over ? "התחרות נגמרה" : `התוצאה הכי טובה במשמרת האינסופית עד ${closingDate(contest.ends)} זוכה ב${contest.prize}`}
          join={!contest.over && !contest.me && own > 0 ? { own, onJoin: () => setSheet("join") } : null}
          onClose={() => { setSheet(null); post({ type: "habikta-table-closed", game: "bon" }); }}
        />
      )}
    </Suspense>
  );
  return { hear, sheets };
};
