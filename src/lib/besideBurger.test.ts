import { describe, expect, it } from "vitest";
import { dealDrinkOptions, drinkSubOptions, menuItems } from "@/data/menu";
import { besideInBasket, besideOf, drinkPicture, drinkSize, extraLines, sidePicture } from "./besideBurger";
import type { CartItem } from "@/components/CartDrawer";

const burger: CartItem = { id: "b1", menuItemId: "classic", name: "קלאסי", price: 52, quantity: 1, toppings: [], removals: [], withMeal: false };

describe("fries or a drink alone beside the burger", () => {
  it("has a picture for everything that can be added alone", () => {
    for (const id of ["fries", "sweet-potato-fries", "onion-rings", "tempura-onion", "friends-mix"]) expect(sidePicture(id), id).toBeTruthy();
    for (const base of ["can", "bottle", "flavored-water"]) for (const sub of drinkSubOptions[base] ?? []) expect(drinkPicture(sub.id), sub.id).toBeTruthy();
    for (const id of ["water", "soda", "fuze-tea"]) expect(drinkPicture(id), id).toBeTruthy();
  });
  it("shows the last one picked of each", () => {
    expect(besideOf([{ itemId: "fries", qty: 1 }, { itemId: "onion-rings", qty: 1 }])).toEqual({ side: "onion-rings", drink: undefined });
    expect(besideOf([])).toBeUndefined();
    expect(besideOf([{ itemId: "arayes-special", qty: 1 }])).toBeUndefined();
  });
  it("keeps the menu price and leaves the picture with the line", () => {
    const [line] = extraLines([{ itemId: "fries", qty: 2 }], "b1");
    expect(line).toMatchObject({ menuItemId: "fries", quantity: 2, price: menuItems.find((m) => m.id === "fries")!.price });
    expect(besideInBasket(burger, [burger, line])).toMatchObject({ side: "fries" });
    expect(besideInBasket(burger, [burger])).toBeUndefined();
    expect(besideInBasket({ ...burger, id: "b2" }, [burger, line])).toBeUndefined();
  });
  it("makes beer bottles bigger than the can, and Weihenstephan the biggest", () => {
    const tall = (id: string) => drinkSize(id).scale * (1 - 2 * drinkSize(id).sink);
    expect(tall("drink-cola")).toBe(1);
    for (const id of ["drink-goldstar", "drink-corona", "drink-maccabi", "drink-hoegaarden", "drink-shapira"]) {
      expect(tall(id), id).toBeCloseTo(1.15, 1);
      expect(drinkSize("drink-weiss").scale, id).toBeGreaterThan(drinkSize(id).scale);
    }
  });
  it("has a picture for every deal drink that is sold", () => {
    const noPicture = ["deal-flavored-water", "deal-guinness"]; // no longer offered: replaced by apple/grape water, and no Guinness
    expect(dealDrinkOptions.filter((d) => !drinkPicture(d.id)).map((d) => d.id).sort()).toEqual(noPicture);
    expect(drinkPicture("deal-oranges")).not.toBe(drinkPicture("deal-grapes"));
  });
});
