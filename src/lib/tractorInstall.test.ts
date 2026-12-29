import { describe, expect, it } from "vitest";
import bon from "../../public/games-app/bon.js?raw";
import { adoptCarry, BON_REGULARS, BON_SHIFTS, browserOf, carryInAddress, gameAt, packCarry } from "@/lib/tractorInstall";

const ENTRY = "3f2b8c1a-9d4e-4f6a-8b2c-1a2b3c4d5e6f";
const OTHER = "00000000-1111-4222-8333-444444444444";
const store = (start: Record<string, string> = {}) => {
  const m = new Map(Object.entries(start));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), all: () => Object.fromEntries(m) };
};
const player = () => store({
  habikta_contest_entry: ENTRY,
  habikta_game_device: "abc123def456",
  habikta_game_gift: JSON.stringify({ code: "12345678", until: "2026-12-31T22:00:00Z" }),
  habikta_game_gift_topping: "egg",
});
const forge = (o: object) => "#me=" + btoa(JSON.stringify(o));

describe("the player stays himself in the home-screen app", () => {
  it("moves the entry, the device and the gift into an empty app", () => {
    const from = player(), to = store();
    const hash = packCarry(from, 1000)!;
    expect(adoptCarry(hash, to, true, 2000)).toBe(true);
    expect(to.all()).toEqual(from.all());
  });
  it("takes nothing outside the home-screen app", () => {
    const to = store();
    expect(adoptCarry(packCarry(player())!, to, false)).toBe(false);
    expect(to.all()).toEqual({});
  });
  it("never writes over another player", () => {
    const to = store({ habikta_contest_entry: OTHER });
    expect(adoptCarry(packCarry(player())!, to, true)).toBe(false);
    expect(to.all()).toEqual({ habikta_contest_entry: OTHER });
  });
  it("takes only a whole uuid, and only good values", () => {
    const to = store();
    for (const e of ["x", `${ENTRY}x`, "<script>", 5]) adoptCarry(forge({ e, g: "{}", d: "A B", x: 9e15 }), to, true);
    expect(to.all()).toEqual({});
    expect(adoptCarry("#me=%%%", to, true)).toBe(false);
    expect(adoptCarry("#other", to, true)).toBe(false);
  });
  it("is worth nothing after a week", () => {
    const hash = packCarry(player(), 0)!;
    expect(adoptCarry(hash, store(), true, 8 * 86400000)).toBe(false);
  });
  it("leaves the address alone when there is nothing to lose", () => {
    expect(packCarry(store({ habikta_game_device: "abc123def456" }))).toBeNull();
    expect(packCarry(store())).toBeNull();
  });
  it("is in the address only until the explanation closes", () => {
    window.history.replaceState(null, "", "/tractor?g=abcd1234");
    const hash = packCarry(player())!;
    const close = carryInAddress(hash);
    expect(window.location.pathname + window.location.search + window.location.hash).toBe(`/tractor${hash}`);
    close();
    expect(window.location.search + window.location.hash).toBe("?g=abcd1234");
  });
});

describe("which browser", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)";
  const android = "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36";
  it.each([
    [`${iphone} Version/18.0 Mobile/15E148 Safari/604.1`, "ios", false],
    [`${iphone} CriOS/130.0 Mobile/15E148 Safari/604.1`, "ios", false],
    [`${iphone} Mobile/15E148 Instagram 350.0`, "ios", true],
    [`${iphone} Mobile/15E148 [FBAN/FBIOS;FBAV/480]`, "ios", true],
    [`${iphone} Mobile/15E148 musical_ly_37 BytedanceWebview`, "ios", true],
    [`${iphone} Mobile/15E148`, "ios", true],
    [android, "android", false],
    [`${android} Instagram 350.0 Android`, "android", true],
    [android.replace("SM-S918B", "SM-S918B; wv"), "android", true],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36", "other", false],
  ])("%s", (ua, os, inApp) => expect(browserOf(ua)).toEqual({ os, inApp }));
});

describe("the kitchen game's app, /service", () => {
  const cook = () => store({
    habikta_game_device: "abc123def456",
    "habikta-bon": JSON.stringify({ stars: { sun: 3, mon: 2, sat: 1 }, regs: ["yossi"] }),
    "habikta-best-bon": "4210",
  });
  it("moves the stars, the regulars and the best into an empty app, and nothing else", () => {
    const hash = packCarry(cook(), 1000, "bon")!;
    expect(hash.startsWith("#bon=")).toBe(true);
    const to = store();
    expect(adoptCarry(hash, to, true, 2000)).toBe(true);
    expect(JSON.parse(to.all()["habikta-bon"])).toEqual({ stars: { sun: 3, mon: 2, sat: 1 }, regs: ["yossi"] });
    expect(to.all()["habikta-best-bon"]).toBe("4210");
    expect(Object.keys(to.all())).toHaveLength(2);
  });
  it("never writes over stars that are there, and takes nothing outside the app or after a week", () => {
    const mine = JSON.stringify({ stars: { sun: 1 }, regs: [] });
    const to = store({ "habikta-bon": mine });
    adoptCarry(packCarry(cook(), 0, "bon")!, to, true, 1);
    expect(to.all()["habikta-bon"]).toBe(mine);
    expect(adoptCarry(packCarry(cook(), 0, "bon")!, store(), false, 1)).toBe(false);
    expect(adoptCarry(packCarry(cook(), 0, "bon")!, store(), true, 8 * 86400000)).toBe(false);
  });
  it("carries the two hard days, and still reads a link with six shifts", () => {
    const mine = store({ "habikta-bon": JSON.stringify({ stars: { sat: 2, fast: 3, pesach: 1 }, regs: [] }) }), to = store();
    expect(adoptCarry(packCarry(mine, 0, "bon")!, to, true, 1)).toBe(true);
    expect(JSON.parse(to.all()["habikta-bon"]).stars).toEqual({ sat: 2, fast: 3, pesach: 1 });
    const old = store();
    adoptCarry("#bon=" + btoa(JSON.stringify({ s: "320001", x: 9e15 })), old, true);
    expect(JSON.parse(old.all()["habikta-bon"]).stars).toEqual({ sun: 3, mon: 2, sat: 1 });
    for (const s of ["1111111", "111111111", "11111111 "]) expect(adoptCarry("#bon=" + btoa(JSON.stringify({ s, x: 9e15 })), store(), true)).toBe(false);
  });
  it("takes only good values, clamped", () => {
    const to = store();
    const bad = "#bon=" + btoa(JSON.stringify({ s: "999999", r: ["constructor", 5], b: -4, x: 9e15 }));
    expect(adoptCarry(bad, to, true)).toBe(false);
    expect(to.all()).toEqual({});
    adoptCarry("#bon=" + btoa(JSON.stringify({ b: 1e12, x: 9e15 })), to, true);
    expect(to.all()).toEqual({ "habikta-best-bon": "999999" });
  });
  it("takes the free can's code and the phone's id along", () => {
    const gift = JSON.stringify({ code: "12345678", until: "2027-01-12T22:00:00Z" }), to = store();
    const from = store({ "habikta-bon": JSON.stringify({ stars: { wed: 1 }, regs: [] }), habikta_drink_gift: gift, habikta_game_device: "abc123def456" });
    adoptCarry(packCarry(from, 0, "bon")!, to, true, 1);
    expect(to.all()).toMatchObject({ habikta_drink_gift: gift, habikta_game_device: "abc123def456" });
  });
  it("leaves the address alone when there is nothing to lose", () => {
    expect(packCarry(store({ "habikta-bon": JSON.stringify({ stars: {}, regs: [] }) }), 0, "bon")).toBeNull();
  });
  it("is in the address of /service only until the explanation closes", () => {
    window.history.replaceState(null, "", "/service");
    const hash = packCarry(cook(), Date.now(), "bon")!;
    const close = carryInAddress(hash);
    expect(window.location.pathname + window.location.hash).toBe(`/service${hash}`);
    close();
    expect(window.location.hash).toBe("");
  });
  it("knows the same shifts and regulars as the game", () => {
    const win: Record<string, any> = {};
    new Function("window", bon)(win);
    expect(win.BonData.SHIFTS.filter((c: { goal?: number }) => c.goal).map((c: { id: string }) => c.id)).toEqual(BON_SHIFTS);
    expect(Object.keys(win.BonData.REGULARS)).toEqual(BON_REGULARS);
  });
  it("has its own address", () => {
    expect([gameAt("/tractor"), gameAt("/service"), gameAt("/games")]).toEqual(["field", "bon", null]);
  });
});
