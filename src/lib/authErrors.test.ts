import { describe, it, expect } from "vitest";
import { authErrorHe } from "./authErrors";

describe("authErrorHe", () => {
  it("maps invalid credentials", () => expect(authErrorHe({ message: "Invalid login credentials" })).toContain("לא מצאנו חשבון"));
  it("maps unconfirmed email", () => expect(authErrorHe({ message: "Email not confirmed" })).toContain("לאשר את המייל"));
  it("maps already registered", () => expect(authErrorHe({ message: "User already registered" })).toContain("כבר רשום"));
  it("maps weak password", () => expect(authErrorHe({ message: "Password should be at least 6 characters" })).toContain("קצרה מדי"));
  it("maps rate limit", () => expect(authErrorHe({ status: 429, message: "x" })).toContain("יותר מדי"));
  it("maps network failure", () => expect(authErrorHe(new TypeError("Load failed"))).toContain("אין חיבור"));
  it("hides unknown raw text", () => expect(authErrorHe({ message: "Some internal error" })).toBe("משהו השתבש. נסה שוב."));
});
