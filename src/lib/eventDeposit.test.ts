import { readFileSync } from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { addMinutes, depositErrorMessage, splitDeposit } from "./eventDeposit";
import { EVENT_ADDONS, EVENT_PACKAGES, GROUP_TOUR_EVENT_LABEL } from "@/data/eventPackages";

const sql = readFileSync(path.resolve(__dirname, "../../drizzle/migrations/0007_event_deposit.sql"), "utf8");

describe("splitDeposit", () => {
  it("takes 15% in whole shekels and leaves the rest for the day", () => {
    expect(splitDeposit(2706)).toEqual({ deposit: 406, balance: 2300 });
    expect(splitDeposit(2000)).toEqual({ deposit: 300, balance: 1700 });
    expect(splitDeposit(12700)).toEqual({ deposit: 1905, balance: 10795 });
  });
  it("always adds up to the total", () => {
    for (const t of [2001, 3333, 7777, 15015]) {
      const { deposit, balance } = splitDeposit(t);
      expect(deposit + balance).toBe(t);
    }
  });
});

describe("addMinutes", () => {
  it("adds 90 minutes", () => {
    expect(addMinutes("13:00", 90)).toBe("14:30");
    expect(addMinutes("9:45", 90)).toBe("11:15");
    expect(addMinutes("nope", 90)).toBe("");
  });
});

describe("server price list (0007_event_deposit.sql)", () => {
  it("has the same package prices as the events site", () => {
    for (const p of EVENT_PACKAGES) expect(sql).toContain(`WHEN '${p.id}' THEN ${p.pricePerPerson}`);
  });
  it("has the same add-on prices", () => {
    for (const a of EVENT_ADDONS) expect(sql).toContain(`('${a.id}', ${a.pricePerPerson}, ${a.partial ? "true" : "false"})`);
  });
  it("recognises group bookings by the same event type", () => {
    expect(sql).toContain(`'${GROUP_TOUR_EVENT_LABEL}'`);
  });
});

describe("depositErrorMessage", () => {
  it("maps server errors to Hebrew", () => {
    expect(depositErrorMessage("ERROR: date_taken")).toContain("התאריך");
    expect(depositErrorMessage("x")).toBe("משהו השתבש, נסו שוב");
  });
});

describe("applyDepositTerms", () => {
  it("replaces the old 30% clause with the 15% card deposit", async () => {
    const { applyDepositTerms } = await import("./eventContract");
    const out = applyDepositTerms("3. משהו\n4. מקדמה של 30% תשולם בעת החתימה. היתרה עד 7 ימים לפני האירוע.\n5. ביטול", 2706);
    expect(out).toContain("4. מקדמה של 15% (406 ₪)");
    expect(out).toContain("היתרה (2,300 ₪) תשולם ביום האירוע.");
    expect(out).not.toContain("30%");
    expect(out).toContain("5. ביטול");
  });
  it("adds the payment terms when the contract has no deposit clause", async () => {
    const { applyDepositTerms } = await import("./eventContract");
    expect(applyDepositTerms("חוזה", 2000)).toContain("מקדמה של 15% - 300 ₪");
  });
});
