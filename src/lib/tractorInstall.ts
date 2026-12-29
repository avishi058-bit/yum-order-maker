// "להוסיף את המשחק למסך הבית": which browser this is, and how a player stays himself on an iPhone.
// An app from the home screen on an iPhone has its own storage, apart from Safari. So only while the iPhone
// explanation is open, what the game keeps on the phone rides in the #hash of the address (there is no manifest
// for the tractor on an iPhone, so the home-screen icon keeps that address). The first opening of the app takes
// it in. The hash never reaches a server; index.html removes it from the address before anything else runs.

export const INSTALL_CLOSED_KEY = "habikta_tractor_install_closed";
/** Set by the tractor button on /games: the page loads again as /tractor and the explanation opens. */
export const INSTALL_ASKED_KEY = "habikta_tractor_install_asked";
const PREFIX = "#me=";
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

/** The page was loaded as /tractor, so the manifest and the icon on it are the tractor's (index.html). */
export const tractorDocument = () => !!(window as unknown as { __HABAKTA_TRACTOR_INSTALL__?: boolean }).__HABAKTA_TRACTOR_INSTALL__;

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

/** The hash for the iPhone explanation, or null when there is nothing to lose. */
export const packCarry = (store: Store, now = Date.now()): string | null => {
  try {
    const out: Record<string, string> = {};
    for (const [short, { key, good }] of Object.entries(KEPT)) {
      const v = store.getItem(key);
      if (v && good(v)) out[short] = v;
    }
    if (!out.e && !out.b && !out.g && !out.f) return null;
    return PREFIX + btoa(JSON.stringify({ ...out, x: now + CARRY_MS })).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  } catch { return null; }
};

/**
 * In the home-screen app only. Takes in what came with the address, without ever writing over what is there:
 * an app that already has another player takes nothing.
 */
export const adoptCarry = (hash: string, store: Store, standalone: boolean, now = Date.now()): boolean => {
  if (!standalone || !hash.startsWith(PREFIX)) return false;
  try {
    const data = object(atob(hash.slice(PREFIX.length).replace(/-/g, "+").replace(/_/g, "/")));
    if (!(Number(data.x) > now)) return false;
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
  set(`/tractor${hash}`);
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
