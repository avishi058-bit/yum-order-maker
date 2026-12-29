import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { countedHost, endGamePlay, startGamePlay } from "./gamePlays";

const SITE = "habikta-burger.com";
const later = () => new Promise((d) => setTimeout(d, 5));
const play = async (game = "cow") => { startGamePlay(game, SITE); await later(); };
const flags = () => rpc.mock.calls.filter((c) => c[0] === "game_play").map((c) => [c[1].p_first, c[1].p_today]);
describe("counting plays", () => {
  beforeEach(() => { localStorage.clear(); rpc.mockReset().mockResolvedValue({ data: "id-1", error: null }); });
  afterEach(() => { vi.useRealTimers(); });
  it("says first ever and first today, per game, by the day in Israel", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-29T10:00:00Z")); await play(); await play(); await play("bon");
    vi.setSystemTime(new Date("2026-12-29T22:30:00Z")); await play();   // already the 30th in Israel
    expect(flags()).toEqual([[true, true], [false, false], [true, true], [false, true]]);
  });
  it("closes the run that was opened, once", async () => {
    startGamePlay("field", SITE); endGamePlay(); endGamePlay(); await later();
    expect(rpc.mock.calls).toEqual([["game_play", { p_game: "field", p_first: true, p_today: true }], ["game_play_end", { p_id: "id-1" }]]);
  });
  it("does not count previews or a developer's machine", async () => {
    for (const host of ["bon-game.habikta-burger.pages.dev", "x.pages.dev", "localhost", "127.0.0.1"]) { startGamePlay("cow", host); endGamePlay(); }
    startGamePlay("cow"); endGamePlay(); await later();   // the test page itself is localhost
    expect(rpc).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(countedHost(SITE) && countedHost("www.habikta-burger.com")).toBe(true);
  });
  it("is silent when the server has no such function or there is no network", async () => {
    rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    await play(); endGamePlay(); await later();
    rpc.mockImplementationOnce(() => { throw new Error("offline"); });
    await expect(play()).resolves.toBeUndefined(); endGamePlay(); await later();
    rpc.mockRejectedValueOnce(new Error("offline")); await play(); endGamePlay(); await later();
    expect(rpc.mock.calls.map((c) => c[0])).toEqual(["game_play", "game_play", "game_play"]);
    await play();   // nothing was remembered meanwhile
    expect(flags().at(-1)).toEqual([true, true]);
  });
});
