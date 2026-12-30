// How many play each game: one anonymous row for every game played (docs/sql/game_plays.sql).
// No id of the device or the player is kept or sent; the phone only remembers, for each game, the last day it
// was played. It runs beside the game: with no answer from the server nothing happens and nothing waits.
// The kitchen game also says which shift and how it ended (docs/sql/game_play_shifts.sql).
import { contestRpc } from "@/lib/gameContest";

const DAY_KEY = "habikta_played_", SHIFT_KEY = "habikta_shift_";

/** Previews and a developer's machine are not counted. */
export const countedHost = (host: string) => !/(\.pages\.dev|^localhost|^127\.0\.0\.1)$/.test(host);

const israelDay = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });

/** From the kitchen game (public/games-app/bon.js). `played`: the phone already finished this shift before. */
export interface ShiftStart { shift?: unknown; played?: unknown }
export interface ShiftEnd { result?: unknown; stars?: unknown; served?: unknown;
  /** How it was touched (public/games-app/bon-touch.js): sent only at a real end, and the server keeps of it one yes/no. */ signs?: unknown }

interface Play { bon: boolean; id: Promise<string | null | undefined>; known?: string }
let current: Play | null = null;

export const startGamePlay = (game: unknown, host = window.location.hostname, at?: ShiftStart) => {
  current = null;
  if (typeof game !== "string" || !countedHost(host)) return;
  const key = DAY_KEY + game, today = israelDay(new Date());
  const shift = game === "bon" && typeof at?.shift === "string" ? at.shift : null;
  let last: string | null = null, tried: string | null = null, kept = true;
  try { last = localStorage.getItem(key); if (shift) tried = localStorage.getItem(SHIFT_KEY + shift); } catch { kept = false; }
  // With storage blocked the phone cannot know: the play counts, not as a new player.
  const args = { p_game: game, p_first: kept && !last, p_today: kept && last !== today };
  const send = async () => {
    if (shift) {
      const id = await contestRpc<string>("game_play", { ...args, p_shift: shift, p_first_shift: kept && !tried && at?.played !== true });
      if (id !== undefined) {
        if (id) try { localStorage.setItem(SHIFT_KEY + shift, "1"); } catch { /* storage blocked */ }
        return id;
      }
      // A server without the shift columns yet: count the play as before (the drink gift needs its id).
    }
    return contestRpc<string>("game_play", args);
  };
  const play: Play = { bon: game === "bon", id: send().then((id) => {
    // Remembered only once the server has the row, so nobody is missed while it cannot count.
    if (id) { play.known = id; try { localStorage.setItem(key, today); } catch { /* storage blocked */ } }
    return id;
  }) };
  current = play;
};

const endArgs = (id: string, how: ShiftEnd) => ({ p_id: id, p_result: how.result, p_stars: how.stars, p_served: how.served });

/** Answers with the id of the play once the server knows that it ended (the drink gift asks with it), or null. */
export const endGamePlay = async (how?: ShiftEnd): Promise<string | null> => {
  const play = current;
  current = null;
  const id = await play?.id;
  if (!id) return null;
  // Newest first; a server that does not know the call yet gets the older one.
  if (play?.bon && how?.result && how.signs && await contestRpc("game_play_end", { ...endArgs(id, how), p_play: how.signs }) !== undefined) return id;
  if (play?.bon && how?.result && await contestRpc("game_play_end", endArgs(id, how)) !== undefined) return id;
  return await contestRpc("game_play_end", { p_id: id }) === undefined ? null : id;
};

/** The page is closing in the middle of a kitchen shift. Only a request with keepalive outlives it, and the client has
 *  no way to ask for one. When it does not get through, the row stays without an end, which also reads as left. */
export const leaveGamePlay = (how: ShiftEnd) => {
  const play = current;
  if (!play?.bon || !play.known) return;
  current = null;
  try {
    void fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/game_play_end`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify(endArgs(play.known, how)),
    }).catch(() => {});
  } catch { /* an old browser */ }
};
