import { describe, expect, it } from "vitest";
import { burgerLayers, canDrawBurger, LAYERS, layersOfCartItem } from "./burgerStack";
import { menuItems } from "@/data/menu";

const pictures = (id: string, has: (i: string) => boolean = () => true, toppings: string[] = []) => burgerLayers(id, has, toppings).map((l) => l.picture);

describe("the burger drawn on the toppings screen", () => {
  it("knows every burger on the menu", () => {
    const burgers = menuItems.filter((m) => m.category === "burger" && m.id !== "napoleon").map((m) => m.id);
    expect(burgers.length).toBeGreaterThan(7);
    expect(burgers.filter((id) => !canDrawBurger(id))).toEqual([]);
  });
  it("has the vegetables under the patty", () => {
    expect(pictures("classic")).toEqual(["bot", "aioli", "leaf", "tomato", "onion", "pickle", "patty", "top"]);
    expect(pictures("classic", (i) => i !== "tomato")).not.toContain("tomato");
  });
  it("counts extra patties and gives every piece its own id", () => {
    const l = burgerLayers("smash-double-cheese", () => false, ["extra-smash-patty", "extra-smash-patty", "vegan-cheddar"]);
    expect(l.filter((x) => x.picture === "smash")).toHaveLength(6);
    expect(new Set(l.map((x) => x.id)).size).toBe(l.length);
  });
  it("changes the bun, and leaves out a topping that has no picture", () => {
    expect(pictures("classic", () => false, ["gluten-free-bun", "lotus-spread"])).toEqual(["gbot", "patty", "gtop"]);
  });
  it("keeps the egg on top of everything that is added, and the roast beef right under it in avishai", () => {
    const added = ["extra-patty", "vegan-cheddar", "roastbeef", "crispy-onion-chips", "onion-rings-topping"];
    expect(pictures("avishai", undefined, added).slice(-4)).toEqual(["strips", "strips", "egg", "top"]);
    expect(pictures("avishai", undefined, ["extra-patty", "vegan-cheddar", "egg"]).slice(-6)).toEqual(["patty", "ched", "strips", "egg", "egg", "top"]);
    expect(pictures("classic", undefined, ["egg", ...added]).slice(-2)).toEqual(["egg", "top"]);
  });
  it("is drawn again from what the basket keeps", () => {
    const of = (id: string, toppings: string[], removals: string[], stock = (_: string) => true) => layersOfCartItem(id, toppings, removals, stock).map((l) => l.picture);
    expect(of("classic", ["egg"], ["no-tomato", "doneness-mw"])).toEqual(["bot", "aioli", "leaf", "onion", "pickle", "patty", "egg", "top"]);
    expect(of("smash-moshavnikim", [], ["add-onion"], (id) => id !== "pickles")).toEqual(["bot", "aioli", "leaf", "onion", "smash", "smash", "top"]);
    expect(of("crispy-chicken", [], [])).not.toContain("tomato");
  });
  it("has a picture for every layer", () => {
    const files = Object.keys(import.meta.glob("../assets/burger/*.webp")).map((f) => f.replace(/^.*\/|\.webp$/g, "")).sort();
    expect(files).toEqual(Object.keys(LAYERS).sort());
  });
});
