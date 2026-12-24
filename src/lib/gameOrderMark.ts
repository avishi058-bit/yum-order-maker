// Which orders came from the "hungry?" button in the games: the button leaves a note on the device, and an order
// placed within three hours is marked (docs/sql/game_orders.sql). It runs beside the order and can never stop it.
import { supabase } from "@/integrations/supabase/client";

const FROM_KEY = "habikta_from_game";
const WAIT_KEY = "habikta_game_order_wait";
const HOURS = 3 * 60 * 60 * 1000;

export const cameFromGame = (game: unknown) => {
  try { localStorage.setItem(FROM_KEY, JSON.stringify({ at: Date.now(), game: String(game ?? "").slice(0, 20) })); } catch { /* storage blocked */ }
};

/** Sends the mark that waits, if there is one. Called again on the confirmation page: paying by card can cut the first try short. */
export const sendGameMark = async () => {
  try {
    const wait = JSON.parse(localStorage.getItem(WAIT_KEY) ?? "null") as { order: string; game: string } | null;
    if (!wait?.order) return;
    const { error } = await (supabase as unknown as {
      rpc: (f: string, a: object) => PromiseLike<{ error: unknown }>;
    }).rpc("game_order", { p_order: wait.order, p_game: wait.game });
    if (!error) localStorage.removeItem(WAIT_KEY);
  } catch { /* only a statistic */ }
};

export const markGameOrder = (order: string) => {
  try {
    const from = JSON.parse(localStorage.getItem(FROM_KEY) ?? "null") as { at: number; game: string } | null;
    localStorage.removeItem(FROM_KEY);
    if (!from?.at || Date.now() - from.at > HOURS) return;
    localStorage.setItem(WAIT_KEY, JSON.stringify({ order, game: from.game }));
    void sendGameMark();
  } catch { /* only a statistic */ }
};
