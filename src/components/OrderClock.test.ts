import { expect, it } from "vitest";
import { clockFill, clockText } from "./OrderClock";

it("the ring moves with the wait and is never full before the order is ready", () => {
  const a = "2026-12-25T18:00:00Z", b = "2026-12-25T18:20:00Z", at = (m: number) => new Date(a).getTime() + m * 60000;
  expect(clockFill(a, b, at(0))).toBe(0.02);
  expect(clockFill(a, b, at(10))).toBe(0.5);
  expect(clockFill(a, b, at(40))).toBe(0.97);
  expect(clockText(605)).toBe("10:05");
});
