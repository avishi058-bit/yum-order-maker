// The contest in the tractor game: the highest score by the closing time wins.
// The database decides (docs/sql/game_contest.sql); this device
// only remembers its own secret entry id.
import { supabase } from "@/integrations/supabase/client";

const ENTRY_KEY = "habikta_contest_entry";
const BEST_KEY = "habikta_contest_best";

export interface Contest {
  prize: string;
  prize2?: string | null;
  prize3?: string | null;
  ends: string;
  over: boolean;
  top: { name: string; score: number }[];
  /** The first five, for the table. */
  leaders?: { name: string; score: number }[];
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

export const contestEntry = (): string | null => {
  try { return localStorage.getItem(ENTRY_KEY); } catch { return null; }
};

/** The best run saved before joining. Joining counts it, also after the page was closed. */
export interface BestRun { ends: string; id: string; score: number }
export const bestRun = (contest: Contest | null | undefined): BestRun | null => {
  try {
    const b = JSON.parse(localStorage.getItem(BEST_KEY) ?? "null") as BestRun | null;
    return b?.id && contest && b.ends === contest.ends ? b : null;
  } catch { return null; }
};
export const keepBestRun = (contest: Contest, id: string, score: number) => {
  if (score <= (bestRun(contest)?.score ?? 0)) return;
  try { localStorage.setItem(BEST_KEY, JSON.stringify({ ends: contest.ends, id, score } satisfies BestRun)); } catch { /* storage blocked */ }
};

/** One number everywhere: what the contest has for this player, or will have once he joins. */
export const ownScore = (contest: Contest) => contest.me ? contest.me.score : bestRun(contest)?.score ?? 0;

export const getContest = async () => {
  const who = { p_game: "tractor", p_entry: contestEntry() };
  const [contest, scores] = await Promise.all([rpc<Contest>("game_contest", who), rpc<number[]>("game_scores", who)]);
  return contest ? { ...contest, scores } : contest;
};
/** The table down to place 50, read only when it is opened (docs/sql/game_table.sql). Names and scores, never ids. */
export interface Table {
  rows: { rank: number; name: string; score: number; me: boolean }[];
  me: { rank: number; name: string; score: number } | null;
}
/** null: no answer, or the database does not have it yet. */
export const getTable = async (): Promise<Table | null> => {
  const t = await rpc<Table>("game_table", { p_game: "tractor", p_entry: contestEntry() });
  return t && Array.isArray(t.rows) ? t : null;
};
export const startRun = () => rpc<string>("game_start", { p_game: "tractor", p_entry: contestEntry() });

/** The score, with how the game was played (tap times and places, screen size): when most taps
 *  came from a program the answer is "fake" and the score does not count. A run counts once, so asking again is safe. */
export const finishRun = async (run: string, score: number, play: unknown) => {
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise((done) => setTimeout(done, 1500 * i));
    const r = await rpc<"ok" | "late" | "refused" | "fake">("game_finish", { p_run: run, p_score: score, p_play: play ?? null });
    if (r) return r;
  }
  return "offline" as const;
};

export const enterContest = async (name: string, run: string | null): Promise<string | null> => {
  const r = await rpc<{ entry?: string; error?: string }>("game_enter", { p_game: "tractor", p_name: name, p_run: run });
  if (!r) return "אין חיבור, נסו שוב";
  if (!r.entry) return r.error || "לא הצלחנו לצרף, נסו שוב";
  try { localStorage.setItem(ENTRY_KEY, r.entry); } catch { /* storage blocked */ }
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
