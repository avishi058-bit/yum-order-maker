import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("react-signature-canvas", () => ({ default: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import CourierSignup from "./CourierSignup";

window.scrollTo = () => {};

const fill = (placeholder: string, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

const firstStep = (plate: string, plate2 = "") => {
  render(<CourierSignup embedded />);
  fill("שם מלא", "ישראל ישראלי");
  fill("מספר תעודת זהות", "123456782");
  fill("כתובת", "דרך ערבי נחל 1");
  fill("טלפון נייד (05XXXXXXXX)", "0521234567");
  fill("מספר רישוי של כלי רכב", plate);
  if (plate2) fill("מספר רישוי של כלי רכב נוסף (לא חובה)", plate2);
  fireEvent.click(screen.getByText("המשך"));
};

describe("courier sign-up plate", () => {
  for (const plate of ["1234567", "12345678", "123-45-678", "‎12345678", "‫1234567‬", "１２３４５６７"]) {
    it(`accepts ${JSON.stringify(plate)} and moves to the agreement`, () => {
      firstStep(plate);
      expect(screen.queryByText(/ספרות/)).toBeNull();
      expect(screen.getByText(/שלב 2 מתוך/)).toBeTruthy();
    });
  }
  it("rejects a too short plate", () => {
    firstStep("123");
    expect(screen.getByText("מספר רישוי של כלי רכב צריך להיות 7 או 8 ספרות")).toBeTruthy();
  });
  it("leaves the second plate optional", () => {
    firstStep("1234567", "");
    expect(screen.getByText(/שלב 2 מתוך/)).toBeTruthy();
  });
  it("has no initials field", () => {
    render(<CourierSignup embedded />);
    expect(screen.queryByPlaceholderText(/ראשי תיבות/)).toBeNull();
  });
});
