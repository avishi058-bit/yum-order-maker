import AccessibilitySlot from "@/components/AccessibilitySlot";
import { motion, AnimatePresence } from "framer-motion";
import { hesitatedItemIds } from "@/lib/hesitation";
import { X, Minus, Plus, ShoppingBag, ArrowRight, Sparkles, Pencil, Trash2 } from "lucide-react";
import { useMemo } from "react";
import {
  toppings,
  removalDisplayNames,
  menuItems,
  mealSideOptions,
  mealDrinkOptions,
  drinkSubOptions,
  drinkToAvailabilityId,
  type MenuItem,
} from "@/data/menu";
import CartDishPicture, { canDrawDish } from "@/components/CartDishPicture";
import { menuImages } from "@/data/menuImages";
import { drinkOptionImages, lineDrinkImage } from "@/data/drinkOptionImages";
import { dishName } from "@/lib/dishName";
import DishNameTag from "@/components/DishNameTag";
import { drinkPicture, drinksWith, sidePicture } from "@/lib/besideBurger";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import type { CartItem, DealBurgerConfig } from "@/components/CartDrawer";
import { computeCartItemTotal } from "@/lib/cartPricing";
import { findTopping } from "@/lib/toppingsLookup";

interface KioskCartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (id: string, delta: number) => void;
  onCheckout: () => void;
  /** Quick-add for simple items (sides + simple drinks without sub-options). */
  onQuickAdd: (item: MenuItem) => void;
  /** Open the drink-variant selector (for cans / beers with sub-options). */
  onSelectDrink?: (item: MenuItem) => void;
  /** "Add another item" - return to menu */
  onBackToMenu: () => void;
  isAvailable: (id: string) => boolean;
  /** Reopens the customizer with this cart item's selections prefilled. */
  onEditItem?: (id: string) => void;
  /** Take-away on the site: a name can be put on a dish here too. */
  onNameItem?: (id: string, name: string) => void;
  /** Kiosk uses larger sizes; website uses compact sizes. */
  isKiosk?: boolean;
  /** When true, ordering is not possible right now; the drawer saves a future order. */
  isClosed?: boolean;
  /** "הזמן חייל/ת" donation picked on the entry page - shown as an editable cart line. */
  soldierDonation?: number;
  onEditDonation?: () => void;
  onRemoveDonation?: () => void;
}

/**
 * Wolt-inspired cart screen used on BOTH kiosk and website.
 * - Large item cards with +/- controls
 * - "Recommended for you" rail of simple add-ons (one-tap +)
 * - Sticky bottom bar with totals + checkout CTA
 * - Drinks with variants (can / beer) open the drink selector instead of quick-add.
 */
/** "פחית - פאנטה" is just "פאנטה" beside a burger. */
const drinkName = (l: CartItem) => l.name.split(" - ").slice(1).join(" - ") || l.name;

/** What is different in each burger of a deal; nothing different in any of them is said once. */
const DealBurgerLines = ({ burgers, className, changes, toppings }: {
  burgers: DealBurgerConfig[]; className: string; changes: (ids: string[]) => string[]; toppings: (ids: string[]) => string[];
}) => {
  const lines = burgers.map((b, i) => {
    const names = changes(b.removals).filter((n) => n !== "ללא שינויים");
    return { i, name: b.name?.trim(), less: names.filter((n) => !n.startsWith("להוסיף")), more: names.filter((n) => n.startsWith("להוסיף")), paid: toppings(b.toppings ?? []) };
  });
  const changed = (l: (typeof lines)[number]) => l.less.length + l.more.length + l.paid.length > 0;
  if (!lines.some(changed) && !lines.some((l) => l.name)) return <p className={`${className} text-green-600`}>✅ ללא שינויים</p>;
  return (
    <>
      {lines.filter((l) => changed(l) || l.name).map((l) => (
        <p key={l.i} className={className}>
          <b>המבורגר {l.i + 1}{l.name && ` (${l.name})`}:</b>{" "}
          {!changed(l) && <span className="text-green-600">ללא שינויים</span>}
          {l.less.length > 0 && <span className="text-red-600">{l.less.join(", ")} </span>}
          {l.more.length > 0 && <span className="text-green-600">{l.more.join(", ")} </span>}
          {l.paid.length > 0 && <span className="text-primary">+ {l.paid.join(", ")}</span>}
        </p>
      ))}
    </>
  );
};

const KioskCartDrawer = ({
  open,
  onClose,
  items,
  onUpdateQuantity,
  onCheckout,
  onQuickAdd,
  onSelectDrink,
  onBackToMenu,
  isAvailable,
  onEditItem,
  onNameItem,
  isKiosk = false,
  isClosed = false,
  soldierDonation = 0,
  onEditDonation,
  onRemoveDonation,
}: KioskCartDrawerProps) => {
  useBodyScrollLock(open);
  const getItemTotal = (item: CartItem) => computeCartItemTotal(item);

  const total = items.reduce((sum, item) => sum + getItemTotal(item), 0) + soldierDonation;
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  // Site: a drink bought with a burger is said on the burger's line
  const sharedLines = new Set(isKiosk ? [] : items.flatMap((b) => drinksWith(b, items).map((l) => l.id)));

  const getToppingNames = (ids: string[]) => {
    // Group duplicates so e.g. 3x "פרוסת צ׳דר טבעוני" shows as "פרוסת צ׳דר טבעוני × 3"
    const counts = new Map<string, number>();
    ids.forEach((id) => counts.set(id, (counts.get(id) || 0) + 1));
    return Array.from(counts.entries())
      .map(([id, count]) => {
        const name = findTopping(id)?.name;
        if (!name) return null;
        return count > 1 ? `${name} × ${count}` : name;
      })
      .filter(Boolean);
  };

  const getRemovalNames = (ids: string[]) => {
    const filtered = ids.filter(id => !id.startsWith("doneness-") && !id.startsWith("__OWNER__"));
    if (filtered.length === 0) return ["ללא שינויים"];
    return filtered.map(id => removalDisplayNames[id] || id).filter(Boolean);
  };

  // Recommendations: sides + drinks. Exclude items already in cart.
  // Burgers/meals/deals are excluded (they require complex customization flows).
  // "מיקס חברים" (friends-mix) is pinned first as the priority recommendation.
  const recommendations = useMemo(() => {
    const inCartMenuIds = new Set(items.map((i) => i.menuItemId));
    const list = menuItems.filter((m) => {
      if (inCartMenuIds.has(m.id)) return false;
      if (m.category !== "side" && m.category !== "drink") return false;
      // Drinks with variants (cans, bottles, beers): the base id is not tracked
      // in inventory - show only if at least one variant is in stock.
      const subs = drinkSubOptions[m.id];
      if (subs && subs.length > 0) {
        return subs.some((s) => isAvailable(drinkToAvailabilityId[s.id] || s.id));
      }
      return isAvailable(drinkToAvailabilityId[m.id] || m.id);
    });
    // Pin arayes-special first, then friends-mix
    const usual = list.sort((a, b) => {
      if (a.id === "arayes-special") return -1;
      if (b.id === "arayes-special") return 1;
      if (a.id === "friends-mix") return -1;
      if (b.id === "friends-mix") return 1;
      return 0;
    });
    // Before all of them, quietly: sides and drinks the customer hesitated over
    // in this order (opened and closed, or took out of the cart). Not burgers.
    const hesitated = hesitatedItemIds()
      .map((id) => menuItems.find((m) => m.id === id))
      .filter((m): m is MenuItem => !!m && !inCartMenuIds.has(m.id) && (m.category === "side" || m.category === "drink"))
      .filter((m) => {
        const subs = drinkSubOptions[m.id];
        if (subs && subs.length > 0) return subs.some((s) => isAvailable(drinkToAvailabilityId[s.id] || s.id));
        return isAvailable(drinkToAvailabilityId[m.id] || m.id);
      });
    const seen = new Set(hesitated.map((m) => m.id));
    return [...hesitated, ...usual.filter((m) => !seen.has(m.id))];
  }, [items, isAvailable]);

  const handleRecommendationAdd = (item: MenuItem) => {
    // If the drink has variants (cans, bottles, beers), open the selector
    if (item.category === "drink" && drinkSubOptions[item.id] && onSelectDrink) {
      onSelectDrink(item);
      return;
    }
    onQuickAdd(item);
  };

  // Theme tokens - kiosk uses a high-contrast light theme for visibility on
  // the kiosk screen; website keeps the app theme.
  const th = isKiosk
    ? {
        drawerBg: "bg-white",
        cardBg: "bg-white",
        headerBg: "bg-white",
        border: "border-gray-200",
        textMain: "text-gray-900",
        textMuted: "text-gray-500",
        secondary: "bg-gray-100",
        secondaryHover: "hover:bg-gray-200",
        qtySecondary: "bg-gray-100",
        addMoreBg: "bg-gray-50",
        addMoreBorder: "border-gray-200",
        addMoreHover: "hover:bg-gray-100",
        destructiveBg: "bg-red-50",
        destructiveText: "text-red-600",
        destructiveHover: "hover:bg-red-100",
        closedBannerBg: "bg-amber-50",
        closedBannerBorder: "border-amber-200",
        closedBannerText: "text-amber-900",
      }
    : {
        drawerBg: "bg-background",
        cardBg: "bg-card",
        headerBg: "bg-card",
        border: "border-border",
        textMain: "text-foreground",
        textMuted: "text-muted-foreground",
        secondary: "bg-secondary",
        secondaryHover: "hover:bg-border",
        qtySecondary: "bg-secondary",
        addMoreBg: "bg-secondary",
        addMoreBorder: "border-border",
        addMoreHover: "hover:bg-border",
        destructiveBg: "bg-destructive/10",
        destructiveText: "text-destructive",
        destructiveHover: "hover:bg-destructive/20",
        closedBannerBg: "bg-amber-100 dark:bg-amber-950",
        closedBannerBorder: "border-amber-200 dark:border-amber-800",
        closedBannerText: "text-amber-900 dark:text-amber-100",
      };

  // Size tokens - kiosk uses larger touch targets, website uses compact sizes
  const sz = isKiosk
    ? {
        headerPad: "p-6",
        backIcon: 28,
        backText: "text-lg",
        title: "text-3xl",
        titleIcon: 32,
        closeIcon: 32,
        contentPad: "p-6 space-y-4",
        emptyText: "text-2xl mt-20",
        cardPad: "p-5",
        cardGap: "gap-4",
        img: "w-24 h-24 rounded-xl",
        imgFallbackText: "text-4xl",
        itemName: "text-xl",
        itemPrice: "text-xl",
        modText: "text-sm",
        qtyBtn: "w-12 h-12",
        qtyIcon: 22,
        qtyNum: "text-2xl w-10",
        addMoreBtn: "py-5 text-xl",
        addMoreIcon: 26,
        recHeaderPad: "px-6 mb-4",
        recIcon: 26,
        recTitle: "text-2xl",
        recCardWidth: "w-44",
        recName: "text-base",
        recPrice: "text-lg",
        recBtn: "py-3 text-lg",
        recBtnIcon: 22,
        bottomPad: "p-5",
        bottomCount: "text-sm",
        bottomTotal: "text-3xl",
        ckBtn: "py-5 px-10 text-2xl",
      }
    : {
        headerPad: "p-4",
        backIcon: 22,
        backText: "text-sm",
        title: "text-xl",
        titleIcon: 24,
        closeIcon: 26,
        contentPad: "p-4 space-y-3",
        emptyText: "text-base mt-16",
        cardPad: "p-3",
        cardGap: "gap-3",
        img: "w-20 h-20 rounded-lg",
        imgFallbackText: "text-3xl",
        itemName: "text-base",
        itemPrice: "text-base",
        modText: "text-xs",
        qtyBtn: "w-10 h-10",
        qtyIcon: 18,
        qtyNum: "text-lg w-8",
        addMoreBtn: "py-3 text-base",
        addMoreIcon: 20,
        recHeaderPad: "px-4 mb-3",
        recIcon: 20,
        recTitle: "text-lg",
        recCardWidth: "w-36",
        recName: "text-sm",
        recPrice: "text-base",
        recBtn: "py-2.5 text-base",
        recBtnIcon: 18,
        bottomPad: "p-4",
        bottomCount: "text-xs",
        bottomTotal: "text-2xl",
        ckBtn: "py-3 px-6 text-lg",
      };

  // On website, drawer slides from the right but capped to a sensible width
  const drawerWidth = isKiosk ? "w-full" : "w-full sm:max-w-md";

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black z-40"
          />
          <motion.div
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className={`big-sheet fixed top-0 right-0 h-full ${drawerWidth} ${th.drawerBg} z-50 shadow-2xl flex flex-col pwa-safe-screen`}
            dir="rtl"
          >
            {/* Header */}
            <div className={`large-wrap flex-none flex items-center justify-between ${sz.headerPad} ${th.headerBg} border-b ${th.border}`}>
              <button
                onClick={onClose}
                className={`flex items-center gap-2 ${th.textMuted} hover:${th.textMain} transition-colors`}
              >
                <ArrowRight size={sz.backIcon} />
                <span className={`${sz.backText} font-bold`}>לתפריט</span>
              </button>
              <h2 className={`${sz.title} font-black flex items-center gap-2 ${th.textMain}`}>
                <ShoppingBag size={sz.titleIcon} className="text-primary" />
                ההזמנה שלך
              </h2>
              <div className="flex items-center gap-3">
                <AccessibilitySlot className={isKiosk ? "h-14 w-14" : "h-9 w-9"} />
                <button
                  onClick={onClose}
                  className={`${th.textMuted} hover:${th.textMain}`}
                  aria-label="סגור"
                >
                  <X size={sz.closeIcon} />
                </button>
              </div>
            </div>

            {isClosed && (
              <div className={`flex-none ${th.closedBannerBg} border-b ${th.closedBannerBorder} px-5 py-3`}>
                <p className={`text-center ${th.closedBannerText} font-black text-sm md:text-base`}>
                  ⚠️ המטבח סגור כרגע להזמנות. ההזמנה תישמר אצלכם - חזרו ושלחו אותה בעצמכם כשנפתח.
                </p>
              </div>
            )}

            {/* Scrollable content */}
            <div className="flex-1 overflow-y-auto pb-40">
              {/* Cart items */}
              <div className={sz.contentPad}>
                {items.length === 0 ? (
                  <p className={`text-center ${th.textMuted} ${sz.emptyText}`}>העגלה ריקה</p>
                ) : (
                  items.map((item) => {
                    if (sharedLines.has(item.id)) return null; // said on its burger's line
                    const shared = isKiosk ? [] : drinksWith(item, items);
                    const change = (delta: number) => [item, ...shared].forEach((l) => onUpdateQuantity(l.id, delta));
                    const named = !!onNameItem && !item.dealBurgers && canDrawDish(item);
                    const drink = lineDrinkImage(item.menuItemId, item.name);
                    // "התמונות אנימציה שלנו" for fries, waffle fries, rings and the mix (owner's choice)
                    const tray = isKiosk ? undefined : sidePicture(item.menuItemId);
                    const img = drink ?? tray ?? menuImages[item.menuItemId];
                    return (
                      <div
                        key={item.id}
                        className={`${th.cardBg} rounded-2xl ${sz.cardPad} shadow-sm border ${th.border} cart-row flex ${sz.cardGap}`}
                      >
                        {/* The dish as it was ordered; other items keep their menu photo */}
                        {canDrawDish(item) ? (
                          // on the site a drink of its own line stands beside the burger; fries show only on their own (owner's choice)
                          <CartDishPicture item={item} basket={isKiosk ? items : shared} size={isKiosk ? 112 : 80} isAvailable={isAvailable} />
                        ) : img ? (
                          <img
                            src={img}
                            alt={item.name}
                            className={`${sz.img} ${drink || tray ? "bg-white object-contain p-1.5" : "object-cover"} flex-none`}
                            loading="lazy"
                          />
                        ) : (
                          <div className={`${sz.img} ${th.secondary} flex items-center justify-center ${sz.imgFallbackText} flex-none`}>
                            🍔
                          </div>
                        )}

                        {/* Details */}
                        <div className="relative flex-1 min-w-0">
                          <div className="large-wrap flex items-start justify-between gap-2 mb-1">
                            <h3 className={`${sz.itemName} font-black leading-tight ${th.textMain}`}>{[isKiosk ? item.name : dishName(item), ...shared.map(drinkName)].join(" + ")}{!onNameItem && item.ownerName?.trim() && <span className="mr-2 inline-block max-w-[8rem] truncate rounded-full border-2 border-primary px-2.5 py-0.5 align-middle text-[0.8em] text-primary">{item.ownerName.trim()}</span>}</h3>
                            <span className={`${sz.itemPrice} font-black text-primary whitespace-nowrap`}>
                              ₪{[item, ...shared].reduce((sum, l) => sum + getItemTotal(l), 0)}
                            </span>
                          </div>

                          {/* Modifiers - compact list */}
                          <div className={`space-y-1 mb-3 ${named ? "min-h-8 pl-[6.9rem]" : ""}`}>
                            {!item.dealBurgers && (() => {
                              const names = getRemovalNames(item.removals);
                              const noChanges = names.length === 1 && names[0] === "ללא שינויים";
                              if (noChanges) return (
                                <p className={`${sz.modText} ${isKiosk ? "text-green-600" : "text-green-500"}`}>✅ ללא שינויים</p>
                              );
                              const removes = names.filter(n => !n.startsWith("להוסיף"));
                              const adds = names.filter(n => n.startsWith("להוסיף"));
                              return (
                                <>
                                  {removes.length > 0 && (
                                    <p className={`${sz.modText} ${isKiosk ? "text-red-600" : "text-red-400"}`}>{removes.join(", ")}</p>
                                  )}
                                  {adds.length > 0 && (
                                    <p className={`${sz.modText} ${isKiosk ? "text-green-600" : "text-green-500"}`}>{adds.join(", ")}</p>
                                  )}
                                </>
                              );
                            })()}
                            {item.toppings.length > 0 && (
                              <p className={`${sz.modText} text-primary`}>
                                + {getToppingNames(item.toppings).join(", ")}
                              </p>
                            )}
                            {shared.map((l) => (
                              <p key={l.id} className={`${sz.modText} ${th.textMuted}`}>
                                {drinkName(l)} · ₪{getItemTotal(l)} ·{" "}
                                <button type="button" onClick={() => onUpdateQuantity(l.id, -l.quantity)} className="py-1 font-bold underline underline-offset-2" aria-label={`להסיר ${drinkName(l)}`}>להסיר</button>
                              </p>
                            ))}
                            {item.withMeal && (
                              <p className={`${sz.modText} ${th.textMain}`}>
                                🍟🥤 ארוחה עסקית
                                {item.mealSideId &&
                                  ` · ${mealSideOptions.find((s) => s.id === item.mealSideId)?.name}`}
                                {item.mealDrinkId &&
                                  ` · ${mealDrinkOptions.find((d) => d.id === item.mealDrinkId)?.name}`}
                              </p>
                            )}
                            {item.dealBurgers && (
                              <p className={`${sz.modText} ${th.textMuted}`}>
                                {item.dealBurgers.length} המבורגרים
                                {!!item.dealDrinks?.length && ` · ${item.dealDrinks.length} משקאות`}
                              </p>
                            )}
                            {item.dealBurgers && <DealBurgerLines burgers={item.dealBurgers} className={sz.modText} changes={getRemovalNames} toppings={getToppingNames} />}
                          </div>

                          {named && <DishNameTag name={item.ownerName?.trim() || undefined} onChange={(name) => onNameItem?.(item.id, name)} />}

                          {/* Quantity controls + edit */}
                          <div className="cart-controls flex items-center gap-3">
                            {onEditItem && !item.dealBurgers && (
                              <button
                                onClick={() => onEditItem(item.id)}
                                className={`flex items-center gap-1.5 rounded-full ${isKiosk ? 'bg-gray-50 border-2 border-gray-200 text-gray-900 hover:bg-gray-100' : 'bg-background border-2 border-border text-foreground hover:bg-secondary'} transition-colors font-bold ${isKiosk ? 'px-4 py-2.5 text-base' : 'px-3 py-1.5 text-xs'}`}
                                aria-label={`ערוך ${dishName(item)}`}
                              >
                                <Pencil size={isKiosk ? 18 : 12} />
                                ערוך
                              </button>
                            )}
                            <button
                              onClick={() => change(-1)}
                              className={`${sz.qtyBtn} rounded-full ${th.qtySecondary} ${th.secondaryHover} transition-colors flex items-center justify-center active:scale-95 ${th.textMain}`}
                              aria-label={`הפחת ${dishName(item)}`}
                            >
                              <Minus size={sz.qtyIcon} />
                            </button>
                            <span className={`font-black ${sz.qtyNum} text-center ${th.textMain}`}>
                              {item.quantity}
                            </span>
                            <button
                              onClick={() => change(1)}
                              className={`${sz.qtyBtn} rounded-full bg-primary text-primary-foreground hover:opacity-90 transition-opacity flex items-center justify-center active:scale-95`}
                              aria-label={`הוסף ${dishName(item)}`}
                            >
                              <Plus size={sz.qtyIcon} />
                            </button>
                            <button
                              onClick={() => change(-item.quantity)}
                              className={`${sz.qtyBtn} me-auto rounded-full ${th.destructiveBg} ${th.destructiveText} ${th.destructiveHover} transition-colors flex items-center justify-center active:scale-95`}
                              aria-label={`מחק ${dishName(item)}`}
                              title="מחק מנה"
                            >
                              <Trash2 size={sz.qtyIcon} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add another item CTA */}
              {items.length > 0 && (
                <div className={isKiosk ? "px-6" : "px-4"}>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    onClick={onBackToMenu}
                    className={`w-full ${th.addMoreBg} ${th.addMoreHover} ${th.textMain} font-black ${sz.addMoreBtn} rounded-2xl border-2 border-dashed ${th.addMoreBorder} flex items-center justify-center gap-3 transition-colors`}
                  >
                    <Plus size={sz.addMoreIcon} />
                    הוסף עוד מנה
                  </motion.button>
                </div>
              )}

              {/* "הזמן חייל/ת" donation line - editable / removable */}
              {soldierDonation > 0 && (
                <div className={isKiosk ? "px-6" : "px-4"}>
                  <div className={`flex items-center justify-between gap-3 rounded-2xl border-2 border-green-500/40 bg-green-500/10 ${isKiosk ? "p-5" : "p-4"}`}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={isKiosk ? "text-3xl" : "text-2xl"}>🫡</span>
                      <div className="min-w-0">
                        <p className={`font-black ${th.textMain} ${isKiosk ? "text-xl" : "text-base"}`}>הזמן חייל/ת</p>
                        <p className={`${th.textMuted} ${isKiosk ? "text-sm" : "text-xs"}`}>פינוק לחיילים שמגיעים אלינו 💚</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-none">
                      <span className={`font-black text-green-600 ${isKiosk ? "text-2xl" : "text-lg"}`}>₪{soldierDonation}</span>
                      {onEditDonation && (
                        <button
                          onClick={onEditDonation}
                          className={`flex items-center gap-1.5 rounded-full ${isKiosk ? 'bg-gray-50 border-2 border-gray-200 text-gray-900 hover:bg-gray-100 px-4 py-2.5 text-base' : 'bg-background border-2 border-border text-foreground hover:bg-secondary px-3 py-1.5 text-xs'} transition-colors font-bold`}
                          aria-label="שנה סכום"
                        >
                          <Pencil size={isKiosk ? 18 : 12} />
                          שנה
                        </button>
                      )}
                      {onRemoveDonation && (
                        <button
                          onClick={onRemoveDonation}
                          className={`${sz.qtyBtn} rounded-full ${th.destructiveBg} ${th.destructiveText} ${th.destructiveHover} transition-colors flex items-center justify-center active:scale-95`}
                          aria-label="הסר תרומה"
                          title="הסר תרומה"
                        >
                          <Trash2 size={sz.qtyIcon} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Recommendations rail */}
              {recommendations.length > 0 && items.length > 0 && (
                <div className={isKiosk ? "mt-8" : "mt-6"}>
                  <div className={`${sz.recHeaderPad} flex items-center gap-2`}>
                    <Sparkles size={sz.recIcon} className="text-primary" />
                    <h3 className={`${sz.recTitle} font-black ${th.textMain}`}>ממליצים לך להוסיף</h3>
                  </div>

                  {/* Horizontal scroll for quick browsing */}
                  <div className={`overflow-x-auto pb-4 ${isKiosk ? "px-6" : "px-4"}`}>
                    <div className={`flex ${isKiosk ? "gap-4" : "gap-3"} min-w-min`}>
                      {recommendations.map((rec) => {
                        // "התמונות אנימציה שלנו": the cut-out pictures of the animations; what has none keeps its photo
                        const sub = drinkSubOptions[rec.id]?.find((o) => isAvailable(drinkToAvailabilityId[o.id] || o.id));
                        const ours = sidePicture(rec.id) ?? (sub ? drinkOptionImages[sub.id] : drinkPicture(rec.id));
                        const img = ours ?? menuImages[rec.id];
                        const hasVariants = rec.category === "drink" && !!drinkSubOptions[rec.id];
                        return (
                          <div
                            key={rec.id}
                            className={`flex-none ${sz.recCardWidth} ${th.cardBg} rounded-2xl shadow-sm border ${th.border} overflow-hidden flex flex-col`}
                          >
                            {/* The dish as it was ordered; other items keep their menu photo */}
                            <div className={`aspect-square ${th.secondary} flex items-center justify-center overflow-hidden`}>
                              {img ? (
                                <img
                                  src={img}
                                  alt={rec.name}
                                  className={`w-full h-full ${ours ? "bg-white object-contain p-3" : "object-cover"}`}
                                  loading="lazy"
                                />
                              ) : (
                                <span className="text-5xl">
                                  {rec.category === "drink" ? "🥤" : "🍟"}
                                </span>
                              )}
                            </div>

                            {/* Info */}
                            <div className={`${isKiosk ? "p-3" : "p-2.5"} flex-1 flex flex-col`}>
                              <p className={`font-black ${sz.recName} leading-tight mb-1 line-clamp-2 ${th.textMain}`}>
                                {rec.name}
                              </p>
                              <p className={`text-primary font-black ${sz.recPrice} mt-auto`}>
                                ₪{rec.price}
                              </p>
                            </div>

                            {/* Quick-add button */}
                            <button
                              onClick={() => handleRecommendationAdd(rec)}
                              className={`w-full bg-primary text-primary-foreground ${sz.recBtn} font-black flex items-center justify-center gap-2 hover:opacity-90 transition-opacity active:scale-[0.98]`}
                              aria-label={`הוסף ${rec.name}`}
                            >
                              <Plus size={sz.recBtnIcon} />
                              {hasVariants ? "בחר" : "הוסף"}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Sticky bottom bar */}
            {items.length > 0 && (
              <div className={`flex-none ${sz.bottomPad} ${th.cardBg} border-t ${th.border} shadow-[0_-4px_20px_rgba(0,0,0,0.08)] pwa-checkout-bar`}>
                <div className="large-wrap flex items-center justify-between mb-1">
                  <div>
                    <p className={`${sz.bottomCount} ${th.textMuted}`}>{totalCount} פריטים</p>
                    <p className={`${sz.bottomTotal} font-black ${th.textMain}`}>₪{total}</p>
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    onClick={onCheckout}
                    className={`finish-order font-black ${sz.ckBtn} rounded-2xl shadow-lg active:opacity-90 ${
                      isClosed
                        ? "bg-amber-500 text-white shadow-amber-500/30"
                        : "bg-primary text-primary-foreground shadow-primary/30"
                    }`}
                  >
                    {isClosed ? "שמור הזמנה לשליחה מאוחרת 💾" : "מעבר לתשלום ←"}
                  </motion.button>
                </div>
              </div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default KioskCartDrawer;
