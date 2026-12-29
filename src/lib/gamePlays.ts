// How many play each game: one anonymous row for every game played (docs/sql/game_plays.sql).
// No id of the device or the player is kept or sent; the phone only remembers, for each game, the last day it
// was played. It runs beside the game: with no answer from the server nothing happens and nothing waits.
import { contestRpc } from "@/lib/gameContest";

const DAY_KEY = "habikta_played_";

/** Previews and a developer's machine are not counted. */
export const countedHost = (host: string) => !/(\.pages\.dev|^localhost|^127\.0\.0\.1)$/.test(host);

const israelDay = (now: Date) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Jerusalem" });

let current: Promise<string | null | undefined> | null = null;

export const startGamePlay = (game: unknown, host = window.location.hostname) => {
  current = null;
  if (typeof game !== "string" || !countedHost(host)) return;
  const key = DAY_KEY + game, today = israelDay(new Date());
  let last: string | null = null, kept = true;
  try { last = localStorage.getItem(key); } catch { kept = false; }
  // With storage blocked the phone cannot know: the play counts, not as a new player.
  current = contestRpc<string>("game_play", { p_game: game, p_first: kept && !last, p_today: kept && last !== today })
    .then((id) => {
      // Remembered only once the server has the row, so nobody is missed while it cannot count.
      if (id) try { localStorage.setItem(key, today); } catch { /* storage blocked */ }
      return id;
    });
};

/** Answers with the id of the play once the server knows that it ended (the drink gift asks with it), or null. */
export const endGamePlay = async (): Promise<string | null> => {
  const play = current;
  current = null;
  const id = await play;
  if (!id) return null;
  return await contestRpc("game_play_end", { p_id: id }) === undefined ? null : id;
};
