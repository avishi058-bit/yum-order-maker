import { useState, useEffect, useRef, useCallback, type KeyboardEvent } from "react";
import { scrollKind } from "@/lib/stillMotion";
import { ShoppingBag, Star, Plus } from "lucide-react";
import { menuItems, MenuItem, drinkSubOptions, drinkToAvailabilityId, expandBeerVariants, isBeerVariant, beerVariantParent } from "@/data/menu";
import { menuImages, wideMealPhotos } from "@/data/menuImages";
import { drinkOptionImages } from "@/data/drinkOptionImages";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import Reveal from "@/components/Reveal";
import OpenSide, { opensInPlace } from "@/components/OpenSide";
import { sidePicture } from "@/lib/besideBurger";
import { noteHesitation } from "@/lib/hesitation";
import { stripsText } from "@/lib/stripsMeat";
import { look } from "@/lib/look";

/** The tidy looks do without the little pictures in the headings. */
const plain = (t: string) => (look ? t.replace(/^\P{L}+/u, "") : t);

// `chip` is the short name on the website's category chips (3 per row);
// `label` stays the section heading and the kiosk tab.
const categories = [
  { key: "burger" as const, label: "🍔 ההמבורגרים שלנו", chip: "🍔 המבורגרים" },
  { key: "meal" as const, label: "🍽️ ארוחות עסקיות", chip: "🍽️ ארוחות" },
  { key: "side" as const, label: "🍟 צ׳יפס ותוספות", chip: "🍟 צ׳יפס" },
  { key: "drink" as const, label: "🥤 שתייה", chip: "🥤 שתייה" },
  { key: "beer" as const, label: "🍺 בירות", chip: "🍺 בירות" },
  { key: "deal" as const, label: "🤝 דילים", chip: "🤝 דילים" },
];

const matchesCategory = (item: MenuItem, key: typeof categories[number]["key"]) => {
  if (key === "beer") return item.category === "drink" && item.id.startsWith("beer-");
  if (key === "drink") return item.category === "drink" && !item.id.startsWith("beer-");
  // Show the 3-quarters arayes also at the end of the burgers section.
  if (key === "burger") return item.category === "burger" || item.id === "arayes-special";
  return item.category === key;
};

// Some menu items use a different ID than the availability row in the DB.
const menuItemAvailabilityAlias: Record<string, string> = {
  "beer-weiss": "drink-weiss",
  "beer-shapira": "drink-shapira",
  "beer-maccabi": "drink-maccabi",
};
const availabilityIdFor = (id: string) => menuItemAvailabilityAlias[id] ?? id;

const needsCustomization = (item: MenuItem) =>
  item.category === "burger" || item.category === "meal" || item.id === "friends-deal" || (item.category === "drink" && !!drinkSubOptions[item.id]);



const MenuCard = ({ item, onAdd, isKiosk = false, fontScale = 1, nameOverride, descOverride, browseOnly = false, inCart = 0, eagerImage = false, imageOverride }: { item: MenuItem; onAdd: (item: MenuItem, card?: HTMLElement | null) => void; isKiosk?: boolean; fontScale?: number; nameOverride?: string; descOverride?: string; browseOnly?: boolean; inCart?: number; eagerImage?: boolean; imageOverride?: string }) => {
  const image = imageOverride ?? menuImages[item.id];
  const displayName = nameOverride || item.name;
  const displayDesc = stripsText(descOverride || item.description);
  const cardRef = useRef<HTMLDivElement>(null);

  // Tapping a card only OPENS the item flow (preview / customizer).
  // No "added to cart" feedback here - the confirmation animation belongs to
  // the actual add action inside the preview/customizer modal.
  const handleAdd = () => {
    if (browseOnly) return;
    onAdd(item, cardRef.current);
  };

  // Fixed kiosk card height - locks every row to identical dimensions so no
  // card can grow/shrink based on text length, font load, or image presence.
  // This is the root cause of scroll "jumping" when scrolling through smash
  // burgers (longer descriptions wrap differently than shorter items).
  const kioskMinHeight = "calc(var(--kiosk-card-img-size, 176px) + 48px)"; // image + py-6*2

  return (
    <div
      ref={cardRef}
      onClick={handleAdd}
      data-menu-row={item.id}
      {...(!browseOnly && !isKiosk ? {
        role: "button", tabIndex: 0,
        onKeyDown: (e: KeyboardEvent) => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); handleAdd(); } },
      } : {})}
      className={`group relative overflow-hidden transition-colors border-b flex items-center focus-visible:outline focus-visible:outline-[3px] focus-visible:-outline-offset-[3px] focus-visible:outline-primary ${browseOnly ? "cursor-default" : "cursor-pointer"} ${
        isKiosk
          ? "bg-white text-gray-900 active:bg-gray-100 border-gray-200 py-6 px-5 gap-6"
          : "bg-card text-foreground active:bg-secondary/50 border-border py-4 px-2 gap-4"
      }`}
      dir="rtl"
      style={{
        // contain: layout prevents this card's internal reflows from affecting
        // the scroll position or sibling cards. content-visibility:auto lets
        // the browser skip rendering offscreen cards entirely.
        contain: "layout style",
        ...(isKiosk ? { minHeight: kioskMinHeight } : {}),
      }}
    >
      {/* Text content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          {item.badge && <span className={`flex-shrink-0 ${isKiosk ? "text-3xl" : "text-lg"}`}>{item.badge}</span>}
          <h3 className="font-bold break-words" style={{ fontSize: isKiosk ? `${24 * fontScale}px` : `${1 * fontScale}rem` }}>{displayName}</h3>
          {item.weight && (
            <span className={`flex-shrink-0 px-2 py-0.5 rounded-full ${isKiosk ? "text-base bg-gray-200 text-gray-700" : "text-xs text-muted-foreground bg-secondary"}`}>
              {item.weight}
            </span>
          )}
          {item.special && !image && (
            <span className="flex-shrink-0 inline-flex items-center gap-1 text-[0.625rem] font-bold bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
              <Star size={9} fill="currentColor" />
              ספיישל
            </span>
          )}
          {(item.popular || item.specialOfMonth) && !image && (
            <span className="flex-shrink-0 inline-flex items-center gap-1 text-[0.625rem] font-bold bg-primary text-primary-foreground px-2 py-0.5 rounded-full">
              <Star size={9} fill="currentColor" />
              {item.specialOfMonth ? "ספיישל החודש" : "פופולארי"}
            </span>
          )}
          {item.id === "arayes-special" && !image && (
            <span className="flex-shrink-0 inline-flex items-center gap-1 text-[0.625rem] font-bold bg-green-700 text-white px-2 py-0.5 rounded-full">
              <Star size={9} fill="currentColor" />
              מלאי מוגבל
            </span>
          )}
        </div>
        <p
          className={`leading-relaxed line-clamp-2 ${isKiosk ? "text-gray-600" : "text-muted-foreground"}`}
          style={{
            fontSize: isKiosk ? `${18 * fontScale}px` : `${0.875 * fontScale}rem`,
            marginBottom: isKiosk ? 12 : 8,
            // Reserve exactly 2 lines of vertical space so descriptions of
            // varying length don't change the card's height. 1.6 ≈ leading-relaxed.
            minHeight: isKiosk ? `${18 * fontScale * 1.6 * 2}px` : `${0.875 * fontScale * 1.6 * 2}rem`,
          }}
        >
          {displayDesc}
        </p>
        <span className="text-primary font-bold" style={{ fontSize: isKiosk ? `${24 * fontScale}px` : `${1.125 * fontScale}rem` }}>₪{item.price}</span>
        {!isKiosk && inCart > 0 && (
          <span className="mr-2 inline-flex items-center gap-1 rounded-full bg-green-700 px-2.5 py-0.5 align-middle text-xs font-black text-white">
            ✓ {inCart} בהזמנה
          </span>
        )}
      </div>

      {/* Image - kiosk size is admin-controlled via CSS var.
          Container ALWAYS renders with FIXED dimensions (even when no image
          exists) so every card in the list has the same height - eliminates
          scroll jump caused by some items having images and others not. */}
      <div
        className={`relative flex-shrink-0 ${isKiosk ? "" : wideMealPhotos[item.id] ? "menu-thumb menu-thumb-wide w-36 h-28" : "menu-thumb w-28 h-28"}`}
        style={
          isKiosk
            ? { width: "var(--kiosk-card-img-size, 176px)", height: "var(--kiosk-card-img-size, 176px)" }
            : undefined
        }
      >
        <div className={`w-full h-full rounded-xl overflow-hidden flex items-center justify-center ${imageOverride || item.category === "drink" ? "bg-white" : "bg-muted"}`}>
          {image ? (
            <img
              src={image}
              alt={item.name}
              width={isKiosk ? 176 : 112}
              height={isKiosk ? 176 : 112}
              // Beer bottles: whole bottle on white; dishes fill the frame.
              className={`w-full h-full ${imageOverride || item.category === "drink" ? "object-contain p-1.5" : "object-cover"}`}
              loading={isKiosk || eagerImage ? "eager" : "lazy"}
              decoding={isKiosk ? "sync" : "async"}
              // High fetch priority on kiosk (and the first website cards) so
              // images aren't deprioritized behind fonts / chunks on first paint.
              {...(isKiosk || eagerImage ? { fetchpriority: "high" as const } : {})}
              // Stale PWA/browser caches can hold a dead asset URL - retry once
              // with a cache-busting query before giving up.
              onError={(e) => {
                const el = e.currentTarget;
                if (el.dataset.retried) return;
                el.dataset.retried = "1";
                el.src = `${image}${image.includes("?") ? "&" : "?"}v=${Date.now()}`;
              }}
              style={isKiosk ? { transform: "scale(var(--kiosk-image-scale, 1))", transformOrigin: "center" } : wideMealPhotos[item.id] ? { objectPosition: `${wideMealPhotos[item.id]} 50%` } : undefined}
            />

          ) : (
            // Placeholder keeps the same fixed footprint as a real image,
            // so cards without an image don't change the row height.
            <span className={`${isKiosk ? "text-gray-400/60 text-5xl" : "text-muted-foreground/60 text-3xl"}`} aria-hidden>
              {item.badge || "🍽️"}
            </span>
          )}
        </div>
        {item.special && image && (
          <span className="absolute -right-3 top-2 inline-flex items-center gap-1 text-[0.625rem] font-bold bg-primary text-primary-foreground px-2 py-0.5 rounded-full shadow-md z-10">
            <Star size={9} fill="currentColor" />
            ספיישל
          </span>
        )}
        {(item.popular || item.specialOfMonth) && image && (
          <span className="absolute -right-3 top-2 inline-flex items-center gap-1 text-[0.625rem] font-bold bg-primary text-primary-foreground px-2 py-0.5 rounded-full shadow-md z-10">
            <Star size={9} fill="currentColor" />
            {item.specialOfMonth ? "ספיישל החודש" : "פופולארי"}
          </span>
        )}
        {item.id === "arayes-special" && image && (
          <span className="absolute -right-3 top-2 inline-flex items-center gap-1 text-[0.625rem] font-bold bg-green-700 text-white px-2 py-0.5 rounded-full shadow-md z-10">
            <Star size={9} fill="currentColor" />
            מלאי מוגבל
          </span>
        )}
      </div>

    </div>
  );
};

/**
 * Kiosk tile - the chosen direction: a square card whose photo fills the tile
 * width, the item name in bold under the photo, the dish's ingredients in
 * smaller (but still readable) text under the name, and the price + a "+"
 * affordance pinned to the bottom of the card.
 */
const KioskTile = ({ item, onAdd, fontScale = 1, nameOverride, descOverride, browseOnly = false, imageOverride }: { item: MenuItem; onAdd: (item: MenuItem) => void; fontScale?: number; nameOverride?: string; descOverride?: string; browseOnly?: boolean; imageOverride?: string }) => {
  const image = imageOverride ?? menuImages[item.id];
  const displayName = nameOverride || item.name;
  const displayDesc = stripsText(descOverride || item.description);
  const ingSize = 17 * fontScale;
  const isDrink = item.category === "drink";

  const handleAdd = () => {
    if (browseOnly) return;
    onAdd(item);
  };

  return (
    <div
      onClick={handleAdd}
      dir="rtl"
      className={`bg-white rounded-xl overflow-hidden border border-gray-100 flex flex-col shadow-sm transition-transform duration-150 active:scale-[0.98] active:shadow-md ${browseOnly ? "cursor-default" : "cursor-pointer"}`}
      style={{
        // keep this tile's internal reflows from moving the rest of the grid
        contain: "layout style",
      }}
    >
      {/* The source food photos are landscape. Keeping their native 16:9 ratio
          avoids enlarging and heavily cropping them, so they look sharper. */}
      <div className={`relative w-full aspect-video overflow-hidden ${imageOverride || isDrink ? "bg-white" : "bg-muted"} ${isDrink ? "p-3" : ""}`}>
        {image ? (
          <img
            src={image}
            alt={item.name}
            width={800}
            height={450}
            className={`w-full h-full ${isDrink ? "object-contain" : "object-cover"}`}
            loading="eager"
            decoding="sync"
            {...{ fetchpriority: "high" as const }}
            // Stale PWA/browser caches can hold a dead asset URL - retry once
            // with a cache-busting query before giving up.
            onError={(e) => {
              const el = e.currentTarget;
              if (el.dataset.retried) return;
              el.dataset.retried = "1";
              el.src = `${image}${image.includes("?") ? "&" : "?"}v=${Date.now()}`;
            }}
          />
        ) : (
          <span className="w-full h-full flex items-center justify-center text-6xl text-gray-400/60" aria-hidden>
            {item.badge || "🍽️"}
          </span>
        )}

        {/* Status tags - kept small so they never compete with the photo */}
        <div className="absolute top-2 right-2 flex flex-col items-end gap-1">
          {item.special && (
            <span className="inline-flex items-center gap-1 bg-foreground text-background text-xs font-bold px-2.5 py-1 rounded-full">
              <Star size={11} fill="currentColor" />
              ספיישל
            </span>
          )}
          {(item.popular || item.specialOfMonth) && (
            <span className="inline-flex items-center gap-1 bg-primary text-primary-foreground text-xs font-bold px-2.5 py-1 rounded-full">
              <Star size={11} fill="currentColor" />
              {item.specialOfMonth ? "ספיישל החודש" : "פופולארי"}
            </span>
          )}
          {item.id === "arayes-special" && (
            <span className="inline-flex items-center gap-1 bg-green-600 text-white text-xs font-bold px-2.5 py-1 rounded-full">
              <Star size={11} fill="currentColor" />
              מלאי מוגבל
            </span>
          )}
        </div>
        {item.badge && (
          <span className="absolute top-2 left-2 text-2xl drop-shadow-md" aria-hidden>
            {item.badge}
          </span>
        )}
      </div>

      {/* Text block: bold name, ingredients under it, price pinned to the bottom */}
      <div className="p-3.5 flex flex-col flex-1">
        <div className="flex items-start justify-between gap-2">
          <h3
            className="font-extrabold text-gray-900 leading-tight line-clamp-2 break-words"
            style={{
              fontSize: `${23 * fontScale}px`,
              // Reserve exactly 2 lines so a one-word name doesn't shrink the tile
              minHeight: `${23 * fontScale * 1.25 * 2}px`,
            }}
          >
            {displayName}
          </h3>
          {item.weight && (
            <span className="flex-shrink-0 text-gray-400 font-semibold mt-1.5 whitespace-nowrap" style={{ fontSize: `${14 * fontScale}px` }}>
              {item.weight}
            </span>
          )}
        </div>
        <p
          className="text-gray-500 leading-relaxed line-clamp-2 mt-1.5"
          style={{
            fontSize: `${ingSize}px`,
            // Reserve exactly 2 lines so ingredient length never changes tile height
            minHeight: `${ingSize * 1.6 * 2}px`,
          }}
        >
          {displayDesc}
        </p>
        <div className="mt-auto pt-3 flex items-center justify-between">
          <span className="text-primary font-black" style={{ fontSize: `${25 * fontScale}px` }}>₪{item.price}</span>
          <span className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shadow-md flex-shrink-0" aria-hidden>
            <Plus size={20} strokeWidth={3} />
          </span>
        </div>
      </div>
    </div>
  );
};

/** Website drinks: a small tile (picture, name, price), three in a row, like a
 *  fridge shelf - customers pick by the can. One tap adds it. */
const DrinkTile = ({ name, price, image, inCart = 0, onAdd, browseOnly, isKiosk = false }: { name: string; price: number; image?: string; inCart?: number; onAdd: () => void; browseOnly?: boolean; isKiosk?: boolean }) => (
  <button
    type="button"
    onClick={() => { if (!browseOnly) onAdd(); }}
    className={`relative flex flex-col items-center rounded-xl active:scale-[0.97] transition-transform ${isKiosk ? "bg-white border-2 border-gray-200 p-3 pb-4" : "bg-card border border-border p-1.5 pb-2"}`}
    dir="rtl"
  >
    <span className="relative block w-full aspect-square rounded-lg bg-white overflow-hidden">
      {image && <img src={image} alt={name} className="absolute inset-0 w-full h-full object-contain p-1.5" loading="lazy" decoding="async" />}
    </span>
    {/* Fixed two-line name height, so every tile in the grid is the same size */}
    <span className={`mt-1.5 h-[2.2em] flex items-center justify-center font-bold leading-[1.1] text-center line-clamp-2 ${isKiosk ? "text-[1.25rem] text-gray-900" : "text-[0.8125rem] text-foreground"}`}>{name}</span>
    <span className={`font-black text-primary ${isKiosk ? "text-[1.25rem]" : "text-sm"}`}>₪{price}</span>
    {inCart > 0 && (
      <span className="absolute top-1 left-1 min-w-[22px] h-[22px] px-1 rounded-full bg-green-700 text-white text-xs font-black flex items-center justify-center">
        {inCart}
      </span>
    )}
  </button>
);

const MenuSection = ({ onAddItem, dineIn, onDineInChange, isAvailable, isKiosk = false, browseOnly = false, cartCounts, onAddBeer, onAddSide }: { onAddItem: (item: MenuItem) => void; dineIn: boolean | null; onDineInChange: (val: boolean) => void; isAvailable: (id: string) => boolean; isKiosk?: boolean; browseOnly?: boolean; cartCounts?: Record<string, number>; onAddBeer?: (item: MenuItem, beerName: string) => void; onAddSide?: (item: MenuItem, quantity: number) => void }) => {
  // The site: a fried side opens in its place in the menu, one at a time.
  const [openSide, setOpenSide] = useState<{ id: string; from: number } | null>(null);
  // The keyboard and the screen reader go back to the row they opened
  const backToRow = (id: string) => requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-menu-row="${id}"]`)?.focus({ preventScroll: true }));
  const tapSide = (item: MenuItem, card?: HTMLElement | null) => {
    if (!onAddSide || !card || !opensInPlace(item)) { onAddItem(item); return; }
    if (openSide) noteHesitation(openSide.id);
    setOpenSide({ id: item.id, from: card.getBoundingClientRect().top });
  };
  // How many of an item are in the order; a burger card also counts it as a meal.
  const inCartFor = (id: string) =>
    (cartCounts?.[id] ?? 0) +
    menuItems.filter((m) => m.baseBurgerId === id && m.category === "meal").reduce((n, m) => n + (cartCounts?.[m.id] ?? 0), 0);
  const { settings } = useSiteSettings();
  const fontScale = isKiosk ? settings.kiosk_font_scale : settings.website_font_scale;
  type CategoryKey = typeof categories[number]["key"];
  const [activeCategory, setActiveCategory] = useState<CategoryKey>(categories[0].key);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const tabsRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const isScrollingToCategory = useRef(false);

  // Keep the active tab visible inside the horizontally scrollable tabs strip
  useEffect(() => {
    const container = tabsRef.current;
    const btn = tabRefs.current[activeCategory];
    if (!container || !btn) return;
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    // Center the active button within the visible area of the strip
    const offset = (bRect.left + bRect.right) / 2 - (cRect.left + cRect.right) / 2;
    container.scrollBy({ left: offset, behavior: scrollKind() });
  }, [activeCategory]);

  // Intersection observer for auto-highlighting active category.
  // Debounced via rAF + timeout so state updates don't fire mid-scroll -
  // setState during scroll forces React to reconcile the sticky tab bar
  // and was causing visible scroll "jumps" between menu sections.
  useEffect(() => {
    let pendingKey: string | null = null;
    let timeoutId: number | null = null;

    const observer = new IntersectionObserver(
      (entries) => {
        if (isScrollingToCategory.current) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const key = entry.target.getAttribute("data-category");
            if (key) pendingKey = key;
          }
        }
        if (timeoutId) window.clearTimeout(timeoutId);
        timeoutId = window.setTimeout(() => {
          if (pendingKey) {
            setActiveCategory((prev) => (prev === pendingKey ? prev : (pendingKey as CategoryKey)));
          }
        }, 120);
      },
      { rootMargin: "-120px 0px -60% 0px", threshold: 0.1 }
    );

    Object.values(sectionRefs.current).forEach((el) => {
      if (el) observer.observe(el);
    });

    return () => {
      observer.disconnect();
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, []);

  const scrollToCategory = useCallback((key: string) => {
    setActiveCategory(key as CategoryKey);
    const el = sectionRefs.current[key];
    if (el) {
      isScrollingToCategory.current = true;
      el.scrollIntoView({ behavior: scrollKind(), block: "start" });
      setTimeout(() => {
        isScrollingToCategory.current = false;
      }, 800);
    }
  }, []);

  // Filter categories that have available items
  const visibleCategories = categories.filter(
    (cat) => menuItems.some((i) => matchesCategory(i, cat.key) && isAvailable(availabilityIdFor(i.id)))
  );

  useEffect(() => {
    if (!visibleCategories.some((category) => category.key === activeCategory)) {
      const firstCategory = visibleCategories[0];
      if (firstCategory) setActiveCategory(firstCategory.key);
    }
  }, [activeCategory, visibleCategories]);

  const getItemsForCategory = (key: CategoryKey) => {
    let items = menuItems.filter((item) => matchesCategory(item, key) && isAvailable(availabilityIdFor(item.id)));
    if (settings.menu_order && settings.menu_order.length > 0) {
      items = [...items].sort((a, b) => {
        const idxA = settings.menu_order.indexOf(a.id);
        const idxB = settings.menu_order.indexOf(b.id);
        return (idxA === -1 ? 9999 : idxA) - (idxB === -1 ? 9999 : idxB);
      });
    }
    if (key === "beer") {
      // No "בירה" / "בירה פרימיום" groups: every beer gets its own card.
      items = items.flatMap((item) => {
        const variants = expandBeerVariants(item);
        if (!variants) return [item];
        return variants.filter((v) => isAvailable(drinkToAvailabilityId[v.id] ?? v.id));
      });
    }
    if (key === "burger") {
      items = [...items].sort((a, b) => {
        if (a.id === "arayes-special") return 1;
        if (b.id === "arayes-special") return -1;
        return 0;
      });
    }
    return items;
  };

  return (
    <section id="menu" className={`${isKiosk ? 'w-full max-w-none px-2 pt-4 pb-32 bg-white' : 'mx-auto max-w-2xl px-4 py-16'}`}>
      {/* Dine-in / Takeaway toggle removed from kiosk - now at end of flow */}

      {/* Sticky category tabs - kiosk + website (different sizing).
          NOTE: backdrop-blur removed - it caused per-frame re-sampling of the
          scrolling content underneath, producing jitter on the kiosk. Solid
          background is cheaper and visually equivalent here. */}
      <div
        className={`menu-bar sticky z-50 ${isKiosk ? "bg-white border-b border-gray-200" : "bg-background border-b border-border"} ${
          isKiosk
            ? "top-0 -mx-2 px-2 pt-4 pb-0 mb-6"
            : "-mx-4 px-4 pb-2 mb-6"
        }`}
        style={
          isKiosk
            ? undefined
            : { top: "var(--status-bar-h, 0px)", paddingTop: "0.5rem" }
        }
      >
        {/* Website: every category visible at once (3 x 2 grid), so fries,
            drinks and beers are not hidden off-screen. Kiosk keeps the scrolling row. */}
        <div ref={tabsRef} className={isKiosk ? "flex overflow-x-auto no-scrollbar gap-8" : look ? "menu-tabs flex justify-between gap-0.5" : "grid grid-cols-3 gap-1.5"} dir="rtl">

          {visibleCategories.map((cat) => {
            const active = activeCategory === cat.key;
            return (
              <button
                key={cat.key}
                ref={(el) => { tabRefs.current[cat.key] = el; }}
                onClick={() => scrollToCategory(cat.key)}
                className={`relative whitespace-nowrap font-bold transition-all flex-shrink-0 ${
                  isKiosk
                    ? `px-1 pb-3 text-2xl border-b-4 ${
                        active ? "text-primary border-primary" : "text-gray-400 border-transparent"
                      }`
                    : `rounded-full ${look ? "px-2 text-[0.8125rem]" : "px-1.5 text-sm"} py-2 text-center ${
                        active ? "text-primary-foreground" : "text-muted-foreground hover:bg-secondary"
                      }`
                }`}
              >
                {active && !isKiosk && (
                  <div className="absolute inset-0 bg-primary rounded-full" />
                )}
                <span className="relative z-10">{isKiosk ? cat.label : plain(cat.chip)}</span>
              </button>
            );
          })}
        </div>
      </div>

      {categories.map((cat) => {
        const items = getItemsForCategory(cat.key);
        if (items.length === 0) return null;
        return (
          <div
            key={cat.key}
            ref={(el) => { sectionRefs.current[cat.key] = el; }}
            data-category={cat.key}
            className={`mb-10 ${isKiosk ? "scroll-mt-28" : "scroll-mt-40"}`}
          >
            {isKiosk ? (
              <h3 className={`font-bold mb-4 text-primary text-right`} style={{ fontSize: `${28 * fontScale}px` }}>{cat.label}</h3>
            ) : (
              <Reveal distance={12} fade={false}>
                <h3 className={`font-bold mb-4 text-primary text-right`} style={{ fontSize: `${24 * fontScale}px` }}>{plain(cat.label)}</h3>
              </Reveal>
            )}
            {isKiosk && cat.key !== "drink" && cat.key !== "beer" ? (
              /* Kiosk: equal 2-column grid of square photo tiles (chosen direction) */
              <div className="grid grid-cols-2 gap-3">
                {items.map((item) => (
                  <KioskTile
                    key={`${cat.key}-${item.id}`}
                    item={item}
                    onAdd={onAddItem}
                    browseOnly={browseOnly}
                    fontScale={fontScale}
                    nameOverride={settings.menu_item_overrides[item.id]?.name || undefined}
                    descOverride={settings.menu_item_overrides[item.id]?.description || undefined}
                  />
                ))}
              </div>
            ) : cat.key === "drink" || cat.key === "beer" ? (
              /* Same shelf as the drink step of a meal: 4 in a row on the kiosk, 3 on a phone */
              <div className={`tile-grid grid ${isKiosk ? "grid-cols-4 gap-3" : "grid-cols-3 gap-2"}`}>
                {items.flatMap((item) => {
                  const subs = onAddBeer ? drinkSubOptions[item.id] : undefined;
                  if (subs) {
                    return subs
                      .filter((b) => { const a = drinkToAvailabilityId[b.id]; return !a || isAvailable(a); })
                      .map((b) => (
                        <DrinkTile
                          isKiosk={isKiosk}
                          key={`variant-${b.id}`}
                          name={b.name}
                          price={item.price}
                          image={drinkOptionImages[b.id] ?? menuImages[item.id]}
                          inCart={cartCounts?.[`name:${item.name} - ${b.name}`] ?? 0}
                          onAdd={() => onAddBeer!(item, b.name)}
                          browseOnly={browseOnly}
                        />
                      ));
                  }
                  return [
                    <DrinkTile
                      isKiosk={isKiosk}
                      key={`${cat.key}-${item.id}`}
                      name={settings.menu_item_overrides[item.id]?.name || item.name}
                      price={item.price}
                      image={menuImages[item.id]}
                      inCart={isBeerVariant(item)
                        ? (cartCounts?.[`name:${beerVariantParent(item)?.name} - ${item.variantName}`] ?? 0)
                        : inCartFor(item.id)}
                      onAdd={() => onAddItem(item)}
                      browseOnly={browseOnly}
                    />,
                  ];
                })}
              </div>
            ) : (
              <div className="divide-y divide-border">
                {items.map((item, i) => (
                  <Reveal key={`${cat.key}-${item.id}`} distance={22} fade={false}>
                    {openSide?.id === item.id && onAddSide ? (
                      <OpenSide
                        item={item}
                        name={settings.menu_item_overrides[item.id]?.name || item.name}
                        desc={settings.menu_item_overrides[item.id]?.description || item.description}
                        from={openSide.from}
                        onAdd={(n) => { setOpenSide(null); onAddSide(item, n); backToRow(item.id); }}
                        onClose={() => { noteHesitation(item.id); setOpenSide(null); backToRow(item.id); }}
                      />
                    ) : <MenuCard
                      item={item}
                      onAdd={cat.key === "side" ? tapSide : onAddItem}
                      imageOverride={onAddSide && opensInPlace(item) ? sidePicture(item.id) : undefined}
                      browseOnly={browseOnly}
                      inCart={isBeerVariant(item)
                        ? (cartCounts?.[`name:${beerVariantParent(item)?.name} - ${item.variantName}`] ?? 0)
                        : inCartFor(item.id)}
                      eagerImage={cat.key === categories[0].key && i < 3}
                      fontScale={fontScale}
                      nameOverride={settings.menu_item_overrides[item.id]?.name || undefined}
                      descOverride={settings.menu_item_overrides[item.id]?.description || undefined}
                    />}
                  </Reveal>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
};

export default MenuSection;
