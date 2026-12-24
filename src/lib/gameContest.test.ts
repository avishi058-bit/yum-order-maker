import { describe, expect, it } from "vitest";
import { closing } from "./gameContest";

describe("closing", () => {
  const ends = "2026-12-31T18:00:00Z";
  it.each([
    ["2026-12-24T16:00:00Z", "יום חמישי הבא"],
    ["2026-12-24T22:30:00Z", "יום חמישי הקרוב"], // already Friday in Israel
    ["2026-12-30T12:00:00Z", "יום חמישי הקרוב"],
    ["2026-12-31T08:00:00Z", "20:00"],
  ])("%s -> %s", (now, text) => expect(closing(ends, new Date(now))).toBe(text));
});
