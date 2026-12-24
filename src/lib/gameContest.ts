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
}

// The RPCs are not in the generated types (types.ts is never edited by hand).
// undefined = no answer from the server.
const rpc = async <T,>(fn: string, args: object): Promise<T | null | undefined> => {
  try {
    const { data, error } = await (supabase as unknown as {
      rpc: (f: string, a: object) => PromiseLike<{ data: T | null; error: unknown }>;
    }).rpc(fn, args);
    return error ? undefined : data;
  } catch {
    return undefined;
  }
};

const entry = (): string | null => {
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

export const getContest = () => rpc<Contest>("game_contest", { p_game: "tractor", p_entry: entry() });
export const startRun = () => rpc<string>("game_start", { p_game: "tractor", p_entry: entry() });

/** A run counts once, so asking again after a lost connection is safe. */
export const finishRun = async (run: string, score: number) => {
  for (let i = 0; i < 4; i++) {
    if (i) await new Promise((done) => setTimeout(done, 1500 * i));
    const r = await rpc<"ok" | "late" | "refused">("game_finish", { p_run: run, p_score: score });
    if (r) return r;
  }
  return "offline" as const;
};

/** How the game was played (tap times and places, screen size), kept with the score to look into a suspicious one. */
export const saveCheck = async (run: string, check: unknown) => {
  if (!check || typeof check !== "object") return;
  for (let i = 0; i < 3; i++) {
    if (i) await new Promise((done) => setTimeout(done, 2000 * i));
    if (await rpc("game_check", { p_run: run, p_data: check }) !== undefined) return;
  }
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
