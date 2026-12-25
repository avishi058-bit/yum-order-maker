/**
 * What the customer sees a dish called: a burger that was made a meal is "ארוחת קלאסי", like the meals in the menu.
 * Display only. The order, the kitchen and the receipt keep the burger's own name and say "עסקית" beside it.
 */
export const dishName = (item: { name: string; withMeal?: boolean }) =>
  item.withMeal && !/^ארוחת /.test(item.name) ? `ארוחת ${item.name}` : item.name;
