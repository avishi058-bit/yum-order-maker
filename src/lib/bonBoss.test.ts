import { describe, expect, it } from "vitest";
import source from "../../public/games-app/bon.js?raw";

// when Avishai shouts and when he has a kind word: a function of its own, that the rules of the game never hear of
const win: Record<string, any> = {};
new Function("window", source)(win);
const { BonData: D } = win;
const bin = (t: number, o = {}) => ({ t, hearts: 3, near: 0, ...o });
const dish = (t: number, o = {}) => ({ t, clean: true, left: 20, combo: 1, order: false, ten: false, ...o });

describe("Avishai's shouts and kind words", () => {
  it("owes a kind word for every shout: the next dish that goes out right gets it, once", () => {
    const c = D.bossMood();
    expect(c.bin(bin(10))).toBe("shout");
    expect(c.served(dish(12))).toBe(""); // too soon after the shout: still owed
    expect(c.served(dish(20, { clean: false }))).toBe(""); // not a right one
    expect(c.served(dish(21))).toBe("owed");
    expect(c.served(dish(40))).toBe("");
  });
  it("keeps 20 seconds between two shouts, and shows only his face in between", () => {
    const c = D.bossMood();
    expect([10, 12, 25, 29.9, 30].map((t) => c.bin(bin(t)))).toEqual(["shout", "", "", "", "hot"]);
    c.shift();
    expect(c.bin(bin(1))).toBe("shout"); // a new shift starts clean
  });
  it("shouts for the player under pressure, and is hot only with two hearts or more", () => {
    for (const o of [{ hearts: 1 }, { near: 2 }]) {
      const c = D.bossMood();
      const said = [10, 40, 70, 100].map((t) => c.bin(bin(t, o)));
      expect(said).toEqual(["guard", "guard", "guard", "guard"]);
      expect(c.served(dish(110))).toBe(""); // nothing is owed for that
    }
    const c = D.bossMood();
    expect([c.press({ t: 5, near: 1 }), c.press({ t: 6, near: 2 }), c.press({ t: 30, near: 2 }), c.press({ t: 70, near: 2 })]).toEqual(["", "guard", "", "guard"]);
  });
  it("teases at the real moments, rarely when nothing is owed", () => {
    const at = (o: object) => D.bossMood().served(dish(200, o));
    expect([at({ combo: 3 }), at({ left: 2 }), at({ order: true, clean: false }), at({ ten: true }), at({})]).toEqual(["shock", "relief", "order", "praise", ""]);
    const c = D.bossMood();
    expect([50, 200, 300, 445].map((t) => c.served(dish(t, { combo: 3 })))).toEqual(["", "shock", "", "shock"]);
    const loud = D.bossMood();
    loud.bin(bin(10));
    expect([200, 220].map((t) => loud.served(dish(t, { combo: 3 })))).toEqual(["owed", ""]); // a shift with a shout: only what is owed
    const k = D.bossMood();
    expect(Array.from({ length: 45 }, (_, i) => k.perfect(i * 10)).filter(Boolean)).toEqual(["kiss"]);
  });
  it("never has two bubbles within eight seconds, whatever happens", () => {
    let q = 7;
    const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let run = 0; run < 40; run++) {
      const c = D.bossMood();
      let last = -99, shout = -99;
      for (let t = 0; t < 400; t += r()) {
        const o = { t, hearts: 1 + ((r() * 3) | 0), near: (r() * 3) | 0 };
        const x = r();
        const kind = x < 0.3 ? c.bin(o) : x < 0.4 ? c.press(o) : x < 0.6 ? c.perfect(t) : c.served(dish(t, { clean: r() < 0.8, left: r() * 20, combo: (r() * 5) | 0, ten: r() < 0.1 }));
        if (!kind) continue;
        expect(t - last).toBeGreaterThanOrEqual(8);
        last = t;
        if (["shout", "hot", "guard"].includes(kind)) { expect(t - shout).toBeGreaterThanOrEqual(20); shout = t; }
        if (kind === "hot") expect(o.hearts).toBeGreaterThan(1);
      }
    }
  });
  it("has short, different lines with short hyphens only, a picture for each, and none of the old lines is gone", () => {
    const all = Object.values<string[]>(D.BOSS_KIND).flat();
    for (const list of Object.values<string[]>(D.BOSS_KIND)) { expect(list.length).toBeGreaterThanOrEqual(3); expect(list.length).toBeLessThanOrEqual(5); }
    expect(new Set(all).size).toBe(all.length);
    for (const text of all) { expect(text.length, text).toBeLessThanOrEqual(40); expect(text, text).not.toMatch(/[\u2013\u2014]/); }
    for (const kind of ["shout", "hot", "praise", ...Object.keys(D.BOSS_KIND)]) expect(D.HAVE, kind).toContain(D.BOSS_PICS[kind]);
    expect([D.BOSS.length, D.BOSS_HOT.length, D.PRAISE.length]).toEqual([10, 7, 3]);
  });
});
