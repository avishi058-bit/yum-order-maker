// The tractor game's record for all customers, and the free fries for whoever beats it.
// The database decides (migration 20261224180000_game_record.sql); this file only asks,
// and remembers on this device a win that was not claimed yet and a prize not used yet.
import { supabase } from "@/integrations/supabase/client";

const PENDING_KEY = "habikta_fries_pending";
const PRIZE_KEY = "habikta_fries_prize";
const DAY = 24 * 60 * 60 * 1000;

// The RPCs are not in the generated types (types.ts is never edited by hand).
const rpc = async <T,>(fn: string, args: object): Promise<T | null> => {
  try {
    const { data, error } = await (supabase as unknown as {
      rpc: (f: string, a: object) => PromiseLike<{ data: T | null; error: unknown }>;
    }).rpc(fn, args);
    return error ? null : data;
  } catch {
    return null;
  }
};

export interface PendingWin { run: string; score: number; until: number }
export interface FriesPrize { id: string; score: number; expires: string }

const read = <T,>(key: string): T | null => {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") as T | null; } catch { return null; }
};
const write = (key: string, v: unknown) => {
  try { if (v) localStorage.setItem(key, JSON.stringify(v)); else localStorage.removeItem(key); } catch { /* storage blocked */ }
};

export const pendingWin = (): PendingWin | null => {
  const w = read<PendingWin>(PENDING_KEY);
  return w?.run && w.until > Date.now() ? w : null;
};
export const forgetWin = () => write(PENDING_KEY, null);

export const savedPrize = (): FriesPrize | null => {
  const p = read<FriesPrize>(PRIZE_KEY);
  return p?.id && new Date(p.expires).getTime() > Date.now() ? p : null;
};
export const forgetPrize = () => write(PRIZE_KEY, null);

/** null while the record is not available: the game then plays without it. */
export const getRecord = async (): Promise<number | null> =>
  (await rpc<{ record?: number }>("game_status", { p_game: "tractor" }))?.record ?? null;

export const startRun = () => rpc<{ run?: string; record?: number }>("game_start", { p_game: "tractor" });

export const finishRun = async (run: string, score: number) => {
  // A lost connection must not cost a customer his win. The run counts once, so asking again is safe.
  let r: { record?: number; won?: boolean } | null = null;
  for (let i = 0; i < 4 && !r; i++) {
    if (i) await new Promise((done) => setTimeout(done, 2000 * i));
    r = await rpc<{ record?: number; won?: boolean }>("game_finish", { p_run: run, p_score: score });
  }
  if (r?.won) write(PENDING_KEY, { run, score, until: Date.now() + DAY } satisfies PendingWin);
  return r;
};

export const claimFries = async (run: string, phone: string, code: string): Promise<{ prize?: FriesPrize; error?: string; gone?: boolean }> => {
  const r = await rpc<{ ok?: boolean; prize?: string; score?: number; expires?: string; error?: string; gone?: boolean }>(
    "game_claim", { p_run: run, p_phone: phone, p_code: code });
  if (!r) return { error: "אין חיבור, נסו שוב" };
  if (!r.ok || !r.prize || !r.expires) {
    if (r.gone) forgetWin();
    return { error: r.error || "קוד שגוי", gone: r.gone };
  }
  const prize = { id: r.prize, score: r.score ?? 0, expires: r.expires };
  write(PRIZE_KEY, prize);
  forgetWin();
  return { prize };
};

export const redeemFries = async (id: string): Promise<{ at?: string; error?: string }> => {
  const r = await rpc<{ ok?: boolean; redeemed?: string | null; error?: string }>("game_redeem", { p_prize: id });
  if (!r) return { error: "אין חיבור, נסו שוב" };
  if (r.ok && r.redeemed) { forgetPrize(); return { at: r.redeemed }; }
  forgetPrize();
  return { error: r.error || "לא הצלחנו לממש" };
};
