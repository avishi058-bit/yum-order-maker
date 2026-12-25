import { describe, expect, it } from "vitest";
import { groupStock, searchStock } from "./stockGroups";

const item = (item_id: string, category: string, item_name = item_id, available = true, archived = false) => ({ item_id, category, item_name, available, archived });

describe("kitchen stock groups", () => {
  const items = [
    item("drink-cola", "drink", "קולה"), item("drink-goldstar", "drink", "גולדסטאר"), item("water", "drink", "מים (בקבוק)"),
    item("smash-patty", "burger", "קציצת סמאש"), item("classic", "burger", "קלאסי"), item("meal-classic", "meal"),
    item("napoleon", "burger", "נפוליאון", false, true), item("new-drink", "drink", "חדש"), item("odd", "something"),
    item("vegan-cheddar", "topping", "צ׳דר טבעוני", false),
  ];
  const groups = groupStock(items);
  const ids = (g: string) => groups.find((x) => x.id === g)?.items.map((i) => i.item_id);

  it("splits the drinks and keeps the patty with the ingredients", () => {
    expect(ids("beers")).toEqual(["drink-goldstar"]);
    expect(ids("bottles")).toEqual(["water"]);
    expect(ids("base")).toEqual(["smash-patty"]);
    expect(ids("burgers")).toEqual(["classic"]);
  });
  it("shows every item once, also ones it does not know", () => {
    const all = groups.flatMap((g) => g.items.map((i) => i.item_id));
    expect(all.length).toBe(new Set(all).size);
    expect(all.sort()).toEqual(items.filter((i) => !i.archived && i.category !== "meal").map((i) => i.item_id).sort());
    expect(ids("cans")).toEqual(["drink-cola", "new-drink"]);
    expect(ids("other")).toEqual(["odd"]);
  });
  it("finds by name whatever the apostrophe, by group, and only what ran out", () => {
    expect(searchStock(groups, "צ'דר", false).flatMap((g) => g.items.map((i) => i.item_id))).toEqual(["vegan-cheddar"]);
    expect(searchStock(groups, "בירות", false).map((g) => g.id)).toEqual(["beers"]);
    expect(searchStock(groups, "", true).flatMap((g) => g.items.map((i) => i.item_id))).toEqual(["vegan-cheddar"]);
  });
});
