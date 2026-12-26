import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
const invoke = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { functions: { invoke } } }));
vi.mock("@/lib/jobPageStats", () => ({ recordJobPageEvent: vi.fn() }));
import JobApplicationForm from "./JobApplicationForm";

const fill = () => {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><JobApplicationForm /></MemoryRouter></QueryClientProvider>);
  fireEvent.change(screen.getByLabelText("שם מלא"), { target: { value: "בדיקה" } });
  fireEvent.change(screen.getByLabelText("טלפון"), { target: { value: "0500000000" } });
  fireEvent.change(screen.getByLabelText("איך תגיעו לעבודה?"), { target: { value: "ברגל" } });
  fireEvent.click(screen.getByLabelText(/שעות הערב/));
};
describe("job form", () => {
  beforeEach(() => invoke.mockReset().mockResolvedValue({ data: { ok: true }, error: null }));
  it("asks for neither age nor town, and sends what the server accepts", async () => {
    fill(); expect(screen.queryByLabelText("גיל")).toBeNull(); expect(screen.queryByLabelText("מקום מגורים")).toBeNull();
    fireEvent.click(screen.getByLabelText("אני מעל גיל 16")); fireEvent.click(screen.getByText("שליחה"));
    await waitFor(() => expect(invoke).toHaveBeenCalled());
    expect(invoke.mock.calls[0][1].body).toMatchObject({ age: 16, city: "לא נשאל", travel_mode: "ברגל" });
  });
  it("does not send without the age tick", () => {
    fill(); fireEvent.click(screen.getByText("שליחה"));
    expect(screen.getByText("אפשר להגיש מועמדות מגיל 16")).toBeTruthy(); expect(invoke).not.toHaveBeenCalled();
  });
});
