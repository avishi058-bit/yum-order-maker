import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import TractorTableSheet from "./TractorTableSheet";

const rpc = vi.fn();
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));
const rows = (n: number, mine = 0) => Array.from({ length: n }, (_, i) => ({ rank: i + 1, name: `שחקן ${i + 1}`, score: 900 - i, me: i + 1 === mine }));
const open = () => render(<TractorTableSheet prizes={["עסקית", "צ'יפס", "שתייה"]} onClose={() => {}} />);

describe("the table down to place 50", () => {
  beforeEach(() => { rpc.mockReset(); localStorage.clear(); });
  it("shows 50 rows with three prizes, and a player further down under them", async () => {
    rpc.mockResolvedValue({ data: { rows: rows(50), me: { rank: 63, name: "אני", score: 120 } }, error: null });
    open();
    expect(await screen.findByText("שחקן 50")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(51); // and the header
    expect(screen.getByText("שתייה")).toBeInTheDocument();
    expect(screen.getByText("63")).toBeInTheDocument();
    expect(rpc).toHaveBeenCalledWith("game_table", { p_game: "tractor", p_entry: null });
  });
  it("marks the player in the list and does not repeat him", async () => {
    rpc.mockResolvedValue({ data: { rows: rows(3, 2), me: { rank: 2, name: "שחקן 2", score: 899 } }, error: null });
    open();
    expect((await screen.findByText("שחקן 2")).closest("tr")).toHaveAttribute("aria-current", "true");
    expect(screen.getAllByText("שחקן 2")).toHaveLength(1);
  });
  it("says so when the database has no such function", async () => {
    rpc.mockResolvedValue({ data: null, error: { code: "PGRST202" } });
    open();
    expect(await screen.findByText(/לא זמינה כרגע/)).toBeInTheDocument();
  });
});
