import { describe, expect, it } from "vitest";
import { jobApplicationSchema } from "./jobApplication";
const valid = { full_name: "בדיקה Claude", phone: "053-931-1200", age: 20, evening_available: true, noon_available: false, occupation: "לימודים / סטודנט", about: "", website: "" };
describe("recruitment validation", () => {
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
  it("strips retired and untrusted fields", () => { const data = jobApplicationSchema.parse({ ...valid, city: "old", status: "done" }); expect(data).not.toHaveProperty("city"); expect(data).not.toHaveProperty("status"); });
});
