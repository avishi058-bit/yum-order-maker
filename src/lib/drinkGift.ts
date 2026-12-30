// "שתייה חינם" from the kitchen game (docs/sql/game_drink_gift.sql): one can with a burger. It goes through the same
// checkout box, hold and note as the tractor's topping (gameFriends.ts); here is only what is different about a drink.
import { drinkSubOptions, drinkToAvailabilityId } from "@/data/menu";
import { contestRpc } from "@/lib/gameContest";
import { device, drinkCodes, GIFT_UNCHECKED, holdGift } from "@/lib/gameFriends";
import { countedHost } from "@/lib/gamePlays";

const KEY = "habikta_drink_gift", PLAY_KEY = "habikta_drink_play", ORDER_KEY = `${KEY}_order`;
export interface DrinkGift { code: string; until: string; used?: boolean }

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, v: string) => { try { localStorage.setItem(key, v); } catch { /* storage blocked */ } };

/** Whatever this phone was given, also when it was used or is over: one for a phone. */
const kept = (): DrinkGift | null => {
  try { const g = JSON.parse(read(KEY) ?? "null") as DrinkGift | null; return g?.code ? g : null; } catch { return null; }
};
/** The code that still waits on this phone. */
export const savedDrink = (now = Date.now()): DrinkGift | null => {
  const g = kept();
  return g && !g.used && Date.parse(g.until) > now ? g : null;
};
/** "13.01": the code ends at midnight, so a minute before it is the last day. */
export const drinkUntil = (until: string) =>
  new Date(Date.parse(until) - 60000).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", timeZone: "Asia/Jerusalem" }).replace("/", ".");

/** A kitchen shift that was passed, kept until it brings a code: on a day with no cans left it is good for tomorrow too. */
export const keepPlay = (id: string) => write(PLAY_KEY, JSON.stringify({ id, at: Date.now() }));
const PLAY_MS = 13 * 24 * 60 * 60 * 1000;
const playId = (): string | null => {
  try { const p = JSON.parse(read(PLAY_KEY) ?? "null") as { id: string; at: number } | null; return p?.id && Date.now() - p.at < PLAY_MS ? p.id : null; } catch { return null; }
};
/** Shorter shifts bring no code. The server asks for 15 seconds, by its own clock (docs/sql/bon_ai_block.sql; before it, 40). */
export const PLAY_LEAST = 17000;

/** What the game shows (public/games-app/bon-gift.js). none: this phone had its drink; play: one more shift has to be passed first;
 *  fake: the shift was played by software. */
export type DrinkState = { state: "none" | "play" | "ready" | "full" | "error" | "fake" } | ({ state: "code"; demo?: boolean } & DrinkGift);
export const drinkState = (): DrinkState => {
  const g = savedDrink();
  if (g) return { state: "code", ...g, ...(isDemo(g.code) ? { demo: true } : {}) };
  if (kept()) return { state: "none" };
  return { state: playId() ? "ready" : "play" };
};

/** Previews give no real codes and are not counted as games: they show an example. */
export const DEMO_CODE = "00000000";
const isDemo = (code: string, host = window.location.hostname) => code.replace(/\D/g, "") === DEMO_CODE && !countedHost(host);

export const claimDrink = async (host = window.location.hostname): Promise<DrinkState> => {
  const had = drinkState();
  if (had.state === "code" || had.state === "none") return had;
  if (!countedHost(host)) {
    write(KEY, JSON.stringify({ code: DEMO_CODE, until: new Date(Date.now() + 14 * 864e5).toISOString() }));
    return drinkState();
  }
  const play = playId();
  if (!play) return { state: "play" };
  const g = await contestRpc<DrinkGift & { full?: boolean; bot?: boolean }>("game_drink_gift", { p_play: play, p_device: device() });
  if (g === undefined) return { state: "error" };
  if (g?.full) return { state: "full" };
  try { localStorage.removeItem(PLAY_KEY); } catch { /* storage blocked */ }      // it gave a code, or never will
  if (g?.bot) return { state: "fake" };
  if (!g?.code) return { state: "play" };
  write(KEY, JSON.stringify({ code: g.code, until: g.until, used: !!g.used }));
  // with storage blocked the code is still shown now
  const now = drinkState();
  return now.state === "code" || g.used ? now : { state: "code", code: g.code, until: g.until };
};
/** Used from another phone? Asked when the game opens and a code waits here. */
export const refreshDrink = async (): Promise<DrinkState> => {
  const g = savedDrink();
  if (g && !isDemo(g.code)) {
    const now = await contestRpc<DrinkGift>("game_drink_gift", { p_play: null, p_device: device() });
    if (now?.used && now.code === g.code) write(KEY, JSON.stringify({ ...g, used: true }));
  }
  return drinkState();
};

/* ---- at the checkout ---- */
export const DRINK_NEEDS_BURGER = "הקוד נותן שתייה חינם בקניית המבורגר";
export const DRINK_PHONE_USED = "עם מספר הטלפון הזה כבר התקבלה שתייה חינם. אפשר להזמין בלי הקוד";
export const DRINK_PICK = "הקוד הזה נותן שתייה חינם. בוחרים פחית ושולחים שוב";

/** The cans of the menu's "פחית": no beer, no bottles. */
export const giftCans = () => drinkSubOptions.can.map((c) => ({ id: drinkToAvailabilityId[c.id], name: c.name }));
export const canName = (name: string) => `פחית ${name}`;
export const isDrinkCode = (code: string) => {
  const c = code.replace(/\D/g, "");
  return drinkCodes.has(c) || kept()?.code === c;
};
/** Like holdGift; the example code of a preview is always right there. */
export const holdAnyGift = async (code: string, what: string, by: string) => {
  if (!isDemo(code)) return holdGift(code, what, by);
  drinkCodes.add(DEMO_CODE);
  return null;
};
/** Before the order is sent, after the hold: the can that was picked is a can, and this phone number did not get one yet. */
export const drinkProblem = async (code: string, can: string, by: string, phone: string): Promise<string | null> => {
  if (!giftCans().some((c) => canName(c.name) === can)) return DRINK_PICK;
  const free = await contestRpc<boolean>("game_drink_phone", { p_code: code, p_by: by, p_phone: phone });
  return free === false ? DRINK_PHONE_USED : free ? null : GIFT_UNCHECKED;
};
/** The database reads this note (game_drink_order): the code is in it, and the words before it are fixed. */
export const drinkNote = (can: string, code: string, notes: string) =>
  `מתנה מהמשחק (בחינם): ${can} | קוד ${code.replace(/\D/g, "")}${notes ? ` | ${notes}` : ""}`.slice(0, 500);

/** Ordered: the code is gone from this phone. By card it waits until the payment is confirmed. */
export const drinkUsed = () => { const g = kept(); if (g) write(KEY, JSON.stringify({ ...g, used: true })); };
export const giftOrdered = (code: string, order: string, card: boolean, topping: () => void) => {
  if (!isDrinkCode(code)) return topping();
  if (kept()?.code !== code.replace(/\D/g, "")) return;      // typed here, won on another phone
  if (card) write(ORDER_KEY, order); else drinkUsed();
};
export const drinkPaid = (order: string) => { if (read(ORDER_KEY) === order) drinkUsed(); };
