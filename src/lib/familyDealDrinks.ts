// Family-deal drinks are sold at full price (the deal screen says so), but the
// server's deal-drink table (fam-*) charged ₪0 for soft drinks and less for beer.
// So each chosen drink goes into the cart as its own standalone drink line
// (can / bottle / flavored water / beer), which the server already prices at the
// full menu price. The kitchen sees them in the drink summary like any can.
import { menuItems, drinkSubOptions } from "@/data/menu";
import type { CartItem, DealDrinkChoice } from "@/components/CartDrawer";

const FAMILY_DRINK_TO_STANDALONE: Record<string, { menuItemId: string; subId: string }> = {
  "fam-cola": { menuItemId: "can", subId: "can-cola" },
  "fam-zero": { menuItemId: "can", subId: "can-zero" },
  "fam-fanta": { menuItemId: "can", subId: "can-fanta" },
  "fam-fanta-wildberry": { menuItemId: "can", subId: "can-fanta-wildberry" },
  "fam-sprite": { menuItemId: "can", subId: "can-sprite" },
  "fam-blu": { menuItemId: "can", subId: "can-blu" },
  "fam-blu-melon-apple": { menuItemId: "can", subId: "can-melon-apple" },
  "fam-grapes": { menuItemId: "bottle", subId: "bottle-grapes" },
  "fam-apples": { menuItemId: "bottle", subId: "bottle-apples" },
  "fam-flavored-water-apple": { menuItemId: "flavored-water", subId: "flavored-water-apple" },
  "fam-flavored-water-grape": { menuItemId: "flavored-water", subId: "flavored-water-grape" },
  "fam-goldstar": { menuItemId: "beer-regular", subId: "beer-goldstar" },
  "fam-heineken": { menuItemId: "beer-regular", subId: "beer-heineken" },
  "fam-corona": { menuItemId: "beer-regular", subId: "beer-corona" },
  "fam-carlsberg": { menuItemId: "beer-regular", subId: "beer-carlsberg" },
  "fam-laffe": { menuItemId: "beer-premium", subId: "beer-laffe" },
  "fam-unfiltered": { menuItemId: "beer-premium", subId: "beer-unfiltered" },
  "fam-guinness": { menuItemId: "beer-premium", subId: "beer-guinness" },
};

/**
 * Turns the family-deal drink choices into standalone cart lines (same drink =
 * one line with a quantity). Any drink without a standalone match stays on the
 * deal as before (`rest`).
 */
export function familyDealDrinkLines(drinks: DealDrinkChoice[], stamp = Date.now()): { lines: CartItem[]; rest: DealDrinkChoice[] } {
  const lines: CartItem[] = [];
  const rest: DealDrinkChoice[] = [];
  for (const d of drinks) {
    const map = FAMILY_DRINK_TO_STANDALONE[d.id];
    const item = map && menuItems.find((m) => m.id === map.menuItemId);
    const sub = map && drinkSubOptions[map.menuItemId]?.find((s) => s.id === map.subId);
    if (!map || !item || !sub) {
      rest.push(d);
      continue;
    }
    const name = `${item.name} - ${sub.name}`;
    const existing = lines.find((l) => l.name === name);
    if (existing) existing.quantity += 1;
    else lines.push({ id: `${item.id}-${sub.name}-fam-${stamp}`, menuItemId: item.id, name, price: item.price, quantity: 1, toppings: [], removals: [], withMeal: false });
  }
  return { lines, rest };
}

/** Old family-deal cart lines kept their drinks on the deal; re-add them as full-price drink lines. */
export const splitFamilyDealDrinks = (items: CartItem[]): CartItem[] =>
  items.flatMap((it) => {
    if (it.menuItemId !== "family-deal" || !it.dealDrinks?.length) return [it];
    const choices = it.dealDrinks.map((d) => {
      const raw = d as Partial<DealDrinkChoice> & { optionId?: string };
      return { id: raw.id ?? raw.optionId ?? "", name: raw.name ?? "", extraCost: raw.extraCost ?? 0 };
    });
    const { lines, rest } = familyDealDrinkLines(choices);
    const perDeal = lines.map((l) => ({ ...l, quantity: l.quantity * it.quantity }));
    const base = menuItems.find((m) => m.id === "family-deal")?.price ?? it.price;
    const restCost = rest.reduce((sum, d) => sum + (d.extraCost || 0), 0);
    return [...perDeal, { ...it, price: base + restCost, dealDrinks: rest.length ? rest : undefined }];
  });
