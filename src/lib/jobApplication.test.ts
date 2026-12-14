import { describe, expect, it } from "vitest";
import { jobApplicationSchema } from "./jobApplication";
const valid = { full_name: "בדיקה Claude", phone: "053-931-1200", age: 20, city: "כפר מימון", available_days: ["ראשון"], preferred_role: "מטבח", about: "", website: "" };
describe("recruitment validation", () => {
  it("accepts a complete application and normalizes an Israeli mobile", () => { expect(jobApplicationSchema.parse(valid).phone).toBe("0539311200"); });
  it.each([15, 80])("accepts age boundary %s", age => expect(jobApplicationSchema.safeParse({ ...valid, age }).success).toBe(true));
  it.each([14, 81, 20.5])("rejects invalid age %s", age => expect(jobApplicationSchema.safeParse({ ...valid, age }).success).toBe(false));
  it.each(["031234567", "053123", "972531234567"]) ("rejects non-Israeli-mobile %s", phone => expect(jobApplicationSchema.safeParse({ ...valid, phone }).success).toBe(false));
  it("requires at least one valid evening", () => { expect(jobApplicationSchema.safeParse({ ...valid, available_days: [] }).success).toBe(false); expect(jobApplicationSchema.safeParse({ ...valid, available_days: ["שישי"] }).success).toBe(false); });
  it("accepts 500 introduction characters, rejects 501", () => { expect(jobApplicationSchema.safeParse({ ...valid, about: "א".repeat(500) }).success).toBe(true); expect(jobApplicationSchema.safeParse({ ...valid, about: "א".repeat(501) }).success).toBe(false); });
  it("requires name, city and a supported role", () => { for (const change of [{ full_name: " " }, { city: " " }, { preferred_role: "אחר" }]) expect(jobApplicationSchema.safeParse({ ...valid, ...change }).success).toBe(false); });
  it("caps text lengths and strips untrusted fields", () => { expect(jobApplicationSchema.safeParse({ ...valid, full_name: "א".repeat(101) }).success).toBe(false); expect(jobApplicationSchema.safeParse({ ...valid, city: "א".repeat(81) }).success).toBe(false); expect(jobApplicationSchema.parse({ ...valid, status: "done", ip: "1.2.3.4" })).not.toHaveProperty("status"); });
});
