// The contests in the games: the highest score by the closing time wins. The tractor's ("field", docs/sql/game_contest.sql)
// and the kitchen's endless shift ("bon", docs/sql/bon_contest.sql), side by side, each with its own keys on the phone.
// The database decides; this device only remembers its own secret entry id in each.
import { supabase } from "@/integrations/supabase/client";

export type ContestGame = "field" | "bon";
/** server: the game's name in the contest's row. */
const GAMES: Record<ContestGame, { server: string; entry: string; best: string }> = {
  field: { server: "tractor", entry: "habikta_contest_entry", best: "habikta_contest_best" },
  bon: { server: "bon", entry: "habikta_contest_entry_bon", best: "habikta_contest_best_bon" },
};

export interface Contest {
  prize: string;
  prize2?: string | null;
  prize3?: string | null;
  ends: string;
  /** Since bon_contest.sql. */
  starts?: string;
  over: boolean;
  top: { name: string; score: number }[];
  /** The first five, for the table. */
  leaders?: { name: string; score: number }[];
  /** The kitchen's only: the owner approved the first place (game_bon_approve). */
  approved?: boolean;
  me: { name: string; score: number; rank: number | null } | null;
  /** Everyone else's best scores, for the live place in the game. No names. */
  scores?: number[] | null;
}

// The RPCs are not in the generated types (types.ts is never edited by hand).
// undefined = no answer from the server.
export const contestRpc = async <T,>(fn: string, args: object): Promise<T | null | undefined> => {
  try {
    const { data, error } = await (supabase as unknown as {
      rpc: (f: string, a: object) => PromiseLike<{ data: T | null; error: unknown }>;
    }).rpc(fn, args);
    return error ? undefined : data;
  } catch {
    return undefined;
  }
};

const rpc = contestRpc;

export const contestEntry = (game: ContestGame = "field"): string | null => {
  try { return localStorage.getItem(GAMES[game].entry); } catch { return null; }
};

/** The best run saved before joining. Joining counts it, also after the page was closed. */
export interface BestRun { ends: string; id: string; score: number }
/** Which contest a saved run belongs to. The kitchen's is known by its start, so that its closing time can be moved. */
const mark = (contest: Contest, game: ContestGame) => game === "bon" ? contest.starts ?? contest.ends : contest.ends;
export const bestRun = (contest: Contest | null | undefined, game: ContestGame = "field"): BestRun | null => {
  try {
    const b = JSON.parse(localStorage.getItem(GAMES[game].best) ?? "null") as BestRun | null;
    return b?.id && contest && b.ends === mark(contest, game) ? b : null;
  } catch { return null; }
};
export const keepBestRun = (contest: Contest, id: string, score: number, game: ContestGame = "field") => {
  if (score <= (bestRun(contest, game)?.score ?? 0)) return;
  try { localStorage.setItem(GAMES[game].best, JSON.stringify({ ends: mark(contest, game), id, score } satisfies BestRun)); } catch { /* storage blocked */ }
};

/** The kitchen's score that waits for the owner, of someone who has not joined yet: joining puts his name on it. */
const HELD_KEY = "habikta_contest_held_bon";
export const heldRun = (contest: Contest | null | undefined): BestRun | null => {
  try {
    const h = JSON.parse(localStorage.getItem(HELD_KEY) ?? "null") as BestRun | null;
    return h?.id && contest && h.ends === mark(contest, "bon") ? h : null;
  } catch { return null; }
};
export const keepHeldRun = (contest: Contest, id: string, score: number) => {
  if (score <= (heldRun(contest)?.score ?? 0)) return;
  try { localStorage.setItem(HELD_KEY, JSON.stringify({ ends: mark(contest, "bon"), id, score } satisfies BestRun)); } catch { /* storage blocked */ }
};
export const claimHeldRun = async (contest: Contest) => {
  const h = heldRun(contest), entry = contestEntry("bon");
  if (!h || !entry || await rpc("game_bon_claim", { p_run: h.id, p_entry: entry }) === undefined) return;
  try { localStorage.removeItem(HELD_KEY); } catch { /* storage blocked */ }
};

/** The kitchen's contest is over and its winner is not approved yet: no name is shown. */
export const waitsForOwner = (c: Contest) => c.over && !c.approved && c.top.length > 0;

/** One number everywhere: what the contest has for this player, or will have once he joins. */
export const ownScore = (contest: Contest, game: ContestGame = "field") => contest.me ? contest.me.score : bestRun(contest, game)?.score ?? 0;

export const getContest = async () => {
  const who = { p_game: "tractor", p_entry: contestEntry() };
  const [contest, scores] = await Promise.all([rpc<Contest>("game_contest", who), rpc<number[]>("game_scores", who)]);
  return contest ? { ...contest, scores } : contest;
};
/** The kitchen's contest. null: there is none now; undefined: no answer. */
export const getBonContest = () => rpc<Contest>("game_contest", { p_game: GAMES.bon.server, p_entry: contestEntry("bon") });
/** The table down to place 50, read only when it is opened (docs/sql/game_table.sql). Names and scores, never ids. */
export interface Table {
  rows: { rank: number; name: string; score: number; me: boolean }[];
  me: { rank: number; name: string; score: number } | null;
}
/** null: no answer, or the database does not have it yet. */
export const getTable = async (game: ContestGame = "field"): Promise<Table | null> => {
  const t = await rpc<Table>("game_table", { p_game: GAMES[game].server, p_entry: contestEntry(game) });
  return t && Array.isArray(t.rows) ? t : null;
};
export const startRun = (game: ContestGame = "field") => rpc<string>("game_start", { p_game: GAMES[game].server, p_entry: contestEntry(game) });

/** The score, with how the game was played (tap times and places, screen size): when most taps
 *  came from a program the answer is "fake" and the score does not count. A run counts once, so asking again is safe. */
export const finishRun = (run: string, score: number, play: unknown) => finish<"ok" | "late" | "refused" | "fake">("game_finish", run, score, play);
/** "held": an unusual score, kept for the owner to look at before it is in the table. */
export const finishBonRun = (run: string, score: number, play: unknown) => finish<"ok" | "late" | "refused" | "fake" | "held">("game_bon_finish", run, score, play);
const finish = async <T extends string,>(fn: string, run: string, score: number, play: unknown) => {
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise((done) => setTimeout(done, 1500 * i));
    const r = await rpc<T>(fn, { p_run: run, p_score: score, p_play: play ?? null });
    if (r) return r;
  }
  return "offline" as const;
};

export const enterContest = async (name: string, run: string | null, game: ContestGame = "field"): Promise<string | null> => {
  const r = await rpc<{ entry?: string; error?: string }>("game_enter", { p_game: GAMES[game].server, p_name: name, p_run: run });
  if (!r) return "אין חיבור, נסו שוב";
  if (!r.entry) return r.error || "לא הצלחנו לצרף, נסו שוב";
  try { localStorage.setItem(GAMES[game].entry, r.entry); } catch { /* storage blocked */ }
  return null;
};

/** When the contest closes, in the owner's words: "יום חמישי הבא" a week ahead,
 *  "יום חמישי הקרוב" from the next day on, and the hour itself on the last day. */
export const closing = (iso: string, now = new Date()): string => {
  const at = new Date(iso);
  const day = (d: Date) => Date.parse(d.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" }));
  const days = Math.round((day(at) - day(now)) / 86400000);
  if (days <= 0) return at.toLocaleTimeString("he-IL", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jerusalem" });
  return `${at.toLocaleDateString("he-IL", { weekday: "long", timeZone: "Asia/Jerusalem" })} ${days >= 7 ? "הבא" : "הקרוב"}`;
};

/** "יום חמישי 14.1 ב-20:00": more than a week ahead a weekday alone is not enough. */
export const closingDate = (iso: string): string => {
  const at = new Date(iso), zone = { timeZone: "Asia/Jerusalem" };
  return `${at.toLocaleDateString("he-IL", { ...zone, weekday: "long" })} ${at.toLocaleDateString("he-IL", { ...zone, day: "numeric", month: "numeric" })} ב-${at.toLocaleTimeString("he-IL", { ...zone, hour: "2-digit", minute: "2-digit" })}`;
};
