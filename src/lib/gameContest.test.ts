import { beforeEach, describe, expect, it } from "vitest";
import { bestRun, closing, keepBestRun, ownScore, type Contest } from "./gameContest";

describe("closing", () => {
  const ends = "2026-12-31T18:00:00Z";
  it.each([
    ["2026-12-24T16:00:00Z", "יום חמישי הבא"],
    ["2026-12-24T22:30:00Z", "יום חמישי הקרוב"], // already Friday in Israel
    ["2026-12-30T12:00:00Z", "יום חמישי הקרוב"],
    ["2026-12-31T08:00:00Z", "20:00"],
  ])("%s -> %s", (now, text) => expect(closing(ends, new Date(now))).toBe(text));
});

describe("one record", () => {
  const c: Contest = { prize: "x", ends: "e1", over: false, top: [], me: null };
  beforeEach(() => localStorage.clear());
  it("before joining: the best saved run, and only of this contest", () => {
    keepBestRun(c, "a", 50); keepBestRun(c, "b", 40);
    expect(bestRun(c)).toMatchObject({ id: "a", score: 50 });
    expect(ownScore(c)).toBe(50);
    expect(ownScore({ ...c, ends: "e2" })).toBe(0);
  });
  it("after joining: exactly the score in the table", () => {
    keepBestRun(c, "a", 50);
    expect(ownScore({ ...c, me: { name: "n", score: 292, rank: 1 } })).toBe(292);
  });
});
