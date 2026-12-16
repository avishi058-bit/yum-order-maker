import { describe, it, expect } from "vitest";
import { friedPacks, friedPackLines } from "./eventFriedPacks";

describe("friedPacks", () => {
  it("gives the exact count, not rounded up", () => {
    expect(friedPacks({ chipsKg: 5.25, waffleKg: 3.7, onionRingsKg: 2.8 })).toEqual({ chips: 2.1, waffle: 1.48, onionRings: 4 });
  });
  it("matches today's equal split for 56 guests", () => {
    expect(friedPacks({ chipsKg: 4.667, waffleKg: 3.453, onionRingsKg: 3.453 })).toEqual({ chips: 1.87, waffle: 1.38, onionRings: 4.93 });
  });
  it("skips sides that are not served", () => {
    expect(friedPackLines({ chipsKg: 4, waffleKg: 0, onionRingsKg: 0 })).toEqual([`צ'יפס: 1.6 חבילות (2.5 ק"ג)`]);
  });
});

import { pattyRounds, pattyRoundsLine } from "./eventFriedPacks";
describe("pattyRounds", () => {
  it("counts exact rounds of 18", () => {
    expect(pattyRounds(52)).toBe(2.89);
    expect(pattyRounds(36)).toBe(2);
    expect(pattyRoundsLine(0)).toBeNull();
    expect(pattyRoundsLine(52)).toBe("נגלות קציצות: 2.89 (18 בנגלה)");
  });
});
