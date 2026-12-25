import { expect, it } from "vitest";
import { drinkSubOptions, menuItems } from "@/data/menu";
import { drinkOptionImages, lineDrinkImage } from "./drinkOptionImages";

it("a basket line shows the drink that was picked, not the general can", () => {
  expect(lineDrinkImage("can", "פחית - קולה")).toBe(drinkOptionImages["can-cola"]);
  expect(lineDrinkImage("can", "פחית - קולה")).not.toBe(lineDrinkImage("can", "פחית - זירו"));
  expect(lineDrinkImage("classic", "קלאסי")).toBeUndefined();
  for (const [id, subs] of Object.entries(drinkSubOptions)) {
    const item = menuItems.find((m) => m.id === id);
    if (item) for (const s of subs) if (drinkOptionImages[s.id]) expect(lineDrinkImage(id, `${item.name} - ${s.name}`), s.id).toBe(drinkOptionImages[s.id]);
  }
});
