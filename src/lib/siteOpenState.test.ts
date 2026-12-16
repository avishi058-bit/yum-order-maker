import { describe, expect, it } from "vitest";
import { siteOpenState } from "./siteOpenState";
import { israelBusinessDate } from "./businessDate";
import { computeStatus, effectiveHours, DEFAULT_HOURS } from "@/hooks/useBusinessHours";

const restaurant = { website_open: false, website_opened_at: null, closed_tonight_date: null };
const hours = { isOpen: true, openingDate: "2026-12-12", todayHours: { from: "19:30" } };
const now = new Date("2026-12-12T18:00:00Z"); // 20:00 Israel
const override = { "2026-12-12": { open: true, from: "19:30", to: "00:00" } };

describe("website evening states", () => {
  it("keeps an explicitly open website open", () => {
    expect(siteOpenState({ ...restaurant, website_open: true, closed_tonight_date: "2026-12-12" }, hours, now)).toBe("open");
  });
  it("shows opening instead of load before the first opening", () => {
    expect(siteOpenState(restaurant, hours, now)).toBe("opening");
  });
  it("shows load only after opening in the current evening", () => {
    expect(siteOpenState({ ...restaurant, website_opened_at: "2026-12-12T17:30:00Z" }, hours, now)).toBe("busy");
  });
  it("does not count an opening earlier than three hours before the window", () => {
    expect(siteOpenState({ ...restaurant, website_opened_at: "2026-12-12T14:29:00Z" }, hours, now)).toBe("opening");
    expect(siteOpenState({ ...restaurant, website_opened_at: "2026-12-12T14:30:00Z" }, hours, now)).toBe("busy");
  });
  it("does not count the preceding business day's opening", () => {
    expect(siteOpenState({ ...restaurant, website_opened_at: "2026-12-11T18:00:00Z" }, hours, now)).toBe("opening");
  });
  it("gives closed tonight priority over load", () => {
    expect(siteOpenState({ ...restaurant, closed_tonight_date: "2026-12-12", website_opened_at: now.toISOString() }, hours, now)).toBe("closedTonight");
  });
  it("expires closed tonight at 06:00 Israel", () => {
    expect(israelBusinessDate(new Date("2026-12-13T03:59:00Z"))).toBe("2026-12-12");
    expect(israelBusinessDate(new Date("2026-12-13T04:00:00Z"))).toBe("2026-12-13");
    expect(siteOpenState({ ...restaurant, closed_tonight_date: "2026-12-12" }, { ...hours, isOpen: false }, new Date("2026-12-13T04:00:00Z"))).toBe("outsideHours");
  });
  it("says done for today when website + kiosk are closed and the kitchen is empty", () => {
    const opened = { ...restaurant, website_opened_at: "2026-12-12T17:30:00Z" };
    expect(siteOpenState({ ...opened, station_open: false, has_open_orders: false }, hours, now)).toBe("doneToday");
    expect(siteOpenState({ ...opened, station_open: false, has_open_orders: true }, hours, now)).toBe("busy");
    expect(siteOpenState({ ...opened, station_open: true, has_open_orders: false }, hours, now)).toBe("busy");
    expect(siteOpenState({ ...opened, station_open: false }, hours, now)).toBe("busy");
  });
  it("keeps outside-hours closure independent of opening history", () => {
    expect(siteOpenState({ ...restaurant, website_opened_at: now.toISOString() }, { ...hours, isOpen: false }, now)).toBe("outsideHours");
  });
});

describe("date-specific business hours", () => {
  it("uses December 12 override rather than weekly or Shabbat hours", () => {
    const weekly = { ...DEFAULT_HOURS, "6": { open: true, from: "20:00", to: "23:59", afterShabbatMin: 45 } };
    expect(effectiveHours(weekly, override, new Date(2026, 11, 12))).toEqual({ open: true, from: "19:30", to: "00:00" });
    expect(computeStatus(weekly, new Date(2026, 11, 12, 19, 30), override).isOpen).toBe(true);
    expect(computeStatus(weekly, new Date(2026, 11, 13, 0, 0), override).isOpen).toBe(false);
  });
  it("uses the specific upcoming date in look-ahead", () => {
    const status = computeStatus(DEFAULT_HOURS, new Date(2026, 11, 11, 20), override);
    expect(status.nextOpenDay).toBe(6);
    expect(status.nextOpenAt).toBe("19:30");
    expect(status.minutesUntilOpen).toBe(1410);
  });
  it("skips tonight and counts down to the next day", () => {
    const status = computeStatus(DEFAULT_HOURS, new Date(2026, 11, 12, 20), override, { skipToday: true });
    expect(status.isOpen).toBe(false);
    expect(status.nextOpenDay).toBe(0);
    expect(status.nextOpenAt).toBe("11:00");
    expect(status.minutesUntilOpen).toBe(900);
  });
  it("handles the prior evening's overnight window and closed-tonight rollover", () => {
    const overnight = { "2026-12-12": { open: true, from: "19:30", to: "02:00" } };
    expect(computeStatus(DEFAULT_HOURS, new Date(2026, 11, 13, 1), overnight).isOpen).toBe(true);
    const skipped = computeStatus(DEFAULT_HOURS, new Date(2026, 11, 13, 1), overnight, { skipToday: true });
    expect(skipped.isOpen).toBe(false);
    expect(skipped.nextOpenDay).toBe(0);
    expect(skipped.minutesUntilOpen).toBe(600);
  });
  it("does not reuse the dated override the following Saturday", () => {
    expect(effectiveHours(DEFAULT_HOURS, override, new Date(2026, 11, 19)).from).toBe("20:00");
  });
  it("supports a date override that closes an otherwise open day", () => {
    expect(computeStatus(DEFAULT_HOURS, new Date(2026, 11, 13, 20), { "2026-12-13": { open: false, from: "11:00", to: "23:00" } }).isOpen).toBe(false);
  });
});