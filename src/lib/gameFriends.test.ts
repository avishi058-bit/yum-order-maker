import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { claimGift, forgetGift, friendRows, giftNote, giftPaid, giftToppings, giftDeadline, giftUntil, giftWaitsFor, hasBurger, holdGift, plainName, savedGift, type Group } from "./gameFriends";
import type { Contest } from "@/lib/gameContest";
import { containsProfanity } from "@/lib/nameValidation";

describe("the gift from the game", () => {
  beforeEach(() => { localStorage.clear(); rpc.mockReset(); });
  it("offers only toppings up to 8, no bun and no expensive ones", () => {
    const l = giftToppings(); const ids = l.map((t) => t.id);
    expect(ids).toEqual(expect.arrayContaining(["egg", "onion-jam", "maple", "pickled-jalapeno"]));
    expect(ids).not.toEqual(expect.arrayContaining(["roastbeef"])); expect(ids).not.toContain("gluten-free-bun"); expect(ids).not.toContain("extra-patty");
    expect(l.every((t) => t.price <= 8)).toBe(true);
  });
  it("writes a kitchen note the order server accepts", () => {
    for (const t of giftToppings()) { const n = giftNote(plainName(t), "בלי בצל"); expect(containsProfanity(n)).toBe(false); expect(n).not.toMatch(/\p{Extended_Pictographic}/u); }
    expect(giftNote("ביצת עין", "א".repeat(600)).length).toBe(500);
  });
  it("needs a burger in the cart", () => {
    expect(hasBurger([{ id: "classic-1776430479457", menuItemId: "classic" }])).toBe(true);
    expect(hasBurger([{ id: "fuze-tea" }])).toBe(false);
  });
  it("keeps the code for a week, until it is used", async () => {
    rpc.mockResolvedValue({ data: { code: "12345678", until: new Date(Date.now() + 1000).toISOString() }, error: null });
    await claimGift("r"); expect(savedGift()?.code).toBe("12345678");
    giftWaitsFor("o1"); giftPaid("o2"); expect(savedGift()).not.toBeNull(); giftPaid("o1"); expect(savedGift()).toBeNull();
    localStorage.setItem("habikta_game_gift", JSON.stringify({ code: "1", until: new Date(Date.now() - 1).toISOString() })); expect(savedGift()).toBeNull(); forgetGift();
  });
  it("says until which Thursday", () => {
    const end = "2026-12-31T22:00:00Z"; // midnight in Israel, after Thursday 31.12
    expect(giftUntil(end, new Date("2026-12-24T20:00:00Z"))).toBe("יום חמישי הבא");
    expect(giftDeadline(end, new Date("2026-12-26T20:00:00Z"))).toBe("ניתן לממש עד יום חמישי הקרוב!");
    expect(giftUntil(end, new Date("2026-12-26T10:00:00Z"))).toBe("יום חמישי הקרוב");
    expect(giftUntil(end, new Date("2026-12-31T10:00:00Z"))).toBe("היום בלילה");
  });
  it("one id for a phone, and a full day", async () => {
    rpc.mockResolvedValue({ data: { full: true }, error: null });
    expect(await claimGift("a")).toBe("full"); await claimGift("b"); expect(savedGift()).toBeNull();
    expect(rpc.mock.calls[0][1].p_device).toBe(rpc.mock.calls[1][1].p_device);
  });
  it("says what is wrong with a code", async () => {
    rpc.mockResolvedValueOnce({ data: "ok", error: null }); expect(await holdGift("1", "x", "me")).toBeNull();
    rpc.mockResolvedValueOnce({ data: "used", error: null }); expect(await holdGift("1", "x", "me")).toBe("הקוד הזה כבר נוצל");
    rpc.mockResolvedValueOnce({ data: null, error: "down" }); expect(await holdGift("1", "x", "me")).toContain("נסו שוב");
  });
});

const contest: Contest = { prize: "עסקית", ends: "2030-01-01T18:00:00Z", over: false, top: [], me: { name: "אני", score: 10, rank: 9 } };
/** A table of n players, sorted as the database sends it; the player is in place `mine`. */
const group = (n: number, mine = 1): Group => ({
  code: "abc", owner: "א", in: true,
  players: Array.from({ length: n }, (_, i) => ({ name: `שחקן ${i + 1}`, score: 100 - i, me: i + 1 === mine })),
});

describe("the friends' table beside the general one", () => {
  it("is left out while nobody came, or without a table of the running contest", () => {
    expect(friendRows(null, contest)).toBeNull();
    expect(friendRows(undefined, contest)).toBeNull();
    expect(friendRows(group(1), contest)).toBeNull();
    expect(friendRows({ ...group(8), in: false }, contest)).toBeNull();
    expect(friendRows(group(8, 0), contest)).toBeNull();
    expect(friendRows(group(8), { ...contest, me: null })).toBeNull();
    expect(friendRows(group(8), { ...contest, over: true })).toBeNull();
  });
  it("comes as soon as one friend is in, for the owner and for the one who joined", () => {
    expect(friendRows(group(2), contest)?.map((r) => [r.rank, r.me])).toEqual([[1, true], [2, false]]);
    expect(friendRows(group(2, 2), contest)?.map((r) => [r.rank, r.me])).toEqual([[1, false], [2, true]]);
  });
  it("keeps a friend who has not played yet, with 0 as the friends' window does", () => {
    const g = group(2);
    g.players[1].score = 0;
    expect(friendRows(g, contest)?.[1].score).toBe(0);
  });
  it("shows the first five", () => {
    expect(friendRows(group(8, 5), contest)?.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5]);
  });
  it("adds the player's own line when he is below the first five", () => {
    const rows = friendRows(group(8, 7), contest)!;
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 7]);
    expect(rows[5]).toEqual({ rank: 7, name: "שחקן 7", score: 94, me: true });
  });
});
