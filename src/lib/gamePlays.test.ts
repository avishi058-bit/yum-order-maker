import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc } }));
import { countedHost, endGamePlay, leaveGamePlay, startGamePlay } from "./gamePlays";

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

  const bon = async (shift = "sun", played = false) => { startGamePlay("bon", SITE, { shift, played }); await later(); };
  const sent = () => rpc.mock.calls.map((c) => c[1]);
  it("says which shift, and whether the phone was never on it", async () => {
    await bon(); await bon(); await bon("mon", true); await bon("tue");
    expect(sent().map((a) => [a.p_shift, a.p_first_shift])).toEqual([["sun", true], ["sun", false], ["mon", false], ["tue", true]]);
  });
  it("says how a shift ended, and nothing about shifts for other games", async () => {
    await bon(); await expect(endGamePlay({ result: "passed", stars: 2, served: 4 })).resolves.toBe("id-1");
    expect(sent()[1]).toEqual({ p_id: "id-1", p_result: "passed", p_stars: 2, p_served: 4 });
    rpc.mockClear();
    startGamePlay("cow", SITE, { shift: "sun" }); await endGamePlay({ result: "left" });
    expect(sent()).toEqual([{ p_game: "cow", p_first: true, p_today: true }, { p_id: "id-1" }]);
  });
  it("tells how the shift was touched, and a server that does not know it yet gets the older call", async () => {
    const signs = { auto: false, n: 9, fake: 0, clicks: 9, soft: 0 }, how = { result: "passed", stars: 2, served: 4, signs };
    await bon(); await expect(endGamePlay(how)).resolves.toBe("id-1");
    expect(sent().slice(1)).toEqual([{ p_id: "id-1", p_result: "passed", p_stars: 2, p_served: 4, p_play: signs }]);
    await bon(); rpc.mockClear(); rpc.mockResolvedValueOnce({ data: null, error: { code: "PGRST202" } });
    await expect(endGamePlay(how)).resolves.toBe("id-1");
    expect(sent()[1]).toEqual({ p_id: "id-1", p_result: "passed", p_stars: 2, p_served: 4 });
  });
  it("falls back to the old calls on a server without the new ones, keeping the id for the drink", async () => {
    const missing = { data: null, error: { code: "PGRST202" } };
    rpc.mockResolvedValueOnce(missing);
    await bon();
    rpc.mockResolvedValueOnce(missing);
    await expect(endGamePlay({ result: "failed", stars: 0, served: 1 })).resolves.toBe("id-1");
    expect(sent().filter((a) => "p_game" in a)[1]).toEqual({ p_game: "bon", p_first: true, p_today: true });
    expect(sent().at(-1)).toEqual({ p_id: "id-1" });
    await bon();   // the server never heard of the shift, so it is still the first time
    expect(sent().at(-1).p_first_shift).toBe(true);
  });
  it("reports leaving while the page closes, once, by a request that outlives it", async () => {
    const net = vi.fn().mockResolvedValue({}); vi.stubGlobal("fetch", net);
    await endGamePlay(); leaveGamePlay({ result: "left" });   // nothing open
    await bon();
    leaveGamePlay({ result: "left", stars: 0, served: 3 }); leaveGamePlay({ result: "left" });
    await expect(endGamePlay({ result: "left" })).resolves.toBeNull();
    startGamePlay("cow", SITE); await later(); leaveGamePlay({ result: "left" });
    expect(net).toHaveBeenCalledTimes(1);
    expect(net.mock.calls[0][0]).toMatch(/\/rest\/v1\/rpc\/game_play_end$/);
    expect(net.mock.calls[0][1]).toMatchObject({ method: "POST", keepalive: true });
    expect(JSON.parse(net.mock.calls[0][1].body)).toEqual({ p_id: "id-1", p_result: "left", p_stars: 0, p_served: 3 });
    vi.unstubAllGlobals();
  });
});
