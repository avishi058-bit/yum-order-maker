import { describe, expect, it } from "vitest";
import { drinkSubOptions, menuItems } from "@/data/menu";
import { besideInBasket, besideOf, drinkPicture, extraLines, sidePicture } from "./besideBurger";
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
});
