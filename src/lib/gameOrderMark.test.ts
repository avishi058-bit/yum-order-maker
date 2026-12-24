import { beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { cameFromGame, markGameOrder, sendGameMark } from "./gameOrderMark";

const later = () => new Promise((d) => setTimeout(d, 5));
describe("orders that came from a game", () => {
  beforeEach(() => { localStorage.clear(); rpc.mockReset().mockResolvedValue({ error: null }); vi.useRealTimers(); });
  it("marks an order after the button, once", async () => {
    cameFromGame("field"); markGameOrder("a"); await later(); markGameOrder("b"); await later();
    expect(rpc.mock.calls).toEqual([["game_order", { p_order: "a", p_game: "field" }]]);
  });
  it("marks nothing without the button, or three hours later", async () => {
    markGameOrder("a");
    localStorage.setItem("habikta_from_game", JSON.stringify({ at: Date.now() - 4 * 3600e3, game: "field" })); markGameOrder("b"); await later();
    expect(rpc).not.toHaveBeenCalled();
  });
  it("tries again on the confirmation page", async () => {
    rpc.mockResolvedValueOnce({ error: "cut" }); cameFromGame("catch"); markGameOrder("a"); await later(); await sendGameMark(); await sendGameMark();
    expect(rpc).toHaveBeenCalledTimes(2);
  });
  it("never throws into the order", () => {
    rpc.mockImplementation(() => { throw new Error("down"); }); cameFromGame("field"); expect(() => markGameOrder("a")).not.toThrow();
    localStorage.setItem("habikta_from_game", "{broken"); expect(() => markGameOrder("a")).not.toThrow();
  });
});
