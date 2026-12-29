import { beforeEach, describe, expect, it } from "vitest";
import source from "../../public/games-app/bon.js?raw";
import contestSource from "../../public/games-app/bon-contest.js?raw";
import sql from "../../docs/sql/bon_contest.sql?raw";
import { bestRun, closingDate, contestEntry, keepBestRun, ownScore, type Contest } from "./gameContest";
import { adoptCarry, packCarry } from "./tractorInstall";

const c: Contest = { prize: "x", starts: "2026-12-30T10:00:00Z", ends: "2027-01-14T18:00:00Z", over: false, top: [], me: null };
const id = "6f1c1a52-1111-4222-8333-444455556666";
beforeEach(() => localStorage.clear());

describe("two contests side by side", () => {
  it("says the whole date, in Israel", () => expect(closingDate(c.ends)).toBe("יום חמישי 14.1 ב-20:00"));
  it("keeps each game's player and best run apart", () => {
    localStorage.setItem("habikta_contest_entry", "tractor-me");
    keepBestRun(c, "t", 300); keepBestRun(c, "b", 9000, "bon");
    expect([contestEntry(), contestEntry("bon")]).toEqual(["tractor-me", null]);
    expect([ownScore(c), ownScore(c, "bon")]).toEqual([300, 9000]);
  });
  it("keeps the kitchen's run when the closing time is moved, and not for another contest", () => {
    keepBestRun(c, "b", 9000, "bon");
    expect(bestRun({ ...c, ends: "2027-01-21T18:00:00Z" }, "bon")?.id).toBe("b");
    expect(bestRun({ ...c, starts: "2027-02-01T10:00:00Z" }, "bon")).toBeNull();
  });
  it("moves the kitchen's player to the app of an iPhone, never over another one", () => {
    localStorage.setItem("habikta_contest_entry_bon", id);
    keepBestRun(c, id, 9000, "bon");
    const hash = packCarry(localStorage, 0, "bon")!;
    localStorage.clear();
    expect(adoptCarry(hash, localStorage, true, 1)).toBe(true);
    expect([contestEntry("bon"), ownScore(c, "bon"), contestEntry()]).toEqual([id, 9000, null]);
    localStorage.setItem("habikta_contest_entry_bon", "other");
    adoptCarry(hash, localStorage, true, 1);
    expect(contestEntry("bon")).toBe("other");
  });
});

describe("the endless shift", () => {
  const win: Record<string, any> = {};
  new Function("window", source)(win);
  it("is open to a new player, and gives only points that the database accepts", () => {
    expect(win.BonData.SHIFTS.at(-1)).toMatchObject({ id: "free", name: "משמרת אינסופית" });
    expect(win.BonData.SHIFTS.at(-1).goal).toBeUndefined();
    for (let seed = 1; seed < 12; seed++) {
      let q = seed;
      const game = win.BonRules(() => (q = (q * 16807) % 2147483647) / 2147483647);
      const s = game.start({ shift: "free" });
      let sum = 0;
      for (let i = 0; i < 40000 && !s.over; i++) {
        game.tick(0.05);
        if (s.power) game.use();
        const next = game.step(s.active);
        if (next) next.tap != null ? game.tap(next.tap) : game.press(next.press);
        for (const e of s.events.splice(0)) if (e.type === "served") {
          sum += e.gain;
          expect(e.gain).toBeGreaterThanOrEqual(100);
          expect(e.gain).toBeLessThanOrEqual(640);
          expect(s.t).toBeGreaterThan(6);
          expect(sum).toBeLessThanOrEqual(1500 + 45 * s.t + 0.11 * s.t * s.t);
        }
      }
      expect((s.points - sum) % 20).toBe(0);
    }
    expect(sql).toContain("1500 + 45 * v_t + .11 * v_t * v_t");
  });
});

it("writes no date of its own: only the contest's row has it", () => {
  expect(contestSource).not.toMatch(/14\.1|2027/);
  expect(contestSource).not.toMatch(/[\u2013\u2014]/);
  expect(sql.match(/2027-01-14/g)).toHaveLength(1);
});
