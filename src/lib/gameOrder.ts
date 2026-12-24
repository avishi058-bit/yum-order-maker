import type { LocalHistoryItem, LocalHistoryOrder } from "@/lib/localOrderHistory";
import { MENU_ITEMS_PRICING } from "../../supabase/functions/_shared/menu-pricing";

/** What can run and fight in the waiting games (public/games-app). */
export type GameKind = "burger" | "fries" | "cola" | "drink" | "rings";

export interface GameOrder {
  /** How many burgers were ordered. 0 when the order has none. */
  burgers: number;
  kinds: GameKind[];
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
  return result.kinds.length ? result : null;
}
