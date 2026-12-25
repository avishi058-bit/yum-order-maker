/** How the kitchen stock screen is arranged. Display only: the category column in the database stays as it is. */
export interface StockItem {
  item_id: string;
  item_name: string;
  category: string;
  available: boolean;
  archived?: boolean;
}

export interface StockGroup {
  id: string;
  label: string;
  icon: string;
  items: StockItem[];
}

const GROUPS: { id: string; label: string; icon: string; ids: string[]; category?: string }[] = [
  { id: "burgers", label: "המבורגרים", icon: "🍔", category: "burger",
    ids: ["classic", "smash-moshavnikim", "avishai", "double", "crazy-smash", "smash-double-cheese", "special-hadegel", "haf-mifsha", "crispy-chicken"] },
  { id: "base", label: "בסיס וירקות", icon: "🥬", category: "ingredient",
    ids: ["smash-patty", "gluten-free-bun", "lettuce", "tomato", "onion", "pickles", "aioli"] },
  { id: "toppings", label: "תוספות", icon: "🍳", category: "topping",
    ids: ["extra-patty", "extra-smash-patty", "extra-vegan-patty", "roastbeef", "egg", "vegan-cheddar", "onion-jam", "hot-pepper-jam", "fried-onion", "crispy-onion-chips", "onion-rings-topping", "sauteed-mushrooms", "garlic-confit", "peanut-butter", "maple"] },
  { id: "sides", label: "צ'יפס וטבעות", icon: "🍟", category: "side",
    ids: ["fries", "sweet-potato-fries", "onion-rings", "tempura-onion", "friends-mix", "arayes-special", "arayes-special-4"] },
  { id: "cans", label: "פחיות", icon: "🥤", category: "drink",
    ids: ["drink-cola", "drink-zero", "drink-sprite", "drink-sprite-zero", "drink-fanta", "drink-fanta-grape", "drink-fanta-exotic", "drink-fanta-wildberry"] },
  { id: "blu", label: "בלו", icon: "⚡",
    ids: ["drink-blu", "drink-blu-day", "drink-blu-mojito", "drink-watermelon", "drink-blu-melon-apple"] },
  { id: "bottles", label: "בקבוקים", icon: "💧",
    ids: ["water", "soda", "drink-flavored-water", "drink-flavored-water-apple", "drink-flavored-water-grape", "drink-apples", "drink-grapes", "fuze-tea"] },
  { id: "beers", label: "בירות", icon: "🍺",
    ids: ["drink-goldstar", "drink-unfiltered", "drink-heineken", "drink-carlsberg", "drink-maccabi", "drink-corona", "drink-stella", "drink-hoegaarden", "drink-weiss", "drink-paulaner", "drink-guinness", "drink-laffe", "drink-shapira", "drink-malti"] },
  { id: "sauces", label: "רטבים בצד", icon: "🥫", category: "sauce",
    ids: ["ketchup", "mayo", "house-aioli-sauce", "aioli-garlic-mint", "chili", "plum", "pickled-jalapeno-sauce", "maple-syrup-sauce"] },
  { id: "deals", label: "דילים", icon: "🤝", category: "deal", ids: ["family-deal", "friends-deal"] },
  { id: "doneness", label: "מידת עשייה", icon: "🔥", category: "doneness",
    ids: ["doneness-category", "doneness-m", "doneness-mw", "doneness-wd"] },
];

/** Every item lands in exactly one group; one that is not listed above goes to the end of its category's group. */
export function groupStock(items: StockItem[]): StockGroup[] {
  // Meals follow their burger and have no switch of their own.
  const shown = items.filter((i) => !i.archived && i.category !== "meal");
  const listed = new Set(GROUPS.flatMap((g) => g.ids));
  const groups: StockGroup[] = GROUPS.map((g) => ({
    id: g.id, label: g.label, icon: g.icon,
    items: [
      ...g.ids.flatMap((id) => shown.filter((i) => i.item_id === id)),
      ...shown.filter((i) => g.category === i.category && !listed.has(i.item_id)),
    ],
  }));
  const placed = new Set(groups.flatMap((g) => g.items));
  const rest = shown.filter((i) => !placed.has(i));
  if (rest.length) groups.push({ id: "other", label: "אחר", icon: "📦", items: rest });
  return groups.filter((g) => g.items.length > 0);
}

const plain = (s: string) => s.toLowerCase().replace(/['"׳״`.\-()]/g, "").replace(/\s+/g, " ").trim();
/** Typing a group name (בירות) shows the whole group. */
export function searchStock(groups: StockGroup[], text: string, soldOutOnly: boolean): StockGroup[] {
  const q = plain(text);
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => (!soldOutOnly || !i.available) && (!q || plain(g.label).includes(q) || plain(i.item_name).includes(q))) }))
    .filter((g) => g.items.length > 0);
}
