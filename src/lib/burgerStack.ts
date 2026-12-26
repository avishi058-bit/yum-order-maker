import { ingredients, smashBurgerIds } from "@/data/menu";

/**
 * What the burger drawn on the toppings screen is made of, from the bottom up.
 * Pure display: prices, the basket and the receipt never read it.
 */

/** [how much it adds to the height, x, y, width, height of the picture]; the bun is 184 wide. */
export const LAYERS = {
  bot: [31, -92.7, -46.1, 185.3, 46.4],
  aioli: [3, -96.1, -26.9, 192.1, 51.9],
  patty: [37, -98.5, -58.9, 196.2, 69.7],
  ched: [5, -99.2, -28.1, 198.3, 71.0],
  jam: [13, -95.6, -36.0, 191.2, 52.9],
  fried: [19, -94.8, -41.9, 189.3, 53.8],
  egg: [20, -99.7, -41.9, 199.6, 64.4],
  leaf: [7, -113.9, -27.0, 228.5, 50.4],
  tomato: [13, -95.6, -40.6, 190.6, 50.1],
  onion: [6, -88.2, -37.6, 175.8, 46.4],
  pickle: [9, -79.1, -30.5, 157.5, 40.3],
  top: [70, -95.8, -81.4, 192.0, 91.7],
  peanut: [8, -96.3, -41.3, 192.7, 69.0],
  maple: [4, -96.2, -24.6, 192.6, 63.7],
  chips: [17, -95.7, -46.1, 191.2, 59.7],
  gbot: [28, -75.1, -55.8, 150.3, 55.8],
  gtop: [68, -83.2, -64.3, 166.3, 77.6],
  strips: [33, -103.8, -53.9, 207.3, 73.3],
  mush: [20, -98.4, -42.0, 197.3, 57.0],
  rings: [30, -104.6, -52.0, 209.4, 66.6],
  garlic: [19, -96.5, -38.8, 193.0, 54.3],
  pepper: [13, -97.7, -33.8, 195.6, 58.2],
  smash: [19, -105.4, -33.5, 210.5, 44.7],
  chicken: [46, -105.6, -65.3, 211.3, 78.0],
  veggie: [38, -96.1, -58.9, 192.1, 67.6],
} satisfies Record<string, [number, number, number, number, number]>;

export type LayerPicture = keyof typeof LAYERS;
/** The id is unique in the stack, so two patties are two pieces. */
export interface Layer { id: string; picture: LayerPicture }

const VEGETABLES: [string, LayerPicture][] = [["aioli", "aioli"], ["lettuce", "leaf"], ["tomato", "tomato"], ["onion", "onion"], ["pickles", "pickle"]];

/** What each burger comes with besides the bun and the vegetables (menu.ts descriptions). */
const RECIPES: Record<string, LayerPicture[]> = {
  classic: ["patty"],
  double: ["patty", "patty"],
  "smash-moshavnikim": ["smash", "smash"],
  "smash-double-cheese": ["smash", "ched", "smash", "ched"],
  "crazy-smash": ["smash", "smash", "pepper", "maple"],
  avishai: ["patty", "strips", "egg"],
  "special-hadegel": ["patty", "jam", "garlic", "rings"],
  "crispy-chicken": ["chicken"],
  "haf-mifsha": ["veggie"],
};

/** Paid toppings in the order they lie on the burger. One with no picture is simply not drawn. */
const TOPPINGS: [string, LayerPicture[]][] = [
  ["extra-patty", ["patty"]], ["extra-smash-patty", ["smash", "smash"]], ["extra-vegan-patty", ["veggie"]],
  ["vegan-cheddar", ["ched"]], ["peanut-butter", ["peanut"]], ["onion-jam", ["jam"]], ["hot-pepper-jam", ["pepper"]], ["maple", ["maple"]],
  ["roastbeef", ["strips"]], ["sauteed-mushrooms", ["mush"]], ["garlic-confit", ["garlic"]], ["fried-onion", ["fried"]],
  ["crispy-onion-chips", ["chips"]], ["onion-rings-topping", ["rings"]], ["egg", ["egg"]],
];

/** Hot pepper jam, added or part of the recipe: the burger gets a small chili beside its bun. */
export const isHot = (layers: Layer[]) => layers.some((l) => l.picture === "pepper");

export const canDrawBurger = (burgerId: string) => burgerId in RECIPES;

/** The same burger, from what the basket keeps: only what was taken off or added is written there. */
export function layersOfCartItem(burgerId: string, toppings: string[], removals: string[], inStock: (id: string) => boolean): Layer[] {
  const smash = smashBurgerIds.includes(burgerId);
  return burgerLayers(burgerId, (id) => {
    const ing = ingredients.find((x) => x.id === id);
    if (!ing || !inStock(id) || removals.includes("dry") || removals.includes(ing.removalId)) return false;
    if (burgerId === "crispy-chicken" && id === "tomato") return false;
    return (smash ? ing.defaultSmash : ing.defaultRegular) || (!!ing.addId && removals.includes(ing.addId));
  }, toppings);
}

/** @param hasIngredient the vegetables that are in the dish right now */
export function burgerLayers(burgerId: string, hasIngredient: (id: string) => boolean, toppings: string[]): Layer[] {
  const glutenFree = toppings.includes("gluten-free-bun");
  const filling = [
    ...VEGETABLES.filter(([id]) => hasIngredient(id)).map(([id, picture]): Layer => ({ id, picture })),
    ...(RECIPES[burgerId] ?? []).map((picture, i): Layer => ({ id: `in-${i}`, picture })),
    ...TOPPINGS.flatMap(([id, pictures]) =>
      toppings.filter((t) => t === id).flatMap((_, n) => pictures.map((picture, i): Layer => ({ id: `${id}-${n}-${i}`, picture })))),
  ];
  // The owner's rule: the egg always lies on top of everything, whatever is added after it, and in "שחוט לי פרה" the roast beef right under it.
  const height = (l: Layer) => (l.picture === "egg" ? 2 : l.picture === "strips" && burgerId === "avishai" ? 1 : 0);
  return [
    { id: glutenFree ? "gbot" : "bot", picture: glutenFree ? "gbot" : "bot" },
    ...[0, 1, 2].flatMap((h) => filling.filter((l) => height(l) === h)),
    { id: glutenFree ? "gtop" : "top", picture: glutenFree ? "gtop" : "top" },
  ];
}
