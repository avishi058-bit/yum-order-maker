import { expect, it } from "vitest";
import { menuItems } from "@/data/menu";
import { isFriesOrDrink, mealsCoverFriesAndDrinks } from "./cartSuggestions";

const meal = menuItems.find((m) => m.category === "meal")!.id;
const burger = menuItems.find((m) => m.category === "burger")!.id;

it("fries and drinks are not suggested once every burger is a meal", () => {
  expect(mealsCoverFriesAndDrinks([{ menuItemId: meal, withMeal: false }])).toBe(true);
  expect(mealsCoverFriesAndDrinks([{ menuItemId: burger, withMeal: true }])).toBe(true);
  expect(mealsCoverFriesAndDrinks([{ menuItemId: meal, withMeal: true }, { menuItemId: burger, withMeal: false }])).toBe(false);
  expect(mealsCoverFriesAndDrinks([{ menuItemId: burger, withMeal: false }])).toBe(false);
  expect(mealsCoverFriesAndDrinks([{ menuItemId: "can", withMeal: false }])).toBe(false);
  expect(isFriesOrDrink(menuItems.find((m) => m.id === "can")!)).toBe(true);
  expect(isFriesOrDrink(menuItems.find((m) => m.id === "friends-mix")!)).toBe(false);
});
