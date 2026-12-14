import { describe, expect, it } from "vitest";
import { jobApplicationSchema } from "./jobApplication";
const valid = { full_name: "בדיקה Claude", phone: "053-931-1200", age: 20, city: "תושייה", evening_available: true, noon_available: false, occupation: "לימודים / סטודנט", about: "", website: "" };
describe("recruitment validation", () => {
  it.each(["כפר מימון", "תושייה"])("local residence %s clears transport", city => expect(jobApplicationSchema.parse({ ...valid, city, travel_mode: "רכב" }).travel_mode).toBeNull());
  it("requires residence", () => expect(jobApplicationSchema.safeParse({ ...valid, city: "" }).success).toBe(false));
  it("other residence requires transport", () => { expect(jobApplicationSchema.safeParse({ ...valid, city: "נתיבות" }).success).toBe(false); expect(jobApplicationSchema.safeParse({ ...valid, city: "נתיבות", travel_mode: "רכב" }).success).toBe(true); });
  it("other transport requires actual text", () => expect(jobApplicationSchema.safeParse({ ...valid, city: "נתיבות", travel_mode: "אחר" }).success).toBe(false));
  it("caps residence and transport at 60", () => { expect(jobApplicationSchema.safeParse({ ...valid, city: "א".repeat(61), travel_mode: "רכב" }).success).toBe(false); expect(jobApplicationSchema.safeParse({ ...valid, city: "נתיבות", travel_mode: "א".repeat(61) }).success).toBe(false); expect(jobApplicationSchema.safeParse({ ...valid, city: "א".repeat(60), travel_mode: "א".repeat(60) }).success).toBe(true); });
  it("accepts a complete application and normalizes an Israeli mobile", () => expect(jobApplicationSchema.parse(valid).phone).toBe("0539311200"));
  it.each([16, 70])("accepts age boundary %s", age => expect(jobApplicationSchema.safeParse({ ...valid, age }).success).toBe(true));
  it.each([15, 71, 20.5])("rejects invalid age %s", age => expect(jobApplicationSchema.safeParse({ ...valid, age }).success).toBe(false));
  it.each(["031234567", "053123", "972531234567"])("rejects invalid phone %s", phone => expect(jobApplicationSchema.safeParse({ ...valid, phone }).success).toBe(false));
  it.each(["evening_available", "noon_available"])("requires explicit boolean for %s", field => {
    expect(jobApplicationSchema.safeParse({ ...valid, [field]: undefined }).success).toBe(false);
    expect(jobApplicationSchema.safeParse({ ...valid, [field]: "false" }).success).toBe(false);
    expect(jobApplicationSchema.safeParse({ ...valid, [field]: false }).success).toBe(true);
  });
  it("requires a listed occupation", () => { expect(jobApplicationSchema.safeParse({ ...valid, occupation: "" }).success).toBe(false); expect(jobApplicationSchema.safeParse({ ...valid, occupation: "bad" }).success).toBe(false); });
  it("requires other occupation text, capped at 80", () => {
    expect(jobApplicationSchema.safeParse({ ...valid, occupation: "אחר" }).success).toBe(false);
    expect(jobApplicationSchema.safeParse({ ...valid, occupation: "אחר", occupation_other: " " }).success).toBe(false);
    expect(jobApplicationSchema.safeParse({ ...valid, occupation: "אחר", occupation_other: "א".repeat(80) }).success).toBe(true);
    expect(jobApplicationSchema.safeParse({ ...valid, occupation: "אחר", occupation_other: "א".repeat(81) }).success).toBe(false);
  });
  it("clears stale other text for a listed occupation", () => expect(jobApplicationSchema.parse({ ...valid, occupation_other: "old" }).occupation_other).toBeNull());
  it("caps introduction at 500", () => { expect(jobApplicationSchema.safeParse({ ...valid, about: "א".repeat(500) }).success).toBe(true); expect(jobApplicationSchema.safeParse({ ...valid, about: "א".repeat(501) }).success).toBe(false); });
  it("strips retired and untrusted fields", () => { const data = jobApplicationSchema.parse({ ...valid, available_days: ["ראשון"], status: "done" }); expect(data).not.toHaveProperty("available_days"); expect(data).not.toHaveProperty("status"); });
});
