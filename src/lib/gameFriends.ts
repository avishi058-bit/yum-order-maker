// "להתחרות עם חברים" and the gift for reaching 400 (docs/sql/game_friends_gift.sql). The database decides everything.
import { getAllToppings } from "@/lib/toppingsLookup";
import { menuItems, type Topping } from "@/data/menu";
import { closing, contestEntry, contestRpc, type Contest } from "@/lib/gameContest";

/* ---- the friends' table ---- */
const GROUP_KEY = "habikta_game_group";
export interface Group { code: string; owner: string; in: boolean; players: { name: string; score: number; me: boolean }[] }

export const groupCode = (): string | null => { try { return localStorage.getItem(GROUP_KEY); } catch { return null; } };
export const keepGroup = (code: string) => { try { localStorage.setItem(GROUP_KEY, code); } catch { /* storage blocked */ } };
export const getGroup = (code: string) => contestRpc<Group>("game_group", { p_code: code, p_entry: contestEntry() });
export const openGroup = () => contestRpc<string>("game_group_open", { p_entry: contestEntry() });
export const joinGroup = (code: string) => contestRpc<boolean>("game_group_join", { p_code: code, p_entry: contestEntry() });
export const groupInvite = (code: string) =>
  `פתחתי טבלה לחברים במשחק הטרקטור של הבקתה 🚜\nמי עובר אותי?\n\nhttps://habikta-burger.com/tractor?g=${code}`;

/* The friends' table beside the general one, on the tractor's start and end screens. */
export interface FriendRow { rank: number; name: string; score: number; me: boolean }
const FRIENDS_NEEDED = 1, FRIEND_ROWS = 5;
/** The first five and the player's own line. null (the screen stays as it was): the player is not in the table,
 *  or is alone in it (nobody came yet), or the table is not of the running contest (no "me" there, or it is over). */
export const friendRows = (group: Group | null | undefined, contest: Contest): FriendRow[] | null => {
  if (!group?.in || !contest.me || contest.over) return null;
  const rows = (group.players ?? []).map((p, i) => ({ rank: i + 1, name: p.name, score: p.score, me: p.me }));
  const mine = rows.find((r) => r.me);
  if (!mine || rows.length - 1 < FRIENDS_NEEDED) return null;
  return mine.rank > FRIEND_ROWS ? [...rows.slice(0, FRIEND_ROWS), mine] : rows.slice(0, FRIEND_ROWS);
};

/* ---- the gift ---- */
const GIFT_KEY = "habikta_game_gift";
export const GIFT_SCORE = 400;
export interface Gift { code: string; until: string }

/** Toppings up to 8 shekels. The price is never shown to the customer. The bun is not a topping, and "on the side" repeats one. */
const GIFT_PRICE = 8;
const NOT_GIFTS = ["gluten-free-bun", "pickled-jalapeno-side"];
export const giftToppings = (all: Topping[] = getAllToppings()) =>
  all.filter((t) => t.price > 0 && t.price <= GIFT_PRICE && !NOT_GIFTS.includes(t.id));
/** The name without the emoji: this is what the kitchen reads. */
export const plainName = (t: Topping) => t.name.replace(/\p{Extended_Pictographic}|\uFE0F/gu, "").trim();

/** A random id of this phone: one gift for a phone. */
const device = () => {
  const KEY = "habikta_game_device";
  const made = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
  try { const had = localStorage.getItem(KEY); if (had) return had; localStorage.setItem(KEY, made); } catch { /* storage blocked */ }
  return made;
};
export const claimGift = async (run: string): Promise<Gift | "full" | null> => {
  const g = await contestRpc<Gift & { full?: boolean }>("game_gift", { p_run: run, p_device: device() });
  if (g?.full) return "full";
  if (g?.code) try { localStorage.setItem(GIFT_KEY, JSON.stringify(g)); } catch { /* storage blocked */ }
  return g ?? null;
};
export const savedGift = (): Gift | null => {
  try {
    const g = JSON.parse(localStorage.getItem(GIFT_KEY) ?? "null") as Gift | null;
    return g?.code && Date.parse(g.until) > Date.now() ? g : null;
  } catch { return null; }
};
/** "יום חמישי הבא", "יום חמישי הקרוב", and on the day itself "היום בלילה". The code ends at midnight, so a minute before it is the last day. */
export const giftUntil = (until: string, now = new Date()) => {
  const last = new Date(Date.parse(until) - 60000), t = closing(last.toISOString(), now);
  return /\d/.test(t) ? "היום בלילה" : t;
};
/** The owner's words, the same wherever the gift is shown. */
export const giftDeadline = (until: string, now = new Date()) => `ניתן לממש עד ${giftUntil(until, now)}!`;
export const showCode = (code: string) => `${code.slice(0, 4)} ${code.slice(4)}`;

const isBurger = (id: string) => ["burger", "meal", "deal"].includes(menuItems.find((m) => m.id === id)?.category ?? "");
export const hasBurger = (items: { id: string; menuItemId?: string; dealBurgers?: unknown }[]) =>
  items.some((i) => !!i.dealBurgers || isBurger(i.menuItemId ?? i.id));

const WHY: Record<string, string> = {
  used: "הקוד הזה כבר נוצל",
  expired: "תוקף הקוד נגמר",
  unknown: "הקוד לא נכון, בדקו שוב",
};
/** No answer (no network): the code is asked about again when the order is sent. */
export const GIFT_UNCHECKED = "לא הצלחנו לבדוק את קוד המתנה, נסו שוב";
/** Who holds the code: the same after a reload of this tab, so that a customer is not locked out by himself. */
export const giftHolder = (): string => {
  const fresh = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  try {
    const kept = sessionStorage.getItem(`${GIFT_KEY}_by`);
    if (!kept) sessionStorage.setItem(`${GIFT_KEY}_by`, fresh);
    return kept ?? fresh;
  } catch { return fresh; }
};
/** Keeps the code for this checkout. Returns what is wrong, or null. */
export const holdGift = async (code: string, topping: string, by: string): Promise<string | null> => {
  const r = await contestRpc<string>("game_gift_hold", { p_code: code, p_topping: topping, p_by: by });
  return r === "ok" ? null : WHY[r ?? ""] ?? GIFT_UNCHECKED;
};
export const giftDone = async (code: string, by: string, order: string) => {
  for (let i = 0; i < 3; i++) {
    if (await contestRpc("game_gift_done", { p_code: code, p_by: by, p_order: order }) !== undefined) break;
    await new Promise((d) => setTimeout(d, 1500));
  }
};
/** Paid by card: the gift is forgotten only when the payment is confirmed. */
export const giftWaitsFor = (order: string) => { try { localStorage.setItem(`${GIFT_KEY}_order`, order); } catch { /* storage blocked */ } };
export const giftPaid = (order: string) => { try { if (localStorage.getItem(`${GIFT_KEY}_order`) === order) forgetGift(); } catch { /* storage blocked */ } };
/** The topping can be picked long before the checkout: it waits on the phone and goes into the order by itself. */
const PICK_KEY = `${GIFT_KEY}_topping`;
export const giftPick = (): string => { try { return localStorage.getItem(PICK_KEY) ?? ""; } catch { return ""; } };
export const pickGift = (topping: string) => { try { localStorage.setItem(PICK_KEY, topping); } catch { /* storage blocked */ } };
export const forgetGift = () => { try { localStorage.removeItem(GIFT_KEY); localStorage.removeItem(PICK_KEY); } catch { /* storage blocked */ } };
export const giftNote = (topping: string, notes: string) =>
  `מתנה מהמשחק (בחינם): ${topping} על המבורגר אחד${notes ? ` | ${notes}` : ""}`.slice(0, 500);
