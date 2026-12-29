// The rules of the tractor contest (/game-rules) are accepted once: when a name is given, or before a gift code is shown.
import { contestEntry, contestRpc, type ContestGame } from "@/lib/gameContest";

/** Change it together with the text of the rules: everyone is asked again. */
export const TERMS_VERSION = "2026-12-25";
const KEY = "habikta_game_terms";

export const termsAccepted = () => { try { return localStorage.getItem(KEY) === TERMS_VERSION; } catch { return false; } };
/** After there is an entry: kept on the phone and beside the name in the contest. */
export const acceptTerms = () => {
  try { localStorage.setItem(KEY, TERMS_VERSION); } catch { /* storage blocked */ }
  if (contestEntry()) void contestRpc("game_terms", { p_entry: contestEntry(), p_version: TERMS_VERSION });
};
/** The kitchen contest has rules of its own (/game-rules?game=service): kept only beside the name, so the tractor's stay as they are. */
export const BON_TERMS_VERSION = "bon-2026-12-30";
export const RULES_PATH: Record<ContestGame, string> = { field: "/game-rules", bon: "/game-rules?game=service" };
export const acceptBonTerms = () => {
  if (contestEntry("bon")) void contestRpc("game_terms", { p_entry: contestEntry("bon"), p_version: BON_TERMS_VERSION });
};
