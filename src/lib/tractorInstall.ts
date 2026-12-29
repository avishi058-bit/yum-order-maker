// "להוסיף את המשחק למסך הבית": the games that install as their own app, which browser this is, and how a
// player stays himself on an iPhone. The tractor (/tractor) and the kitchen game, "סרוויס בבקתה" (/service).
// An app from the home screen on an iPhone has its own storage, apart from Safari. So only while the iPhone
// explanation is open, what the game keeps on the phone rides in the #hash of the address (there is no manifest
// for these games on an iPhone, so the home-screen icon keeps that address). The first opening of the app takes
// it in. The hash never reaches a server; index.html removes it from the address before anything else runs.

/** The games' own apps, by the scene id in public/games-app. index.html has the same paths and hash names. */
export const GAME_APPS = {
  field: {
    path: "/tractor", hash: "#me=", icons: "/icons/tractor",
    title: "הטרקטור", button: "של הטרקטור",
    closed: "habikta_tractor_install_closed",
    /** Set by the button on another page: the page loads again as the game's and the explanation opens. */
    asked: "habikta_tractor_install_asked",
  },
  bon: {
    path: "/service", hash: "#bon=", icons: "/icons/service",
    title: "סרוויס בבקתה", button: "של המשחק",
    closed: "habikta_service_install_closed",
    asked: "habikta_service_install_asked",
  },
} as const;
export type GameId = keyof typeof GAME_APPS;
/** The game whose address this is, or null. */
export const gameAt = (path: string): GameId | null =>
  (Object.keys(GAME_APPS) as GameId[]).find((id) => GAME_APPS[id].path === path) ?? null;

const PREFIX = GAME_APPS.field.hash;
/** An old icon or a link that got out is worth nothing after this long. */
const CARRY_MS = 7 * 24 * 60 * 60 * 1000;

export type Os = "ios" | "android" | "other";
/** inApp: the browser inside Instagram, Facebook, TikTok and the like, where nothing can be installed. */
export const browserOf = (ua: string, touch = false): { os: Os; inApp: boolean } => {
  const os: Os = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && touch) ? "ios" : /Android/i.test(ua) ? "android" : "other";
  const inApp = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|BytedanceWebview|TikTok|trill_|Snapchat|\bLine\/|LinkedInApp|Twitter/i.test(ua)
    || (os === "android" && /; wv\)/.test(ua))
    || (os === "ios" && !/Safari\//.test(ua));
  return { os, inApp };
};

/** The game whose address the page was loaded as, so the manifest and the icon on it are that game's (index.html). */
export const gameDocument = (): GameId | null => (window as unknown as { __HABAKTA_GAME_APP__?: GameId }).__HABAKTA_GAME_APP__ ?? null;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object = (v: string): Record<string, unknown> => {
  try { const o = JSON.parse(v); return o && typeof o === "object" ? o : {}; } catch { return {}; }
};
const matches = (re: RegExp) => (v: string) => re.test(v);

/** What the game keeps on the phone, and what a good value looks like. */
const KEPT: Record<string, { key: string; good: (v: string) => boolean }> = {
  e: { key: "habikta_contest_entry", good: matches(UUID) },
  b: { key: "habikta_contest_best", good: (v) => { const o = object(v); return UUID.test(String(o.id)) && !Number.isNaN(Date.parse(String(o.ends))) && Number.isInteger(o.score); } },
  d: { key: "habikta_game_device", good: matches(/^[a-z0-9]{8,40}$/) },
  g: { key: "habikta_game_gift", good: (v) => { const o = object(v); return /^\d{8}$/.test(String(o.code)) && !Number.isNaN(Date.parse(String(o.until))); } },
  p: { key: "habikta_game_gift_topping", good: matches(/^[a-z0-9-]{1,40}$/) },
  f: { key: "habikta_game_group", good: matches(/^[a-z0-9]{4,20}$/i) },
  t: { key: "habikta_game_terms", good: matches(/^\d{4}-\d{2}-\d{2}$/) },
};

type Store = Pick<Storage, "getItem" | "setItem">;

const encode = (o: object) => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const decode = (v: string) => object(atob(v.replace(/-/g, "+").replace(/_/g, "/")));

// The kitchen game keeps the stars of its shifts, the regulars it has met and the endless shift's best (bon.js).
export const BON_SHIFTS = ["sun", "mon", "tue", "wed", "thu", "sat", "fast", "pesach"];
export const BON_REGULARS = ["yossi", "ruti", "dudu", "mika", "shimi"];
/** The free can's code, the finished game it asks with, and this phone's id: they move to the app as they are. */
const BON_KEPT: Record<string, { key: string; good: (v: string) => boolean }> = {
  d: KEPT.d,
  k: { key: "habikta_drink_gift", good: (v) => { const o = object(v); return /^\d{8}$/.test(String(o.code)) && !Number.isNaN(Date.parse(String(o.until))); } },
  l: { key: "habikta_drink_play", good: (v) => { const o = object(v); return UUID.test(String(o.id)) && Number.isInteger(o.at); } },
  // the kitchen's contest: who he is in it, and the best run of someone who has not joined yet
  e: { key: "habikta_contest_entry_bon", good: KEPT.e.good },
  c: { key: "habikta_contest_best_bon", good: KEPT.b.good },
};
const BON_KEY = "habikta-bon", BON_BEST_KEY = "habikta-best-bon";
const clamp = (v: unknown, most: number) => Math.min(most, Math.max(0, Math.floor(Number(v)) || 0));
const regularsOf = (v: unknown) => BON_REGULARS.filter((k) => Array.isArray(v) && v.includes(k));

/** Stars as one digit a shift, in the order of BON_SHIFTS. */
const packBon = (store: Store, now: number): string | null => {
  const mem = object(store.getItem(BON_KEY) ?? "");
  const stars = (mem.stars && typeof mem.stars === "object" ? mem.stars : {}) as Record<string, unknown>;
  const s = BON_SHIFTS.map((id) => clamp(stars[id], 3)).join("");
  const r = regularsOf(mem.regs), b = clamp(store.getItem(BON_BEST_KEY), 999999);
  const kept = Object.fromEntries(Object.entries(BON_KEPT).flatMap(([short, { key, good }]) => { const v = store.getItem(key); return v && good(v) ? [[short, v]] : []; }));
  if (!/[1-3]/.test(s) && !r.length && !b && !kept.e && !kept.c) return null;
  if (!kept.k && !kept.l) delete kept.d;      // the phone's id matters only to the gift
  return GAME_APPS.bon.hash + encode({ s, r, b, ...kept, x: now + CARRY_MS });
};

const adoptBon = (data: Record<string, unknown>, store: Store): boolean => {
  let took = false;
  const s = typeof data.s === "string" && /^[0-3]{6}(?:[0-3]{2})?$/.test(data.s) /* six: a link from before the two hard days */ ? data.s : "";
  const stars = Object.fromEntries(BON_SHIFTS.flatMap((id, i) => (Number(s[i]) ? [[id, Number(s[i])]] : [])));
  const regs = regularsOf(data.r), best = clamp(data.b, 999999);
  if (!store.getItem(BON_KEY) && (Object.keys(stars).length || regs.length)) { store.setItem(BON_KEY, JSON.stringify({ stars, regs })); took = true; }
  if (!store.getItem(BON_BEST_KEY) && best) { store.setItem(BON_BEST_KEY, String(best)); took = true; }
  for (const [short, { key, good }] of Object.entries(BON_KEPT)) {
    const v = data[short];
    if (typeof v === "string" && good(v) && !store.getItem(key)) { store.setItem(key, v); took = true; }
  }
  return took;
};

/** The hash for the iPhone explanation, or null when there is nothing to lose. */
export const packCarry = (store: Store, now = Date.now(), game: GameId = "field"): string | null => {
  try {
    if (game === "bon") return packBon(store, now);
    const out: Record<string, string> = {};
    for (const [short, { key, good }] of Object.entries(KEPT)) {
      const v = store.getItem(key);
      if (v && good(v)) out[short] = v;
    }
    if (!out.e && !out.b && !out.g && !out.f) return null;
    return PREFIX + encode({ ...out, x: now + CARRY_MS });
  } catch { return null; }
};

/**
 * In the home-screen app only. Takes in what came with the address, without ever writing over what is there:
 * an app that already has another player takes nothing.
 */
export const adoptCarry = (hash: string, store: Store, standalone: boolean, now = Date.now()): boolean => {
  const game = (Object.keys(GAME_APPS) as GameId[]).find((id) => hash.startsWith(GAME_APPS[id].hash));
  if (!standalone || !game) return false;
  try {
    const data = decode(hash.slice(GAME_APPS[game].hash.length));
    if (!(Number(data.x) > now)) return false;
    if (game === "bon") return adoptBon(data, store);
    const values = Object.entries(KEPT).flatMap(([short, { key, good }]) => {
      const v = data[short];
      return typeof v === "string" && good(v) ? [{ short, key, v }] : [];
    });
    const mine = store.getItem(KEPT.e.key);
    if (mine && mine !== values.find((q) => q.short === "e")?.v) return false;
    let took = false;
    for (const { key, v } of values) if (!store.getItem(key)) { store.setItem(key, v); took = true; }
    return took;
  } catch { return false; }
};

/**
 * Puts the hash in the address while the iPhone explanation is open; returns what takes it out.
 * The browser's own replaceState, so that a measuring script that watches the address is not told.
 */
export const carryInAddress = (hash: string) => {
  const before = window.location.pathname + window.location.search + window.location.hash;
  const set = (url: string) => History.prototype.replaceState.call(window.history, window.history.state, "", url);
  const flag = window as unknown as Record<string, boolean>;
  flag["ga-disable-AW-17739623593"] = true;
  set(`${GAME_APPS[hash.startsWith(GAME_APPS.bon.hash) ? "bon" : "field"].path}${hash}`);
  let on = true;
  const remove = () => {
    if (!on) return;
    on = false;
    clearTimeout(timer);
    set(before);
    delete flag["ga-disable-AW-17739623593"];
  };
  const timer = window.setTimeout(remove, 10 * 60 * 1000);
  return remove;
};
