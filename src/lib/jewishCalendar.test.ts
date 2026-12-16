import { describe, expect, it } from "vitest";
import { closedReason, endsTooLate, isClosedDay, latestEndTime } from "./jewishCalendar";

const d = (s: string) => new Date(s + "T00:00:00");

describe("jewishCalendar", () => {
  it("closes on Shabbat", () => {
    expect(closedReason(d("2026-12-19"))).toBe("שבת");
  });
  it("closes on holy days", () => {
    expect(isClosedDay(d("2027-10-11"))).toBe(true); // Yom Kippur
    expect(isClosedDay(d("2027-04-22"))).toBe(true); // Pesach I
    expect(isClosedDay(d("2027-06-11"))).toBe(true); // Shavuot
  });
  it("stays open on an ordinary weekday and on chol hamoed", () => {
    expect(isClosedDay(d("2026-12-16"))).toBe(false);
    expect(isClosedDay(d("2027-04-25"))).toBe(false);
  });
  it("cuts Friday two hours before candle lighting", () => {
    expect(latestEndTime(d("2026-12-18"))).toBe("14:21");
    expect(endsTooLate(d("2026-12-18"), "14:00")).toBe(false);
    expect(endsTooLate(d("2026-12-18"), "15:00")).toBe(true);
  });
  it("cuts a holiday eve too, and leaves other days alone", () => {
    expect(latestEndTime(d("2027-10-10"))).toBe("15:56"); // Yom Kippur eve
    expect(latestEndTime(d("2026-12-16"))).toBeNull();
    expect(endsTooLate(d("2026-12-16"), "23:00")).toBe(false);
  });
});
