import { describe, expect, it } from "vitest";
import { readFileSync } from "fs";
import { deliveryPrice } from "./deliveryRoute";

describe("delivery price", () => {
  it("(minutes + km) * 1.7, .5 rounds down, like the old server", () => {
    expect(deliveryPrice(5, 2.352941176)).toBe(12); // raw 12.4
    expect(deliveryPrice(10, 0)).toBe(17);
    expect(deliveryPrice(7.35294117647, 0)).toBe(12); // raw exactly 12.5 -> 12
    expect(deliveryPrice(7.36, 0)).toBe(13); // raw 12.512 -> 13
  });
  it("the database uses the same formula and origin point", () => {
    const sql = readFileSync("supabase/migrations/20261216150000_delivery_request_db.sql", "utf8");
    expect(sql).toContain("(p_minutes + p_km) * 1.7");
    expect(sql).toContain("31.4347276");
    expect(sql).toContain("34.5416983");
  });
});
