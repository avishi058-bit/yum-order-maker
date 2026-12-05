import { describe, expect, it } from "vitest";
import { familyDealDrinkLines } from "./familyDealDrinks";
import { menuItems } from "@/data/menu";

const d = (id: string, extraCost = 10) => ({ id, name: id, extraCost });

describe("family deal drinks", () => {
  it("become full-price standalone lines, same drink grouped", () => {
    const { lines, rest } = familyDealDrinkLines([d("fam-zero"), d("fam-zero"), d("fam-cola"), d("fam-grapes", 12), d("fam-guinness", 23)], 1);
    expect(rest).toEqual([]);
    expect(lines.map((l) => [l.menuItemId, l.name, l.price, l.quantity])).toEqual([
      ["can", "פחית - זירו", 10, 2],
      ["can", "פחית - קולה", 10, 1],
      ["bottle", "בקבוק - ענבים", 12, 1],
      ["beer-premium", "בירה פרימיום - גינס", 23, 1],
    ]);
  });

  it("charges what the deal screen shows for every offered drink", async () => {
    const src = await import("fs").then((fs) => fs.readFileSync("src/components/FamilyDealCustomizer.tsx", "utf8"));
    const offered = [...src.matchAll(/\{ id: "(fam-[^"]+)", name: "[^"]+", price: (\d+)/g)].map((m) => ({ id: m[1], price: Number(m[2]) }));
    expect(offered.length).toBeGreaterThan(10);
    for (const o of offered) {
      const { lines, rest } = familyDealDrinkLines([d(o.id, o.price)]);
      expect(rest, o.id).toEqual([]);
      expect(lines[0].price, o.id).toBe(o.price);
      expect(menuItems.find((m) => m.id === lines[0].menuItemId)?.price).toBe(o.price);
    }
  });
});

describe("old family-deal lines (saved cart / reorder)", () => {
  it("move their drinks out at full price and keep the deal at its base price", async () => {
    const { splitFamilyDealDrinks } = await import("./familyDealDrinks");
    const out = splitFamilyDealDrinks([
      { id: "f", menuItemId: "family-deal", name: "דיל משפחתי", price: 300, quantity: 2, toppings: [], removals: [], withMeal: false,
        dealBurgers: [{ removals: [] }], dealDrinks: [{ optionId: "fam-zero", name: "זירו (פחית)" } as never, { id: "fam-heineken", name: "הייניקן", extraCost: 18 }] },
    ]);
    expect(out.map((l) => [l.menuItemId, l.name, l.price, l.quantity])).toEqual([
      ["can", "פחית - זירו", 10, 2],
      ["beer-regular", "בירה - הייניקן", 18, 2],
      ["family-deal", "דיל משפחתי", 300, 2],
    ]);
    expect(out[2].dealDrinks).toBeUndefined();
  });
});
