import AccessibilitySlot from "@/components/AccessibilitySlot";
import { useState, useRef, useCallback, useEffect } from "react";
import { flushSync } from "react-dom";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Minus, Plus, Check } from "lucide-react";
import { MenuItem, menuItems, toppings as staticToppings, Topping, smashBurgerIds, ingredients, mealUpgrade, mealSideOptions, mealDrinkOptions, drinkSubOptions, drinkToAvailabilityId, donenessOptions, DEFAULT_DONENESS, excludedToppingsByItem } from "@/data/menu";
import { useCustomToppings } from "@/lib/customToppingsStore";
import { findTopping } from "@/lib/toppingsLookup";
import { menuImages } from "@/data/menuImages";
import { useAlcoholConsent } from "@/hooks/useAlcoholConsent";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import AlcoholConsentModal from "@/components/AlcoholConsentModal";
import { containsSixtySeven, useSkibidiGuard } from "@/components/SkibidiGuard";
import BurgerBuild from "@/components/BurgerBuild";
import { burgerLayers, canDrawBurger } from "@/lib/burgerStack";
import { RUNTIME_FLAGS } from "@/config/runtimeFlags";
import { buildSize } from "@/lib/dropDish";
import { trayPicture } from "@/lib/carry";
import { besideOf, drinkPicture, sidePicture, type SideItem, sideSize } from "@/lib/besideBurger";
import MealScene from "@/components/MealScene";
import { dishName } from "@/lib/dishName";
import { takeHands } from "@/lib/handOver";
import OfferHands, { type Leaving } from "@/components/OfferHands";
import { mealSideImages, mealDrinkImages, donenessImages, ingredientImages, friendsMixTrioImg } from "@/lib/customizerImages";

export interface ItemCustomizerInitialState {
  quantity: number;
  selectedToppings: string[];
  selectedRemovals: string[];
  withMeal: boolean;
  mealSideId?: string;
  mealDrinkId?: string;
  ownerName?: string;
}

interface ItemCustomizerProps {
  item: MenuItem | null;
  onClose: () => void;
  onConfirm: (item: MenuItem, quantity: number, selectedToppings: string[], selectedRemovals: string[], withMeal: boolean, mealSideId?: string, mealDrinkId?: string, ownerName?: string, sideItems?: SideItem[]) => void;
  isAvailable?: (id: string) => boolean;
  /** Take-away (false) shows the optional "name on the dish" field. */
  dineIn?: boolean | null;
  /** "button": a small optional "add a name" button (1st/2nd burger, or after
   *  the customer skipped). "open": the name field is already open (3rd burger on). */
  nameMode?: "button" | "open";
  /** Called when the field was open and the dish was added without a name. */
  onNameSkipped?: () => void;
  /** When set, the customizer opens with these values prefilled - used for
   *  editing an item already in the cart. */
  initialState?: ItemCustomizerInitialState;
}

type Step = "customize" | "meal-upgrade" | "side-select" | "drink-select" | "extras";

// Hero image collapse parameters (kept tiny - pure transform/opacity, no layout)
const HERO_HEIGHT = 280;          // initial hero height in px (mobile/web)
const HERO_HEIGHT_KIOSK_DEFAULT = 380; // kiosk hero height (admin-tunable via CSS var)
const HERO_MIN_SCALE = 0.55;      // scale at full collapse
const HERO_FADE_DISTANCE = 200;   // px of scroll before image fully fades

// Read the live admin-tuned kiosk hero height from the CSS var (set by useKioskCSSVars).
// Falls back to the default if not present (non-kiosk pages).
const readKioskHeroHeight = () => {
  if (typeof window === "undefined") return HERO_HEIGHT_KIOSK_DEFAULT;
  const raw = getComputedStyle(document.documentElement).getPropertyValue("--kiosk-image-h").trim();
  const n = parseFloat(raw);
  return Number.isFinite(n) && n > 0 ? n : HERO_HEIGHT_KIOSK_DEFAULT;
};

// Drag-to-close parameters
const DRAG_CLOSE_THRESHOLD = 120; // px the user must drag down to close
const DRAG_MAX_TRACK = 400;       // cap on drag distance (resistance)

const ItemCustomizer = ({ item, onClose, onConfirm, isAvailable, dineIn, initialState, nameMode = "button", onNameSkipped }: ItemCustomizerProps) => {
  const location = useLocation();
  const isKiosk = location.pathname === "/kiosk";
  const [quantity, setQuantity] = useState(1);
  const [selectedToppings, setSelectedToppings] = useState<string[]>([]);
  const [ingredientState, setIngredientState] = useState<Record<string, boolean>>({});
  const [step, setStep] = useState<Step>("customize");
  const [selectedSide, setSelectedSide] = useState<string>("side-fries");
  const [selectedDrink, setSelectedDrink] = useState<string>("drink-cola");
  const [selectedDoneness, setSelectedDoneness] = useState<string>(DEFAULT_DONENESS);
  // Optional "owner name" - chef sees who each dish belongs to.
  // Asked as the LAST step, and only for take-away orders.
  const [ownerName, setOwnerName] = useState("");
  const [nameStepOpen, setNameStepOpen] = useState(false);
  const [namePopupOpen, setNamePopupOpen] = useState(false);
  const [pendingFinish, setPendingFinish] = useState<{ withMeal: boolean; sideId?: string; drinkId?: string } | null>(null);
  const ownerInputRef = useRef<HTMLInputElement>(null);

  const { trigger: triggerSkibidi } = useSkibidiGuard();
  const alcoholConsent = useAlcoholConsent();
  const [glutenConfirmOpen, setGlutenConfirmOpen] = useState(false);
  // Names of paid toppings auto-removed because they contain gluten
  const [glutenRemovedNotice, setGlutenRemovedNotice] = useState<string[]>([]);
  const [toppingsSeen, setToppingsSeen] = useState(false);
  const toppingsRef = useRef<HTMLDivElement>(null);
  // Optional "side dishes" the user can add alongside a burger (arayes 3/4).
  const [sideItemCounts, setSideItemCounts] = useState<Record<string, number>>({});
  /** Which list the "extras" step shows: "להוסיף רק צ׳יפס" or "להוסיף רק שתייה". */
  const [extrasMode, setExtrasMode] = useState<"fries" | "drinks">("fries");
  // The meal offer: the hand whose thing wasn't chosen takes it away first, then this happens.
  const [offerLeaving, setOfferLeaving] = useState<Leaving>(null);
  const [handsBrought, setHandsBrought] = useState(false);
  useEffect(() => { if (step === "customize" || step === "extras") setHandsBrought(false); }, [step]);
  const afterOffer = useRef<(() => void) | null>(null);
  const offerPicked = (leaving: Leaving, then: () => void) => {
    if (afterOffer.current) return; // already on its way
    afterOffer.current = then;
    setOfferLeaving(leaving);
  };
  const offerLeft = () => { const then = afterOffer.current; afterOffer.current = null; then?.(); };
  useEffect(() => { if (step !== "meal-upgrade") { afterOffer.current = null; setOfferLeaving(null); } }, [step]);
  const customToppings = useCustomToppings();
  const toppings = [...staticToppings, ...customToppings];

  // Prefill state when opening for an EDIT (initialState provided alongside item).
  // We only run this when the item id changes so the user's edits aren't clobbered
  // by re-renders, and we treat a new item-open as a fresh prefill cycle.
  useEffect(() => {
    if (!item) return;
    const itemIsSmash = smashBurgerIds.includes(item.baseBurgerId || item.id);
    if (initialState) {
      setQuantity(initialState.quantity || 1);
      setSelectedToppings(initialState.selectedToppings || []);
      const restoredRemovals = initialState.selectedRemovals || [];
      const donenessFromRemovals = restoredRemovals.find(r => r.startsWith("doneness-"));
      setSelectedDoneness(donenessFromRemovals || DEFAULT_DONENESS);
      // Restore ingredient state from saved removals
      const savedRemovals = restoredRemovals.filter(r => !r.startsWith("doneness-"));
      const restored: Record<string, boolean> = {};
      ingredients.forEach(ing => {
        const def = itemIsSmash ? ing.defaultSmash : ing.defaultRegular;
        // Check if removal is present → ingredient is OFF
        if (savedRemovals.includes(ing.removalId)) {
          restored[ing.id] = false;
        } else if (ing.addId && savedRemovals.includes(ing.addId)) {
          // Addition present → ingredient is ON (from non-default)
          restored[ing.id] = true;
        } else {
          restored[ing.id] = def;
        }
      });
      setIngredientState(restored);
      setSelectedSide(initialState.mealSideId || "side-fries");
      setSelectedDrink(initialState.mealDrinkId || "drink-cola");
      setOwnerName(initialState.ownerName || "");
      setNameStepOpen(false);
      setNamePopupOpen(false);
      setStep("customize");
    } else {
      // Fresh open - start from a clean slate. The sheet can be closed from
      // outside (kiosk idle reset, page actions) without resetState(), so
      // toppings/quantity from a previous burger or customer must not carry over.
      setQuantity(1);
      setSelectedToppings([]);
      setSelectedDoneness(DEFAULT_DONENESS);
      setSelectedSide("side-fries");
      setSelectedDrink("drink-cola");
      setOwnerName("");
      setSideItemCounts({});
      setGlutenRemovedNotice([]);
      setToppingsSeen(false);
      setNameStepOpen(false);
      setNamePopupOpen(false);
      setStep("customize");
      // Fresh open - set defaults
      const defaults: Record<string, boolean> = {};
      ingredients.forEach(ing => {
        defaults[ing.id] = itemIsSmash ? ing.defaultSmash : ing.defaultRegular;
      });
      setIngredientState(defaults);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id]);

  const buildAlcoholDrinkGateItem = (drinkId: string): MenuItem => ({
    id: `beer-${drinkId}`,
    name: "",
    description: "",
    price: 0,
    category: "drink",
  });

  // Helpers used by the drink-select step to gate alcohol selection.
  const isAlcoholDrinkId = (drinkId: string) => {
    const opt = mealDrinkOptions.find((d) => d.id === drinkId);
    return opt?.category === "beer";
  };

  // After picking a drink, smoothly scroll the user down to the
  // "add to order" button so it's clear what to do next.
  // The drink step's add button floats at the bottom, so picking a drink no
  // longer needs to scroll down to it.
  const scrollToDrinkAddButton = () => {};

  const handleDrinkSelection = (drinkId: string) => {
    if (isAlcoholDrinkId(drinkId)) {
      alcoholConsent.guard(buildAlcoholDrinkGateItem(drinkId), () => {
        setSelectedDrink(drinkId);
        scrollToDrinkAddButton();
      });
      return;
    }

    setSelectedDrink(drinkId);
    scrollToDrinkAddButton();
  };

  // Refs for direct DOM transforms (no re-renders during drag/scroll)
  const sheetRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const heroImgRef = useRef<HTMLImageElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const drinkAddBtnRef = useRef<HTMLButtonElement>(null);

  // Lock the page-behind-the-modal so iOS doesn't rubber-band/scroll the
  // background instead of the sheet content. MUST be conditional on `item`
  // because Kiosk renders this component permanently with item=null.
  useBodyScrollLock(!!item);

  // Drag state (refs only - no re-render while dragging)
  const dragState = useRef({
    active: false,
    startY: 0,
    currentY: 0,
    pointerId: 0 as number,
    rafId: 0 as number,
  });

  // Ref-bound close handler so drag callbacks defined before handleClose
  // can still call the latest version without hitting a TDZ error.
  const handleCloseRef = useRef<() => void>(() => {});

  const heroHeight = isKiosk ? readKioskHeroHeight() : HERO_HEIGHT;
  const heroImage = item ? menuImages[item.id] || menuImages[item.baseBurgerId || ""] : null;
  // The meal steps keep the burger on top, and what is picked is set down beside it.
  // The same with fries or a drink alone, when the burger can be drawn.
  const [buildBroken, setBuildBroken] = useState(false);
  const canBuild = RUNTIME_FLAGS.BURGER_BUILD && !buildBroken && !!item && canDrawBurger(item.baseBurgerId || item.id);
  const extrasScene = step === "extras" && canBuild;
  const mealStep = step === "side-select" || step === "drink-select" || extrasScene;
  const showHero = !!heroImage && (step === "customize" || mealStep);
  // The burger builds itself as the dish opens, instead of the photo,
  // and stays on top while scrolling.
  const showBuild = showHero && canBuild;
  const showCollapsingHero = showHero && (showBuild || (!isKiosk && !mealStep));
  const showStaticScrollHero = showHero && !showCollapsingHero;
  // opens at the size it stays while scrolling (owner's choice)
  const { height: fullHeight, maxScale: buildMax } = buildSize(isKiosk);
  // in the meal steps the burger makes room at its sides, and the tallest bottle beside it fits
  const buildFit = mealStep ? Math.round(fullHeight * 0.82) : fullHeight;
  const buildHeight = mealStep ? Math.round(fullHeight * (step === "drink-select" ? 1.14 : 1.01)) + 10 : fullHeight;

  // Apply hero transform from scrollTop - direct DOM, no setState.
  // Wolt-style: hero shrinks in real height (so content fills the gap and the
  // sticky header stays at the very top), while the image inside parallaxes & fades.
  // SAME behavior on website + kiosk - only the base height differs (admin-tunable).
  const applyHeroTransform = useCallback((scrollTop: number) => {
    if (isKiosk) return;
    const hero = heroRef.current;
    const img = heroImgRef.current;
    if (!hero) return;
    const clamped = Math.max(0, Math.min(scrollTop, HERO_FADE_DISTANCE));
    const t = clamped / HERO_FADE_DISTANCE;       // 0 → 1
    if (showBuild) {
      hero.style.height = `${buildHeight}px`;
      return;
    }
    if (!img) return;
    hero.style.height = `${HERO_HEIGHT * (1 - t)}px`;
    img.style.transform = `translate3d(0, ${-clamped * 0.35}px, 0)`;
    img.style.opacity = String(1 - t);
  }, [isKiosk, showBuild, buildHeight]);


  // Scroll handler - passive, RAF-throttled, no setState
  const scrollRafRef = useRef(0);
  const handleScroll = useCallback(() => {
    if (scrollRafRef.current) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = 0;
      const el = scrollRef.current;
      if (!el) return;
      applyHeroTransform(el.scrollTop);
    });
  }, [applyHeroTransform]);

  // Ignore taps that fire right after a scroll (accidental touches while scrolling)
  const lastScrollAtRef = useRef(0);
  const markScroll = useCallback(() => {
    lastScrollAtRef.current = Date.now();
  }, []);
  const tapGuard = useCallback(
    <A extends unknown[]>(fn: (...args: A) => void) =>
      (...args: A) => {
        if (Date.now() - lastScrollAtRef.current < 350) return;
        fn(...args);
      },
    [],
  );

  const isInteractiveDragTarget = useCallback((target: HTMLElement | null) =>
    !!target?.closest("button, a, input, textarea, select, label, [role='button']"), []);

  const beginDrag = useCallback((clientY: number, pointerId: number) => {
    dragState.current.active = true;
    dragState.current.startY = clientY;
    dragState.current.currentY = clientY;
    dragState.current.pointerId = pointerId;

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (sheet) sheet.style.transition = "none";
    if (backdrop) backdrop.style.transition = "none";
  }, []);

  const applyDragPosition = useCallback((clientY: number) => {
    const ds = dragState.current;
    if (!ds.active) return;

    const dy = clientY - ds.startY;

    // Only react to downward drags
    if (dy <= 0) {
      const sheet = sheetRef.current;
      const backdrop = backdropRef.current;
      if (sheet) sheet.style.transform = "translate3d(0,0,0)";
      if (backdrop) backdrop.style.opacity = "0.5";
      ds.currentY = clientY;
      return;
    }

    ds.currentY = clientY;
    if (ds.rafId) return;

    ds.rafId = requestAnimationFrame(() => {
      ds.rafId = 0;
      const delta = ds.currentY - ds.startY;
      const tracked = Math.min(delta, DRAG_MAX_TRACK);
      const sheet = sheetRef.current;
      const backdrop = backdropRef.current;

      if (sheet) {
        sheet.style.transform = `translate3d(0, ${tracked}px, 0)`;
        sheet.style.transition = "none";
      }

      if (backdrop) {
        const fade = 0.5 * (1 - Math.min(1, tracked / 400));
        backdrop.style.opacity = String(fade);
      }
    });
  }, []);

  // Drag-to-close - pointer events + RAF + transform on the sheet root
  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const sc = scrollRef.current;
    const target = e.target as HTMLElement | null;
    // Only enforce the "scroll is at top" guard when the drag actually starts
    // INSIDE the scrollable content. When the user grabs the header / pull-handle
    // (outside the scroll container), allow drag-to-close regardless of scroll
    // position - important for kiosk where content is often scrolled past hero.
    const insideScroll = !!(sc && target && sc.contains(target));
    if (insideScroll && sc && sc.scrollTop > 0) return;
    if (e.pointerType === "mouse" && e.button !== 0) return;

    if (isInteractiveDragTarget(target)) return;

    beginDrag(e.clientY, e.pointerId);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }, [isInteractiveDragTarget, beginDrag]);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const ds = dragState.current;
    if (!ds.active || e.pointerId !== ds.pointerId) return;

    if (e.clientY > ds.startY) e.preventDefault();
    applyDragPosition(e.clientY);
  }, [applyDragPosition]);

  const finishDrag = useCallback(() => {
    const ds = dragState.current;
    if (!ds.active) return;

    const delta = ds.currentY - ds.startY;
    ds.active = false;

    if (ds.rafId) {
      cancelAnimationFrame(ds.rafId);
      ds.rafId = 0;
    }

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;

    if (delta >= DRAG_CLOSE_THRESHOLD) {
      if (sheet) {
        sheet.style.transition = "transform 200ms cubic-bezier(0.4,0,0.2,1)";
        sheet.style.transform = "translate3d(0, 100%, 0)";
      }
      if (backdrop) {
        backdrop.style.transition = "opacity 200ms ease-out";
        backdrop.style.opacity = "0";
      }
      window.setTimeout(() => handleCloseRef.current(), 180);
    } else {
      if (sheet) {
        sheet.style.transition = "transform 220ms cubic-bezier(0.4,0,0.2,1)";
        sheet.style.transform = "translate3d(0,0,0)";
      }
      if (backdrop) {
        backdrop.style.transition = "opacity 220ms ease-out";
        backdrop.style.opacity = "0.5";
      }
    }
  }, []);

  const onPointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    finishDrag();
  }, [finishDrag]);

  const onPointerCancel = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    finishDrag();
  }, [finishDrag]);

  // Reset hero/scroll transform when step changes back to customize
  useEffect(() => {
    if (step === "customize") {
      const sc = scrollRef.current;
      if (sc) sc.scrollTop = 0;
      applyHeroTransform(0);
    }
  }, [step, applyHeroTransform]);

  // Native non-passive touch listeners on the scroll container. Kiosk browsers
  // often let the scrollable hero/content claim the gesture before React pointer
  // events can move the sheet, so we directly drive the same drag-to-close flow
  // once a downward pull reaches the top of the scroll area.
  useEffect(() => {
    const sc = scrollRef.current;
    if (!sc) return;
    let startY = 0;
    let startX = 0;
    let claimed = false;
    let blocked = false;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      claimed = false;
      blocked = isInteractiveDragTarget(target);
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (blocked || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const dy = touch.clientY - startY;
      const dx = Math.abs(touch.clientX - startX);
      // If a pointer-driven drag is already active (kiosks fire both pointer +
      // touch events), just keep feeding position into it - do NOT call
      // beginDrag again or we would overwrite its pointerId and lock the drag.
      if (dragState.current.active) {
        // Only consume the gesture for DOWNWARD drags (drag-to-close).
        // Upward swipes must be allowed through so the browser can scroll
        // the content natively - otherwise the modal feels frozen.
        if (dy <= 0) return;
        if (e.cancelable) e.preventDefault();
        applyDragPosition(touch.clientY);
        claimed = true;
        return;
      }
      if (!claimed) {
        if (dy > 6 && dy > dx && sc.scrollTop <= 2) {
          claimed = true;
          beginDrag(startY, -1);
        } else {
          return;
        }
      }
      if (claimed && e.cancelable) e.preventDefault();
      applyDragPosition(touch.clientY);
    };
    const onTouchEnd = () => {
      // Only finish here if this touch handler started the drag (pointerId -1).
      // Otherwise let the pointerup/pointercancel handler finalize it, so we
      // don't double-finish and snap the sheet back unexpectedly.
      if (claimed && dragState.current.active && dragState.current.pointerId === -1) {
        finishDrag();
      }
      claimed = false;
      blocked = false;
    };
    sc.addEventListener("touchstart", onTouchStart, { passive: true });
    sc.addEventListener("touchmove", onTouchMove, { passive: false });
    sc.addEventListener("touchend", onTouchEnd, { passive: true });
    sc.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      sc.removeEventListener("touchstart", onTouchStart);
      sc.removeEventListener("touchmove", onTouchMove);
      sc.removeEventListener("touchend", onTouchEnd);
      sc.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [step, isInteractiveDragTarget, beginDrag, applyDragPosition, finishDrag]);

  // Track whether the toppings section has been scrolled into view
  useEffect(() => {
    const el = toppingsRef.current;
    const container = scrollRef.current;
    if (!el || !container) return;
    const observer = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) setToppingsSeen(true); },
      { root: container, threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [item?.id, step]);

  if (!item) return null;


  const sideToAvailability: Record<string, string> = {
    "side-fries": "fries",
    "side-sweet-potato": "sweet-potato-fries",
    "side-onion-rings": "onion-rings",
    "side-tempura": "tempura-onion",
  };

  const isSideUnavailable = (sideId: string) => {
    const availId = sideToAvailability[sideId];
    if (!availId || !isAvailable) return false;
    return !isAvailable(availId);
  };

  const isDrinkUnavailable = (drinkId: string) => {
    const availId = drinkToAvailabilityId[drinkId];
    if (!availId || !isAvailable) return false;
    return !isAvailable(availId);
  };

  const isBurger = item.category === "burger" || item.category === "meal";
  const isMeal = item.category === "meal";
  const isSmash = smashBurgerIds.includes(item.baseBurgerId || item.id);
  // חף מפשע (צמחוני) - ללא בחירת מידת עשייה
  const isVegan = (item.baseBurgerId || item.id) === "haf-mifsha";
  // קריספי צ׳יקן - עוף, ללא בחירת מידת עשייה
  const isChicken = (item.baseBurgerId || item.id) === "crispy-chicken";

  const VEGAN_CHEDDAR_MAX = 6;
  // Toppings that can be added more than once (stepper UI). Each unit is
  // charged separately and printed as its own line on the kitchen bon.
  const MULTI_TOPPING_MAX: Record<string, number> = {
    "vegan-cheddar": VEGAN_CHEDDAR_MAX,
    "extra-patty": 4,
    "extra-smash-patty": 4,
    "extra-vegan-patty": 4,
  };
  const multiUnitLabel = (id: string) => (id === "vegan-cheddar" ? "לפרוסה" : "ליחידה");


  // Paid toppings that contain gluten - blocked once a GF bun is chosen.
  const GLUTEN_TOPPING_IDS = ["onion-rings-topping", "crispy-onion-chips"];
  const isGlutenFree = selectedToppings.includes("gluten-free-bun");
  const toppingNameById = (id: string) => toppings.find((t) => t.id === id)?.name || id;

  const toggleTopping = (id: string) => {
    if (isGlutenFree && GLUTEN_TOPPING_IDS.includes(id) && !selectedToppings.includes(id)) {
      // Contains gluten - not selectable alongside a gluten-free bun
      return;
    }
    if (MULTI_TOPPING_MAX[id]) {
      // Multi-quantity toppings (counted by occurrences in the array)
      setSelectedToppings((prev) =>
        prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
      );
      return;
    }

    if (id === "gluten-free-bun" && !selectedToppings.includes(id)) {
      // Require explicit allergen acknowledgement before adding GF bun
      setGlutenConfirmOpen(true);
      return;
    }
    if (id === "gluten-free-bun") setGlutenRemovedNotice([]);

    setSelectedToppings((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const confirmGlutenFreeBun = () => {
    const removed = selectedToppings.filter((t) => GLUTEN_TOPPING_IDS.includes(t));
    setSelectedToppings((prev) => [
      ...prev.filter((t) => !GLUTEN_TOPPING_IDS.includes(t)),
      ...(prev.includes("gluten-free-bun") ? [] : ["gluten-free-bun"]),
    ]);
    setGlutenRemovedNotice(Array.from(new Set(removed)).map(toppingNameById));
    setGlutenConfirmOpen(false);
  };


  const addToppingUnit = (id: string) => {
    setSelectedToppings((prev) => {
      const max = MULTI_TOPPING_MAX[id] ?? 1;
      const count = prev.filter((t) => t === id).length;
      if (count >= max) return prev;
      return [...prev, id];
    });
  };

  const removeToppingUnit = (id: string) => {
    setSelectedToppings((prev) => {
      const idx = prev.lastIndexOf(id);
      if (idx === -1) return prev;
      const copy = [...prev];
      copy.splice(idx, 1);
      return copy;
    });
  };


  const toggleIngredient = (id: string) => {
    setIngredientState(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllIngredientsOff = () => {
    setIngredientState(prev => {
      const next: Record<string, boolean> = {};
      Object.keys(prev).forEach(k => { next[k] = false; });
      return next;
    });
  };

  /** Convert ingredient state to removals array for backend */
  const computeRemovals = (): string[] => {
    const result: string[] = [];
    ingredients.forEach(ing => {
      // Crispy chicken never has tomato - never emit a tomato removal/addition.
      if (isChicken && ing.id === "tomato") return;
      const isOn = ingredientState[ing.id] ?? (isSmash ? ing.defaultSmash : ing.defaultRegular);
      const def = isSmash ? ing.defaultSmash : ing.defaultRegular;
      if (def && !isOn) {
        // Was default ON, customer turned OFF → removal
        result.push(ing.removalId);
      } else if (!def && isOn && ing.addId) {
        // Was default OFF, customer turned ON → addition
        result.push(ing.addId);
      }
    });
    return result;
  };

  const toppingsCost = selectedToppings.reduce((sum, tId) => {
    const t = toppings.find((tp) => tp.id === tId);
    return sum + (t?.price || 0);
  }, 0);

  const unitPrice = item.price + toppingsCost;
  const totalPrice = unitPrice * quantity;
  // Running total while choosing the meal side and drink (same pricing as lib/cartPricing).
  const mealUpgradeCost = item.category === "burger" ? mealUpgrade.price : 0;
  const mealSideCost = mealSideOptions.find((s) => s.id === selectedSide)?.price || 0;
  const mealDrinkCost = mealDrinkOptions.find((d) => d.id === selectedDrink)?.price || 0;
  const mealTotalPrice = (unitPrice + mealUpgradeCost + mealSideCost + mealDrinkCost) * quantity;

  // What the two hands hold out in the meal offer: what the meal starts with, or the first that is in stock.
  const offerSide = sidePicture((isSideUnavailable(selectedSide) ? mealSideOptions.find((s) => !isSideUnavailable(s.id)) : { id: selectedSide })?.id);
  const offerDrink = drinkPicture((isDrinkUnavailable(selectedDrink) ? mealDrinkOptions.find((d) => !isDrinkUnavailable(d.id)) : { id: selectedDrink })?.id);

  const goToSideSelect = () => {
    if (isSideUnavailable(selectedSide)) {
      const firstAvailable = mealSideOptions.find((s) => !isSideUnavailable(s.id));
      if (firstAvailable) setSelectedSide(firstAvailable.id);
    }
    setStep("side-select");
  };

  // The offer's hands put down both of them beside the burger, so the drink is there from the first step.
  const upgradeFromOffer = () => {
    if (isDrinkUnavailable(selectedDrink)) {
      const other = mealDrinkOptions.find((d) => !isDrinkUnavailable(d.id));
      if (other && !isAlcoholDrinkId(other.id)) setSelectedDrink(other.id);
    }
    setHandsBrought(canBuild && takeHands());
    goToSideSelect();
  };

  // Changing a dish that already is a meal: its fries and drink are chosen, so nothing is asked again.
  const editingMeal = !!initialState && (isMeal || initialState.withMeal);
  const editingAlone = !!initialState && isBurger && !editingMeal;

  const handleNext = () => {
    if (editingMeal && step === "customize") {
      if (isSideUnavailable(selectedSide)) goToSideSelect();
      else if (isDrinkUnavailable(selectedDrink)) setStep("drink-select");
      else handleFinish(true, selectedSide, selectedDrink);
      return;
    }
    // Changing a burger never brings the meal offer back: the line on top has a button for it.
    if (editingAlone && step === "customize") { handleFinish(false); return; }
    // If burger and user hasn't scrolled to see toppings, scroll there first
    if (isBurger && step === "customize" && !toppingsSeen && toppingsRef.current && scrollRef.current) {
      toppingsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
      setToppingsSeen(true);
      return;
    }
    if (isMeal && step === "customize") {
      goToSideSelect();
    } else if (isBurger && step === "customize") {
      setStep("meal-upgrade");
    } else {
      handleFinish(false);
    }
  };

  /** Take-away burgers, name on the dish (see dishNameMode in lib/dishOwners):
   *  1st/2nd burger - a small optional button inside the sheet; from the 3rd -
   *  the "של מי המנה?" popup at the end, as before, until the customer skips it. */
  const nameFieldEnabled = isBurger && dineIn === false;
  const namePopupMode = nameFieldEnabled && nameMode === "open" && !initialState;
  // On the phone the name is a circle in the bottom bar, so the choices get the room (owner's choice).
  const nameCircle = !isKiosk && step === "customize" && nameFieldEnabled && !namePopupMode;
  const openName = () => { setNameStepOpen(true); setTimeout(() => ownerInputRef.current?.focus(), 50); };

  const handleFinish = (withMeal: boolean, sideId?: string, drinkId?: string, skipNameStep = false, countsOverride?: Record<string, number>) => {
    if (namePopupMode && !skipNameStep) {
      setPendingFinish({ withMeal, sideId, drinkId });
      setNamePopupOpen(true);
      return;
    }
    const trimmedOwner = nameFieldEnabled ? ownerName.trim() : "";
    if (namePopupMode && !trimmedOwner) onNameSkipped?.();
    const donenessCategoryOn = !isAvailable || isAvailable("doneness-category");
    const donenessOptionOn = !isAvailable || isAvailable(selectedDoneness);
    const includeDoneness = isBurger && !isSmash && !isVegan && donenessCategoryOn && donenessOptionOn;
    const finalRemovals = [
      ...computeRemovals(),
      ...(includeDoneness ? [selectedDoneness] : []),
    ];
    const sideItems = Object.entries(countsOverride ?? sideItemCounts)
      .filter(([, q]) => q > 0)
      .map(([key, qty]) => {
        const [itemId, subId] = key.split("::");
        const label = subId
          ? (drinkSubOptions[itemId] || []).find((o) => o.id === subId)?.name
          : undefined;
        return { itemId, subId, qty, label };
      });
    onConfirm(
      item,
      quantity,
      selectedToppings,
      finalRemovals,
      withMeal,
      sideId,
      drinkId,
      trimmedOwner || undefined,
      sideItems.length > 0 ? sideItems : undefined,
    );
    resetState();
  };

  const resetState = () => {
    setQuantity(1);
    setSelectedToppings([]);
    setIngredientState({});
    setSelectedDoneness(DEFAULT_DONENESS);
    setStep("customize");
    setSelectedSide("side-fries");
    setSelectedDrink("drink-cola");
    setNameStepOpen(false);
    setNamePopupOpen(false);
    setPendingFinish(null);
    setOwnerName("");
    setToppingsSeen(false);
    setSideItemCounts({});
  };

  const handleClose = () => {
    resetState();
    onClose();
  };
  // Keep the ref pointing at the latest handleClose for drag callbacks above.
  handleCloseRef.current = handleClose;

  const softDrinks = mealDrinkOptions.filter(d => d.category === "soft");
  const beerDrinks = mealDrinkOptions.filter(d => d.category === "beer");

  // Meal-upgrade is rendered as a centered modal (independent overlay)
  const isMealUpgrade = step === "meal-upgrade";

  /** Standalone sides offered (full price) after the customer declined the meal upgrade. */
  const extraSideItems = ["fries", "sweet-potato-fries", "onion-rings", "tempura-onion", "friends-mix"]
    .map((id) => menuItems.find((m) => m.id === id))
    .filter((m): m is MenuItem => !!m)
    .filter((m) => !isAvailable || isAvailable(m.id));

  /** Small pictures for the standalone extras, the same ones the meal steps use. */
  const extraSideImage: Record<string, string> = {
    fries: trayPicture("side-fries") || mealSideImages["side-fries"], "sweet-potato-fries": trayPicture("side-sweet-potato") || mealSideImages["side-sweet-potato"],
    "onion-rings": trayPicture("side-onion-rings") || mealSideImages["side-onion-rings"], "tempura-onion": trayPicture("side-tempura") || mealSideImages["side-tempura"],
    "friends-mix": trayPicture("friends-mix") || friendsMixTrioImg,
  };
  const extraDrinkImage = (id: string) => {
    const avail = drinkToAvailabilityId[id] || id;
    return mealDrinkImages[avail] || mealDrinkImages[avail.replace(/^drink-(watermelon|mojito)$/, "drink-blu-$1")]
      || ({ water: mealDrinkImages["drink-water"], soda: mealDrinkImages["drink-soda"], "fuze-tea": mealDrinkImages["drink-fuze-tea"] } as Record<string, string | undefined>)[id];
  };

  /** Standalone drinks (full price). Alcohol is intentionally excluded from this quick upsell. */
  const extraDrinkRows: Array<{ key: string; name: string; price: number; image?: string }> = [];
  ["can", "bottle", "flavored-water"].forEach((baseId) => {
    const base = menuItems.find((m) => m.id === baseId);
    if (!base) return;
    (drinkSubOptions[baseId] || []).forEach((sub) => {
      const availId = drinkToAvailabilityId[sub.id] || sub.id;
      if (isAvailable && !isAvailable(availId)) return;
      const label = baseId === "flavored-water" ? `מים בטעם ${sub.name}` : sub.name;
      extraDrinkRows.push({ key: `${baseId}::${sub.id}`, name: label, price: base.price, image: extraDrinkImage(sub.id) });
    });
  });
  ["water", "soda", "fuze-tea"].forEach((id) => {
    const m = menuItems.find((mi) => mi.id === id);
    if (!m) return;
    const availId = drinkToAvailabilityId[id] || id;
    if (isAvailable && !isAvailable(availId)) return;
    extraDrinkRows.push({ key: id, name: m.name, price: m.price, image: extraDrinkImage(id) });
  });

  const pickedAlone = besideOf(Object.entries(sideItemCounts).filter(([, q]) => q > 0).map(([key, qty]) => {
    const [itemId, subId] = key.split("::");
    return { itemId, subId, qty };
  }));

  // the side needs more room on its side of the burger
  const mealShift = mealStep ? sideSize(extrasScene ? pickedAlone?.side : selectedSide).shift * (buildFit / 150) : 0;

  const extrasTotal = Object.entries(sideItemCounts).reduce((sum, [key, qty]) => {
    if (!qty) return sum;
    const [itemId] = key.split("::");
    const m = menuItems.find((mi) => mi.id === itemId);
    return sum + (m ? m.price * qty : 0);
  }, 0);

  // Picked both a side and a drink separately? Offer to make it a meal instead.
  const extraToMealSide: Record<string, string> = {
    fries: "side-fries", "sweet-potato-fries": "side-sweet-potato", "onion-rings": "side-onion-rings", "tempura-onion": "side-tempura",
  };
  const mealDrinkFor = (key: string) => {
    const [baseId, subId] = key.split("::");
    const id = subId || baseId;
    const avail = drinkToAvailabilityId[id] || ({ water: "drink-water", soda: "drink-soda", "fuze-tea": "drink-fuze-tea" } as Record<string, string>)[id] || id;
    // Availability ids differ from meal ids in a few places (the orange bottle is "drink-apples").
    const mealId = ({ "drink-apples": "drink-oranges", "drink-watermelon": "drink-blu-watermelon", "drink-mojito": "drink-blu-mojito" } as Record<string, string>)[avail] || avail;
    return mealDrinkOptions.find((d) => d.id === mealId);
  };
  const priceOfKey = (key: string) => menuItems.find((m) => m.id === key.split("::")[0])?.price ?? 0;
  const mergeOffer = (() => {
    if (!isBurger || quantity !== 1) return null;
    const picked = Object.entries(sideItemCounts).filter(([, q]) => q > 0).map(([k]) => k);
    const sideKey = picked.find((k) => extraToMealSide[k] && !isSideUnavailable(extraToMealSide[k]));
    const drinkKey = picked.find((k) => !extraToMealSide[k] && mealDrinkFor(k) && !isDrinkUnavailable(mealDrinkFor(k)!.id));
    if (!sideKey || !drinkKey) return null;
    const side = mealSideOptions.find((o) => o.id === extraToMealSide[sideKey]);
    const drink = mealDrinkFor(drinkKey)!;
    const separate = priceOfKey(sideKey) + priceOfKey(drinkKey);
    const asMeal = mealUpgrade.price + (side?.price ?? 0) + drink.price;
    if (asMeal >= separate) return null;
    const sideName = menuItems.find((m) => m.id === sideKey)?.name ?? "תוספת";
    const drinkName = extraDrinkRows.find((r) => r.key === drinkKey)?.name ?? "שתייה";
    return { sideKey, drinkKey, sideId: extraToMealSide[sideKey], drinkId: drink.id, separate, asMeal, saving: separate - asMeal, sideName, drinkName };
  })();
  const mergeToMeal = () => {
    if (!mergeOffer) return;
    const next = { ...sideItemCounts };
    next[mergeOffer.sideKey] = Math.max(0, (next[mergeOffer.sideKey] || 0) - 1);
    next[mergeOffer.drinkKey] = Math.max(0, (next[mergeOffer.drinkKey] || 0) - 1);
    setSideItemCounts(next);
    handleFinish(true, mergeOffer.sideId, mergeOffer.drinkId, false, next);
  };

  // The last one picked goes to the end: that is the one shown beside the burger.
  const setExtraCount = (key: string, n: number) => setSideItemCounts((s) => {
    const { [key]: was = 0, ...rest } = s;
    return n > was ? { ...rest, [key]: n } : { ...s, [key]: Math.max(0, n) };
  });

  /** A drink on its own: the same tile as in the meal's drinks (owner's choice). A tap adds one; then it has - and +. */
  const drinkTile = (d: (typeof extraDrinkRows)[number]) => {
    const count = sideItemCounts[d.key] || 0;
    const btn = `rounded-full flex items-center justify-center active:scale-95 transition ${isKiosk ? "w-12 h-12" : "w-8 h-8"}`;
    return (
      <div key={d.key} data-pick={d.key.split("::").pop()} className={`relative flex flex-col items-center rounded-xl border-2 transition-colors ${isKiosk ? "p-3 pb-4" : "p-1.5 pb-2"} ${count > 0 ? "border-primary bg-primary/5" : "border-gray-200 bg-white"}`}>
        <button type="button" onClick={tapGuard(() => setExtraCount(d.key, count + 1))} aria-label={`הוספת ${d.name}, ₪${d.price}`} className="flex w-full flex-col items-center">
          <span className="relative block aspect-square w-full overflow-hidden">
            {d.image && <img src={d.image} alt="" width={80} height={80} loading="lazy" className="absolute inset-0 h-full w-full object-contain p-1" />}
          </span>
          <span className={`mt-1 flex h-[2.2em] items-center justify-center text-center font-bold leading-[1.1] line-clamp-2 ${isKiosk ? "text-[20px]" : "text-[13px]"}`}>{d.name}</span>
        </button>
        <span className={`flex items-center justify-center ${isKiosk ? "h-12 gap-3" : "h-8 gap-1.5"}`}>
          {count > 0 ? (
            <>
              <button type="button" onClick={() => setExtraCount(d.key, count + 1)} aria-label={`עוד ${d.name}`} className={`${btn} bg-primary text-primary-foreground`}><Plus size={isKiosk ? 24 : 16} strokeWidth={3} /></button>
              <span className={`text-center font-black ${isKiosk ? "w-7 text-[24px]" : "w-4 text-base"}`}>{count}</span>
              <button type="button" onClick={() => setExtraCount(d.key, count - 1)} aria-label={`פחות ${d.name}`} className={`${btn} bg-gray-200 text-gray-700`}><Minus size={isKiosk ? 24 : 16} strokeWidth={3} /></button>
            </>
          ) : (
            <span className={`font-black text-primary ${isKiosk ? "text-[20px]" : "text-sm"}`}>₪{d.price}</span>
          )}
        </span>
      </div>
    );
  };

  const StepperRow = ({ rowKey, name, price, image }: { rowKey: string; name: string; price: number; image?: string }) => {
    const count = sideItemCounts[rowKey] || 0;
    const setCount = (n: number) => setExtraCount(rowKey, n);
    // The product (picture, name, price) reads first; the add control sits at
    // the end of the row. Tapping anywhere on an unselected row adds one.
    const btn = isKiosk ? "w-14 h-14" : "w-11 h-11";
    return (
      <div
        data-pick={rowKey.split("::").pop()}
        role={count === 0 ? "button" : undefined}
        tabIndex={count === 0 ? 0 : undefined}
        onClick={count === 0 ? () => setCount(1) : undefined}
        onKeyDown={count === 0 ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setCount(1); } } : undefined}
        className={`w-full flex items-center gap-3 rounded-2xl border-2 mb-2 transition-colors ${count > 0 ? "border-primary bg-primary/5" : "border-gray-100 cursor-pointer active:bg-gray-50"} ${isKiosk ? "p-4" : "p-2.5"}`}
      >
        {image && (
          <img src={image} alt="" width={80} height={80} loading="lazy"
            className={`${isKiosk ? "w-20 h-20" : "w-14 h-14"} object-contain flex-shrink-0`} />
        )}
        <span className="flex-1 min-w-0 text-right">
          <span className={`block font-bold leading-tight ${isKiosk ? "text-[26px]" : "text-lg"}`}>{name}</span>
          <span className={`block font-black text-primary ${isKiosk ? "text-[26px]" : "text-lg"}`}>₪{price}</span>
        </span>
        {count > 0 ? (
          <span className="flex items-center gap-2 flex-shrink-0">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setCount(count + 1); }}
              className={`rounded-full bg-primary text-primary-foreground flex items-center justify-center active:scale-95 transition ${btn}`}
              aria-label={`עוד ${name}`}
            >
              <Plus size={isKiosk ? 26 : 20} />
            </button>
            <span className={`font-black w-7 text-center ${isKiosk ? "text-[26px]" : "text-xl"}`}>{count}</span>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setCount(count - 1); }}
              className={`rounded-full bg-gray-200 text-gray-700 flex items-center justify-center active:scale-95 transition ${btn}`}
              aria-label={`פחות ${name}`}
            >
              <Minus size={isKiosk ? 26 : 20} />
            </button>
          </span>
        ) : (
          <span
            aria-hidden
            className={`flex-shrink-0 rounded-full bg-primary text-primary-foreground font-black flex items-center gap-1.5 shadow-md shadow-primary/20 ${isKiosk ? "px-6 py-3.5 text-[22px]" : "px-4 py-2.5 text-base"}`}
          >
            <Plus size={isKiosk ? 24 : 18} strokeWidth={3} />
            הוספה
          </span>
        )}
      </div>
    );
  };

  return (
    <>
      <AnimatePresence>
      {item && (
        <>
          {/* Backdrop for the main sheet - hidden when meal-upgrade modal is shown */}
          {!isMealUpgrade && (
            <motion.div
              ref={backdropRef}
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={handleClose}
              className="fixed inset-0 bg-black z-50"
              style={{ willChange: "opacity" }}
            />
          )}

          {/* Main sheet (full-screen, hero on top, scrollable content). Hidden under meal-upgrade modal. */}
          {!isMealUpgrade && (
            <motion.div
              ref={sheetRef}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 32, stiffness: 320, mass: 0.9 }}
              className={`fixed left-0 right-0 z-50 bg-white text-black flex flex-col rounded-t-3xl shadow-2xl overflow-hidden ${
                isKiosk ? "bottom-0" : "inset-0 pwa-safe-screen"
              }`}
              style={{
                willChange: "transform",
                touchAction: "pan-y",
                // Kiosk: cap modal height via admin-controlled CSS var so the
                // burger remains visible behind it. Falls back to 70vh.
                ...(isKiosk
                  ? { top: "auto", height: "var(--kiosk-modal-h, 70vh)", maxHeight: "var(--kiosk-modal-h, 70vh)" }
                  : {}),
              }}
              dir="rtl"
            >
              {/* Drag surface for header / hero */}
              <div
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerCancel}
                className="relative shrink-0 select-none"
                style={{ touchAction: "none" }}
              >
                {/* Pull handle */}
                <div className="flex justify-center pt-3 pb-2">
                  <div className="w-12 h-1.5 rounded-full bg-gray-300" />
                </div>

                {/* Header (close button + title) */}
                <div className={`flex items-center justify-between px-5 pb-3 ${isKiosk ? "px-8 pb-4" : ""}`}>
                  <button
                    onClick={handleClose}
                    className={`rounded-full bg-gray-100 flex items-center justify-center ${isKiosk ? "w-16 h-16" : "w-10 h-10"}`}
                  >
                    <X size={isKiosk ? 32 : 20} />
                  </button>
                  <h2 className={`font-black flex-1 text-center ${isKiosk ? "text-[34px]" : "text-xl"}`}>{dishName({ name: item.name, withMeal: isBurger && (editingMeal || step === "side-select" || step === "drink-select") })}</h2>
                  <AccessibilitySlot className={isKiosk ? "h-16 w-16" : "h-10 w-10"} />
                </div>

                {/* Hero image (only on customize step, only if image exists) */}
                {showCollapsingHero && (
                  <div
                    ref={heroRef}
                    data-kiosk-hero={isKiosk && !showBuild ? "true" : undefined}
                    className="relative w-full overflow-hidden"
                    style={{
                      height: showBuild ? buildHeight : heroHeight,
                      // Contain layout/paint inside the hero so per-frame height
                      // changes during scroll don't trigger a reflow of the
                      // surrounding modal - kills the scroll-jitter on kiosk.
                      contain: "layout paint size",
                      willChange: "height",
                      transition: showBuild ? "height 260ms ease" : undefined,
                    }}
                  >
                    {!showBuild && (
                      <img
                        ref={heroImgRef}
                        src={heroImage as string}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        style={{
                          willChange: "transform, opacity",
                          transformOrigin: "center center",
                        }}
                        draggable={false}
                      />
                    )}
                    {showBuild && (
                      <div className="absolute inset-0 bg-gradient-to-b from-white to-[#f6efe6] border-b border-gray-200">
                        <div className="absolute inset-0" style={{ transform: mealShift ? `translateX(${mealShift}px)` : undefined, transition: "transform 260ms ease" }}>
                        <BurgerBuild
                          height={buildHeight}
                          fit={buildFit}
                          maxScale={buildMax}
                          onBroken={() => setBuildBroken(true)}
                          layers={burgerLayers(
                            item.baseBurgerId || item.id,
                            (id) => {
                              if (isChicken && id === "tomato") return false;
                              if (isAvailable && !isAvailable(id)) return false;
                              const ing = ingredients.find((x) => x.id === id);
                              return ingredientState[id] ?? (isSmash ? !!ing?.defaultSmash : !!ing?.defaultRegular);
                            },
                            selectedToppings,
                          )}
                        />
                        {mealStep && (
                          <MealScene
                            height={buildFit}
                            side={extrasScene ? { id: pickedAlone?.side ?? "", src: sidePicture(pickedAlone?.side) } : { id: selectedSide, src: sidePicture(selectedSide) }}
                            drink={extrasScene ? { id: pickedAlone?.drink ?? "", src: drinkPicture(pickedAlone?.drink) } : step === "drink-select" || handsBrought ? { id: selectedDrink, src: drinkPicture(selectedDrink) } : undefined}
                          />
                        )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Scrollable content */}
              <AnimatePresence mode="wait">
                {step === "customize" && (
                  <motion.div
                    key="customize"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className="flex-1 overflow-y-auto overscroll-contain"
                    ref={scrollRef}
                    onScroll={() => { markScroll(); if (!isKiosk) handleScroll(); }}
                    onPointerDown={onPointerDown}
                    onPointerMove={onPointerMove}
                    onPointerUp={onPointerUp}
                    onPointerCancel={onPointerCancel}
                    style={{ WebkitOverflowScrolling: "touch", touchAction: "pan-y", overflowAnchor: "none" }}
                  >
                    {editingMeal && (
                      <div dir="rtl" className={`flex items-center gap-3 border-b border-gray-200 bg-primary/5 ${isKiosk ? "px-8 py-5 text-[22px]" : "px-5 py-3 text-[15px]"}`}>
                        <p className="flex-1 min-w-0"><b>העסקית שלך:</b> {mealSideOptions.find((s) => s.id === selectedSide)?.name} + {mealDrinkOptions.find((d) => d.id === selectedDrink)?.name}</p>
                        <button type="button" onClick={goToSideSelect} className={`rounded-full border-2 border-primary font-bold text-primary ${isKiosk ? "px-6 py-3" : "px-4 py-2"}`}>לשנות</button>
                        {!isMeal && <button type="button" onClick={() => handleFinish(false)} className={`font-bold text-gray-500 underline ${isKiosk ? "py-3" : "py-2"}`}>בלי עסקית</button>}
                      </div>
                    )}
                    {editingAlone && (
                      <div dir="rtl" className={`flex items-center gap-3 border-b border-gray-200 bg-primary/5 ${isKiosk ? "px-8 py-5 text-[22px]" : "px-5 py-3 text-[15px]"}`}>
                        <p className="flex-1 min-w-0"><b>רוצה עסקית?</b> + צ׳יפס + שתייה ב-₪{mealUpgrade.price}</p>
                        <button type="button" onClick={goToSideSelect} className={`rounded-full border-2 border-primary font-bold text-primary ${isKiosk ? "px-6 py-3" : "px-4 py-2"}`}>לשדרג</button>
                      </div>
                    )}
                    {showStaticScrollHero && (
                      <div
                        data-kiosk-hero="true"
                        className="relative w-full shrink-0 overflow-hidden"
                        style={{ height: heroHeight, contain: "layout paint size", overflowAnchor: "none" }}
                      >
                        <img
                          src={heroImage as string}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          draggable={false}
                          decoding="sync"
                        />
                      </div>
                    )}
                    {item.description && (
                      <div className={`mx-5 ${isKiosk ? "mt-4" : "mt-3"}`}>
                        <p className={`text-black font-bold leading-relaxed text-right ${isKiosk ? "text-[20px]" : "text-base"}`}>
                          {item.description}
                        </p>
                      </div>
                    )}
                    {(item.id === "haf-mifsha" || item.baseBurgerId === "haf-mifsha") && (
                      <div className={`mx-5 mt-4 rounded-xl border-2 border-destructive bg-destructive/10 ${isKiosk ? "p-5" : "p-3"}`}>
                        <p className={`font-black text-destructive text-right ${isKiosk ? "text-[20px]" : "text-sm"}`}>
                          ⚠️ שימו לב: מבושל באזור בשרי, אין הפרדה מוחלטת מהבשר
                        </p>
                      </div>
                    )}

                    {/* Doneness selector - only for non-smash burgers, only if category is available */}
                    {isBurger && !isSmash && !isVegan && !isChicken && (!isAvailable || isAvailable("doneness-category")) && (() => {
                      const visibleOptions = donenessOptions.filter(d => !isAvailable || isAvailable(d.id));
                      if (visibleOptions.length === 0) return null;
                      return (
                        <div className={`px-5 border-b border-gray-200 ${isKiosk ? "px-8 py-6" : "py-4"}`}>
                          <h3 className={`font-black text-right mb-1 ${isKiosk ? "text-[30px] mb-3" : "text-lg"}`}>בחר מידת עשייה</h3>
                          <p className={`text-gray-500 text-right ${isKiosk ? "text-[20px] mb-5" : "text-sm mb-3"}`}>חובה לבחור אחת</p>
                          <div className="space-y-0">
                            {visibleOptions.map((d) => {
                              const active = selectedDoneness === d.id;
                              return (
                                <button
                                  key={d.id}
                                  onClick={tapGuard(() => setSelectedDoneness(d.id))}
                                  aria-pressed={active}
                                  className={`w-full flex items-center justify-between border-b border-gray-100 last:border-b-0 ${isKiosk ? "py-5" : "py-3"}`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div
                                      className={`rounded-full border-2 flex items-center justify-center transition-colors ${isKiosk ? "w-9 h-9" : "w-7 h-7"} ${
                                        active ? "border-primary bg-primary" : "border-gray-300"
                                      }`}
                                    >
                                      {active && <Check size={isKiosk ? 20 : 16} className="text-primary-foreground" strokeWidth={4} />}
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    {d.recommended && (
                                      <span className={`font-bold bg-green-500 text-white rounded-full whitespace-nowrap ${isKiosk ? "text-[16px] px-3 py-1.5" : "text-xs px-2 py-1"}`}>
                                        מומלץ
                                      </span>
                                    )}
                                    <span className={`font-bold flex items-center gap-1.5 ${isKiosk ? "text-[26px]" : "text-base"}`}>
                                      {d.label} ({d.shortLabel})
                                      {d.image && donenessImages[d.image] && (
                                        <img src={donenessImages[d.image]} alt={d.label} className={`inline-block object-contain rounded ${isKiosk ? "w-14 h-14" : "w-10 h-10"}`} />
                                      )}
                                    </span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })()}

                    {isBurger && (
                      <>
                        <div className={`px-5 border-b border-gray-200 ${isKiosk ? "px-8 py-6" : "py-4"}`}>
                          <h3 className={`font-black text-right mb-1 ${isKiosk ? "text-[30px] mb-3" : "text-lg"}`}>מה במנה שלך</h3>
                          <p className={`text-gray-500 text-right ${isKiosk ? "text-[20px] mb-5" : "text-sm mb-3"}`}>לחץ כדי להוסיף או להוריד</p>
                          <div className="space-y-0">
                            {ingredients.filter((ing) => !(isChicken && ing.id === "tomato")).map((ing) => {
                              const isOn = ingredientState[ing.id] ?? (isSmash ? ing.defaultSmash : ing.defaultRegular);
                              const ingredientUnavailable = isAvailable ? !isAvailable(ing.id) : false;
                              if (ingredientUnavailable) return null;
                              return (
                                <button
                                  key={ing.id}
                                  onClick={tapGuard(() => toggleIngredient(ing.id))}
                                  className={`w-full flex items-center justify-between border-b border-gray-100 last:border-b-0 ${isKiosk ? "py-5" : "py-3"}`}
                                >
                                  <div
                                    className={`rounded-lg border-2 flex items-center justify-center transition-colors ${isKiosk ? "w-9 h-9" : "w-7 h-7"} ${
                                      isOn ? "border-green-500 bg-green-500" : "border-gray-300 bg-white"
                                    }`}
                                  >
                                    {isOn && (
                                      <svg className={`text-white ${isKiosk ? "w-6 h-6" : "w-4 h-4"}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                                    )}
                                  </div>
                                  <span className={`font-bold ${isKiosk ? "text-[30px]" : "text-lg"} ${!isOn ? "text-gray-400 line-through" : ""} flex items-center gap-1.5`}>
                                    {ing.name.includes("🥬") ? (
                                      <>
                                        {ing.name.replace("🥬 ", "")} 🥬
                                      </>
                                    ) : ing.name}
                                    {ing.image && ingredientImages[ing.image] ? (
                                      <img src={ingredientImages[ing.image]} alt={ing.name} className={`inline-block object-contain ${isKiosk ? "w-9 h-9" : "w-7 h-7"}`} />
                                    ) : null}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className={`px-5 ${isKiosk ? "px-8 py-6" : "py-4"}`} ref={toppingsRef}>
                          <h3 className={`font-black text-right mb-1 ${isKiosk ? "text-[30px] mb-3" : "text-lg"}`}>תוספות בתשלום</h3>
                          <p className={`text-gray-500 text-right ${isKiosk ? "text-[20px] mb-5" : "text-sm mb-3"}`}>אפשר לבחור עד ל-9 פריטים</p>
                          {glutenRemovedNotice.length > 0 && (
                            <div className={`rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-right mb-3 ${isKiosk ? "p-4 text-[20px]" : "p-3 text-sm"}`}>
                              ⚠️ הוסרו אוטומטית: {glutenRemovedNotice.join(", ")} - מכילים גלוטן ולכן לא ניתן להוסיף אותם עם לחמנייה ללא גלוטן.
                            </div>
                          )}
                          <div className="space-y-0">
                            {toppings
                              .filter((t: Topping) => t.id !== "arayes-extra-quarter")
                              .filter((t: Topping) => t.id !== "pickled-jalapeno-side")
                              .filter((t: Topping) => !isAvailable || isAvailable(t.id))
                              .filter((t: Topping) => {
                                // Per-item topping exclusions (e.g. don't offer onion jam on a burger that already has it)
                                const baseId = item.baseBurgerId || item.id;
                                const excluded = excludedToppingsByItem[baseId];
                                if (excluded && excluded.includes(t.id)) return false;
                                // Smash burgers: hide regular extra patty, show smash extra patty.
                                // Non-smash burgers: hide smash extra patty, show regular extra patty.
                                if (t.id === "extra-patty") return !isSmash;
                                if (t.id === "extra-smash-patty") return isSmash;
                                // Vegan extra patty - only for חף מפשע
                                if (t.id === "extra-vegan-patty") return baseId === "haf-mifsha";
                                return true;
                              })
                              .sort((a, b) => {
                                // For double cheese items, move vegan-cheddar to top
                                const isDoubleCheeseItem = item.id === "smash-double-cheese" || item.baseBurgerId === "smash-double-cheese" || item.id === "meal-smash-double-cheese";
                                if (isDoubleCheeseItem) {
                                  if (a.id === "vegan-cheddar") return -1;
                                  if (b.id === "vegan-cheddar") return 1;
                                }
                                return 0;
                              })
                              .map((t: Topping) => {
                              const multiMax = MULTI_TOPPING_MAX[t.id];
                              const isMultiTop = !!multiMax;
                              const isJalapeno = t.id === "pickled-jalapeno";
                              const jalapenoSide = selectedToppings.includes("pickled-jalapeno-side");
                              const multiCount = isMultiTop ? selectedToppings.filter((id) => id === t.id).length : 0;
                              const active = isMultiTop
                                ? multiCount > 0
                                : isJalapeno
                                  ? selectedToppings.includes("pickled-jalapeno") || jalapenoSide
                                  : selectedToppings.includes(t.id);
                              const showRecommended = t.recommended && (item.id === "smash-double-cheese" || item.baseBurgerId === "smash-double-cheese" || item.id === "meal-smash-double-cheese");

                              if (isMultiTop) {
                                return (
                                  <div
                                    key={t.id}
                                    className={`w-full flex items-center justify-between border-b border-gray-100 last:border-b-0 ${isKiosk ? "py-5" : "py-3"}`}
                                  >
                                    {/* Left: stepper + price */}
                                    <div className="flex items-center gap-3">
                                      {multiCount > 0 ? (
                                        <div className={`flex items-center gap-2 ${isKiosk ? "text-[20px]" : "text-base"}`}>
                                          <button
                                            onClick={tapGuard(() => removeToppingUnit(t.id))}
                                            className={`rounded-full bg-secondary hover:bg-border flex items-center justify-center active:scale-95 transition ${isKiosk ? "w-10 h-10" : "w-8 h-8"}`}
                                            aria-label="הסר"
                                          >
                                            <Minus size={isKiosk ? 18 : 14} />
                                          </button>
                                          <span className={`font-black w-6 text-center ${isKiosk ? "text-[22px]" : "text-base"}`}>{multiCount}</span>
                                          <button
                                            onClick={tapGuard(() => addToppingUnit(t.id))}
                                            disabled={multiCount >= multiMax}
                                            className={`rounded-full bg-primary text-primary-foreground hover:opacity-90 flex items-center justify-center active:scale-95 transition disabled:opacity-40 ${isKiosk ? "w-10 h-10" : "w-8 h-8"}`}
                                            aria-label="הוסף"
                                          >
                                            <Plus size={isKiosk ? 18 : 14} />
                                          </button>
                                        </div>
                                      ) : (
                                        <button
                                          onClick={tapGuard(() => addToppingUnit(t.id))}
                                          className={`rounded-full bg-primary text-primary-foreground font-bold flex items-center gap-1 active:scale-95 transition ${isKiosk ? "px-4 py-2 text-[18px]" : "px-3 py-1.5 text-sm"}`}
                                        >
                                          <Plus size={isKiosk ? 18 : 14} />
                                          הוסף
                                        </button>
                                      )}
                                      <span className={`text-gray-500 font-medium ${isKiosk ? "text-[20px]" : "text-sm"}`}>+ ₪{t.price} {multiUnitLabel(t.id)}</span>

                                    </div>
                                    {/* Right: name */}
                                    <div className="flex items-center gap-3">
                                      <span className={`font-bold flex items-center gap-1.5 ${isKiosk ? "text-[30px]" : "text-lg"}`}>
                                      {t.name}
                                      {t.image && ingredientImages[t.image] ? (
                                        <img src={ingredientImages[t.image]} alt={t.name} className={`inline-block object-contain ${t.image === "extra-patty" ? (isKiosk ? "w-[60px] h-[60px]" : "w-12 h-12") : (isKiosk ? "w-9 h-9" : "w-7 h-7")}`} />
                                      ) : null}
                                    </span>
                                      {showRecommended && (
                                        <span className={`font-bold bg-green-500 text-white rounded-full whitespace-nowrap ${isKiosk ? "text-[16px] px-3 py-1.5" : "text-xs px-2 py-1"}`}>
                                          🔥 הולך טוב עם המנה
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                );
                              }

                              if (isJalapeno) {
                                const setJalapeno = (mode: "none" | "in" | "side") =>
                                  setSelectedToppings((prev) => {
                                    const rest = prev.filter((id) => id !== "pickled-jalapeno" && id !== "pickled-jalapeno-side");
                                    if (mode === "none") return rest;
                                    return [...rest, mode === "in" ? "pickled-jalapeno" : "pickled-jalapeno-side"];
                                  });
                                const inDish = selectedToppings.includes("pickled-jalapeno");
                                return (
                                  <div
                                    key={t.id}
                                    className={`w-full border-b border-gray-100 last:border-b-0 ${isKiosk ? "py-5" : "py-3"}`}
                                  >
                                    <button
                                      onClick={tapGuard(() => setJalapeno(active ? "none" : "in"))}
                                      aria-pressed={active}
                                      className="w-full flex items-center justify-between"
                                    >
                                      <div className="flex items-center gap-3">
                                        <div
                                          className={`rounded-full border-2 flex items-center justify-center transition-colors ${isKiosk ? "w-9 h-9" : "w-7 h-7"} ${
                                            active ? "border-primary bg-primary" : "border-gray-300"
                                          }`}
                                        >
                                          {active && <Check size={isKiosk ? 20 : 16} className="text-primary-foreground" strokeWidth={4} />}
                                        </div>
                                        <span className={`text-gray-500 font-medium ${isKiosk ? "text-[20px]" : "text-sm"}`}>+ ₪{t.price}</span>
                                      </div>
                                      <span className={`font-bold ${isKiosk ? "text-[30px]" : "text-lg"}`}>{t.name} 🌶️</span>
                                    </button>
                                    {active && dineIn && (
                                      <div className="flex items-center justify-end gap-2 mt-2">
                                        {([
                                          { mode: "in" as const, label: "במנה", on: inDish },
                                          { mode: "side" as const, label: "בצד", on: jalapenoSide },
                                        ]).map((opt) => (
                                          <button
                                            key={opt.mode}
                                            onClick={tapGuard(() => setJalapeno(opt.mode))}
                                            aria-pressed={opt.on}
                                            className={`rounded-full border-2 font-bold transition-colors ${isKiosk ? "px-5 py-2.5 text-[20px]" : "px-4 py-1.5 text-sm"} ${
                                              opt.on ? "border-primary bg-primary text-primary-foreground" : "border-gray-300 text-gray-600"
                                            }`}
                                          >
                                            {opt.label}
                                          </button>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              const glutenBlocked = isGlutenFree && GLUTEN_TOPPING_IDS.includes(t.id);

                              return (
                                <button
                                  key={t.id}
                                  onClick={tapGuard(() => toggleTopping(t.id))}
                                  aria-pressed={active}
                                  disabled={glutenBlocked}
                                  className={`w-full flex items-center justify-between border-b border-gray-100 last:border-b-0 ${isKiosk ? "py-5" : "py-3"} ${glutenBlocked ? "opacity-50 cursor-not-allowed" : ""}`}
                                >
                                  <div className="flex items-center gap-3">
                                    <div
                                      className={`rounded-full border-2 flex items-center justify-center transition-colors ${isKiosk ? "w-9 h-9" : "w-7 h-7"} ${
                                        active ? "border-primary bg-primary" : "border-gray-300"
                                      }`}
                                    >
                                      {active && <Check size={isKiosk ? 20 : 16} className="text-primary-foreground" strokeWidth={4} />}
                                    </div>
                                    <span className={`text-gray-500 font-medium ${isKiosk ? "text-[20px]" : "text-sm"}`}>+ ₪{t.price}</span>
                                  </div>
                                  <div className="flex items-center gap-3">
                                    <span className={`font-bold flex items-center gap-1.5 ${isKiosk ? "text-[30px]" : "text-lg"} ${glutenBlocked ? "line-through text-gray-400" : ""}`}>
                                      {t.name}
                                      {t.image && ingredientImages[t.image] ? (
                                        <img src={ingredientImages[t.image]} alt={t.name} className={`inline-block object-contain ${t.image === "extra-patty" ? (isKiosk ? "w-[60px] h-[60px]" : "w-12 h-12") : (isKiosk ? "w-9 h-9" : "w-7 h-7")}`} />
                                      ) : null}
                                    </span>
                                    {glutenBlocked && (
                                      <span className={`font-bold bg-amber-500 text-white rounded-full whitespace-nowrap ${isKiosk ? "text-[16px] px-3 py-1.5" : "text-xs px-2 py-1"}`}>
                                        ⚠️ מכיל גלוטן
                                      </span>
                                    )}
                                    {showRecommended && !glutenBlocked && (
                                      <span className={`font-bold bg-green-500 text-white rounded-full whitespace-nowrap ${isKiosk ? "text-[16px] px-3 py-1.5" : "text-xs px-2 py-1"}`}>
                                        🔥 הולך טוב עם המנה
                                      </span>
                                    )}
                                  </div>
                                </button>
                              );

                            })}
                          </div>
                        </div>

                        {/* תוספות צד - שלח גם מנות עראיס (3 / 4 רבעים) יחד עם ההמבורגר */}
                        {!initialState && item.id !== "arayes-special" && item.id !== "arayes-special-4" && (() => {
                          const sideOptions = (["arayes-special", "arayes-special-4"] as const)
                            .map((id) => menuItems.find((m) => m.id === id))
                            .filter((m): m is MenuItem => !!m)
                            .filter((m) => !isAvailable || isAvailable(m.id));
                          if (sideOptions.length === 0) return null;
                          return (
                            <div className={`px-5 ${isKiosk ? "px-8 py-6" : "py-4"}`}>
                              <h3 className={`font-black text-right mb-1 ${isKiosk ? "text-[30px] mb-3" : "text-lg"}`}>תוספות צד</h3>
                              <p className={`text-gray-500 text-right ${isKiosk ? "text-[20px] mb-5" : "text-sm mb-3"}`}>הוסף מנת עראיס יחד עם ההמבורגר</p>
                              <div className="space-y-0">
                                {sideOptions.map((side) => {
                                  const count = sideItemCounts[side.id] || 0;
                                  const setCount = (n: number) =>
                                    setSideItemCounts((s) => ({ ...s, [side.id]: Math.max(0, n) }));
                                  return (
                                    <div
                                      key={side.id}
                                      className={`w-full flex items-center justify-between border-b border-gray-100 last:border-b-0 ${isKiosk ? "py-5" : "py-3"}`}
                                    >
                                      <div className="flex items-center gap-3">
                                        {count > 0 ? (
                                          <div className={`flex items-center gap-2 ${isKiosk ? "text-[20px]" : "text-base"}`}>
                                            <button
                                              onClick={tapGuard(() => setCount(count - 1))}
                                              className={`rounded-full bg-secondary hover:bg-border flex items-center justify-center active:scale-95 transition ${isKiosk ? "w-10 h-10" : "w-8 h-8"}`}
                                              aria-label="הסר"
                                            >
                                              <Minus size={isKiosk ? 18 : 14} />
                                            </button>
                                            <span className={`font-black w-6 text-center ${isKiosk ? "text-[22px]" : "text-base"}`}>{count}</span>
                                            <button
                                              onClick={tapGuard(() => setCount(count + 1))}
                                              className={`rounded-full bg-primary text-primary-foreground hover:opacity-90 flex items-center justify-center active:scale-95 transition ${isKiosk ? "w-10 h-10" : "w-8 h-8"}`}
                                              aria-label="הוסף"
                                            >
                                              <Plus size={isKiosk ? 18 : 14} />
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            onClick={() => setCount(1)}
                                            className={`rounded-full bg-primary text-primary-foreground font-bold flex items-center gap-1 active:scale-95 transition ${isKiosk ? "px-4 py-2 text-[18px]" : "px-3 py-1.5 text-sm"}`}
                                          >
                                            <Plus size={isKiosk ? 18 : 14} />
                                            הוסף
                                          </button>
                                        )}
                                        <span className={`text-gray-500 font-medium ${isKiosk ? "text-[20px]" : "text-sm"}`}>+ ₪{side.price}</span>
                                      </div>
                                      <span className={`font-bold ${isKiosk ? "text-[26px]" : "text-lg"}`}>{side.name}</span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                      </>
                    )}

                    {!isBurger && (
                      <div className="px-5 py-8 text-center text-muted-foreground">
                        {item.description && <p className="text-sm">{item.description}</p>}
                        <p className="text-lg font-bold text-primary mt-3">₪{item.price}</p>
                      </div>
                    )}

                    {/* moved: owner-name field is now rendered ABOVE the שינויים section */}

                    {/* Bottom spacer so footer never overlaps content */}
                    <div className="h-4" />
                  </motion.div>
                )}

                {step === "side-select" && (
                  <motion.div
                    key="side-select"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className={`flex-1 overflow-y-auto ${isKiosk ? "px-8 py-8" : "px-5 py-6"}`}
                    onScroll={markScroll}
                  >
                    <h3 className={`font-black text-center ${isKiosk ? "text-[30px] mb-8" : "text-lg mb-4"}`}>בחר סוג צ׳יפס לעסקית:</h3>
                    {isGlutenFree && (
                      <div className={`rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-right mb-4 ${isKiosk ? "p-4 text-[20px]" : "p-3 text-sm"}`}>
                        ⚠️ בחרת לחמנייה ללא גלוטן: הצ׳יפס מטוגן בשמן שבו מטוגנים גם מוצרים המכילים גלוטן. טבעות הבצל וטבעות הבצל בטמפורה מכילות גלוטן.
                      </div>
                    )}
                    <div className="space-y-0">
                      {mealSideOptions.map((side) => {
                        const unavailable = isSideUnavailable(side.id);
                        // Hide tempura onion rings entirely when out of stock; other sides still show "אזל"
                        if (unavailable && side.id === "side-tempura") return null;
                        const active = selectedSide === side.id && !unavailable;
                        // Allergen marking (shown once a GF bun was chosen)
                        const sideGlutenLabel = !isGlutenFree
                          ? null
                          : side.id === "side-onion-rings" || side.id === "side-tempura"
                            ? "⚠️ מכיל גלוטן"
                            : side.id === "side-fries" || side.id === "side-sweet-potato"
                              ? "⚠️ מטוגן בשמן עם גלוטן"
                              : null;


                        return (
                          <button
                            key={side.id}
                            data-pick={side.id}
                            aria-pressed={active}
                            onClick={tapGuard(() => { if (!unavailable) setSelectedSide(side.id); })}
                            disabled={unavailable}
                            className={`w-full flex items-center justify-between border-b border-gray-100 last:border-b-0 ${isKiosk ? "py-5" : "py-4"} ${
                              unavailable ? "opacity-50 cursor-not-allowed" : ""
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={`rounded-full border-2 flex items-center justify-center transition-colors ${isKiosk ? "w-9 h-9" : "w-7 h-7"} ${
                                  active ? "border-primary bg-primary" : "border-gray-300"
                                }`}
                              >
                                {active && <div className="w-3 h-3 rounded-full bg-white" />}
                              </div>
                              {side.price > 0 && !unavailable && (
                                <span className={`text-gray-500 font-medium ${isKiosk ? "text-[20px]" : "text-base"}`}>+₪{side.price}</span>
                              )}
                              {unavailable && (
                                <span className={`font-bold text-destructive ${isKiosk ? "text-[18px]" : "text-sm"}`}>(אזל מהמלאי כרגע)</span>
                              )}
                            </div>
                            <div className="flex items-center gap-3">
                              {sideGlutenLabel && (
                                <span className={`font-bold bg-amber-500 text-white rounded-full whitespace-nowrap ${isKiosk ? "text-[16px] px-3 py-1.5" : "text-[11px] px-2 py-1"}`}>
                                  {sideGlutenLabel}
                                </span>
                              )}
                              <span className={`font-bold ${isKiosk ? "text-[26px]" : "text-lg"} ${unavailable ? "line-through text-gray-400" : ""}`}>{side.name}</span>

                              {mealSideImages[side.id] && (
                                <img
                                  src={trayPicture(side.id) || mealSideImages[side.id]}
                                  alt={side.name}
                                  width={80}
                                  height={80}
                                  className={`${isKiosk ? "w-20 h-20" : "w-16 h-16"} object-contain flex-shrink-0 ${unavailable ? "opacity-40 grayscale" : ""}`}
                                />
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <button
                      onClick={() => {
                        if (isDrinkUnavailable(selectedDrink)) {
                          const firstAvail = mealDrinkOptions.find((d) => !isDrinkUnavailable(d.id));
                          if (firstAvail) setSelectedDrink(firstAvail.id);
                        }
                        setStep("drink-select");
                      }}
                      className={`w-full bg-primary text-primary-foreground font-black rounded-xl shadow-lg shadow-primary/20 mt-6 active:scale-[0.98] transition-transform ${isKiosk ? "py-5 text-[22px]" : "py-4 text-lg"}`}
                    >
                      {`המשך · ₪${mealTotalPrice}`}
                    </button>
                  </motion.div>
                )}

                {step === "extras" && (
                  <motion.div
                    key="extras"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className={`flex-1 overflow-y-auto ${isKiosk ? "px-8 py-8" : "px-5 py-6"}`}
                    onScroll={markScroll}
                  >
                    <h3 className={`font-black text-center ${isKiosk ? "text-[30px] mb-8" : "text-lg mb-4"}`}>
                      {extrasMode === "fries" ? "בחר צ׳יפס:" : "בחר שתייה:"}
                    </h3>

                    {extrasMode === "fries" && extraSideItems.length > 0 && (
                      <>
                        <div className="mb-6">
                          {extraSideItems.map((m) => (
                            <StepperRow key={m.id} rowKey={m.id} name={m.name} price={m.price} image={extraSideImage[m.id]} />
                          ))}
                        </div>
                      </>
                    )}

                    {extrasMode === "drinks" && extraDrinkRows.length > 0 && (
                      <>
                        <div className={`grid ${isKiosk ? "grid-cols-4 gap-3" : "grid-cols-3 gap-2"}`}>
                          {extraDrinkRows.map((d) => drinkTile(d))}
                        </div>
                      </>
                    )}

                    {/* Floating: always visible at the bottom while scrolling the list */}
                    <div className={`sticky z-10 bg-white border-t border-gray-100 ${isKiosk ? "-bottom-8 -mx-8 px-8 pb-8 pt-4 mt-6" : "-bottom-6 -mx-5 px-5 pb-6 pt-3 mt-4"}`}>
                      {mergeOffer && (
                        <div className={`rounded-2xl bg-green-50 border-2 border-green-600 text-center ${isKiosk ? "p-4 mb-4" : "p-3 mb-3"}`}>
                          <p className={`font-bold ${isKiosk ? "text-[22px]" : "text-base"}`}>
                            {mergeOffer.sideName} + {mergeOffer.drinkName}? בארוחה עסקית זה רק <b>₪{mergeOffer.asMeal} תוספת</b> במקום ₪{mergeOffer.separate}
                          </p>
                          <button
                            type="button"
                            onClick={mergeToMeal}
                            className={`w-full mt-2 bg-green-600 text-white font-black rounded-xl active:scale-[0.98] transition-transform ${isKiosk ? "py-4 text-[24px]" : "py-3 text-lg"}`}
                          >
                            לאחד לעסקית ולחסוך ₪{mergeOffer.saving} 🍟🥤
                          </button>
                        </div>
                      )}
                      {extrasTotal > 0 ? (
                        <button
                          onClick={() => handleFinish(false)}
                          className={`w-full bg-primary text-primary-foreground font-black rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform ${isKiosk ? "py-5 text-[22px]" : "py-4 text-lg"}`}
                        >
                          {`הוספה להזמנה · ₪${totalPrice + extrasTotal}`}
                        </button>
                      ) : (
                        <button
                          onClick={() => setStep("meal-upgrade")}
                          className={`w-full bg-gray-100 text-gray-500 font-bold rounded-xl active:scale-[0.98] transition-transform ${isKiosk ? "py-5 text-[22px]" : "py-4 text-base"}`}
                        >
                          חזרה
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}

                {step === "drink-select" && (
                  <motion.div
                    key="drink-select"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.18 }}
                    className={`flex-1 overflow-y-auto ${isKiosk ? "px-8 py-8" : "px-5 py-6"}`}
                    onScroll={markScroll}
                  >
                    <h3 className={`font-black text-center ${isKiosk ? "text-[30px] mb-8" : "text-lg mb-4"}`}>בחר שתייה לעסקית:</h3>

                    {/* Drinks and beers as a grid of small tiles (picture, name, price),
                        like the menu's drink shelf. Same choices and handlers as before. */}
                    {(() => {
                      const tile = (drink: (typeof softDrinks)[number], isBeer: boolean) => {
                        const active = selectedDrink === drink.id;
                        const unavailable = isDrinkUnavailable(drink.id);
                        // Hide out-of-stock BLU variants and beers entirely instead of showing "אזל"
                        if (unavailable && (isBeer || drink.id.startsWith("drink-blu"))) return null;
                        return (
                          <button
                            key={drink.id}
                            data-pick={drink.id}
                            disabled={unavailable}
                            onClick={tapGuard(() => {
                              if (unavailable) return;
                              if (isBeer) handleDrinkSelection(drink.id);
                              else { setSelectedDrink(drink.id); scrollToDrinkAddButton(); }
                            })}
                            className={`relative flex flex-col items-center rounded-xl border-2 bg-white transition-colors ${isKiosk ? "p-3 pb-4" : "p-1.5 pb-2"} ${
                              active && !unavailable ? "border-primary bg-primary/5" : "border-gray-200"
                            } ${unavailable ? "opacity-50 cursor-not-allowed" : ""}`}
                          >
                            {active && !unavailable && (
                              <span className={`absolute top-1 left-1 rounded-full bg-primary text-white flex items-center justify-center ${isKiosk ? "w-8 h-8" : "w-5 h-5"}`}>
                                <Check size={isKiosk ? 18 : 12} strokeWidth={3} />
                              </span>
                            )}
                            <span className={`relative block w-full aspect-square overflow-hidden ${unavailable ? "opacity-40 grayscale" : ""}`}>
                              {mealDrinkImages[drink.id] && (
                                <img src={mealDrinkImages[drink.id]} alt={drink.name} width={80} height={80} loading="lazy" className="absolute inset-0 w-full h-full object-contain p-1" />
                              )}
                            </span>
                            <span className={`mt-1 h-[2.2em] flex items-center justify-center font-bold leading-[1.1] text-center line-clamp-2 ${isKiosk ? "text-[20px]" : "text-[13px]"} ${unavailable ? "line-through text-gray-400" : ""}`}>{drink.name}</span>
                            {unavailable ? (
                              <span className={`text-destructive ${isKiosk ? "text-[16px]" : "text-[11px]"}`}>אזל</span>
                            ) : drink.price > 0 ? (
                              <span className={`font-black text-primary ${isKiosk ? "text-[20px]" : "text-sm"}`}>+₪{drink.price}</span>
                            ) : (
                              // keeps every tile the same height
                              <span className={`invisible ${isKiosk ? "text-[20px]" : "text-sm"}`}>·</span>
                            )}
                          </button>
                        );
                      };
                      return (
                        <>
                          <div className={`grid ${isKiosk ? "grid-cols-4 gap-3" : "grid-cols-3 gap-2"}`}>
                            {softDrinks.map((d) => tile(d, false))}
                          </div>
                          {beerDrinks.some((d) => !isDrinkUnavailable(d.id)) && (
                            <h4 className={`font-black text-right mt-6 mb-3 ${isKiosk ? "text-[26px]" : "text-base"}`}>בירות:</h4>
                          )}
                          <div className={`grid ${isKiosk ? "grid-cols-4 gap-3" : "grid-cols-3 gap-2"}`}>
                            {beerDrinks.map((d) => tile(d, true))}
                          </div>
                        </>
                      );
                    })()}

                    {/* Floating: stays at the bottom of the list while scrolling the drinks */}
                    <div className={`sticky z-10 bg-white border-t border-gray-100 ${isKiosk ? "-bottom-8 -mx-8 px-8 pb-8 pt-4 mt-6" : "-bottom-6 -mx-5 px-5 pb-6 pt-3 mt-4"}`}>
                    <button
                      ref={drinkAddBtnRef}
                      onClick={() => {
                        if (isAlcoholDrinkId(selectedDrink)) {
                          alcoholConsent.guard(
                            buildAlcoholDrinkGateItem(selectedDrink),
                            () => handleFinish(true, selectedSide, selectedDrink),
                          );
                          return;
                        }

                        handleFinish(true, selectedSide, selectedDrink);
                      }}
                      className={`w-full bg-primary text-primary-foreground font-black rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform ${isKiosk ? "py-5 text-[22px]" : "py-4 text-lg"}`}
                    >
                      {`${initialState ? "שמירה" : "הוספה להזמנה"} · ₪${mealTotalPrice}`}
                    </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>




              {/* Optional name on the dish - part of the sheet, never its own step */}
              {step === "customize" && nameFieldEnabled && !namePopupMode && (!nameCircle || nameStepOpen) && (
                <div className={`border-t border-gray-200 bg-white ${isKiosk ? "px-8 pt-4" : "px-5 pt-3"}`} dir="rtl">
                  {nameStepOpen ? (
                    <label className="block">
                      <span className={`block font-bold text-gray-700 ${isKiosk ? "text-[22px] mb-2" : "text-sm mb-1"}`}>
                        שם על המנה <span className="font-normal text-gray-500">(אפשר לדלג)</span>
                      </span>
                      <input
                        ref={ownerInputRef}
                        type="text"
                        value={ownerName}
                        onChange={(e) => {
                          const raw = e.target.value.slice(0, 30);
                          if (containsSixtySeven(raw)) {
                            triggerSkibidi();
                            setOwnerName("");
                            return;
                          }
                          setOwnerName(raw);
                        }}
                        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                        onBlur={() => setNameStepOpen(false)}
                        placeholder="שם (למשל: יוסי)"
                        maxLength={30}
                        inputMode="text"
                        enterKeyHint="done"
                        autoComplete="off"
                        autoCorrect="off"
                        autoCapitalize="words"
                        spellCheck={false}
                        name="dish-owner-name"
                        dir="rtl"
                        style={{ fontSize: isKiosk ? "24px" : "16px" }}
                        className={`w-full bg-white border-2 border-gray-200 rounded-xl text-right focus:outline-none focus:border-primary transition-colors ${isKiosk ? "px-5 py-4" : "px-4 py-2.5"}`}
                      />
                    </label>
                  ) : (
                    // In the fixed footer (not in the scrolling list), so a scroll
                    // gesture never lands on it; full-width pill with its own gap
                    // above the "המשך" bar.
                    <button
                      type="button"
                      onClick={openName}
                      className={`w-full rounded-xl border-2 border-dashed border-primary/60 bg-primary/10 font-bold text-primary active:scale-[0.99] transition-transform ${isKiosk ? "text-[22px] py-3 mb-1" : "text-base py-2.5"}`}
                    >
                      {ownerName.trim() ? `השם על המנה: ${ownerName.trim()}` : "+ רוצה להוסיף שם על המנה?"}
                    </button>
                  )}
                </div>
              )}

              {/* Bottom bar - only on customize step */}
              {step === "customize" && (
                <div className={`border-t border-gray-200 flex items-center gap-3 bg-white pwa-safe-bottom ${isKiosk ? "px-8 py-6" : "px-5 py-2.5"}`}>
                  <button
                    onClick={handleNext}
                    className={`flex-1 bg-primary text-primary-foreground font-black rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform ${isKiosk ? "py-5 text-[22px]" : "py-3 text-lg"}`}
                  >
                    {editingMeal ? `שמירה · ₪${mealTotalPrice}` : editingAlone ? `שמירה · ₪${totalPrice}` : isBurger ? `המשך · ₪${totalPrice}` : `הוספה להזמנה · ₪${totalPrice}`}
                  </button>
                  <div className={`flex items-center ${isKiosk ? "gap-3" : "gap-0"} bg-gray-100 rounded-xl ${isKiosk ? "px-5 py-4" : "px-1.5 py-1.5"}`}>
                    <button
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className={`rounded-lg flex items-center justify-center hover:bg-gray-200 transition-colors ${isKiosk ? "w-12 h-12" : "w-9 h-10"}`}
                    >
                      <Minus size={isKiosk ? 22 : 18} />
                    </button>
                    <span className={`font-black text-center ${isKiosk ? "text-[22px] w-10" : "text-lg w-6"}`}>{quantity}</span>
                    <button
                      onClick={() => setQuantity((q) => q + 1)}
                      className={`rounded-lg flex items-center justify-center hover:bg-gray-200 transition-colors ${isKiosk ? "w-12 h-12" : "w-9 h-10"}`}
                    >
                      <Plus size={isKiosk ? 22 : 18} />
                    </button>
                  </div>
                  {nameCircle && (
                    <button
                      type="button"
                      onClick={openName}
                      aria-label={ownerName.trim() ? `השם על המנה: ${ownerName.trim()}. לשינוי` : "להוסיף שם על המנה"}
                      className={`flex h-[62px] w-[62px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-full border-2 px-1 text-[15px] font-black leading-tight text-primary active:scale-95 transition-transform ${ownerName.trim() ? "border-primary bg-white" : "border-dashed border-primary/70 bg-primary/10"}`}
                    >
                      {ownerName.trim() ? <span className="line-clamp-2 max-w-full break-words text-center">{ownerName.trim()}</span> : <><Plus size={18} strokeWidth={3} aria-hidden /><span>שם</span></>}
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* Meal-upgrade - independent centered modal (fade + scale only, opens directly in center) */}
          {isMealUpgrade && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.6 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                onClick={() => setStep("customize")}
                className="fixed inset-0 bg-black z-50"
                style={{ willChange: "opacity" }}
              />
              <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden p-4 pointer-events-none">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
                  className={`bg-white text-black w-full rounded-3xl shadow-2xl pointer-events-auto ${
                    isKiosk ? "max-w-2xl p-12" : "max-w-md p-8"
                  }`}
                  dir="rtl"
                  style={{ willChange: "transform, opacity" }}
                >
                  <div className="flex flex-col items-center text-center">
                    <div className={`w-full ${isKiosk ? "mb-8" : "mb-5 -mt-2"}`}>
                      <OfferHands side={offerSide} drink={offerDrink} unit={isKiosk ? 1.7 : 1} leaving={offerLeaving} onLeft={offerLeft} />
                    </div>
                    <h3 className={`font-black mb-4 ${isKiosk ? "text-[40px]" : "text-xl mb-3"}`}>לשדרג לארוחה עסקית?</h3>
                    <p className={`text-primary font-black mb-2 ${isKiosk ? "text-[36px]" : "text-lg mb-1"}`}>+₪{mealUpgrade.price}</p>
                    <p className={`font-black text-black ${isKiosk ? "text-[30px] mb-10" : "text-lg mb-7"}`}>+ צ׳יפס + שתייה</p>

                    <div className={`w-full ${isKiosk ? "space-y-4" : "space-y-3"}`}>
                      <button
                        onClick={upgradeFromOffer}
                        className={`w-full bg-primary text-primary-foreground font-black rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform ${
                          isKiosk ? "py-7 text-[32px]" : "py-4 text-lg"
                        }`}
                      >
                        שדרגו לי!
                      </button>
                      {/* Second level: noticeable, but less than the meal button. */}
                      <div className={`flex ${isKiosk ? "gap-4" : "gap-3"}`}>
                        {([["fries", "להוסיף רק צ׳יפס"], ["drinks", "להוסיף רק שתייה"]] as const).map(([mode, label]) => (
                          <button
                            key={mode}
                            onClick={() => {
                              const open = () => { setExtrasMode(mode); setStep("extras"); };
                              const goes = mode === "fries" ? "drink" : "side";
                              if (goes === "drink" ? offerDrink : offerSide) offerPicked(goes, open); else open();
                            }}
                            className={`flex-1 border-2 border-primary bg-primary/5 text-primary font-black rounded-xl active:scale-[0.98] transition-transform ${
                              isKiosk ? "py-6 text-[24px]" : "py-3.5 text-base"
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      <button
                        onClick={() => handleFinish(false)}
                        className={`w-full bg-gray-100 text-gray-500 font-bold rounded-xl active:scale-[0.98] transition-transform ${
                          isKiosk ? "py-6 text-[26px]" : "py-4 text-base"
                        }`}
                      >
                        לא תודה
                      </button>
                    </div>
                  </div>
                </motion.div>
              </div>
            </>
          )}
        </>
      )}
      </AnimatePresence>

      {/* From the 3rd burger (take-away): the name popup, same as before. */}
      <AnimatePresence>
        {namePopupOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 p-4"
            dir="rtl"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              transition={{ duration: 0.18 }}
              className={`bg-white text-black w-full rounded-3xl shadow-2xl ${isKiosk ? "max-w-2xl p-10" : "max-w-md p-6"}`}
            >
              <h3 className={`font-black text-center ${isKiosk ? "text-[36px] mb-2" : "text-xl mb-1"}`}>
                של מי המנה? :)
              </h3>
              <p className={`text-gray-500 text-center ${isKiosk ? "text-[22px] mb-6" : "text-sm mb-4"}`}>
                נכתוב את השם על המנה כדי למנוע בלבולים (אפשר לדלג)
              </p>
              <input
                ref={ownerInputRef}
                autoFocus
                type="text"
                value={ownerName}
                onChange={(e) => {
                  const raw = e.target.value.slice(0, 30);
                  if (containsSixtySeven(raw)) {
                    triggerSkibidi();
                    setOwnerName("");
                    return;
                  }
                  setOwnerName(raw);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleFinish(pendingFinish?.withMeal ?? false, pendingFinish?.sideId, pendingFinish?.drinkId, true);
                }}
                placeholder="שם (למשל: יוסי)"
                maxLength={30}
                inputMode="text"
                enterKeyHint="done"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="words"
                spellCheck={false}
                name="dish-owner-name"
                dir="rtl"
                style={{ fontSize: isKiosk ? "26px" : "16px" }}
                className={`w-full bg-white border-2 border-gray-200 rounded-xl text-right focus:outline-none focus:border-primary transition-colors ${isKiosk ? "px-5 py-5" : "px-4 py-3"}`}
              />
              <div className={`${isKiosk ? "space-y-4 mt-8" : "space-y-3 mt-5"}`}>
                <button
                  onClick={() => handleFinish(pendingFinish?.withMeal ?? false, pendingFinish?.sideId, pendingFinish?.drinkId, true)}
                  className={`w-full bg-primary text-primary-foreground font-black rounded-xl shadow-lg shadow-primary/20 active:scale-[0.98] transition-transform ${isKiosk ? "py-6 text-[30px]" : "py-4 text-lg"}`}
                >
                  הוספה להזמנה 🍔
                </button>
                <button
                  onClick={() => {
                    setOwnerName("");
                    handleFinish(pendingFinish?.withMeal ?? false, pendingFinish?.sideId, pendingFinish?.drinkId, true);
                  }}
                  className={`w-full bg-gray-100 text-gray-500 font-bold rounded-xl active:scale-[0.98] transition-transform ${isKiosk ? "py-5 text-[24px]" : "py-3 text-base"}`}
                >
                  דלג
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>



      {/* Alcohol-consent gate for beer chosen as a meal-deal drink.
          Rendered as a sibling of <AnimatePresence> - NOT as its child -
          so framer-motion does not try to forward a ref to a plain function
          component (which broke the modal from showing). */}
      <AlcoholConsentModal
        open={alcoholConsent.consentOpen}
        isKiosk={isKiosk}
        onConfirm={alcoholConsent.confirm}
        onCancel={alcoholConsent.cancel}
      />

      {/* Gluten-free bun acknowledgement gate */}
      <AnimatePresence>
        {glutenConfirmOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4"
            onClick={() => setGlutenConfirmOpen(false)}
            dir="rtl"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className={`relative bg-card rounded-2xl shadow-2xl w-full ${isKiosk ? "max-w-xl p-8" : "max-w-md p-6"}`}
            >
              <button
                onClick={() => setGlutenConfirmOpen(false)}
                aria-label="סגור"
                className={`absolute top-3 left-3 rounded-full bg-secondary hover:bg-border flex items-center justify-center transition active:scale-95 ${isKiosk ? "w-10 h-10" : "w-8 h-8"}`}
              >
                <X size={isKiosk ? 20 : 16} />
              </button>
              <h3 className={`font-black text-foreground mb-3 text-right pl-10 ${isKiosk ? "text-2xl" : "text-xl"}`}>
                ⚠️ לחמנייה ללא גלוטן
              </h3>
              <p className={`text-muted-foreground text-right leading-relaxed mb-2 ${isKiosk ? "text-base" : "text-sm"}`}>
                המנה מוכנה באזור עם גלוטן ואינה סטרילית ב-100% מגלוטן. ייתכן זיהום צולב.
              </p>
              <p className={`text-muted-foreground text-right leading-relaxed mb-2 ${isKiosk ? "text-base" : "text-sm"}`}>
                שימו לב: הצ׳יפס מטוגן בשמן שבו מטוגנים גם מוצרים עם גלוטן. טבעות בצל וטבעות בצל בטמפורה מכילות גלוטן.
              </p>
              <p className={`text-muted-foreground text-right leading-relaxed mb-2 ${isKiosk ? "text-base" : "text-sm"}`}>
                תוספות המכילות גלוטן (טבעות בצל בטמפורה / שבבי בצל קריספי) יוסרו אוטומטית ולא ניתן להוסיף אותן.
              </p>
              <p className={`text-muted-foreground text-right leading-relaxed mb-5 ${isKiosk ? "text-base" : "text-sm"}`}>
                הוספת לחמנייה ללא גלוטן בעלות של ₪5.
              </p>

              <div className="flex gap-3">
                <button
                  onClick={() => setGlutenConfirmOpen(false)}
                  className={`flex-1 rounded-full border border-border bg-background font-bold text-foreground hover:bg-accent transition ${isKiosk ? "py-3 text-base" : "py-2.5 text-sm"}`}
                >
                  ביטול
                </button>
                <button
                  onClick={confirmGlutenFreeBun}
                  className={`flex-1 rounded-full bg-primary font-bold text-primary-foreground hover:opacity-90 transition ${isKiosk ? "py-3 text-base" : "py-2.5 text-sm"}`}
                >
                  קראתי ואני מאשר
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};

export default ItemCustomizer;
