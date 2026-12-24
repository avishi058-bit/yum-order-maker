// Kitchen receipt builder + chef-summary calculator.
// 80mm thermal printers (printable area ~72mm). Black & white only.
import QRCode from "qrcode";
import { GOOGLE_REVIEW_URL, REVIEW_QR_TITLE, REVIEW_QR_SUBTITLE } from "@/config/review";
import { menuItems } from "@/data/menu";
import { getUnavailableIngredientIds } from "@/lib/ingredientAvailability";
import { stripsText } from "@/lib/stripsMeat";

// Hebrew names of the bun veggies, keyed by the ingredient id used in
// menu_availability. Out-of-stock ingredients are never printed as part of
// the bun (a sold-out ingredient simply is not on the burger).
const VEG_ID_TO_HE: Record<string, string> = {
  lettuce: "חסה",
  tomato: "עגבנייה",
  onion: "בצל",
  pickles: "חמוצים",
  aioli: "איולי",
};
export const unavailableVeggieHebrew = (): Set<string> => {
  const out = new Set<string>();
  for (const id of getUnavailableIngredientIds()) {
    const he = VEG_ID_TO_HE[id];
    if (he) out.add(he);
  }
  return out;
};

// Burger/meal item names - used to decide whether to print "ללא שינויים" when
// the item has no removals, no additions and no toppings.
const BURGER_ITEM_NAMES: Set<string> = (() => {
  const s = new Set<string>();
  for (const m of menuItems) {
    if (m.category === "burger" || m.category === "meal") s.add(m.name);
  }
  return s;
})();
export const isBurgerItemName = (name: string | undefined | null): boolean =>
  !!name && BURGER_ITEM_NAMES.has(String(name).split(" · ")[0].trim());
//
// CHEF SUMMARY RULES:
//   Patties (split by type):
//     - "חף מפשע" / "haf-mifsha"  → vegan patty
//     - "כפולה" / "ארוחת כפולה"   → +2 regular
//     - "סמאש" / "קרייזי"         → smash
//     - any other meat burger     → +1 regular
//   Topping "אקסטרה קציצה" → +1 regular patty (per the burger's category;
//     for חף מפשע we still treat it as regular meat - that's a customer
//     decision, no auto-promotion to vegan).
//   Egg ("ביצת עין"): +1 per topping; "אבישי" includes one
//   Roastbeef: +1 per topping; "אבישי" includes one
//   Buns: +1 per main item (kept regular by default, GF swap if requested).
//
// FRIED ITEMS (split by source - never merge):
//   - Standalone sides → counted by quantity
//   - Meal side       → the chosen side (default fries if missing)
//   - Friends-mix     → single un-split line
//   - Special-Hadegel → auto +2 of tempuraOnionSide for every burger ordered
//                       (the recipe ships with 2 tempura rings on top, but the
//                        chef preps them as a side portion - listed separately).
//   - Topping "שלושה רינג בצל בטמפורה" (לשעבר "שלוש טבעות בצל ביתיות") → tempuraOnionTopping (separate counter)
//
// SAUCES: read from a synthetic "רטבים" order_item line.
//   item_name === "רטבים", toppings carry "name × qty" labels we parse back.
//
// NOT in summary (already prepped):
//   onion jam, lettuce, tomato, pickles, fried onion, sauces*, garlic confit,
//   peanut butter, vegan cheddar, hot pepper jam, maple.
//   (* sauces ARE shown in their own block, just not aggregated as ingredients)

export interface ReceiptOrderItem {
  id: string;
  item_name: string;
  price: number;
  quantity: number;
  toppings: string[] | null;
  removals: string[] | null;
  with_meal: boolean | null;
  meal_side: string | null;
  meal_drink: string | null;
  deal_burgers: any;
  deal_drinks: any;
}

export interface ReceiptOrder {
  order_number: number;
  /** Position in today's preparation queue - assigned when the order is marked paid. */
  queue_number?: number | null;
  /** Daily sequential number assigned at order creation - printed on the bon. */
  bon_queue_number?: number | null;
  customer_name: string;
  customer_phone: string;
  notes: string | null;
  total: number;
  created_at: string;
  payment_method: string | null;
  order_source: string;
  dine_in?: boolean | null;
  /** Planned pickup time of a pre-order (הזמנה מראש); null for a regular order. */
  scheduled_for?: string | null;
  order_items: ReceiptOrderItem[];
}

export interface ChefSummary {
  // Patties - split by type
  regularPatties: number;
  smashPatties: number;
  smashDoubleCheesePatties: number; // מתוך הסמאש - כמה מהם סמאש דאבל צ׳יז
  veganPatties: number;
  chickenFillets: number; // קריספי צ׳יקן - חזה עוף בציפוי
  // Built-in extras
  eggs: number;
  roastbeef: number;
  cheddarSlices: number;   // פרוסות צ׳דר טבעוני שנוספו כתוספת (סה"כ)
  /** פירוט הצ׳דר לפי סוג הקציצה שעליה הוא נוסף - "קציצה רגילה" / "סמאש" / "קציצה טבעונית" / "קריספי צ׳יקן" */
  cheddarByPatty: Map<string, number>;
  // Buns
  regularBuns: number;
  glutenFreeBuns: number;
  // Fried sides (sources kept separate)
  fries: number;
  sweetPotatoFries: number;
  onionRings: number;          //טבעות בצל (מנה בצד)
  tempuraOnionSide: number;    //טבעות בצל בטמפורה (מנה בצד / שדרוג ציפס לטבעות בצל בארוחה עסקית)
  tempuraOnionTopping: number; //טבעות בצל בטמפורה ביחידות (טופינג שלוש טבעות + 2 טבעות מתוך ספיישל הדגל)
  friendsMix: number;
  // Arayes - total quarters to prepare (3 per ספיישל עראיס, 4 per ספיישל 4 רבעים, +1 per topping "רבע עראיס נוסף")
  arayesQuarters: number;
  // Sauces - aggregated by name
  sauces: Map<string, number>;
}


// ---------- helpers ----------

const isSmashName = (name: string): boolean => /סמאש|קרייזי/.test(name);

// סמאש דאבל צ׳יז - תת-סוג של סמאש, נספר בנפרד בכמויות לטבח
const isSmashDoubleCheeseName = (name: string): boolean =>
  isSmashName(name) && /דאבל\s*צ[׳'’]?\s*יז|double[-\s]?cheese/i.test(name);

const isDoubleName = (name: string): boolean => /כפולה/.test(name);

const isVeganBurgerName = (name: string): boolean =>
  /חף\s*מפשע|haf[-\s]?mifsha/i.test(name);

// קריספי צ׳יקן - חזה עוף, לא קציצת בקר ואין לו מידת עשייה
const isCrispyChickenName = (name: string): boolean =>
  /קריספי\s*צ׳?\'?יקן|crispy[-\s]?chicken/i.test(name);

// "Avishai" burger ships with egg + roastbeef built-in.
const isAvishai = (name: string): boolean => /אבישי|שחוט לי פרה/.test(name);

const isFriendsMix = (name: string): boolean => /מיקס\s*חברים/.test(name);

/** תווית סוג הקציצה של מנה - משמשת לפירוט הצ׳דר בסיכום לטבח. */
const pattyLabelForName = (name: string): string => {
  const n = String(name || "");
  if (isCrispyChickenName(n)) return "קריספי צ׳יקן";
  if (isVeganBurgerName(n)) return "קציצה טבעונית";
  if (isSmashName(n)) return "סמאש";
  if (isDoubleName(n)) return "קציצה כפולה";
  return "קציצה רגילה";
};

const isSpecialHadegel = (name: string): boolean => /ספיישל\s*הדגל/.test(name);

// Drinks/non-burger items that don't add patty/bun.
/** The register (/pos) writes lines like "ארוחת כפולה · וופל צ׳יפס, קולה · MW".
 *  Only the dish part decides what the line is; the side and drink come from
 *  meal_side / meal_drink. Without this, such a meal counted as a side (no
 *  patty) and its drink twice. */
export const baseItemName = (name: string | null | undefined): string =>
  String(name || "").split(" · ")[0].trim();

// Drinks and non-food lines: never counted as a burger (patty, bun, dish number).
// Fuze tea, soda, Shapira beer and the terminal test line used to fall through
// and were counted as a regular burger.
const isDrinkOrMisc = (name: string): boolean =>
  /פחית|בקבוק|בירה|ויינשטפאן|קולה|זירו|פאנטה|ספרייט|בלו|גולדסטאר|הייניקן|קורונה|קאלסברג|קלסטברג|לאפ|לאף|גינס|אנפילטר|הוגרדן|מים|מוחיטו|אבטיח|פיוז|סודה|שפירא|מכבי|סטלה|פאולנר|בדיקת\s*מסוף/.test(name);

/** Dishes that get a running number on the bon (mains). Fries/sides, drinks
 *  and the synthetic sauces line are never numbered. */
export const isNumberableDish = (name: string | undefined | null): boolean => {
  const n = baseItemName(name);
  if (!n || n === "רטבים") return false;
  if (/צ['׳]?יפס|טבעות|טמפורה|מיקס\s*חברים/.test(n)) return false;
  if (isDrinkOrMisc(n)) return false;
  return true;
};


const printableToppings = (toppings: string[] | null | undefined): string[] =>
  (toppings || []).filter((t) => String(t || "").trim() !== "כל הירקות + איולי");

const isPattyTopping = (t: string): boolean => /קציצ/.test(String(t || ""));

// שם התוספת בצד הלקוח הוא "+ זוג קציצות סמאש (220)" - במטבח ובבון נשאר השם הישן.
const kitchenToppingName = (s: string): string =>
  stripsText(String(s || "").replace(/\+?\s*זוג קציצות סמאש(?:\s*\(2[02]0\))?/g, "קציצת סמאש"));

/** The order-level sauces line ("רטבים"): pickled jalapeño here is a side
 *  sauce, so the ticket says "בצד" - the kitchen must not mix it up with
 *  jalapeño inside the dish (a topping on the burger). */
export const sideSauceLabels = (labels: string[] | null | undefined): string[] =>
  (labels || []).map((l) => {
    const s = String(l || "");
    if (!/חלפי?ניו|חלפניו/.test(s) || /בצד/.test(s)) return s;
    return s.replace(/^([^×]*?)(\s*×\s*\d+)?$/, (_m, name: string, qty?: string) => `${name.trim()} - בצד${qty ?? ""}`);
  });

const formatToppingsHtml = (toppings: string[]): string => {
  const tops = printableToppings(toppings);
  if (tops.length === 0) return "";
  return tops
    .map((t) => {
      const name = kitchenToppingName(String(t || "").trim());
      const line = `+ ${name}`;
      return isPattyTopping(name)
        ? `<div class="sub patty-topping">${escapeHtml(line)}</div>`
        : `<div class="sub" style="font-weight:900;">${escapeHtml(line)}</div>`;
    })
    .join("");
};

// Detect fried-side items by name. Order matters.
type FriedKind = "friendsMix" | "tempuraOnionSide" | "sweetPotatoFries" | "onionRings" | "fries" | null;
const detectFried = (name: string): FriedKind => {
  if (!name) return null;
  if (isFriendsMix(name)) return "friendsMix";
  // "טבעות בצל בטמפורה" / "טמפורה"
  if (/טבעות.*טמפורה|טמפורה/.test(name)) return "tempuraOnionSide";
  if (/וופל/.test(name)) return "sweetPotatoFries";
  if (/טבעות\s*בצל/.test(name)) return "onionRings";
  if (/צ['׳]?יפס/.test(name)) return "fries";
  return null;
};

// ---------- owner-name (per-item label) ----------
//
// CheckoutForm encodes the optional "של מי המנה?" label as a sentinel entry
// at the FRONT of the item's removals array: "__OWNER__:<name>". We strip it
// out here so the receipt can show it as a header line instead of a removal,
// and so chef-summary logic doesn't accidentally count it as an ingredient
// removal.
const OWNER_PREFIX = "__OWNER__:";
const DONENESS_PREFIX = "doneness-";
const DONENESS_LABELS: Record<string, string> = {
  "doneness-m": "M - מדיום",
  "doneness-mw": "MW - מדיום וואל",
  "doneness-wd": "WD - וואל דאן",
};
const FAVORITE_MARKER = "__FAVORITE__";
// Crispy chicken never comes with tomato, so "ללא עגבנייה" is noise on the bon.
const isChickenName = (name?: string | null) => !!name && name.includes("קריספי");
export const extractOwnerName = (
  removals: string[] | null | undefined,
  itemName?: string | null,
): { ownerName: string | null; doneness: string | null; cleanedRemovals: string[] } => {
  if (!removals || removals.length === 0) return { ownerName: null, doneness: null, cleanedRemovals: [] };
  let ownerName: string | null = null;
  let doneness: string | null = null;
  const cleaned: string[] = [];
  for (const r of removals) {
    if (typeof r === "string" && r === FAVORITE_MARKER) {
      // Intentionally NOT shown on the printed kitchen receipt/bon - only on the kitchen display.
      continue;
    } else if (typeof r === "string" && r.startsWith(OWNER_PREFIX)) {
      ownerName = r.slice(OWNER_PREFIX.length).trim() || null;
    } else if (typeof r === "string" && r.startsWith(DONENESS_PREFIX)) {
      doneness = DONENESS_LABELS[r] || r;
    } else if (isChickenName(itemName) && typeof r === "string" && r.includes("עגבני")) {
      // Crispy chicken has no tomato by default - skip tomato removals.
      continue;
    } else {
      cleaned.push(r);
    }
  }
  return { ownerName, doneness, cleanedRemovals: cleaned };
};

// ---------- veggie-shortcut applied to Hebrew removal strings ----------
//
// Removals are stored as Hebrew labels ("ללא חסה", "ללא איולי", ...) - not
// English IDs - so the ID-based logic in ingredientShortcuts.ts can't match
// them. This helper applies the same product rules directly on the Hebrew:
//   • 4 veggies + aioli removed   → "יבש"
//   • 4 veggies, aioli kept       → "רק איולי"
//   • 2-3 veggies removed         → "X, Y בלבד" (list remaining veggies)
//   • 0-1 veggie removed          → no shortcut; show "ללא X" normally
// Returns the shortcut label (or null) and the list of removals that should
// still be shown verbatim after the shortcut.
const VEGGIE_HE_ORDER = ["חסה", "עגבנייה", "בצל", "חמוצים"] as const;
const VEGGIE_HE_SET = new Set<string>(VEGGIE_HE_ORDER);
const isAioliRemoval = (s: string) => /ללא\s*א?איולי/.test(s);
const isVeggieRemoval = (s: string): string | null => {
  const m = s.match(/^ללא\s+(.+)$/);
  if (!m) return null;
  const name = m[1].trim();
  return VEGGIE_HE_SET.has(name) ? name : null;
};
// Detects smash-burger additions ("להוסיף בצל" → onion, "להוסיף עגבנייה" → tomato).
const isVeggieAddition = (s: string): string | null => {
  const m = s.match(/^להוסיף\s+(.+)$/);
  if (!m) return null;
  const name = m[1].trim();
  // Map back to the canonical Hebrew veggie name used in VEGGIE_HE_ORDER.
  if (name === "בצל") return "בצל";
  if (name === "עגבנייה") return "עגבנייה";
  return null;
};
export const applyVeggieShortcut = (
  cleanedRemovals: string[],
  itemName?: string,
): { label: string | null; rest: string[] } => {
  const removedVeggies = new Set<string>();
  const addedVeggies = new Set<string>();
  let aioliRemoved = false;
  const other: string[] = [];
  for (const r of cleanedRemovals) {
    const v = isVeggieRemoval(r);
    if (v) { removedVeggies.add(v); continue; }
    if (isAioliRemoval(r)) { aioliRemoved = true; continue; }
    const a = isVeggieAddition(r);
    if (a) { addedVeggies.add(a); continue; }
    other.push(r);
  }
  // Crispy chicken has no tomato at all - it must never appear as "remaining".
  const isChickenItem = isChickenName(itemName);
  if (isChickenItem) removedVeggies.delete("עגבנייה");
  // Out-of-stock ingredients aren't on the bun at all - never list them as
  // "remaining" and never print "ללא X" for them.
  const soldOut = unavailableVeggieHebrew();
  for (const n of soldOut) removedVeggies.delete(n);
  if (soldOut.has("איולי")) aioliRemoved = false;
  const VEGGIES = (isChickenItem
    ? VEGGIE_HE_ORDER.filter((n) => n !== "עגבנייה")
    : [...VEGGIE_HE_ORDER]
  ).filter((n) => !soldOut.has(n));
  const vegCount = removedVeggies.size;
  const isSmash = !!itemName && /סמאש|קרייזי/.test(itemName);

  // ----- Smash burger with mixed add+remove → render final veg state -----
  // Smash defaults = חסה, חמוצים, איולי. Adds available = בצל, עגבנייה.
  // When the customer both adds and removes, listing deltas is confusing -
  // show the chef the final bun composition directly (e.g. "חסה בצל איולי").
  if (isSmash && addedVeggies.size > 0 && (removedVeggies.size > 0 || aioliRemoved)) {
    const SMASH_DEFAULTS = new Set<string>(["חסה", "חמוצים"]);
    const finalVeg: string[] = [];
    for (const v of VEGGIE_HE_ORDER) {
      const inDefault = SMASH_DEFAULTS.has(v);
      const wasAdded = addedVeggies.has(v);
      const wasRemoved = removedVeggies.has(v);
      if ((inDefault && !wasRemoved) || (!inDefault && wasAdded)) finalVeg.push(v);
    }
    if (!aioliRemoved && !soldOut.has("איולי")) finalVeg.push("איולי");
    const finalVegStock = finalVeg.filter((n) => !soldOut.has(n));
    return {
      label:
        finalVegStock.length === 0
          ? "יבש"
          : finalVegStock.length === 1
          ? `רק ${finalVegStock[0]}`
          : finalVegStock.join(" "),
      rest: other,
    };
  }

  // ----- Addition shortcut (smash burgers default to no onion/tomato) -----
  // Adding both onion + tomato (with no veggie or aioli removals) means the
  // smash now has all 4 veggies + aioli - render as "כל הירקות + איולי".
  if (
    addedVeggies.has("בצל") &&
    addedVeggies.has("עגבנייה") &&
    vegCount === 0 &&
    !aioliRemoved
  ) {
    return { label: "כל הירקות + איולי", rest: other };
  }

  // ----- Removal shortcuts -----
  // Rule: if only ONE removal total (one veggie OR aioli) → keep "ללא X" verbatim.
  // If TWO or more removals → list what stays instead of multiple "ללא" lines.
  const totalRemovals = vegCount + (aioliRemoved ? 1 : 0);

  if (totalRemovals >= 2) {
    const remainingVeg = VEGGIES.filter((n) => !removedVeggies.has(n));
    const remaining: string[] = [...remainingVeg];
    if (!aioliRemoved && !soldOut.has("איולי")) remaining.push("איולי");
    const rest: string[] = [];
    for (const v of addedVeggies) rest.push(`להוסיף ${v}`);
    rest.push(...other);
    let label: string;
    if (remaining.length === 0) label = "יבש";
    else if (remaining.length === 1) label = `רק ${remaining[0]}`;
    else label = remaining.join(" ");
    return { label, rest };
  }

  // 0-1 removals total - no shortcut; keep verbatim "ללא X" rendering.
  return { label: null, rest: cleanedRemovals };
};



// ---------- drink categorisation (for drink-summary block) ----------
//
// Maps a chosen drink (by name OR by id) to a chef-friendly label.
// Used only on takeaway orders to print a "סיכום שתייה" block at the bottom
// of the receipt - both standalone drinks and meal/deal drinks are aggregated.
const normaliseDrinkLabel = (raw: string): string | null => {
  const s = (raw || "").trim();
  if (!s) return null;
  // Specific names before general ones: "ספרייט זירו" used to be counted as "זירו".
  if (/ספרייט\s*זירו/.test(s)) return "ספרייט זירו";
  if (/ספרייט/.test(s)) return "ספרייט";
  if (/פאנטה\s*ענבים/.test(s)) return "פאנטה ענבים";
  if (/פאנטה\s*אקזוטי/.test(s)) return "פאנטה אקזוטי";
  if (/פאנטה\s*פירות\s*יער/.test(s)) return "פאנטה פירות יער";
  if (/פאנטה/.test(s)) return "פאנטה";
  if (/קולה\s*זירו|זירו/.test(s)) return "זירו";
  if (/קולה/.test(s)) return "קולה";
  if (/בלו\s*מוחיטו/.test(s)) return "בלו מוחיטו";
  if (/בלו\s*דיי/.test(s)) return "בלו דיי";
  if (/בלו\s*אבטיח/.test(s)) return "בלו אבטיח";
  if (/בלו\s*מלון/.test(s)) return "בלו מלון תפוח";
  if (/בלו/.test(s)) return "בלו";
  if (/פיוז/.test(s)) return "פיוז טי";
  if (/סודה/.test(s)) return "סודה";
  if (/שפירא/.test(s)) return "שפירא";
  if (/מכבי/.test(s)) return "מכבי";
  if (/סטלה/.test(s)) return "סטלה";
  if (/פאולנר/.test(s)) return "פאולנר";
  if (/מים\s*בטעמ(?:ים|)\s*-?\s*תפוח|מים\s*בטעם\s*תפוח/.test(s)) return "מים בטעם תפוח";
  if (/מים\s*בטעמ(?:ים|)\s*-?\s*ענבים|מים\s*בטעם\s*ענבים/.test(s)) return "מים בטעם ענבים";
  if (/גולדסטאר\s*אנפילטר/.test(s)) return "גולדסטאר אנפילטר";
  if (/גולדסטאר/.test(s)) return "גולדסטאר";
  if (/הייניקן/.test(s)) return "הייניקן";
  if (/קורונה/.test(s)) return "קורונה";
  if (/קאלסברג|קלסטברג/.test(s)) return "קאלסברג";
  if (/לאפ|לאף/.test(s)) return "לאפ בראון";
  if (/גינס/.test(s)) return "גינס";
  if (/ויינשטפאן/.test(s)) return "ויינשטפאן";
  if (/הוגרדן/.test(s)) return "הוגרדן";
  if (/מוחיטו/.test(s)) return "מוחיטו";
  if (/אבטיח/.test(s)) return "מים אבטיח";
  if (/מים\s*בטעם\s*תפוח/.test(s)) return "מים בטעם תפוח";
  if (/מים\s*בטעם\s*ענבים/.test(s)) return "מים בטעם ענבים";
  if (/מים\s*בטעמים/.test(s)) return "מים בטעמים";
  if (/ענבים/.test(s)) return "ענבים";
  if (/תפוזים/.test(s)) return "תפוזים";
  if (/תפוחים/.test(s)) return "תפוחים";
  if (/מים/.test(s)) return "מים";
  // Unrecognised - return raw (keeps it visible to chef rather than dropping)
  return s;
};

export interface DrinkSummary {
  drinks: Map<string, number>;
}

export function computeDrinkSummary(items: ReceiptOrderItem[]): DrinkSummary {
  const drinks = new Map<string, number>();
  const add = (label: string | null, qty: number) => {
    if (!label) return;
    drinks.set(label, (drinks.get(label) || 0) + qty);
  };

  for (const it of items) {
    if (it.item_name === "רטבים") continue; // synthetic line, not a drink
    if (/בדיקת\s*מסוף/.test(it.item_name)) continue; // terminal test, not a drink
    const qty = it.quantity || 1;

    // Standalone drinks (e.g. "פחית - קולה") - name itself is a drink
    const base = baseItemName(it.item_name);
    if (isDrinkOrMisc(base)) {
      add(normaliseDrinkLabel(base), qty);
    }

    // Meal drinks
    if (it.meal_drink) add(normaliseDrinkLabel(it.meal_drink), qty);

    // Deal drinks (each drink object has its own quantity built into the array)
    if (Array.isArray(it.deal_drinks)) {
      for (const d of it.deal_drinks) {
        const dn = String(d?.name || "");
        if (dn) add(normaliseDrinkLabel(dn), qty);
      }
    }
  }
  return { drinks };
}

// Counts how many entries in `arr` match ANY of the needles (each entry once).
const includesAny = (arr: string[] | null | undefined, needles: string[]): number => {
  if (!arr || arr.length === 0) return 0;
  let n = 0;
  for (const t of arr) {
    if (needles.some((needle) => t.includes(needle))) n++;
  }
  return n;
};

// Parse "name × qty" strings (the synthetic sauces line stores them this way).
const parseSauceLabel = (label: string): { name: string; qty: number } => {
  const m = label.match(/^(.+?)\s*[×x]\s*(\d+)\s*$/);
  if (m) return { name: m[1].trim(), qty: parseInt(m[2], 10) || 1 };
  return { name: label.trim(), qty: 1 };
};

// ---------- doneness summary ----------
//
// Aggregates doneness selections (M / MW / WD) across orders, EXCLUDING smash
// patties and the vegan "חף מפשע" patty - those don't have doneness.
// Reads doneness from the removals array (encoded as "doneness-m" etc.) on
// each main item AND on each entry of deal_burgers (family/friends deals).
const DONENESS_SHORT: Record<string, string> = {
  "doneness-m": "M",
  "doneness-mw": "MW",
  "doneness-wd": "WD",
};

// Returns the doneness short-key for a burger. If none was selected/saved, falls
// back to "MW" (medium-well) - that's the system-wide default for any burger
// that supports doneness, so the chef summary should reflect it even when the
// order item lacks an explicit doneness-* entry in removals.
const extractDonenessKey = (removals: string[] | null | undefined): string | null => {
  if (removals) {
    for (const r of removals) {
      if (typeof r === "string" && r.startsWith(DONENESS_PREFIX)) {
        return DONENESS_SHORT[r] || "MW";
      }
    }
  }
  return "MW";
};

export function computeDonenessSummary(items: ReceiptOrderItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  const add = (key: string | null, qty: number) => {
    if (!key || qty <= 0) return;
    counts.set(key, (counts.get(key) || 0) + qty);
  };

  for (const it of items) {
    const qty = it.quantity || 1;
    const name = baseItemName(it.item_name);

    if (name === "רטבים") continue;

    // Deals: each deal_burgers entry can carry its own doneness in removals
    if (Array.isArray(it.deal_burgers) && it.deal_burgers.length > 0) {
      for (const b of it.deal_burgers) {
        const bn = String(b?.name || "");
        if (isSmashName(bn) || isVeganBurgerName(bn) || isCrispyChickenName(bn)) continue;
        // "כפולה" within a deal counts as 2 patties for doneness
        const multiplier = isDoubleName(bn) ? 2 : 1;
        add(extractDonenessKey(b?.removals), qty * multiplier);
      }
      continue;
    }

    // Skip non-burgers, smash, vegan
    if (isDrinkOrMisc(name)) continue;
    if (detectFried(name)) continue;
    if (isSmashName(name) || isVeganBurgerName(name) || isCrispyChickenName(name)) continue;

    // "כפולה" = 2 patties → 2× the doneness count
    const multiplier = isDoubleName(name) ? 2 : 1;
    // Extra patty topping also adds another patty of the same doneness.
    // The vegan variant ("תוספת קציצה צמחונית") has no doneness - exclude it.
    const extraVeganPattiesForDoneness = includesAny(it.toppings, ["תוספת קציצה צמחונית", "קציצה צמחונית"]);
    const extraPatties = includesAny(it.toppings, ["אקסטרה קציצה (220", "תוספת קציצה"]) - extraVeganPattiesForDoneness;
    add(extractDonenessKey(it.removals), qty * (multiplier + extraPatties));
  }

  return counts;
}

// Render doneness map as ordered list of "<n> <LABEL>" rows (MW, M, WD order - MW first as it's the default/most common)
const DONENESS_ORDER = ["MW", "M", "WD"];
const DONENESS_FULL_LABELS: Record<string, string> = {
  M: "מדיום",
  MW: "מדיום וואל",
  WD: "וואל דאן",
};
export const formatDonenessRows = (counts: Map<string, number>): Array<{ label: string; n: number }> => {
  const rows: Array<{ label: string; n: number }> = [];
  for (const key of DONENESS_ORDER) {
    const n = counts.get(key) || 0;
    if (n > 0) rows.push({ label: DONENESS_FULL_LABELS[key] || key, n });
  }
  return rows;
};

// ---------- chef summary ----------

export function computeChefSummary(items: ReceiptOrderItem[]): ChefSummary {
  let regularPatties = 0;
  let smashPatties = 0;
  let smashDoubleCheesePatties = 0;
  let veganPatties = 0;
  let chickenFillets = 0;
  let eggs = 0;
  let roastbeef = 0;
  let cheddarSlices = 0;
  const cheddarByPatty = new Map<string, number>();
  const addCheddar = (label: string, n: number) => {
    if (n <= 0) return;
    cheddarSlices += n;
    cheddarByPatty.set(label, (cheddarByPatty.get(label) || 0) + n);
  };
  let regularBuns = 0;
  let glutenFreeBuns = 0;
  let fries = 0;
  let sweetPotatoFries = 0;
  let onionRings = 0;
  let tempuraOnionSide = 0;
  let tempuraOnionTopping = 0;
  let friendsMix = 0;
  let arayesQuarters = 0;
  const sauces = new Map<string, number>();


  const addFried = (kind: FriedKind, qty: number) => {
    if (!kind) return;
    if (kind === "friendsMix") friendsMix += qty;
    else if (kind === "tempuraOnionSide") tempuraOnionSide += qty;
    else if (kind === "sweetPotatoFries") sweetPotatoFries += qty;
    else if (kind === "onionRings") onionRings += qty;
    else if (kind === "fries") fries += qty;
  };

  for (const it of items) {
    const qty = it.quantity || 1;
    const name = baseItemName(it.item_name);

    // ---- sauces synthetic line ----
    if (name === "רטבים") {
      for (const lbl of it.toppings || []) {
        const { name: sn, qty: sq } = parseSauceLabel(lbl);
        sauces.set(sn, (sauces.get(sn) || 0) + sq);
      }
      continue;
    }

    // ---- deal items (family-deal / friends-deal) ----
    if (it.deal_burgers && Array.isArray(it.deal_burgers)) {
      for (const b of it.deal_burgers) {
        const bn = String(b?.name || "");
        if (isCrispyChickenName(bn)) chickenFillets += 2 * qty; // כל מנה = 2 חתיכות עוף
        else if (isVeganBurgerName(bn)) veganPatties += qty;
        else if (isSmashName(bn)) {
          smashPatties += qty;
          if (isSmashDoubleCheeseName(bn)) smashDoubleCheesePatties += qty;
        }
        else if (isDoubleName(bn)) regularPatties += 2 * qty;
        else regularPatties += qty;
        if (isAvishai(bn)) {
          eggs += qty;
          roastbeef += qty;
        }
        // צ׳דר שנוסף על המבורגר בתוך דיל - נספר לפי סוג הקציצה
        addCheddar(
          pattyLabelForName(bn),
          includesAny((b as { toppings?: string[] })?.toppings, [
            "צ׳דר טבעוני",
            "צ'דר טבעוני",
            "צדר טבעוני",
          ]) * qty,
        );
        regularBuns += qty;
      }
      // Deals include a "giant fries" which equals 3 regular fries portions
      fries += qty * 3;
      continue;
    }

    // ---- standalone fried side / friends-mix ----
    const friedKind = detectFried(name);
    if (friedKind) {
      addFried(friedKind, qty);
      continue;
    }

    // ---- Arayes special - count quarters (3 or 4 base) + "רבע עראיס נוסף" topping ----
    if (/עראיס/.test(name)) {
      const base = /4\s*רבעים/.test(name) ? 4 : 3;
      const extras = includesAny(it.toppings, ["רבע עראיס נוסף"]);
      arayesQuarters += (base + extras) * qty;
      continue;
    }

    // ---- pure drinks: skip ----
    if (isDrinkOrMisc(name)) continue;


    // ---- patties (by type) ----
    if (isCrispyChickenName(name)) chickenFillets += 2 * qty; // כל מנה = 2 חתיכות עוף בלחמנייה אחת
    else if (isVeganBurgerName(name)) veganPatties += qty;
    else if (isSmashName(name)) {
      smashPatties += qty;
      if (isSmashDoubleCheeseName(name)) smashDoubleCheesePatties += qty;
    }
    else if (isDoubleName(name)) regularPatties += 2 * qty;
    else regularPatties += qty;

    // ---- bun (1 per main item, even for double) ----
    regularBuns += qty;

    // ---- built-in extras for "Avishai" ----
    if (isAvishai(name)) {
      eggs += qty;
      roastbeef += qty;
    }

    // ---- Special-Hadegel auto-extras: 2 tempura rings counted as INDIVIDUAL
    //      units (not as a side portion) - chef preps them like single rings.
    if (isSpecialHadegel(name)) {
      tempuraOnionTopping += 2 * qty;
    }

    // ---- topping-driven extras ----
    // Vegan extra patty topping ("תוספת קציצה צמחונית") → +1 vegan patty
    const extraVeganPattyCount = includesAny(it.toppings, ["תוספת קציצה צמחונית", "קציצה צמחונית"]);
    veganPatties += extraVeganPattyCount * qty;
    // Regular extra patty topping → +1 regular meat patty
    // (subtract vegan matches - they'd also match "תוספת קציצה" as a substring)
    regularPatties += (includesAny(it.toppings, ["אקסטרה קציצה (220", "תוספת קציצה"]) - extraVeganPattyCount) * qty;
    // Smash extra patty topping ("+ זוג קציצות סמאש (220)" / "+ קציצת סמאש") →
    // +1 smash patty in the chef summary.
    smashPatties += includesAny(it.toppings, ["זוג קציצות סמאש", "קציצת סמאש"]) * qty;
    eggs += includesAny(it.toppings, ["ביצת עין"]) * qty;
    // פרוסות גבינה שנוספו כתוספת (על כל מנה שהיא)
    addCheddar(
      pattyLabelForName(name),
      includesAny(it.toppings, ["צ׳דר טבעוני", "צ'דר טבעוני", "צדר טבעוני"]) * qty,
    );
    roastbeef += includesAny(it.toppings, ["רצועות רוסטביף", "רוסטביף"]) * qty;
    // Onion-rings TOPPING ("שלושה רינג בצל בטמפורה", לשעבר "שלוש טבעות בצל ביתיות") - counted in INDIVIDUAL
    // ring units (3 per topping), aggregated together with rings from Special-Hadegel.
    tempuraOnionTopping += includesAny(it.toppings, ["שלושטבעות בצל", "שלוש טבעות בצל", "טבעות בצל ביתיות", "רינג בצל"]) * 3 * qty;

    // ---- gluten-free bun swap ----
    // Use cleaned removals (without __OWNER__ sentinel) to avoid false matches.
    const cleanedForGf = extractOwnerName(it.removals, it.item_name).cleanedRemovals;
    const gfFlag =
      includesAny(cleanedForGf, ["ללא גלוטן", "גלוטן"]) +
      includesAny(it.toppings, ["ללא גלוטן"]);
    if (gfFlag > 0) {
      const swap = Math.min(gfFlag * qty, regularBuns);
      regularBuns -= swap;
      glutenFreeBuns += swap;
    }

    // ---- meal side (only meals/business deals carry their own side) ----
    if (it.with_meal || /ארוחת/.test(name)) {
      const sideKind = detectFried(it.meal_side || "") || "fries";
      addFried(sideKind, qty);
    }
  }

  return {
    regularPatties,
    smashPatties,
    smashDoubleCheesePatties,
    veganPatties,
    chickenFillets,
    eggs,
    roastbeef,
    cheddarSlices,
    cheddarByPatty,
    regularBuns,
    glutenFreeBuns,
    fries,
    sweetPotatoFries,
    onionRings,
    tempuraOnionSide,
    tempuraOnionTopping,
    friendsMix,
    arayesQuarters,
    sauces,

  };
}

// ---------- merging identical lines ----------

interface MergedLine {
  key: string;
  item: ReceiptOrderItem;
  totalQty: number;
}




function mergeItems(items: ReceiptOrderItem[]): MergedLine[] {
  // Identical dishes are intentionally NOT merged - the kitchen asked for each
  // cart line to be printed separately, even when two lines are the same dish.
  return items
    .filter((it) => it.item_name !== "רטבים")
    .map((it, i) => ({ key: `${i}-${it.item_name}`, item: it, totalQty: it.quantity }));
}


// ---------- HTML builder ----------

const IL_TZ = "Asia/Jerusalem";
const ilDate = (d: Date) =>
  d.toLocaleDateString("en-GB", { timeZone: IL_TZ, day: "2-digit", month: "2-digit" });

/**
 * Pickup line for a pre-order, in Israel time: "לשעה 18:30", or
 * "לשעה 26/12 18:30" when the pickup is not today. Null for a regular order.
 */
export function preorderTimeLabel(scheduledFor: string | null | undefined, now: Date = new Date()): string | null {
  if (!scheduledFor) return null;
  const when = new Date(scheduledFor);
  if (Number.isNaN(when.getTime())) return null;
  const time = when.toLocaleTimeString("en-GB", { timeZone: IL_TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  const day = ilDate(when);
  return day === ilDate(now) ? `לשעה ${time}` : `לשעה ${day} ${time}`;
}

const orderTypeLabel = (order: ReceiptOrder): string => {
  // dine_in reflects the customer's actual choice; fallback to source-based inference for old orders.
  if (order.dine_in === true) return "ישיבה במקום";
  if (order.dine_in === false) return "איסוף עצמי";
  if (order.order_source === "kiosk" || order.order_source === "station") return "ישיבה במקום";
  return "איסוף עצמי";
};

export async function buildReceiptHtml(order: ReceiptOrder): Promise<string> {
  const merged = mergeItems(order.order_items);
  const summary = computeChefSummary(order.order_items);
  const isCash = order.payment_method === "cash";

  const time = new Date(order.created_at).toLocaleTimeString("he-IL", {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Generate a small `tel:` QR next to the phone number - kitchen staff /
  // delivery riders can scan it to call the customer instantly.
  // Inline SVG so it travels with the receipt HTML and prints reliably
  // (no external image fetch, no canvas color-conversion surprises).
  let phoneQrSvg = "";
  if (order.customer_phone) {
    try {
      phoneQrSvg = await QRCode.toString(`tel:${order.customer_phone}`, {
        type: "svg",
        margin: 0,
        errorCorrectionLevel: "M",
        color: { dark: "#000000", light: "#ffffff" },
      });
    } catch (e) {
      console.warn("[receipt] QR generation failed", e);
    }
  }

  // Takeaway: a QR to leave a Google review at home.
  const isTakeawayOrder = order.dine_in === false ||
    (order.dine_in == null && order.order_source !== "kiosk" && order.order_source !== "station");
  let reviewQrSvg = "";
  if (isTakeawayOrder) {
    try {
      reviewQrSvg = await QRCode.toString(GOOGLE_REVIEW_URL, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } });
    } catch (e) {
      console.warn("[receipt] review QR failed", e);
    }
  }

  // Running dish number (mains only - never fries/drinks).
  let dishNo = 0;

  // Takeaway with a drink summary: a drink ordered on its own (a can, a bottle)
  // prints only in the summary, not as a line - same as the kitchen printer.
  const hideStandaloneDrinks =
    isTakeawayOrder && computeDrinkSummary(order.order_items).drinks.size > 0;
  const isStandaloneDrink = (it: ReceiptOrderItem) =>
    isDrinkOrMisc(baseItemName(it.item_name)) && !it.with_meal && !it.meal_drink &&
    !(Array.isArray(it.deal_burgers) && it.deal_burgers.length > 0);

  const itemsHtml = merged
    .filter((line) => !(hideStandaloneDrinks && isStandaloneDrink(line.item)))
    .map((line) => {
      const it = line.item;
      const qtyStr = line.totalQty > 1 ? ` ×${line.totalQty}` : "";

      // Pull owner-name and doneness out of the removals array.
      const { ownerName, doneness, cleanedRemovals } = extractOwnerName(it.removals, it.item_name);

      const isDealLine = Array.isArray(it.deal_burgers) && it.deal_burgers.length > 0;
      let numPrefix = "";
      if (!isDealLine && isNumberableDish(it.item_name)) {
        const start = dishNo + 1;
        dishNo += line.totalQty;
        numPrefix = line.totalQty > 1 ? `${start}-${dishNo}. ` : `${start}. `;
      }

      let html = `<div class="line">`;

      if (ownerName) {
        html += `<div class="owner">👤 ${escapeHtml(ownerName)}</div>`;
      }

      html += `<div class="line-name">${numPrefix}${escapeHtml(it.item_name)}${qtyStr}</div>`;


      if (doneness) {
        html += `<div class="sub" style="font-weight:900;">🔥 ${escapeHtml(doneness)}</div>`;
      }

      {
        const { label: shortcutLbl, rest } = applyVeggieShortcut(cleanedRemovals, it.item_name);
        if (shortcutLbl) {
          html += `<div class="sub" style="font-weight:900;">${escapeHtml(shortcutLbl)}</div>`;
        }
        if (rest.length > 0) {
          html += `<div class="sub" style="font-weight:800;">- שינויים: ${escapeHtml(rest.join(", "))}</div>`;
        }
        // Burger with no veggie changes → say "ללא שינויים" explicitly.
        if (!shortcutLbl && rest.length === 0 && isBurgerItemName(it.item_name)) {
          html += `<div class="sub" style="font-weight:800;">- ללא שינויים</div>`;
        }
      }
      html += formatToppingsHtml(it.item_name === "רטבים" ? sideSauceLabels(it.toppings) : it.toppings);
      if (it.with_meal) {
        let mealText = "ארוחה";
        if (it.meal_side) mealText += ` - ${it.meal_side}`;
        if (it.meal_drink) mealText += `, ${it.meal_drink}`;
        html += `<div class="sub">→ ${escapeHtml(mealText)}</div>`;
      }
      if (it.deal_burgers && Array.isArray(it.deal_burgers)) {
        it.deal_burgers.forEach((b: any, i: number) => {
          dishNo += 1;
          const bName = `${dishNo}. מנה ${i + 1}: ${b.name || ""}`.trim();

          html += `<div class="sub">${escapeHtml(bName)}</div>`;
          // Doneness is stored as "doneness-mw" inside removals: print it like a
          // regular dish ("🔥 MW - ...") and keep it out of the changes line.
          const { doneness: bDoneness, cleanedRemovals: bClean } = extractOwnerName(b.removals);
          if (bDoneness) html += `<div class="sub" style="font-weight:900;">🔥 ${escapeHtml(bDoneness)}</div>`;
          if (bClean.length > 0) {
            const { label: bShort, rest: bRest } = applyVeggieShortcut(bClean, "קלאסי");
            if (bShort) html += `<div class="sub" style="font-weight:900;">${escapeHtml(bShort)}</div>`;
            if (bRest.length > 0) html += `<div class="sub" style="font-weight:800;">- שינויים: ${escapeHtml(bRest.join(", "))}</div>`;
            if (!bShort && bRest.length === 0) html += `<div class="sub" style="font-weight:800;">- ללא שינויים</div>`;
          } else {
            html += `<div class="sub" style="font-weight:800;">- ללא שינויים</div>`;
          }
          if (Array.isArray(b.toppings) && b.toppings.length > 0) {
            html += formatToppingsHtml(b.toppings);
          }
        });
        html += `<div class="sub">+ צ׳יפס ענק</div>`;
      }
      if (it.deal_drinks && Array.isArray(it.deal_drinks)) {
        it.deal_drinks.forEach((d: any) => {
          html += `<div class="sub">+ ${escapeHtml(d.name)}</div>`;
        });
      }
      html += `</div>`;
      return html;
    })
    .join("");

  // ---- Chef summary (sectioned for fast scanning) ----
  const row = (label: string, n: number, gf = false) =>
    `<div class="sum-row${gf ? " gf" : ""}"><span>${escapeHtml(label)}</span><span class="sum-num">${n}</span></div>`;

  const section = (title: string, rows: string[]) =>
    rows.length === 0
      ? ""
      : `<div class="sum-section">
           <div class="sum-section-title">${escapeHtml(title)}</div>
           ${rows.join("")}
         </div>`;

  // Patties
  const pattyRows: string[] = [];
  if (summary.regularPatties > 0) pattyRows.push(row("רגיל", summary.regularPatties));
  if (summary.smashPatties > 0) pattyRows.push(row("סמאש", summary.smashPatties));
  if (summary.veganPatties > 0) pattyRows.push(row("טבעוני (חף מפשע)", summary.veganPatties));
  if (summary.chickenFillets > 0) pattyRows.push(row("חתיכות קריספי צ׳יקן", summary.chickenFillets));

  // Buns
  const bunRows: string[] = [];
  if (summary.regularBuns > 0) bunRows.push(row("לחמנייה רגילה", summary.regularBuns));
  if (summary.glutenFreeBuns > 0) bunRows.push(row("לחמנייה ללא גלוטן", summary.glutenFreeBuns, true));

  // Fried sides - keep types separate
  const friedRows: string[] = [];
  if (summary.fries > 0) friedRows.push(row("צ׳יפס", summary.fries));
  if (summary.sweetPotatoFries > 0) friedRows.push(row("וופל צ׳יפס", summary.sweetPotatoFries));
  if (summary.onionRings > 0) friedRows.push(row("טבעות בצל", summary.onionRings));
  if (summary.tempuraOnionSide > 0)
    friedRows.push(row("טבעות בצל בטמפורה (מנה)", summary.tempuraOnionSide));
  if (summary.tempuraOnionTopping > 0)
    friedRows.push(row("טבעות בצל בטמפורה (יחידה)", summary.tempuraOnionTopping));
  if (summary.friendsMix > 0) friedRows.push(row("מיקס חברים", summary.friendsMix));
  if (summary.arayesQuarters > 0) friedRows.push(row("רבעי עראיס", summary.arayesQuarters));


  // Toppings ON the burger (separate from sides)
  const toppingRows: string[] = [];
  if (summary.eggs > 0) toppingRows.push(row("ביצי עין", summary.eggs));
  if (summary.roastbeef > 0) toppingRows.push(row(stripsText("רצועות רוסטביף"), summary.roastbeef));

  // Cheeses - own section, same simple style as doneness
  const cheeseRows: string[] = [];
  if (summary.smashDoubleCheesePatties > 0)
    cheeseRows.push(row("דאבל צ׳יז", summary.smashDoubleCheesePatties));
  for (const [pattyLabel, n] of summary.cheddarByPatty)
    if (n > 0) cheeseRows.push(row(`${pattyLabel} עם צ׳דר`, n));

  // Sauces are intentionally NOT aggregated in the chef summary (per request).

  const summaryBody =
    section("קציצות", pattyRows) +
    section("לחמניות", bunRows) +
    section("מטוגנים", friedRows) +
    section("תוספות מעל ההמבורגר", toppingRows) +
    section("גבינות", cheeseRows);


  const summaryHtml = summaryBody
    ? `<div class="summary">
         <div class="summary-title">סיכום לטבח</div>
         ${summaryBody}
       </div>`
    : "";

  // ---- Drink summary - TAKEAWAY ONLY ----
  // Dine-in serves drinks on the spot, so no aggregation needed.
  const isTakeaway =
    order.dine_in === false ||
    (order.dine_in === null &&
      order.order_source !== "kiosk" &&
      order.order_source !== "station");
  let drinkSummaryHtml = "";
  if (isTakeaway) {
    const drinkSummary = computeDrinkSummary(order.order_items);
    const drinkRows: string[] = [];
    for (const [name, qty] of drinkSummary.drinks.entries()) {
      if (qty > 0) drinkRows.push(row(name, qty));
    }
    if (drinkRows.length > 0) {
      drinkSummaryHtml = `<div class="summary drink-summary">
         <div class="summary-title">סיכום שתייה</div>
         ${drinkRows.join("")}
       </div>`;
    }
  }

  const isCounter = order.payment_method === "counter";
  // "שולם!" only when the terminal/gateway actually confirmed the charge.
  const creditStatus = String((order as any).status ?? "");
  const creditConfirmed =
    order.payment_method === "credit" &&
    !["pending_payment", "payment_failed", "cancelled", "declined"].includes(creditStatus);
  const isPaybox = order.payment_method === "paybox";
  const payboxPaid = isPaybox && (order as any).queue_number != null;
  const paymentLine = order.payment_method === "soldier_fund"
    ? `<div class="paid" style="font-size:1.5em;font-weight:900;">🫡 שולם מ'הזמן חייל/ת'</div>
       <div class="paid">₪${order.total} מהקופה - אין לגבות</div>`
    : isPaybox
    ? payboxPaid
      ? `<div class="paid" style="font-size:1.4em;font-weight:900;">📲 שולם ₪${order.total} בפייבוקס</div>`
      : `<div class="warn" style="font-size:1.3em;font-weight:900;">📲 פייבוקס - יש לבדוק צילום מסך של ההעברה</div>`
    : isCash
    ? `<div class="warn">תשלום במזומן!</div>`
    : isCounter
    ? `<div class="warn" style="font-size:1.3em;font-weight:900;">⚠️ לתשלום בקופה ⚠️</div>`
    : creditConfirmed
    ? `<div class="paid" style="font-size:1.5em;font-weight:900;">שולם! ${order.total}₪ באשראי</div>`
    : `<div class="warn" style="font-size:1.3em;font-weight:900;">⚠️ טרם התקבל אישור מהמסוף - יש לגבות תשלום ⚠️</div>`;


  const preorderLabel = preorderTimeLabel(order.scheduled_for);

  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="utf-8" />
<title>בון${(order.bon_queue_number ?? order.queue_number) != null ? ` ${order.bon_queue_number ?? order.queue_number}` : ""}</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: #fff; color: #000;
    font-family: 'Heebo', 'Arial', sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    width: 100%;
    max-width: 100%;
    padding: 2mm;
    font-size: 12pt;
    line-height: 1.3;
    word-wrap: break-word;
    overflow-wrap: break-word;
  }
  .order-num {
    text-align: center;
    font-size: 28pt;
    font-weight: 900;
    line-height: 1;
    margin: 0 0 2mm;
  }
  .order-num small { font-size: 11pt; font-weight: 700; display: block; margin-top: 1mm; }
  .type {
    text-align: center;
    font-size: 18pt;
    font-weight: 900;
    background: #000; color: #fff;
    padding: 3mm 0;
    margin-bottom: 3mm;
    letter-spacing: 1px;
  }
  .customer {
    border-bottom: 1px dashed #000;
    padding-bottom: 2mm;
    margin-bottom: 2mm;
    font-size: 11pt;
  }
  .customer .name { font-weight: 900; font-size: 13pt; }
  .customer .phone-row {
    display: flex;
    align-items: center;
    gap: 2mm;
    margin-top: 1mm;
  }
  .customer .phone-row a {
    color: #000;
    text-decoration: none;
    font-weight: 700;
  }
  .customer .phone-qr {
    width: 14mm;
    height: 14mm;
    flex: 0 0 auto;
    border: 1px solid #000;
    padding: 0.5mm;
    background: #fff;
  }
  .customer .phone-qr svg {
    width: 100%;
    height: 100%;
    display: block;
    shape-rendering: crispEdges;
  }
  .notes {
    border: 2px solid #000;
    padding: 2mm;
    margin: 2mm 0;
    font-weight: 700;
    font-size: 12pt;
  }
  .line {
    border-bottom: 1px dashed #000;
    padding: 2mm 0;
    page-break-inside: avoid;
  }
  .line:last-of-type { border-bottom: 2px solid #000; }
  .line-name {
    font-size: 15pt;
    font-weight: 900;
    line-height: 1.2;
  }
  .sub {
    font-size: 11pt;
    font-weight: 600;
    padding-right: 3mm;
    margin-top: 1mm;
  }
  .patty-topping {
    font-size: 13pt;
    font-weight: 900;
    border-bottom: 2px solid #000;
    padding-bottom: 1mm;
    margin-bottom: 1mm;
    display: inline-block;
  }
  .summary {
    border: 3px solid #000;
    margin-top: 3mm;
    padding: 2mm;
    background: #000; color: #fff;
  }
  .summary-title {
    text-align: center;
    font-size: 15pt;
    font-weight: 900;
    border-bottom: 2px solid #fff;
    padding-bottom: 1mm;
    margin-bottom: 2mm;
    letter-spacing: 1px;
  }
  .sum-section {
    margin-top: 2mm;
    padding-top: 1mm;
    border-top: 1px dashed #fff;
  }
  .sum-section:first-of-type { border-top: none; padding-top: 0; margin-top: 0; }
  .sum-section-title {
    font-size: 11pt;
    font-weight: 800;
    text-align: center;
    padding: 1mm 0;
    margin-bottom: 1mm;
    background: #fff; color: #000;
    border-radius: 2px;
    letter-spacing: 0.5px;
  }
  .sum-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13pt;
    font-weight: 800;
    padding: 1mm 0;
  }
  .sum-row.gf {
    font-style: italic;
  }
  .sum-num {
    font-size: 16pt;
    font-weight: 900;
    min-width: 8mm;
    text-align: center;
    background: #fff; color: #000;
    border-radius: 2px;
    padding: 0 2mm;
  }
  .warn {
    border: 3px solid #000;
    text-align: center;
    font-size: 13pt;
    font-weight: 900;
    padding: 2mm;
    margin-top: 2mm;
  }
  .paid {
    text-align: center;
    font-size: 11pt;
    font-weight: 700;
    margin-top: 2mm;
  }
  .footer {
    text-align: center;
    font-size: 10pt;
    margin-top: 2mm;
    padding-bottom: 5mm;
  }
  @media print {
    body { width: auto; padding: 1mm 2mm; }
    /* Make sure SVG QR keeps its black ink when printing - some browsers
       drop colors on print without these flags. */
    .phone-qr svg, .phone-qr svg * {
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
  }
</style>
</head>
<body>
  ${preorderLabel ? `<div style="text-align:center;background:#000;color:#fff;border:1mm solid #000;padding:3mm 1mm;margin:0 0 3mm;line-height:1.15;">
    <div style="font-size:30pt;font-weight:900;">הזמנה מראש</div>
    <div style="font-size:20pt;font-weight:900;margin-top:1mm;">${preorderLabel}</div>
  </div>` : ""}
  <div style="text-align:center;font-size:9pt;color:#555;margin-bottom:1mm;">${time}</div>
  <div class="type">${orderTypeLabel(order)}</div>


  <div class="customer">
    <div class="name">${escapeHtml(order.customer_name)}</div>
    ${(order.bon_queue_number ?? order.queue_number) != null
      ? `<div style="text-align:center;font-size:32pt;font-weight:900;line-height:1;margin:1mm 0 2mm;">${order.bon_queue_number ?? order.queue_number}</div>`
      : ""}
    ${order.customer_phone
      ? `<div class="phone-row">
           ${phoneQrSvg ? `<div class="phone-qr">${phoneQrSvg}</div>` : ""}
           <a href="tel:${escapeHtml(order.customer_phone)}">${escapeHtml(order.customer_phone)}</a>
         </div>`
      : ""}
  </div>

  ${order.notes ? `<div class="notes">הערה: ${escapeHtml(order.notes)}</div>` : ""}

  ${itemsHtml}

  ${summaryHtml}

  ${drinkSummaryHtml}

  ${paymentLine}

  <div class="footer">סה״כ ₪${order.total}</div>
  ${reviewQrSvg ? `<div style="text-align:center;margin-top:3mm;border-top:1px dashed #000;padding-top:2mm;">
    <div style="font-size:12pt;font-weight:900;">${REVIEW_QR_TITLE}</div>
    <div style="font-size:9pt;margin-bottom:1mm;">${REVIEW_QR_SUBTITLE}</div>
    <div style="width:30mm;height:30mm;margin:0 auto;">${reviewQrSvg.replace("<svg", '<svg style="width:100%;height:100%"')}</div>
  </div>` : ""}
</body>
</html>`;
}

function escapeHtml(s: string): string {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function printReceipt(order: ReceiptOrder) {
  const html = await buildReceiptHtml(order);
  const w = window.open("", "_blank", "width=380,height=700");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => {
    try {
      w.focus();
      w.print();
    } catch (e) {
      console.warn("[receipt] print failed", e);
    }
  }, 250);
}

// ---------- ACTIVE-ORDERS BON (per-order detail, oldest → newest) ----------
//
// Produces a single big bon listing every active order in the order they
// were received (oldest first → so the customer who ordered first gets served
// first). Each block shows: order number, customer name, time received, and
// every item with its toppings/changes/meal/deal details. NO aggregated chef
// summary, NO drinks summary - pure per-order list for the kitchen.
export interface RoundOrder {
  id?: string;
  order_number: number;
  /** Position in today's preparation queue - assigned when the order is marked paid. */
  queue_number?: number | null;
  /** Daily sequential number assigned at order creation - printed on the bon. */
  bon_queue_number?: number | null;
  customer_name?: string | null;
  created_at?: string | null;
  status?: string | null;
  order_items: ReceiptOrderItem[];
}

/**
 * Queue order: orders that already got a queue number come first (by number),
 * anything without one falls back to arrival time at the end.
 * Newly paid orders receive the next queue number, so they are appended at the end.
 */
export const sortByQueue = <T extends { queue_number?: number | null; paid_at?: string | null; created_at?: string | null }>(
  orders: T[],
): T[] =>
  [...orders].sort((a, b) => {
    const qa = a.queue_number ?? Number.MAX_SAFE_INTEGER;
    const qb = b.queue_number ?? Number.MAX_SAFE_INTEGER;
    if (qa !== qb) return qa - qb;
    const pa = a.paid_at ? new Date(a.paid_at).getTime() : 0;
    const pb = b.paid_at ? new Date(b.paid_at).getTime() : 0;
    if (pa !== pb) return pa - pb;
    const ta = a.created_at ? new Date(a.created_at).getTime() : 0;
    const tb = b.created_at ? new Date(b.created_at).getTime() : 0;
    return ta - tb;
  });


const statusLabel = (s?: string | null): string => {
  if (s === "new") return "חדשה";
  if (s === "preparing") return "בהכנה";
  if (s === "ready") return "מוכנה";
  return "";
};

function buildOrderBlockHtml(order: RoundOrder, index: number, interactive = false): string {
  const merged = mergeItems(order.order_items);

  const time = order.created_at
    ? new Date(order.created_at).toLocaleTimeString("he-IL", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const itemsHtml = merged
    .map((line) => {
      const it = line.item;
      const qtyStr = line.totalQty > 1 ? ` ×${line.totalQty}` : "";
      const { ownerName, doneness, cleanedRemovals } = extractOwnerName(it.removals, it.item_name);

      let html = `<div class="line">`;
      if (ownerName) {
        html += `<div class="owner">👤 ${escapeHtml(ownerName)}</div>`;
      }
      html += `<div class="line-name">${escapeHtml(it.item_name)}${qtyStr}</div>`;
      if (doneness) {
        html += `<div class="sub" style="font-weight:900;">🔥 ${escapeHtml(doneness)}</div>`;
      }
      {
        const { label: shortcutLbl, rest } = applyVeggieShortcut(cleanedRemovals, it.item_name);
        if (shortcutLbl) {
          html += `<div class="sub" style="font-weight:900;">${escapeHtml(shortcutLbl)}</div>`;
        }
        if (rest.length > 0) {
          html += `<div class="sub" style="font-weight:800;">- שינויים: ${escapeHtml(rest.join(", "))}</div>`;
        }
        if (!shortcutLbl && rest.length === 0 && isBurgerItemName(it.item_name)) {
          html += `<div class="sub" style="font-weight:800;">- ללא שינויים</div>`;
        }
      }
      html += formatToppingsHtml(it.item_name === "רטבים" ? sideSauceLabels(it.toppings) : it.toppings);
      if (it.with_meal) {
        let mealText = "ארוחה";
        if (it.meal_side) mealText += ` - ${it.meal_side}`;
        if (it.meal_drink) mealText += `, ${it.meal_drink}`;
        html += `<div class="sub">→ ${escapeHtml(mealText)}</div>`;
      }
      if (it.deal_burgers && Array.isArray(it.deal_burgers)) {
        it.deal_burgers.forEach((b: any, i: number) => {
          const bName = `${i + 1}. ${b.name || ""}`;
          html += `<div class="sub">${escapeHtml(bName)}</div>`;
          // Doneness is stored as "doneness-mw" inside removals: print it like a
          // regular dish ("🔥 MW - ...") and keep it out of the changes line.
          const { doneness: bDoneness, cleanedRemovals: bClean } = extractOwnerName(b.removals);
          if (bDoneness) html += `<div class="sub" style="font-weight:900;">🔥 ${escapeHtml(bDoneness)}</div>`;
          if (bClean.length > 0) {
            const { label: bShort, rest: bRest } = applyVeggieShortcut(bClean, "קלאסי");
            if (bShort) html += `<div class="sub" style="font-weight:900;">${escapeHtml(bShort)}</div>`;
            if (bRest.length > 0) html += `<div class="sub" style="font-weight:800;">- שינויים: ${escapeHtml(bRest.join(", "))}</div>`;
            if (!bShort && bRest.length === 0) html += `<div class="sub" style="font-weight:800;">- ללא שינויים</div>`;
          } else {
            html += `<div class="sub" style="font-weight:800;">- ללא שינויים</div>`;
          }
          if (Array.isArray(b.toppings) && b.toppings.length > 0) {
            html += formatToppingsHtml(b.toppings);
          }
        });
        html += `<div class="sub">+ צ׳יפס ענק</div>`;
      }
      if (it.deal_drinks && Array.isArray(it.deal_drinks)) {
        it.deal_drinks.forEach((d: any) => {
          html += `<div class="sub">+ ${escapeHtml(d.name)}</div>`;
        });
      }
      html += `</div>`;
      return html;
    })
    .join("");

  const status = statusLabel(order.status);
  const readyBtn = interactive && order.id
    ? `<button type="button" class="ready-btn no-print" data-ready-id="${escapeHtml(order.id)}">✓ מוכנה</button>`
    : "";

  return `<div class="order-block">
    <div class="order-head">
      <div class="order-num">בון ${order.bon_queue_number ?? order.queue_number ?? index + 1}</div>
      <div class="order-meta">
        <span class="cust">${escapeHtml(order.customer_name || "")}</span>
        ${time ? `<span class="time">⏱ ${escapeHtml(time)}</span>` : ""}
        ${status ? `<span class="status">${escapeHtml(status)}</span>` : ""}
      </div>
    </div>
    <div class="order-items">${itemsHtml || '<div class="sub">- אין פריטים -</div>'}</div>
    ${readyBtn}
  </div>`;
}

export function buildRoundSummaryHtml(orders: RoundOrder[], options: { interactive?: boolean } = {}): string {
  const interactive = !!options.interactive;
  // Sort by queue position (payment order), falling back to arrival time.
  const sorted = sortByQueue(orders);

  const time = new Date().toLocaleTimeString("he-IL", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const blocksHtml = sorted.length
    ? sorted.map((o, i) => buildOrderBlockHtml(o, i, interactive)).join("")
    : `<div class="empty">אין הזמנות פעילות</div>`;

  // ---- Aggregated chef summary across ALL active orders ----
  // Combine items from every order and reuse computeChefSummary so the kitchen
  // gets a single rolled-up count at the bottom of the active-orders bon
  // (in addition to the per-order blocks above).
  const allItems: ReceiptOrderItem[] = sorted.flatMap((o) => o.order_items || []);
  const summary = computeChefSummary(allItems);

  const sumRow = (label: string, n: number, gf = false) =>
    `<div class="sum-row${gf ? " gf" : ""}"><span>${escapeHtml(label)}</span><span class="sum-num">${n}</span></div>`;
  const sumSection = (title: string, rows: string[]) =>
    rows.length === 0
      ? ""
      : `<div class="sum-section">
           <div class="sum-section-title">${escapeHtml(title)}</div>
           ${rows.join("")}
         </div>`;

  const pattyRows: string[] = [];
  if (summary.regularPatties > 0) pattyRows.push(sumRow("רגיל", summary.regularPatties));
  if (summary.smashPatties > 0) pattyRows.push(sumRow("סמאש", summary.smashPatties));
  if (summary.veganPatties > 0) pattyRows.push(sumRow("טבעוני (חף מפשע)", summary.veganPatties));
  if (summary.chickenFillets > 0) pattyRows.push(sumRow("חתיכות קריספי צ׳יקן", summary.chickenFillets));

  const bunRows: string[] = [];
  if (summary.regularBuns > 0) bunRows.push(sumRow("לחמנייה רגילה", summary.regularBuns));
  if (summary.glutenFreeBuns > 0) bunRows.push(sumRow("לחמנייה ללא גלוטן", summary.glutenFreeBuns, true));

  const friedRows: string[] = [];
  if (summary.fries > 0) friedRows.push(sumRow("צ׳יפס", summary.fries));
  if (summary.sweetPotatoFries > 0) friedRows.push(sumRow("וופל צ׳יפס", summary.sweetPotatoFries));
  if (summary.onionRings > 0) friedRows.push(sumRow("טבעות בצל", summary.onionRings));
  if (summary.tempuraOnionSide > 0)
    friedRows.push(sumRow("טבעות בצל בטמפורה (מנה)", summary.tempuraOnionSide));
  if (summary.tempuraOnionTopping > 0)
    friedRows.push(sumRow("טבעות בצל בטמפורה (יחידה)", summary.tempuraOnionTopping));
  if (summary.friendsMix > 0) friedRows.push(sumRow("מיקס חברים", summary.friendsMix));
  if (summary.arayesQuarters > 0) friedRows.push(sumRow("רבעי עראיס", summary.arayesQuarters));


  const toppingRows: string[] = [];
  if (summary.eggs > 0) toppingRows.push(sumRow("ביצי עין", summary.eggs));
  if (summary.roastbeef > 0) toppingRows.push(sumRow(stripsText("רצועות רוסטביף"), summary.roastbeef));

  // Cheeses - own section, same simple style as doneness
  const cheeseRows: string[] = [];
  if (summary.smashDoubleCheesePatties > 0)
    cheeseRows.push(sumRow("דאבל צ׳יז", summary.smashDoubleCheesePatties));
  for (const [pattyLabel, n] of summary.cheddarByPatty)
    if (n > 0) cheeseRows.push(sumRow(`${pattyLabel} עם צ׳דר`, n));

  // Doneness aggregation (excludes smash + vegan)
  const donenessRows: string[] = formatDonenessRows(computeDonenessSummary(allItems)).map((r) =>
    sumRow(r.label, r.n),
  );

  const summaryBody =
    sumSection("קציצות", pattyRows) +
    sumSection("לחמניות", bunRows) +
    sumSection("מטוגנים", friedRows) +
    sumSection("תוספות מעל ההמבורגר", toppingRows) +
    sumSection("גבינות", cheeseRows) +
    sumSection("מידות עשייה", donenessRows);

  const summaryHtml = sorted.length && summaryBody
    ? `<div class="summary">
         <div class="summary-title">סיכום לטבח - סה״כ</div>
         ${summaryBody}
       </div>`
    : "";

  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="utf-8" />
<title>הזמנות פעילות</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: #fff; color: #000;
    font-family: 'Heebo', 'Arial', sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    width: ${interactive ? "100%" : "72mm"};
    max-width: 100%;
    padding: 2mm;
    font-size: 12pt;
    line-height: 1.3;
  }
  .head {
    text-align: center;
    font-size: 17pt;
    font-weight: 900;
    line-height: 1.1;
    margin: 0 0 1mm;
  }
  .head small {
    display: block;
    font-size: 10pt;
    font-weight: 700;
    margin-top: 1mm;
  }
  .meta {
    text-align: center;
    font-size: 11pt;
    font-weight: 700;
    border-bottom: 2px solid #000;
    padding-bottom: 2mm;
    margin-bottom: 2mm;
  }
  .order-block {
    border: 2px solid #000;
    border-radius: 2px;
    margin-top: 2mm;
    padding: 2mm;
    page-break-inside: avoid;
  }
  .order-block:first-of-type { margin-top: 0; }
  .order-head {
    border-bottom: 1px dashed #000;
    padding-bottom: 1mm;
    margin-bottom: 1.5mm;
  }
  .order-num {
    font-size: 14pt;
    font-weight: 900;
    text-align: center;
    background: #000; color: #fff;
    padding: 1mm 2mm;
    border-radius: 2px;
    margin-bottom: 1mm;
  }
  .order-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 2mm;
    font-size: 10.5pt;
    font-weight: 700;
  }
  .order-meta .cust { font-weight: 900; font-size: 12pt; }
  .order-meta .time { white-space: nowrap; }
  .order-meta .status {
    background: #000; color: #fff;
    padding: 0.3mm 1.5mm;
    border-radius: 2px;
    font-size: 9.5pt;
  }
  .order-items { padding-top: 1mm; }
  .line {
    padding: 1mm 0;
    border-bottom: 1px dotted #000;
  }
  .line:last-child { border-bottom: none; }
  .line-name {
    font-size: 13pt;
    font-weight: 900;
    line-height: 1.2;
  }
  .owner {
    font-size: 11pt;
    font-weight: 800;
    background: #000; color: #fff;
    display: inline-block;
    padding: 0.3mm 1.5mm;
    border-radius: 2px;
    margin-bottom: 1mm;
  }
  .sub {
    font-size: 10.5pt;
    font-weight: 600;
    padding-right: 2mm;
    line-height: 1.3;
    margin-top: 0.5mm;
  }
  .patty-topping {
    font-size: 12.5pt;
    font-weight: 900;
    border-bottom: 2px solid #000;
    padding-bottom: 0.5mm;
    margin-bottom: 0.5mm;
    display: inline-block;
  }
  .empty {
    text-align: center;
    padding: 6mm 2mm;
    font-size: 13pt;
    font-weight: 700;
    border: 2px dashed #000;
  }
  .summary {
    border: 3px solid #000;
    margin-top: 3mm;
    padding: 2mm;
    background: #000; color: #fff;
  }
  .summary-title {
    text-align: center;
    font-size: 14pt;
    font-weight: 900;
    border-bottom: 2px solid #fff;
    padding-bottom: 1mm;
    margin-bottom: 2mm;
    letter-spacing: 1px;
  }
  .sum-section {
    margin-top: 2mm;
    padding-top: 1mm;
    border-top: 1px dashed #fff;
  }
  .sum-section:first-of-type { border-top: none; padding-top: 0; margin-top: 0; }
  .sum-section-title {
    font-size: 10.5pt;
    font-weight: 800;
    text-align: center;
    padding: 1mm 0;
    margin-bottom: 1mm;
    background: #fff; color: #000;
    border-radius: 2px;
    letter-spacing: 0.5px;
  }
  .sum-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 12pt;
    font-weight: 800;
    padding: 1mm 0;
  }
  .sum-row.gf { font-style: italic; }
  .sum-num {
    font-size: 14pt;
    font-weight: 900;
    min-width: 8mm;
    text-align: center;
    background: #fff; color: #000;
    border-radius: 2px;
    padding: 0 2mm;
  }
  .footer {
    text-align: center;
    font-size: 10pt;
    margin-top: 3mm;
    padding-bottom: 5mm;
    border-top: 2px solid #000;
    padding-top: 2mm;
  }
  .ready-btn {
    display: block;
    width: 100%;
    margin-top: 2mm;
    padding: 3mm 2mm;
    background: #16a34a;
    color: #fff;
    border: none;
    border-radius: 4px;
    font-family: inherit;
    font-size: 14pt;
    font-weight: 900;
    cursor: pointer;
    box-shadow: 0 2px 4px rgba(0,0,0,0.2);
  }
  .ready-btn:active { transform: scale(0.97); background: #15803d; }
  @media print {
    body { width: auto; padding: 1mm 2mm; }
    .no-print { display: none !important; }
  }
</style>
</head>
<body>
  <div class="head">הזמנות פעילות<small>${time}</small></div>
  <div class="meta">${sorted.length} הזמנות · לפי סדר קבלה (ישן → חדש)</div>
  ${blocksHtml}
  <!-- Chef summary intentionally omitted from active-orders bon - only per-order summaries are shown -->

  <div class="footer">המנה הראשונה ברשימה - להכין ראשונה</div>
  ${interactive ? `<script>
    document.addEventListener('click', function(e) {
      var t = e.target;
      if (t && t.classList && t.classList.contains('ready-btn')) {
        var id = t.getAttribute('data-ready-id');
        if (id && window.parent) {
          window.parent.postMessage({ type: 'kitchen:order-ready', id: id }, '*');
        }
      }
    });
  </script>` : ""}
</body>
</html>`;
}

export function printRoundSummary(orders: RoundOrder[]) {
  const html = buildRoundSummaryHtml(orders);
  const w = window.open("", "_blank", "width=380,height=700");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => {
    try {
      w.focus();
      w.print();
    } catch (e) {
      console.warn("[round-summary] print failed", e);
    }
  }, 250);
}

// ---------- ROUND CHEF SUMMARY (aggregated only, no per-order detail) ----------
//
// A standalone bon that contains ONLY the aggregated chef summary across all
// active orders (קציצות / לחמניות / מטוגנים / תוספות / רטבים). No per-order
// listing - useful when the chef just wants a quick rolled-up "what to fire"
// view without scrolling through every customer's bon.
export function buildRoundChefSummaryHtml(orders: RoundOrder[]): string {
  const allItems: ReceiptOrderItem[] = orders.flatMap((o) => o.order_items || []);
  const summary = computeChefSummary(allItems);

  const time = new Date().toLocaleTimeString("he-IL", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const sumRow = (label: string, n: number, gf = false) =>
    `<div class="sum-row${gf ? " gf" : ""}"><span>${escapeHtml(label)}</span><span class="sum-num">${n}</span></div>`;
  const sumSection = (title: string, rows: string[]) =>
    rows.length === 0
      ? ""
      : `<div class="sum-section">
           <div class="sum-section-title">${escapeHtml(title)}</div>
           ${rows.join("")}
         </div>`;

  const pattyRows: string[] = [];
  if (summary.regularPatties > 0) pattyRows.push(sumRow("רגיל", summary.regularPatties));
  if (summary.smashPatties > 0) pattyRows.push(sumRow("סמאש", summary.smashPatties));
  if (summary.veganPatties > 0) pattyRows.push(sumRow("טבעוני (חף מפשע)", summary.veganPatties));
  if (summary.chickenFillets > 0) pattyRows.push(sumRow("חתיכות קריספי צ׳יקן", summary.chickenFillets));

  const bunRows: string[] = [];
  if (summary.regularBuns > 0) bunRows.push(sumRow("לחמנייה רגילה", summary.regularBuns));
  if (summary.glutenFreeBuns > 0) bunRows.push(sumRow("לחמנייה ללא גלוטן", summary.glutenFreeBuns, true));

  const friedRows: string[] = [];
  if (summary.fries > 0) friedRows.push(sumRow("צ׳יפס", summary.fries));
  if (summary.sweetPotatoFries > 0) friedRows.push(sumRow("וופל צ׳יפס", summary.sweetPotatoFries));
  if (summary.onionRings > 0) friedRows.push(sumRow("טבעות בצל", summary.onionRings));
  if (summary.tempuraOnionSide > 0)
    friedRows.push(sumRow("טבעות בצל בטמפורה (מנה)", summary.tempuraOnionSide));
  if (summary.tempuraOnionTopping > 0)
    friedRows.push(sumRow("טבעות בצל בטמפורה (יחידה)", summary.tempuraOnionTopping));
  if (summary.friendsMix > 0) friedRows.push(sumRow("מיקס חברים", summary.friendsMix));
  if (summary.arayesQuarters > 0) friedRows.push(sumRow("רבעי עראיס", summary.arayesQuarters));


  const toppingRows: string[] = [];
  if (summary.eggs > 0) toppingRows.push(sumRow("ביצי עין", summary.eggs));
  if (summary.roastbeef > 0) toppingRows.push(sumRow(stripsText("רצועות רוסטביף"), summary.roastbeef));

  // Doneness aggregation (excludes smash + vegan)
  const donenessRows: string[] = formatDonenessRows(computeDonenessSummary(allItems)).map((r) =>
    sumRow(r.label, r.n),
  );

  const summaryBody =
    sumSection("קציצות", pattyRows) +
    sumSection("לחמניות", bunRows) +
    sumSection("מטוגנים", friedRows) +
    sumSection("תוספות מעל ההמבורגר", toppingRows) +
    sumSection("מידות עשייה", donenessRows);

  const bodyHtml = summaryBody
    ? `<div class="summary">
         <div class="summary-title">סיכום סבב - לטבח</div>
         ${summaryBody}
       </div>`
    : `<div class="empty">אין מנות פעילות לסיכום</div>`;

  return `<!DOCTYPE html>
<html dir="rtl" lang="he">
<head>
<meta charset="utf-8" />
<title>סיכום סבב לטבח</title>
<style>
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0; padding: 0;
    background: #fff; color: #000;
    font-family: 'Heebo', 'Arial', sans-serif;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  body {
    width: 100%;
    max-width: 100%;
    padding: 2mm;
    font-size: 12pt;
    line-height: 1.3;
  }
  .head {
    text-align: center;
    font-size: 17pt;
    font-weight: 900;
    line-height: 1.1;
    margin: 0 0 1mm;
  }
  .head small {
    display: block;
    font-size: 10pt;
    font-weight: 700;
    margin-top: 1mm;
  }
  .meta {
    text-align: center;
    font-size: 11pt;
    font-weight: 700;
    border-bottom: 2px solid #000;
    padding-bottom: 2mm;
    margin-bottom: 2mm;
  }
  .empty {
    text-align: center;
    padding: 6mm 2mm;
    font-size: 13pt;
    font-weight: 700;
    border: 2px dashed #000;
  }
  .summary {
    border: 3px solid #000;
    margin-top: 2mm;
    padding: 2mm;
    background: #000; color: #fff;
  }
  .summary-title {
    text-align: center;
    font-size: 15pt;
    font-weight: 900;
    border-bottom: 2px solid #fff;
    padding-bottom: 1mm;
    margin-bottom: 2mm;
    letter-spacing: 1px;
  }
  .sum-section {
    margin-top: 2mm;
    padding-top: 1mm;
    border-top: 1px dashed #fff;
  }
  .sum-section:first-of-type { border-top: none; padding-top: 0; margin-top: 0; }
  .sum-section-title {
    font-size: 11pt;
    font-weight: 800;
    text-align: center;
    padding: 1mm 0;
    margin-bottom: 1mm;
    background: #fff; color: #000;
    border-radius: 2px;
    letter-spacing: 0.5px;
  }
  .sum-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 13pt;
    font-weight: 800;
    padding: 1mm 0;
  }
  .sum-row.gf { font-style: italic; }
  .sum-num {
    font-size: 16pt;
    font-weight: 900;
    min-width: 8mm;
    text-align: center;
    background: #fff; color: #000;
    border-radius: 2px;
    padding: 0 2mm;
  }
  .footer {
    text-align: center;
    font-size: 10pt;
    margin-top: 3mm;
    padding-bottom: 5mm;
    border-top: 2px solid #000;
    padding-top: 2mm;
  }
  @media print { body { width: auto; padding: 1mm 2mm; } }
</style>
</head>
<body>
  <div class="head">סיכום סבב לטבח<small>${time}</small></div>
  <div class="meta">${orders.length} הזמנות פעילות · אגרגציה כוללת</div>
  ${bodyHtml}
  <div class="footer">סה״כ מנות להכנה בסבב</div>
</body>
</html>`;
}

export function printRoundChefSummary(orders: RoundOrder[]) {
  const html = buildRoundChefSummaryHtml(orders);
  const w = window.open("", "_blank", "width=380,height=700");
  if (!w) return;
  w.document.write(html);
  w.document.close();
  setTimeout(() => {
    try {
      w.focus();
      w.print();
    } catch (e) {
      console.warn("[round-chef-summary] print failed", e);
    }
  }, 250);
}
