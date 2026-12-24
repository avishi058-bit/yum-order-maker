import { menuItems, type MenuItem } from "@/data/menu";
import type { CartItem } from "@/components/CartDrawer";

const FRIES = new Set(["fries", "waffle-fries", "sweet-potato-fries"]);

export const isFriesOrDrink = (m: MenuItem) => m.category === "drink" || FRIES.has(m.id);

/** Every burger in the basket is already a meal or part of a deal, so its fries
 *  and drink are in: do not suggest them again. One burger without a meal is
 *  enough to go on suggesting. */
export const mealsCoverFriesAndDrinks = (items: Pick<CartItem, "menuItemId" | "withMeal" | "dealBurgers">[]) => {
  let meals = 0;
  for (const it of items) {
    const category = menuItems.find((m) => m.id === it.menuItemId)?.category;
    if (it.withMeal || it.dealBurgers || category === "meal" || category === "deal") meals++;
    else if (category === "burger") return false;
  }
  return meals > 0;
};
