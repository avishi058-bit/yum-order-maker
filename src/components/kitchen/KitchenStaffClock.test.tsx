import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));

vi.mock("@/lib/staff", () => ({
  staffDb: { rpc },
  groupTasks: (tasks: unknown[]) => [{ section: null, tasks }],
  halfText: (value: number) => String(value),
  itemPack: () => null,
  packPlural: (name: string) => name,
  stockText: () => "",
}));

import KitchenStaffClock from "./KitchenStaffClock";

const people = [
  { id: "eliya", name: "אליה בירן", open_since: null },
  { id: "other", name: "עובד נוסף", open_since: null },
];

describe("KitchenStaffClock active employees", () => {
  beforeEach(() => {
    rpc.mockImplementation((name: string) => {
      if (name === "kitchen_staff_today") return Promise.resolve({ data: { people }, error: null });
      if (name === "kitchen_tasks_today") return Promise.resolve({ data: { tasks: [], count_items: [], closing_nudge: false }, error: null });
      if (name === "kitchen_staff_toggle") return Promise.resolve({ data: { state: "in" }, error: null });
      return Promise.resolve({ data: null, error: null });
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows every active employee returned for clock-in, without an owner fallback", async () => {
    render(<KitchenStaffClock />);

    expect(await screen.findByRole("button", { name: /^כניסה · אליה בירן$/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^כניסה · עובד נוסף$/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /אבישי שלזינגר/ })).toBeNull();
  });

  it("clocks in the selected employee even when no shift is assigned", async () => {
    render(<KitchenStaffClock />);

    fireEvent.click(await screen.findByRole("button", { name: /^כניסה · אליה בירן$/ }));
    fireEvent.click(screen.getByRole("button", { name: /^אישור כניסה$/ }));

    await waitFor(() => expect(rpc).toHaveBeenCalledWith("kitchen_staff_toggle", { p_staff_id: "eliya" }));
  });
});
