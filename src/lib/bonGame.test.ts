import { describe, expect, it } from "vitest";
import source from "../../public/games-app/bon.js?raw";
import { burgerLayers, LAYERS, layersOfCartItem } from "./burgerStack";
import { menuItems } from "@/data/menu";

// the game is a plain script of the games page: run it with a window of its own
const win: Record<string, any> = {};
new Function("window", source)(win);
const { BonData: D, BonRules } = win;

describe("the order slips game", () => {
  it("draws with the site's picture sizes", () => {
    for (const [k, v] of Object.entries(D.LAYERS)) expect(v, k).toEqual(LAYERS[k as keyof typeof LAYERS]);
  });
  it("builds every dish from what the menu puts in it, in the site's order", () => {
    for (const [id, dish] of Object.entries<any>(D.DISHES)) {
      const menuId = D.MENU_ID[id];
      expect(menuItems.find((m) => m.id === menuId)?.name).toBe(dish.name);
      const has = new Set<string>(dish.veg);
      const site = layersOfCartItem(menuId, [], [], () => true).map((l) => l.picture).slice(1, -1);
      expect(D.layersOf(id, (k: string) => has.has(k)), id).toEqual(site);
      expect(burgerLayers(menuId, (i) => has.has(i === "lettuce" ? "leaf" : i === "pickles" ? "pickle" : i), []).map((l) => l.picture).slice(1, -1)).toEqual(site);
    }
  });
  it("serves a dish that is built as its slip says, and a wrong ingredient costs time only once", () => {
    const game = BonRules(() => 0.5);
    const state = game.start();
    game.tick(1);
    const bon = state.active;
    expect(bon.id).toBe("classic");
    expect(game.press("patty")).toBe(false); // the bottom bun comes first
    game.press("bun");
    const before = bon.left;
    game.press("egg");
    game.press("egg");
    expect(before - bon.left).toBeCloseTo(1.5);
    for (let k = game.nextFor(bon); k && state.served === 0; k = game.nextFor(bon)) game.press(k);
    expect(state.served).toBe(1);
  });
  it("is over after three slips run out of time", () => {
    const game = BonRules(() => 0.5);
    const state = game.start();
    for (let i = 0; i < 20000 && !state.over; i++) game.tick(0.05);
    expect(state.over).toBe(true);
    expect(state.hearts).toBe(0);
  });
});
