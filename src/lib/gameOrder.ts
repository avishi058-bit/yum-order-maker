import type { LocalHistoryItem, LocalHistoryOrder } from "@/lib/localOrderHistory";
import { ingredients, menuItems, smashBurgerIds } from "@/data/menu";
import { MENU_ITEMS_PRICING } from "../../supabase/functions/_shared/menu-pricing";

/** What can run and fight in the waiting games (public/games-app). */
export type GameKind = "burger" | "fries" | "cola" | "drink" | "rings";

export interface GameOrder {
  /** How many burgers were ordered. 0 when the order has none. */
  burgers: number;
  kinds: GameKind[];
  recipes?: GameRecipe[];
}

/** Older orders on this device are history, not something being waited for. */
const FRESH_MS = 3 * 60 * 60 * 1000;

const category = (id: string | null) => MENU_ITEMS_PRICING.find((m) => m.id === id)?.category;

const sideKind = (id: string): GameKind =>
  /onion|tempura/.test(id) ? "rings" : "fries";

const drinkKind = (id: string): GameKind => (/cola|zero$/.test(id) && !/sprite/.test(id) ? "cola" : "drink");

export function gameOrderFromItems(items: LocalHistoryItem[]): GameOrder {
  let burgers = 0;
  const kinds = new Set<GameKind>();
  for (const it of items) {
    const cat = category(it.item_id);
    const qty = Math.max(1, Number(it.quantity) || 1);
    if (cat === "burger" || cat === "meal") burgers += qty;
    if (cat === "deal") {
      burgers += (Array.isArray(it.deal_burgers) ? it.deal_burgers.length : 0) * qty;
      kinds.add("fries").add("drink");
    }
    if (it.item_id === "friends-mix") kinds.add("fries").add("rings");
    else if (cat === "side" && /fries|onion/.test(it.item_id ?? "")) kinds.add(sideKind(it.item_id!));
    if (cat === "drink") kinds.add("drink");
    if (it.with_meal || cat === "meal") {
      kinds.add(it.meal_side ? sideKind(it.meal_side) : "fries");
      kinds.add(it.meal_drink ? drinkKind(it.meal_drink) : "drink");
    }
  }
  if (burgers) kinds.add("burger");
  const order: GameKind[] = ["burger", "fries", "cola", "drink", "rings"];
  return { burgers, kinds: order.filter((k) => kinds.has(k)) };
}

/** The order the customer is waiting for right now, or null when there is none. */
export function currentGameOrder(
  orders: LocalHistoryOrder[],
  trackedOrderNumber: number | null | undefined,
  now = Date.now(),
): GameOrder | null {
  if (!trackedOrderNumber) return null;
  const row = orders.find((o) => o.order_number === trackedOrderNumber);
  if (!row || now - new Date(row.created_at).getTime() > FRESH_MS) return null;
  const result = gameOrderFromItems(row.items);
  return result.kinds.length ? { ...result, recipes: recipesFromItems(row.items) } : null;
}

/** One burger as the "catch the order" game shows it: what is in it, bottom to top. */
export interface GameRecipe {
  name: string;
  parts: string[];
}

/** Everything that is not one of the five regular vegetables and sauces (see the menu descriptions). */
const EXTRAS: Record<string, string[]> = {
  "smash-moshavnikim": ["patty", "patty"],
  avishai: ["patty", "roastbeef", "egg"],
  "crispy-chicken": ["chicken"],
  double: ["patty", "patty"],
  "crazy-smash": ["patty", "patty", "pepperjam", "maple"],
  "smash-double-cheese": ["patty", "cheddar", "patty", "cheddar"],
  "special-hadegel": ["patty", "rings", "jam", "garlic"],
  "haf-mifsha": ["veggie"],
};

const TOPPING_PARTS: Record<string, string[]> = {
  "onion-jam": ["jam"], "garlic-confit": ["garlic"], roastbeef: ["roastbeef"], egg: ["egg"], "vegan-cheddar": ["cheddar"],
  "hot-pepper-jam": ["pepperjam"], "fried-onion": ["fried"], "crispy-onion-chips": ["fried"], "peanut-butter": ["peanut"], maple: ["maple"],
  "extra-patty": ["patty"], "extra-vegan-patty": ["veggie"], "extra-smash-patty": ["patty", "patty"], "onion-rings-topping": ["rings"],
  "lotus-spread": ["lotus"], "pickled-jalapeno": ["jalapeno"], "pickled-jalapeno-side": ["jalapeno"],
};

function recipe(menuId: string, removals: string[] = [], toppings: string[] = []): GameRecipe {
  const item = menuItems.find((m) => m.id === menuId);
  const id = item?.baseBurgerId ?? menuId;
  const smash = smashBurgerIds.includes(id);
  const fresh = ingredients.filter((i) => {
    if (removals.includes("dry") || removals.includes(i.removalId)) return false;
    if (i.addId && removals.includes(i.addId)) return true;
    if (id === "crispy-chicken" && i.id === "tomato") return false; // not in this dish
    return smash ? i.defaultSmash : i.defaultRegular;
  });
  return {
    name: menuItems.find((m) => m.id === id)?.name ?? item?.name ?? "",
    parts: [...(EXTRAS[id] ?? ["patty"]), ...toppings.flatMap((t) => TOPPING_PARTS[t] ?? []), ...fresh.map((i) => i.id)],
  };
}

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

/** The burgers of an order, one recipe each, with the customer's own changes. */
export function recipesFromItems(items: LocalHistoryItem[]): GameRecipe[] {
  const out: GameRecipe[] = [];
  for (const it of items) {
    const cat = category(it.item_id);
    const qty = Math.min(12, Math.max(1, Number(it.quantity) || 1));
    for (let i = 0; i < qty; i++) {
      if (cat === "burger" || cat === "meal") out.push(recipe(it.item_id!, strings(it.removals), strings(it.toppings)));
      if (cat === "deal" && Array.isArray(it.deal_burgers)) {
        for (const b of it.deal_burgers) out.push(recipe("classic", strings(b?.removals), strings(b?.toppings)));
      }
    }
  }
  return out.slice(0, 12);
}

/** For whoever plays without an order: a few dishes straight from the menu. */
export const menuRecipes = (): GameRecipe[] =>
  ["classic", "smash-moshavnikim", "crispy-chicken", "smash-double-cheese", "avishai", "special-hadegel"].map((id) => recipe(id));
