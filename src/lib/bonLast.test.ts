import { describe, expect, it } from "vitest";
import source from "../../public/games-app/bon.js?raw";

// the last chance of the kitchen game: the last heart is gone and at most two dishes are missing
const win: Record<string, any> = {};
new Function("window", source)(win);
const { BonData: D, BonRules } = win;
/** the last heart is lost with `missing` dishes to go */
const lose = (shift: string, missing: number, seed = 1) => {
  let q = seed;
  const game = BonRules(() => (q = (q * 16807) % 2147483647) / 2147483647);
  const s = game.start({ shift });
  while (!s.active || s.active.talk > 0) game.tick(0.05);
  if (s.goal) s.served = s.goal - missing;
  s.next = s.shift.news.length;
  s.bigs = 0;
  s.hearts = 1;
  s.active.left = 0.01;
  s.events.length = 0;
  game.tick(0.05);
  return { game, s };
};
const week = D.SHIFTS.filter((c: any) => c.goal);

describe("the last chance", () => {
  it("comes in every week's shift when one or two dishes are missing, not with three, and never in the endless one", () => {
    for (const c of week) for (const missing of [1, 2]) {
      const { s } = lose(c.id, missing);
      expect([s.over, s.hearts, s.last?.need], c.id).toEqual([false, 0, missing]);
      expect(s.events.some((e: any) => e.type === "last" && e.need === missing)).toBe(true);
      expect(s.bons.reduce((n: number, b: any) => n + b.copies - b.copy + 1, 0)).toBeGreaterThanOrEqual(missing);
      for (const b of s.bons) expect(b.talk || b.ask || 0).toBe(0);
    }
    expect(lose("wed", 3).s).toMatchObject({ over: true, last: null });
    expect(lose("free", 1).s).toMatchObject({ over: true, last: null });
  });
  it("gives about nine seconds for one dish and up to sixteen for two", () => {
    for (const c of week) for (let seed = 1; seed < 9; seed++) {
      const one = lose(c.id, 1, seed).s.last.left, two = lose(c.id, 2, seed).s.last.left;
      for (const n of [one, two]) { expect(n % 1).toBe(0); expect(n).toBeGreaterThanOrEqual(D.LAST.least); }
      expect(one, c.id).toBeLessThanOrEqual(12);
      expect(two).toBeGreaterThan(one);
      expect(two, c.id).toBeLessThanOrEqual(19);
    }
  });
  it("stands still while it is read, and then only its clock runs", () => {
    const { game, s } = lose("thu", 2);
    const t = s.t, left = s.bons.map((b: any) => b.left), secs = s.last.left;
    for (let i = 0; i < 28; i++) game.tick(0.05);
    expect([s.t, s.last.left]).toEqual([t, secs]);
    expect(game.press("bun")).toBe(false);
    for (let i = 0; i < 60; i++) game.tick(0.05);
    expect(s.last.left).toBeLessThan(secs - 2);
    expect(s.bons.map((b: any) => b.left)).toEqual(left); // nobody leaves, nobody comes
  });
  it("puts the easiest slip in front", () => {
    const { game, s } = lose("pesach", 2, 5);
    const work = (b: any) => game.left(b);
    expect(s.bons.length).toBeGreaterThan(0);
    expect(work(s.active)).toBe(Math.min(...s.bons.map(work)));
  });
  it("made in time passes the shift with exactly one star, however many the points", () => {
    for (const c of week) for (const missing of [1, 2]) {
      const { game, s } = lose(c.id, missing);
      s.points = 99999;
      for (let i = 0; i < 900 && !s.over; i++) {
        game.tick(0.05);
        if (i % 6) continue; // a tap every 0.3 of a second
        // while his meat is on the grill, the meat of the next one
        const meat = (b: any) => { const n = game.step(b); return n && (n.press === "patty" || n.press === "smash") ? n : null; };
        const next = game.step(s.active) || s.bons.map(meat).find(Boolean);
        if (next) next.tap != null ? game.tap(next.tap) : game.press(next.press);
      }
      expect([s.over, s.won, s.served, game.stars()], `${c.id} ${missing}`).toEqual([true, true, c.goal, 1]);
    }
  });
  it("not made is the end, once", () => {
    const { game, s } = lose("wed", 2);
    let chances = 0;
    for (let i = 0; i < 900 && !s.over; i++) { game.tick(0.05); chances += s.events.splice(0).filter((e: any) => e.type === "last").length; }
    expect([s.over, s.won, game.stars(), chances]).toEqual([true, false, 0, 1]);
  });
  it("says it right for one dish and for two, with short hyphens only", () => {
    expect([D.LAST.title, D.LAST.one, D.LAST.many]).toEqual(["הזדמנות אחרונה!", "עוד מנה אחת והמשמרת שלך", "עוד {n} מנות והמשמרת שלך"]);
    expect(D.LAST.boss).toBe("אני סופר. לא מפטר. בינתיים");
  });
});
