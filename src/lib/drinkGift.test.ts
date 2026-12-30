import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import sql from "../../docs/sql/game_drink_gift.sql?raw";
import card from "../../public/games-app/bon-gift.js?raw";
import game from "../../public/games-app/bon.js?raw";
import { menuItems } from "@/data/menu";
import { containsProfanity } from "@/lib/nameValidation";
import { canName, claimDrink, DRINK_PHONE_USED, DRINK_PICK, drinkNote, drinkPaid, drinkProblem, drinkState, drinkUntil, giftCans, giftOrdered, holdAnyGift, isDrinkCode, keepPlay, refreshDrink, savedDrink } from "./drinkGift";
import { drinkCodes, GIFT_UNCHECKED, hasBurger, savedGift } from "./gameFriends";

const SITE = "habikta-burger.com";
const until = () => new Date(Date.now() + 864e5).toISOString();
const answer = (data: unknown) => rpc.mockResolvedValueOnce({ data, error: null });
const win = async (code = "12345678") => { keepPlay("p1"); answer({ code, until: until(), used: false }); return claimDrink(SITE); };

describe("the free can from the kitchen game", () => {
  beforeEach(() => { localStorage.clear(); drinkCodes.clear(); rpc.mockReset(); });

  it("asks with a finished game, and the code stays on the phone until it is used", async () => {
    expect(await claimDrink(SITE)).toEqual({ state: "play" }); expect(rpc).not.toHaveBeenCalled();
    expect(await win()).toMatchObject({ state: "code", code: "12345678" });
    expect(rpc.mock.calls[0][0]).toBe("game_drink_gift"); expect(rpc.mock.calls[0][1].p_play).toBe("p1");
    await claimDrink(SITE); expect(rpc).toHaveBeenCalledTimes(1);
    giftOrdered("1234 5678", "o1", false, () => { throw new Error("not a topping"); });
    expect(savedDrink()).toBeNull(); expect(await claimDrink(SITE)).toEqual({ state: "none" });
  });
  it("a day with no cans left: the same game brings a code tomorrow", async () => {
    keepPlay("p1"); answer({ full: true }); expect(await claimDrink(SITE)).toEqual({ state: "full" });
    expect(drinkState()).toEqual({ state: "ready" });
    answer({ code: "12345678", until: until() }); expect((await claimDrink(SITE)).state).toBe("code");
  });
  it("software gets no code and is told so; the next shift asks again", async () => {
    keepPlay("p1"); answer({ bot: true }); expect(await claimDrink(SITE)).toEqual({ state: "fake" }); expect(drinkState()).toEqual({ state: "play" });
    expect((await win()).state).toBe("code");
  });
  it("no answer from the server loses nothing", async () => {
    keepPlay("p1"); rpc.mockResolvedValueOnce({ data: null, error: "down" });
    expect(await claimDrink(SITE)).toEqual({ state: "error" }); expect(drinkState()).toEqual({ state: "ready" });
  });
  it("paid by card: gone only when the payment is confirmed", async () => {
    await win(); giftOrdered("12345678", "o1", true, () => {}); expect(savedDrink()).not.toBeNull();
    drinkPaid("o2"); expect(savedDrink()).not.toBeNull(); drinkPaid("o1"); expect(savedDrink()).toBeNull();
  });
  it("a code used from another phone disappears here, an expired one too", async () => {
    await win(); answer({ code: "12345678", until: until(), used: true }); expect(await refreshDrink()).toEqual({ state: "none" });
    localStorage.setItem("habikta_drink_gift", JSON.stringify({ code: "12345678", until: new Date(Date.now() - 1).toISOString() })); expect(savedDrink()).toBeNull();
  });
  it("a preview shows an example and asks the server for nothing", async () => {
    expect(await claimDrink("drink-gift.habikta-burger.pages.dev")).toMatchObject({ state: "code", code: "00000000" });
    expect(await holdAnyGift("0000 0000", "x", "me")).toBeNull(); expect(rpc).not.toHaveBeenCalled();
  });
  it("does not touch the tractor's gift", async () => {
    localStorage.setItem("habikta_game_gift", JSON.stringify({ code: "87654321", until: until() }));
    await win(); expect(savedGift()?.code).toBe("87654321"); expect(isDrinkCode("87654321")).toBe(false);
    const topping = vi.fn(); giftOrdered("87654321", "o1", false, topping); expect(topping).toHaveBeenCalled(); expect(savedDrink()).not.toBeNull();
    answer("ok"); expect(await holdAnyGift("87654321", "ביצת עין", "me")).toBeNull(); expect(isDrinkCode("87654321")).toBe(false);
  });
  it("says until which day", () => expect(drinkUntil("2027-01-12T22:00:00Z")).toBe("12.01"));

  describe("at the checkout", () => {
    it("knows a drink code from the server, also when it was won on another phone", async () => {
      answer("drink"); expect(await holdAnyGift("1111 2222", "", "me")).toBeNull(); expect(isDrinkCode("11112222")).toBe(true);
      answer("used"); expect(await holdAnyGift("33334444", "", "me")).toBe("הקוד הזה כבר נוצל");
      answer("expired"); expect(await holdAnyGift("33334444", "", "me")).toBe("תוקף הקוד נגמר");
    });
    it("gives a can only: no beer, no bottle, no topping; and one for a phone number", async () => {
      expect(giftCans().length).toBeGreaterThan(5); expect(giftCans().every((c) => c.id.startsWith("drink-") && !/beer|goldstar|grapes$|weiss/.test(c.id.replace("fanta-grape", "")))).toBe(true);
      for (const no of ["פחית גולדסטאר", "פחית הייניקן", "ביצת עין", "בקבוק ענבים"]) expect(await drinkProblem("1", no, "me", "0501234567")).toBe(DRINK_PICK);
      answer(true); expect(await drinkProblem("1", "פחית קולה", "me", "0501234567")).toBeNull();
      answer(false); expect(await drinkProblem("1", "פחית קולה", "me", "0501234567")).toBe(DRINK_PHONE_USED);
      answer(null); expect(await drinkProblem("1", "פחית קולה", "me", "0501234567")).toBe(GIFT_UNCHECKED);
    });
    it("needs a burger: alone, in a meal or in a deal. Drinks, beer and sides are not enough", () => {
      const has = (...ids: string[]) => hasBurger(ids.map((id) => ({ id })));
      expect(has("classic") && has("meal-classic", "can") && has("friends-deal") && has("double", "can", "can")).toBe(true);
      expect(has("can", "can") || has("beer-regular") || has("fries", "arayes-special") || has()).toBe(false);
    });
    it("writes the note the database reads, and the order server accepts", () => {
      const inDb = /^[^|]*\| קוד (\d{8})/;
      expect(sql).toContain("'^[^|]*\\| קוד (\\d{8})'"); expect(sql).toContain("like 'מתנה מהמשחק (בחינם): פחית %'");
      for (const c of giftCans()) {
        const note = drinkNote(canName(c.name), "1234 5678", "בלי בצל");
        expect(note.startsWith("מתנה מהמשחק (בחינם): פחית ")).toBe(true); expect(note.match(inDb)?.[1]).toBe("12345678"); expect(note.endsWith(" | בלי בצל")).toBe(true);
        expect(containsProfanity(note)).toBe(false);
      }
      expect(drinkNote("פחית קולה", "12345678", "א".repeat(600)).length).toBe(500);
    });
    it("the database's list of what is not a burger is the menu's", () => {
      const list = [...sql.match(/i\.item_id not in \(([^)]*)\)/)![1].matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
      expect(list).toEqual(menuItems.filter((m) => m.category === "side" || m.category === "drink").map((m) => m.id).sort());
    });
  });
  it("the game gives it for the fifth shift, by its name", () => {
    const win: { BonData?: { SHIFTS: { id: string; name: string }[] } } = {};
    new Function("window", game)(win);
    const id = card.match(/SHIFT = '(\w+)'/)![1], at = win.BonData!.SHIFTS.findIndex((c) => c.id === id);
    expect(at).toBe(4); expect(win.BonData!.SHIFTS[at].name).toContain(card.match(/DAY = '([^']+)'/)![1]);
    expect(card).not.toMatch(/[\u2013\u2014]/);
  });
});
