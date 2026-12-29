import { useState, useCallback, useRef, useEffect, useMemo, lazy, Suspense } from "react";
import { scrollKind } from "@/lib/stillMotion";
import { noteHesitation, clearHesitation } from "@/lib/hesitation";
import { usePattyGrams } from "@/lib/pattyGrams";
import { useStripsMeat } from "@/lib/stripsMeat";
import { AnimatePresence, motion } from "framer-motion";
import { ShoppingBag, Phone, LogIn, Smartphone, Check } from "lucide-react";
import HeroSection from "@/components/HeroSection";
import MenuSection from "@/components/MenuSection";
import PressSection from "@/components/PressSection";
import { look } from "@/lib/look";
import StoryLink from "@/components/StoryLink";
import { CartItem, DealBurgerConfig, DealDrinkChoice } from "@/components/CartDrawer";
import type { ItemCustomizerInitialState } from "@/components/ItemCustomizer";

/** Result handed back when the favorite modal awaits a customizer round-trip. */
interface CustomizerResult {
  item: MenuItem;
  quantity: number;
  selectedToppings: string[];
  selectedRemovals: string[];
  withMeal: boolean;
  mealSideId?: string;
  mealDrinkId?: string;
  ownerName?: string;
}
import OrderTopBar, { getTrackedOrder, OPEN_TRACKER_KEY, setTrackedOrder } from "@/components/OrderTopBar";
import BusinessStatusBar from "@/components/BusinessStatusBar";
import SideMenu from "@/components/SideMenu";
import KioskWelcome from "@/components/KioskWelcome";
import CustomerGreeting from "@/components/CustomerGreeting";
import ItemPreview from "@/components/ItemPreview";
import OrderSuccessModal from "@/components/OrderSuccessModal";
import Reveal from "@/components/Reveal";
import GroupsCard from "@/components/GroupsCard";
import ClosedOrderCard from "@/components/ClosedOrderCard";
import kosherCertificate from "@/assets/kosher-certificate.webp";
import HomeSkeleton from "@/components/HomeSkeleton";

// Lazy-loaded: only needed once the user opens a modal/customizer/checkout.
// This trims the initial JS bundle significantly (ItemCustomizer alone ~1300 lines).
const KioskCartDrawer = lazy(() => import("@/components/KioskCartDrawer"));
const CheckoutForm = lazy(() => import("@/components/CheckoutForm"));
const SoldierFundHowItWorks = lazy(() => import("@/components/SoldierFundHowItWorks"));
const ItemCustomizer = lazy(() => import("@/components/ItemCustomizer"));
const DealCustomizer = lazy(() => import("@/components/DealCustomizer"));
const FamilyDealCustomizer = lazy(() => import("@/components/FamilyDealCustomizer"));
const DrinkSelector = lazy(() => import("@/components/DrinkSelector"));
const ArayesCustomizer = lazy(() => import("@/components/ArayesCustomizer"));
const SauceSelector = lazy(() => import("@/components/SauceSelector"));
// AccessibilityWidget is now mounted globally in App.tsx via AccessibilityWidgetGlobal.
const CustomerAuthModal = lazy(() => import("@/components/CustomerAuthModal"));
const SavedCartModal = lazy(() => import("@/components/SavedCartModal"));
const AlcoholConsentModal = lazy(() => import("@/components/AlcoholConsentModal"));
const ReopenNotifyModal = lazy(() => import("@/components/ReopenNotifyModal"));
const OrderHistoryModal = lazy(() => import("@/components/OrderHistoryModal"));
const OrderLiveTracker = lazy(() => import("@/components/OrderLiveTracker"));
const FavoriteOrderModal = lazy(() => import("@/components/FavoriteOrderModal"));
const DeliveryFlow = lazy(() => import("@/components/DeliveryFlow"));
import type { DeliveryApprovedData } from "@/components/DeliveryFlow";
import { loadDeliverySearch, saveDeliverySearch, fetchDeliveryStatus, type DeliverySearch, loadApprovedDelivery, saveApprovedDelivery, fetchApprovedStatus, reportCartStarted, endDeliverySearch, DELIVERY_MINIMUM, SEARCH_LIMIT_MS } from "@/lib/deliverySearch";

import IosInstallModal from "@/components/IosInstallModal";
import { isStandalonePwa, isIos } from "@/lib/push";
import { useInstallPrompt } from "@/hooks/useInstallPrompt";
import { MenuItem, menuItems, toppings, mealSideOptions, mealDrinkOptions, drinkSubOptions, sauceOptions, isBeerVariant, beerVariantParent } from "@/data/menu";
import { familyDealDrinkLines } from "@/lib/familyDealDrinks";
import { computeCartItemTotal, repriceSavedCart } from "@/lib/cartPricing";
import { useAvailability } from "@/hooks/useAvailability";
import { useRestaurantStatus } from "@/hooks/useRestaurantStatus";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";
import { useSavedCart } from "@/hooks/useSavedCart";
import { useAlcoholConsent } from "@/hooks/useAlcoholConsent";
import { armMessageSound } from "@/lib/messageSound";
import { getsReadySms } from "@/lib/readySmsNote";
import { isPreviewClosed, isPreviewSite, siteOpenState } from "@/lib/siteOpenState";
import { useBusinessHours } from "@/hooks/useBusinessHours";
import { uiPositions } from "@/config/uiConfig";
import { announce } from "@/lib/announce";
import { dishFromLink } from "@/lib/dishLink";
import { useFlyToCart } from "@/contexts/FlyToCartContext";
import { toast } from "sonner";
import { getActiveGroup, setActiveGroup, type ActiveGroup } from "@/lib/groupSession";
import { useTrackGroupPresence } from "@/hooks/useGroupPresence";

import { useTrackCustomerActivity } from "@/hooks/useCustomerActivity";
import { dishNameMode } from "@/lib/dishOwners";
import { besideOf, extraLines, type SideItem } from "@/lib/besideBurger";
import { dropDish, dropItem } from "@/lib/dropDish";

const Index = () => {
  const { isAvailable, loading: availabilityLoading } = useAvailability();
  const { status: restaurantStatus, resolved: statusResolved } = useRestaurantStatus();
  usePattyGrams(); // re-render the menu when the kitchen switches 220/200 g
  useStripsMeat();
  const isStation = localStorage.getItem("habakta_station") === "true";
  const { status: businessStatus, now: businessNow } = useBusinessHours({ station: isStation, closedTonightDate: isStation ? null : restaurantStatus.closed_tonight_date });
  const { isLoggedIn, customer, loading: authLoading, favoriteItems } = useCustomerAuth();
  const isClosed = isStation ? !restaurantStatus.station_open : isPreviewClosed() || (!restaurantStatus.website_open && !isPreviewSite());
  // Manual closure = admin closed website while business hours say we should be open
  const [browseMenuOpen, setBrowseMenuOpen] = useState(false);
  // Closed hours: open the menu so the customer can build and save an order.
  const buildOrderAhead = () => {
    setDineIn(false);
    setBrowseMenuOpen(true);
    setTimeout(() => document.getElementById("menu")?.scrollIntoView({ behavior: scrollKind() }), 100);
  };
  const websiteState = siteOpenState(restaurantStatus, businessStatus, businessNow);
  const [reopenModalOpen, setReopenModalOpen] = useState(false);
  const [reopenRegistered, setReopenRegistered] = useState(false);
  const [savedConfirmOpen, setSavedConfirmOpen] = useState(false);
  // An order saved for later (closed hours): show the "saved order" banner until it is sent or emptied.
  const [orderSavedForLater, setOrderSavedForLater] = useState(false);
  // The big "continue your order?" window was closed - the banner stays as the way back.
  const [savedPromptDismissed, setSavedPromptDismissed] = useState(false);
  const [showKioskWelcome, setShowKioskWelcome] = useState(isStation);
  const [cart, setCart] = useState<CartItem[]>([]);
  // Name on the dish: open from the 3rd burger until skipped (lib/dishOwners).
  const [dishNameSkipped, setDishNameSkipped] = useState(false);
  useEffect(() => { if (cart.length === 0) setDishNameSkipped(false); }, [cart.length]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutSkipDetails, setCheckoutSkipDetails] = useState(false);
  // "הזמן חייל/ת" paid on its own (no food) from the entry page.
  const [donationOnlyCheckout, setDonationOnlyCheckout] = useState(false);
  // Pending "הזמן חייל/ת" donation - mirrored from sessionStorage so the cart
  // drawer can show it as an editable line before checkout.
  const [pendingDonation, setPendingDonation] = useState<{ amount: number; termsAt: string | null } | null>(() => {
    try { return JSON.parse(sessionStorage.getItem("soldier-pending-donation-v1") || "null"); } catch { return null; }
  });
  const [editDonationOpen, setEditDonationOpen] = useState(false);
  const savePendingDonation = (amount: number, termsAt: string) => {
    try { sessionStorage.setItem("soldier-pending-donation-v1", JSON.stringify({ amount, termsAt })); } catch { /* ignore */ }
    setPendingDonation({ amount, termsAt });
  };
  const clearPendingDonation = () => {
    try { sessionStorage.removeItem("soldier-pending-donation-v1"); } catch { /* ignore */ }
    setPendingDonation(null);
  };
  const [customizerItem, setCustomizerItem] = useState<MenuItem | null>(null);
  // When set, the customizer is opened in EDIT mode for this cart item.
  // On confirm, we replace the cart entry instead of appending a new one.
  const [editingCartId, setEditingCartId] = useState<string | null>(null);
  const [customizerInitial, setCustomizerInitial] = useState<ItemCustomizerInitialState | undefined>(undefined);
  const [dealOpen, setDealOpen] = useState(false);
  const [familyDealOpen, setFamilyDealOpen] = useState(false);
  const [drinkItem, setDrinkItem] = useState<MenuItem | null>(null);
  const [arayesItem, setArayesItem] = useState<MenuItem | null>(null);
  // Ordering into a group order (src/pages/GroupOrder.tsx): the group decides dine-in or takeaway.
  const [activeGroup, setActiveGroupState] = useState<ActiveGroup | null>(() => (isStation ? null : getActiveGroup()));
  useEffect(() => {
    const sync = () => setActiveGroupState(isStation ? null : getActiveGroup());
    window.addEventListener("group-changed", sync);
    return () => window.removeEventListener("group-changed", sync);
  }, [isStation]);
  const [dineIn, setDineIn] = useState<boolean | null>(isStation ? true : activeGroup ? activeGroup.dineIn : null);
  const [deliveryFlowOpen, setDeliveryFlowOpen] = useState(false);
  const [deliveryInfo, setDeliveryInfo] = useState<DeliveryApprovedData | null>(loadApprovedDelivery);
  const [deliverySearch, setDeliverySearchState] = useState<DeliverySearch | null>(loadDeliverySearch);
  const setDeliverySearch = useCallback((s: DeliverySearch | null) => {
    saveDeliverySearch(s);
    setDeliverySearchState(s);
  }, []);
  const [sauceSelectorOpen, setSauceSelectorOpen] = useState(false);
  const [selectedSauces, setSelectedSauces] = useState<{ id: string; name: string; quantity: number }[]>([]);
  const [previewItem, setPreviewItem] = useState<MenuItem | null>(null);
  const previewAddedRef = useRef(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [favoriteModalOpen, setFavoriteModalOpen] = useState(false);
  const [favoriteStartInSetup, setFavoriteStartInSetup] = useState(false);
  
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [postInstallInstructionsOpen, setPostInstallInstructionsOpen] = useState(false);
  const isInstalled = typeof window !== "undefined" ? isStandalonePwa() : false;
  // iOS partitions PWA storage from Safari (iOS 17.4+), so auto-login from a Safari order
  // does NOT carry into the installed PWA. Only on iOS PWA we must prompt the user once.
  const needsManualLogin = typeof window !== "undefined" ? isInstalled && isIos() : false;
  const isIosDevice = typeof window !== "undefined" ? isIos() : false;
  const { canPrompt: canNativeInstall, promptInstall } = useInstallPrompt();
  const handleInstallClick = useCallback(async () => {
    // iPhone/iPad: Safari can't trigger install programmatically - show manual steps.
    if (isIosDevice) {
      setInstallModalOpen(true);
      return;
    }
    // Android (Chrome/Edge): trigger the native install prompt if browser captured it.
    if (canNativeInstall) {
      const outcome = await promptInstall();
      if (outcome === "unavailable") setInstallModalOpen(true);
      return;
    }
    // Fallback (desktop / browser hasn't fired the event yet): show instructions.
    setInstallModalOpen(true);
  }, [isIosDevice, canNativeInstall, promptInstall]);

  useEffect(() => {
    const openPostInstallInstructions = () => setPostInstallInstructionsOpen(true);
    window.addEventListener("open-post-install-instructions", openPostInstallInstructions);
    return () => window.removeEventListener("open-post-install-instructions", openPostInstallInstructions);
  }, []);

  const [liveTrackerOrder, setLiveTrackerOrder] = useState<{ orderNumber: number; phone: string } | null>(null);
  // Back from a card payment: open the large tracker with the clock, once.
  useEffect(() => {
    try {
      if (!sessionStorage.getItem(OPEN_TRACKER_KEY)) return;
      sessionStorage.removeItem(OPEN_TRACKER_KEY);
      const t = getTrackedOrder();
      if (t?.phone) setLiveTrackerOrder({ orderNumber: t.orderNumber, phone: t.phone });
    } catch { /* the bar at the top still shows the order */ }
  }, []);
  // Big confirmation shown right after an order is created (prevents double orders).
  const [successOrder, setSuccessOrder] = useState<{ orderNumber: number; note?: string; readySms?: boolean } | null>(null);
  // On a preview, ?received: a tap shows the screen of a received order (a tap, so that its sound is heard).
  const [previewReceived] = useState(() => isPreviewSite() && /[?&]received\b/.test(window.location.search));
  useEffect(() => {
    if (!previewReceived) return;
    const show = () => { armMessageSound(); setSuccessOrder({ orderNumber: 0, readySms: true }); };
    document.addEventListener("click", show, { once: true, capture: true });
    return () => document.removeEventListener("click", show, { capture: true });
  }, [previewReceived]);

  // Auto-open the live tracker/timer when the customer returns to the site
  // and still has an active order saved in localStorage. Skip in kiosk/station mode.
  useEffect(() => {
    const isStationMode = localStorage.getItem("habakta_station") === "true";
    if (isStationMode) return;
    const tracked = getTrackedOrder();
    if (tracked?.phone) {
      setLiveTrackerOrder({ orderNumber: tracked.orderNumber, phone: tracked.phone });
    }
  }, []);
  /**
   * When set, the next ItemCustomizer confirm/close resolves this promise
   * INSTEAD of mutating the cart. Used by the favorite-order modal to let
   * the user build/edit favorite items via the same UI as regular ordering.
   */
  const customizerResolverRef = useRef<((result: CustomizerResult | null) => void) | null>(null);
  const cartButtonRef = useRef<HTMLDivElement>(null);
  const { flyToCart, registerCartTarget } = useFlyToCart();

  // Auto-prompt unauthenticated visitors to log in - ONLY inside the installed PWA on iOS,
  // where Safari's storage is partitioned from the PWA so auto-login from the order can't work.
  // On Android PWA / regular web / kiosk we never prompt. Stops once the user is logged in.
  useEffect(() => {
    if (isStation) return;
    if (!needsManualLogin) return;
    if (authLoading) return;
    if (isLoggedIn) return;
    try {
      if (sessionStorage.getItem("habakta_login_prompted") === "1") return;
    } catch {}
    const t = setTimeout(() => {
      setAuthModalOpen(true);
      try { sessionStorage.setItem("habakta_login_prompted", "1"); } catch {}
    }, 1500);
    return () => clearTimeout(t);
  }, [authLoading, isLoggedIn, isStation, needsManualLogin]);

  // Re-register the cart target whenever the button mounts/unmounts.
  // The button only renders once the cart has items, so on the very first
  // add we use a small rAF deferral (see flyFromCenter) to give it a frame
  // to appear before launching the animation.
  const cartButtonCallbackRef = useCallback((node: HTMLDivElement | null) => {
    cartButtonRef.current = node;
    registerCartTarget(node);
  }, [registerCartTarget]);

  /** Fire a fly-to-cart from screen center (used after modal confirm). */
  const flyFromCenter = useCallback(() => {
    const sourceRect = new DOMRect(
      window.innerWidth / 2 - 40,
      window.innerHeight / 2 - 40,
      80,
      80,
    );
    flyToCart({ sourceRect });
  }, [flyToCart]);

  const addToCartDirect = useCallback((item: MenuItem & { _menuItemId?: string }) => {
    const menuItemId = item._menuItemId ?? item.id;
    setCart((prev) => {
      const existing = prev.find((c) => c.id === item.id);
      if (existing) {
        return prev.map((c) => (c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [...prev, { id: item.id, menuItemId, name: item.name, price: item.price, quantity: 1, toppings: [], removals: [], withMeal: false }];
    });
  }, []);

  const alcoholConsent = useAlcoholConsent();

  // Anonymous "customer is building an order" signal for the kitchen dashboard.
  // Active ONLY while the customer is actively on an ordering screen
  // (a customizer/selector modal is open). Disappears immediately when
  // they close it or leave the tab. Not shown from the in-store kiosk.
  const isBuildingOrder =
    !isStation &&
    (!!customizerItem ||
      !!drinkItem ||
      !!arayesItem ||
      dealOpen ||
      familyDealOpen ||
      sauceSelectorOpen ||
      !!previewItem);
  useTrackCustomerActivity(isBuildingOrder);
  // Group page shows "X בונה הזמנה..." / "X בתשלום..." to everyone in the group.
  useTrackGroupPresence(activeGroup?.code ?? null, activeGroup?.name ?? "", checkoutOpen ? "paying" : "building");

  const openItemFlow = useCallback((item: MenuItem) => {
    if (item.id === "friends-deal") {
      setDealOpen(true);
    } else if (item.id === "family-deal") {
      setFamilyDealOpen(true);
    } else if (item.id === "arayes-special" || item.id === "arayes-special-4") {
      setArayesItem(item);
    } else if (item.category === "burger" || item.category === "meal") {
      setCustomizerItem(item);
    } else if (item.category === "drink" && drinkSubOptions[item.id]) {
      setDrinkItem(item);
    } else {
      setPreviewItem(item);
    }
  }, []);

  // /?dish=... (from the end of a game): the window of that dish, once. Nothing goes into the basket by itself.
  const dishLinkRead = useRef(false);
  useEffect(() => {
    if (isStation || !statusResolved || availabilityLoading || dishLinkRead.current) return;
    dishLinkRead.current = true;
    const query = new URLSearchParams(window.location.search);
    if (!query.has("dish")) return;
    const item = dishFromLink(window.location.search, isAvailable);
    query.delete("dish");
    window.history.replaceState(window.history.state, "", window.location.pathname + (query.size ? `?${query}` : "") + window.location.hash);
    if (!item) return;
    // like "build an order ahead": takeaway until the customer chooses otherwise at the top of the menu
    setDineIn((now) => now ?? false);
    if (isClosed) setBrowseMenuOpen(true);
    setSavedPromptDismissed(true);
    openItemFlow(item);
  }, [isStation, statusResolved, availabilityLoading, isAvailable, isClosed, openItemFlow]);

  // A beer card (one per beer, no "בירה"/"בירה פרימיום" groups) goes straight
  // to the cart as its parent item + that beer, like picking it in the old selector.
  // Set below, once handleDrinkConfirm exists.
  const drinkConfirmRef = useRef<((item: MenuItem, selectedDrink: string) => void) | null>(null);

  const handleAddItem = useCallback((item: MenuItem) => {
    if (isBeerVariant(item)) {
      const parent = beerVariantParent(item);
      if (parent) {
        alcoholConsent.guard(item, () => drinkConfirmRef.current?.(parent, item.variantName));
        return;
      }
    }
    alcoholConsent.guard(item, () => openItemFlow(item));
  }, [alcoholConsent, openItemFlow]);

  const handleCustomizerConfirm = useCallback(
    (item: MenuItem, quantity: number, selectedToppings: string[], selectedRemovals: string[], withMeal: boolean, mealSideId?: string, mealDrinkId?: string, ownerName?: string, sideItems?: SideItem[]) => {
      // BRIDGE mode: a caller (e.g. favorite modal) is awaiting the result -
      // hand it back instead of touching the cart.
      if (customizerResolverRef.current) {
        customizerResolverRef.current({ item, quantity, selectedToppings, selectedRemovals, withMeal, mealSideId, mealDrinkId, ownerName });
        customizerResolverRef.current = null;
        setCustomizerItem(null);
        setEditingCartId(null);
        setCustomizerInitial(undefined);
        return;
      }
      setCart((prev) => {
        // EDIT mode: replace the existing cart entry in-place (preserve order + id).
        if (editingCartId) {
          return [...prev.map((c) =>
            c.id === editingCartId
              ? { ...c, name: item.name, price: item.price, quantity, toppings: selectedToppings, removals: selectedRemovals, withMeal, mealSideId, mealDrinkId, ownerName }
              : c
          ), ...extraLines(sideItems, editingCartId)];
        }
        // ADD mode: append a new entry.
        const cartItemId = `${item.id}-${Date.now()}`;
        const next: CartItem[] = [
          ...prev,
          { id: cartItemId, menuItemId: item.id, name: item.name, price: item.price, quantity, toppings: selectedToppings, removals: selectedRemovals, withMeal, mealSideId, mealDrinkId, ownerName },
        ];
        // What was added on its own with it (fries, drinks, arayes)
        next.push(...extraLines(sideItems, cartItemId));
        return next;
      });
      setCustomizerItem(null);
      setEditingCartId(null);
      setCustomizerInitial(undefined);
      // Stay on the menu after add. Fly the item toward the cart icon for
      // a clear "added!" cue. Skip on EDIT (no fly - user is just updating).
      if (!editingCartId) dropDish(item.baseBurgerId || item.id, selectedToppings, selectedRemovals, isAvailable, () => cartButtonRef.current?.getBoundingClientRect() ?? null, false, flyFromCenter, withMeal ? { side: mealSideId, drink: mealDrinkId } : besideOf(sideItems));
    },
    [editingCartId, flyFromCenter, isAvailable]
  );

  /**
   * Opens the existing ItemCustomizer for a given menu item and resolves with
   * the user's selections (or null if they closed the customizer). Lets the
   * favorite-order modal reuse the full toppings/removals/meal UI.
   */
  const customizeMenuItem = useCallback(
    (menuItem: MenuItem, initialState?: ItemCustomizerInitialState) =>
      new Promise<CustomizerResult | null>((resolve) => {
        customizerResolverRef.current = resolve;
        setCustomizerInitial(initialState);
        setEditingCartId(null);
        setCustomizerItem(menuItem);
      }),
    []
  );


  const handleEditCartItem = useCallback((cartId: string) => {
    const cartItem = cart.find((c) => c.id === cartId);
    if (!cartItem) return;
    const menuItem = menuItems.find((m) => m.id === cartItem.menuItemId);
    if (!menuItem) return;
    setEditingCartId(cartId);
    setCustomizerInitial({
      quantity: cartItem.quantity,
      selectedToppings: cartItem.toppings,
      selectedRemovals: cartItem.removals,
      withMeal: cartItem.withMeal,
      mealSideId: cartItem.mealSideId,
      mealDrinkId: cartItem.mealDrinkId,
      ownerName: cartItem.ownerName,
    });
    setCartOpen(false);
    setCustomizerItem(menuItem);
  }, [cart]);

  const handleDealConfirm = useCallback(
    (burgers: DealBurgerConfig[], drinks: DealDrinkChoice[]) => {
      const drinksExtra = drinks.reduce((sum, d) => sum + d.extraCost, 0);
      setCart((prev) => [
        ...prev,
        {
          id: `friends-deal-${Date.now()}`,
          menuItemId: "friends-deal",
          name: "דיל חברים",
          price: 216 + drinksExtra,
          quantity: 1,
          toppings: [],
          removals: [],
          withMeal: false,
          dealBurgers: burgers,
          dealDrinks: drinks,
        },
      ]);
      setDealOpen(false);
      flyFromCenter();
    },
    [flyFromCenter]
  );

  const handleFamilyDealConfirm = useCallback(
    (burgers: DealBurgerConfig[], chosenDrinks: DealDrinkChoice[]) => {
      // Drinks go in as their own full-price lines (see familyDealDrinks.ts).
      const { lines: drinkLines, rest: drinks } = familyDealDrinkLines(chosenDrinks);
      const drinksExtra = drinks.reduce((sum, d) => sum + d.extraCost, 0);
      setCart((prev) => [
        ...prev,
        ...drinkLines,
        {
          id: `family-deal-${Date.now()}`,
          menuItemId: "family-deal",
          name: "דיל משפחתי",
          price: 300 + drinksExtra,
          quantity: 1,
          toppings: [],
          removals: [],
          withMeal: false,
          dealBurgers: burgers,
          dealDrinks: drinks.length > 0 ? drinks : undefined,
        },
      ]);
      setFamilyDealOpen(false);
      flyFromCenter();
    },
    [flyFromCenter]
  );

  const handleDrinkConfirm = useCallback(
    (item: MenuItem, selectedDrink: string) => {
      setDrinkItem(null);
      // Add the chosen drink variant directly to the cart - no second confirmation needed.
      addToCartDirect({
        ...item,
        id: `${item.id}-${selectedDrink}-${Date.now()}`,
        name: `${item.name} - ${selectedDrink}`,
        _menuItemId: item.id,
      } as MenuItem & { _menuItemId?: string });
      announce(`${selectedDrink} נוסף להזמנה`);
      if (isStation) flyFromCenter();
      else dropItem(item.id, selectedDrink, () => cartButtonRef.current?.getBoundingClientRect() ?? null, flyFromCenter);
    },
    [addToCartDirect, flyFromCenter, isStation]
  );
  drinkConfirmRef.current = handleDrinkConfirm;

  /** The site: a fried side that was opened in the menu and then added. */
  const handleAddSide = useCallback((item: MenuItem, quantity: number) => {
    for (let i = 0; i < quantity; i++) addToCartDirect(item);
    announce(`${quantity > 1 ? `${quantity} ` : ""}${item.name} נוסף להזמנה`);
    dropItem(item.id, undefined, () => cartButtonRef.current?.getBoundingClientRect() ?? null, flyFromCenter);
  }, [addToCartDirect, flyFromCenter]);

  /** Website beer cards: the beer was picked on the card itself. */
  const handleAddBeer = useCallback((item: MenuItem, beerName: string) => {
    alcoholConsent.guard(item, () => handleDrinkConfirm(item, beerName));
  }, [alcoholConsent, handleDrinkConfirm]);

  const updateQuantity = useCallback((id: string, delta: number) => {
    setCart((prev) => {
      // Taking something out of the cart counts as hesitating over it.
      const it = prev.find((c) => c.id === id);
      if (it && delta < 0) noteHesitation(it.menuItemId, it.quantity + delta <= 0 ? 2 : 1);
      return prev
        .map((c) => (c.id === id ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0);
    });
  }, []);

  const totalItems = cart.reduce((sum, c) => sum + c.quantity, 0);
  // Per menu item, for the "✓ 1 בהזמנה" mark on the menu cards.
  const cartCounts = useMemo(() => {
    const m: Record<string, number> = {};
    for (const c of cart) {
      m[c.menuItemId] = (m[c.menuItemId] ?? 0) + c.quantity;
      m[`name:${c.name}`] = (m[`name:${c.name}`] ?? 0) + c.quantity;
    }
    return m;
  }, [cart]);

  // Count burgers in cart for free sauces calculation
  const FRIED_SIDE_IDS = ["fries", "sweet-potato-fries", "onion-rings", "tempura-onion"];
  const burgerCount = cart.reduce((sum, item) => {
    if (item.dealBurgers) {
      return sum + (item.dealBurgers.length * item.quantity);
    }
    const menuItem = menuItems.find(m => m.name === item.name || item.id.startsWith(m.id));
    if (menuItem && (menuItem.category === 'burger' || menuItem.category === 'meal')) {
      return sum + item.quantity;
    }
    return sum;
  }, 0);
  const sideFreeSauces = cart.reduce((sum, item) => {
    if (item.dealBurgers) return sum;
    const menuItem = menuItems.find(m => m.name === item.name || item.id.startsWith(m.id));
    if (!menuItem) return sum;
    if (menuItem.id === "friends-mix") return sum + 5 * item.quantity;
    if (FRIED_SIDE_IDS.includes(menuItem.id)) return sum + 2 * item.quantity;
    return sum;
  }, 0);
  const freeSauces = burgerCount > 0 ? burgerCount * 3 : sideFreeSauces;

  const getTotal = () => {
    // computeCartItemTotal already handles deals (base + per-burger toppings)
    // AND regular items, so we use it for everything.
    let base = cart.reduce((sum, item) => sum + computeCartItemTotal(item), 0);
    // Add extra sauce cost (premium priced sauces always billed; regular sauces above the free quota billed at 1₪ each)
    if (dineIn === false && selectedSauces.length > 0) {
      let regularQty = 0;
      let premiumCost = 0;
      for (const s of selectedSauces) {
        const opt = sauceOptions.find((x) => x.id === s.id);
        if (opt?.price) premiumCost += opt.price * s.quantity;
        else regularQty += s.quantity;
      }
      const extraSauces = Math.max(0, regularQty - freeSauces);
      base += extraSauces + premiumCost;
    }
    return base;
  };

  // ── Saved cart (server + localStorage) ─────────────────────────────────
  // Pause persistence + prompt while checkout is in progress (already an active order).
  const cartTotal = getTotal();
  const {
    savedCart,
    suppressNextSave,
    markResumed,
    discardSaved,
  } = useSavedCart({
    cart,
    dineIn,
    total: cartTotal,
    paused: checkoutOpen || isStation,
  });

  const handleResumeSavedCart = useCallback(() => {
    if (!savedCart) return;
    suppressNextSave();
    setCart(repriceSavedCart(savedCart.items));
    if (savedCart.dineIn !== null && dineIn === null) {
      setDineIn(savedCart.dineIn);
    }
    markResumed();
    setCartOpen(true);
  }, [savedCart, suppressNextSave, dineIn, markResumed]);

  const handleStartOver = useCallback(() => {
    discardSaved();
  }, [discardSaved]);

  useEffect(() => { if (cart.length === 0) setOrderSavedForLater(false); }, [cart.length]);

  // Saved-order banner: a cart from an earlier visit, or one saved for later in this visit.
  const savedBannerFromVisit = !!savedCart && cart.length === 0;
  const savedBannerThisVisit = orderSavedForLater && cart.length > 0;
  const showSavedOrderBanner = !isStation && !checkoutOpen && !cartOpen && (savedBannerFromVisit || savedBannerThisVisit);
  const savedBannerCount = savedBannerFromVisit
    ? (savedCart?.items.reduce((s, i) => s + (i.quantity || 0), 0) ?? 0)
    : cart.reduce((s, i) => s + i.quantity, 0);
  const savedBannerTotal = savedBannerFromVisit ? Number(savedCart?.total ?? 0) : cartTotal;
  const openSavedOrder = () => {
    if (isClosed) setBrowseMenuOpen(true);
    if (savedBannerFromVisit) handleResumeSavedCart();
    else setCartOpen(true);
  };

  const handleDineInChoice = (val: boolean) => {
    setDineIn(val);
    setDeliveryInfo(null);
    setTimeout(() => {
      document.getElementById("menu")?.scrollIntoView({ behavior: scrollKind() });
    }, 100);
  };

  const handleDeliveryChoice = () => {
    setDeliveryFlowOpen(true);
  };

  // Courier search running in the background: check every few seconds and when
  // the customer comes back to the tab (e.g. from the courier-found SMS).
  useEffect(() => {
    if (!deliverySearch) return;
    let stopped = false;
    const check = async () => {
      if (stopped) return;
      const status = await fetchDeliveryStatus(deliverySearch);
      if (stopped || status === null) return;
      if (status === "pending") {
        if (Date.now() - deliverySearch.startedAt > SEARCH_LIMIT_MS) void endDeliverySearch(deliverySearch);
        return;
      }
      setDeliverySearch(null);
      if (status === "approved") {
        const { startedAt: _s, ...data } = deliverySearch;
        handleDeliveryApproved(data);
      } else {
        setDeliveryFlowOpen(false);
        toast.error("מצטערים, לא נמצא שליח כרגע", { description: "אפשר לנסות שוב בעוד כמה דקות או לבחור באיסוף עצמי" });
      }
    };
    check();
    const t = setInterval(check, 5000);
    const onVis = () => { if (document.visibilityState === "visible") check(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { stopped = true; clearInterval(t); document.removeEventListener("visibilitychange", onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deliverySearch?.requestId]);

  // Keep an approved delivery across a reload, and restore takeaway pricing with it.
  useEffect(() => { saveApprovedDelivery(deliveryInfo); }, [deliveryInfo]);
  useEffect(() => { if (deliveryInfo) setDineIn(false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const dropEndedDelivery = useCallback((status: string | null) => {
    if (status === null || status === "pending" || status === "approved") return;
    setDeliveryInfo(null);
    if (status === "completed") return;
    setDineIn(null);
    toast.error("המשלוח בוטל", {
      description: status === "cancelled" ? "לא התחלת להזמין תוך 10 דקות. אפשר לבקש משלוח מחדש." : "אפשר לבקש משלוח מחדש.",
    });
  }, []);

  // First item in the cart: tell the server, so the delivery is not cancelled after 10 minutes.
  const cartStartedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!deliveryInfo || cart.length === 0 || cartStartedFor.current === deliveryInfo.requestId) return;
    cartStartedFor.current = deliveryInfo.requestId;
    reportCartStarted(deliveryInfo).then(dropEndedDelivery);
  }, [deliveryInfo, cart.length, dropEndedDelivery]);

  // Notice a delivery that was cancelled while the customer was choosing.
  useEffect(() => {
    if (!deliveryInfo) return;
    const check = () => {
      fetchApprovedStatus(deliveryInfo).then((status) => {
        if (status !== "pending") return dropEndedDelivery(status);
        // the courier can't make it: back to looking for one, the basket stays
        setDeliveryInfo(null);
        setDeliverySearch({ ...deliveryInfo, startedAt: Date.now() });
        toast("השליח לא יכול להגיע, מחפשים לך שליח אחר", { description: "ההזמנה שבנית נשמרת" });
      });
    };
    check();
    const t = setInterval(check, 20000);
    return () => clearInterval(t);
  }, [deliveryInfo, dropEndedDelivery]);

  const handleDeliveryApproved = (data: DeliveryApprovedData) => {
    setDeliveryInfo(data);
    setDeliveryFlowOpen(false);
    setDineIn(false); // treat like takeaway for menu/pricing
    toast.success("נמצא שליח! 🛵", { description: "אפשר להתחיל להזמין" });
    setTimeout(() => {
      document.getElementById("menu")?.scrollIntoView({ behavior: scrollKind() });
    }, 100);
  };

  // Until the open/closed state is known (first ever visit, no cached value),
  // show a spinner instead of optimistically rendering the "open" UI.
  if (!statusResolved) {
    return <HomeSkeleton />;
  }

  return (

    <div className="min-h-screen bg-background">
      {/* Persistent order tracking top bar */}
      {!isStation && <OrderTopBar />}

      {deliverySearch && !deliveryFlowOpen && (
        <button
          type="button"
          onClick={() => setDeliveryFlowOpen(true)}
          className="sticky top-0 z-50 flex w-full items-center justify-between gap-3 bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          dir="rtl"
        >
          <span className="min-w-0 truncate">🛵 מחפשים לך שליח… נשלח SMS כשיימצא</span>
          <span className="shrink-0 rounded-full bg-primary-foreground/20 px-3 py-1 text-xs">פרטים</span>
        </button>
      )}

      {activeGroup && (
        <div className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-primary px-4 py-2 text-sm font-bold text-primary-foreground" dir="rtl">
          <span className="min-w-0 truncate">👥 בקבוצה של {activeGroup.organizer} · מזמין/ה בתור {activeGroup.name}</span>
          <span className="flex shrink-0 gap-3">
            <a href={`/group/${activeGroup.code}`} className="rounded-full bg-primary-foreground/20 px-3 py-0.5">לקבוצה</a>
            <button type="button" className="opacity-80" onClick={() => { setActiveGroup(null); setDineIn(null); }}>יציאה</button>
          </span>
        </div>
      )}

      {isPreviewSite() && !isStation && (
        <div className="bg-amber-400 px-3 py-1.5 text-center text-xs font-black text-black" dir="rtl">
          {previewReceived ? "גרסת בדיקה - לחצו בכל מקום כדי לראות הזמנה שהתקבלה" : "גרסת בדיקה - ההזמנות פתוחות לניסיון, שום הזמנה לא נשלחת למטבח"}
        </div>
      )}

      {/* Business hours status bar - sticky, public-facing only */}
      {!isStation && <BusinessStatusBar />}

      {/* Top action row: hamburger menu + customer greeting / login */}
      {!isStation && (
        <div className="flex items-center justify-between px-3 py-2 bg-card border-b border-border" dir="rtl">
          <SideMenu
            onLoginClick={() => setAuthModalOpen(true)}
            onInstall={look && !isInstalled ? handleInstallClick : undefined}
            onUpdateFavorite={() => { setFavoriteStartInSetup(true); setFavoriteModalOpen(true); }}
          />
          <div className="flex items-center gap-2">
            {!look && <a
              href="https://waze.com/ul?q=דרך%20ערבי%20נחל%2021%20תושיה"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="נווט למסעדה עם Waze"
              className="w-9 h-9 hover:scale-105 active:scale-95 transition-transform overflow-hidden shrink-0"
            >
              <img src="/waze-icon.png" alt="Waze" className="w-full h-full object-cover" />
            </a>}
            {!isInstalled && !look && (
              <button
                onClick={handleInstallClick}
                className="animate-wiggle-dance flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-green-600 hover:bg-green-700 text-white transition-colors text-[11px] font-bold shadow-md shadow-green-600/30"
                aria-label="הוסף למסך הבית"
              >
                <span aria-hidden>📲</span>
                <span>התקנה</span>
              </button>
            )}
            {isLoggedIn ? (
              <CustomerGreeting onOpenHistory={() => setHistoryModalOpen(true)} />
            ) : (
              <button
                onClick={() => setAuthModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-sm font-semibold"
              >
                <LogIn size={16} />
                התחברות
              </button>
            )}
          </div>
        </div>
      )}

      {showSavedOrderBanner && (
        <button
          type="button"
          onClick={openSavedOrder}
          className="w-full flex items-center justify-between gap-3 bg-green-600 hover:bg-green-700 px-4 py-2.5 text-sm font-bold text-white transition-colors"
          dir="rtl"
        >
          <span className="min-w-0 truncate">💾 יש לך הזמנה שמורה · {savedBannerCount === 1 ? "פריט אחד" : `${savedBannerCount} פריטים`} · ₪{savedBannerTotal}</span>
          <span className="shrink-0 rounded-full bg-white/20 px-3 py-1 text-xs">להמשיך</span>
        </button>
      )}

      {/* "Welcome back" hero strip + favorite-order CTA - full-width row, logged-in customers only */}
      {!isStation && isLoggedIn && customer && !isClosed && (
        <div className="w-full px-4 py-3 bg-gradient-to-l from-green-500/10 via-primary/5 to-transparent border-b border-border" dir="rtl">
          <h2 className="text-lg sm:text-2xl font-black text-foreground leading-tight text-center sm:text-right">
            כיף שחזרת {customer.name.split(" ")[0]}🥰✨
          </h2>
          <button
            onClick={() => {
              setFavoriteStartInSetup(false);
              setFavoriteModalOpen(true);
            }}
            className="animate-dance-loop mt-2 w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-green-600 hover:bg-green-700 text-white font-bold text-sm sm:text-base shadow-lg shadow-green-600/40 transition-colors"
          >
            <span aria-hidden>❤️</span>
            אני רוצה את הקבוע שלי
          </button>
        </div>
      )}

      {/* Kiosk welcome screen */}
      {isStation && showKioskWelcome && !isClosed && (
        <KioskWelcome onStart={() => setShowKioskWelcome(false)} />
      )}

      {/* Regular closure is explained by ClosedOrderCard; the strip stays only for a load closure. */}
      {isClosed && !isStation && websiteState === "busy" && (
        <div className="bg-destructive text-destructive-foreground text-center py-4 px-6 font-bold text-lg sticky top-0 z-50">
          ⏸️ האתר סגור כרגע עקב עומס · נחזור בקרוב!
        </div>
      )}

      {totalItems > 0 && !cartOpen && (
        <div ref={cartButtonCallbackRef} className={uiPositions.cartButton.position}>
          <button
            onClick={() => setCartOpen(true)}
            className="finish-order bg-primary text-primary-foreground font-black px-5 py-3 rounded-full flex items-center gap-3 shadow-xl shadow-black/50 transition-[filter] hover:brightness-105"
            dir="rtl"
          >
            <span className="relative flex items-center justify-center w-9 h-9 rounded-full bg-primary-foreground/15">
              <ShoppingBag size={20} />
              <span className="absolute -top-1 -right-1 bg-primary-foreground text-primary text-[11px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
                {totalItems}
              </span>
            </span>
            <span className="text-base">{isClosed ? "שמור הזמנה לשליחה מאוחרת" : `סיום הזמנה · ₪${cartTotal}`}</span>
          </button>
        </div>
      )}

      {!isStation && (
        <Reveal>
        <HeroSection

          onDineInChoice={isClosed ? undefined : handleDineInChoice}
          onBuildOrderAhead={isClosed && !isStation ? buildOrderAhead : undefined}
          showGroupsLink={!isStation}
          showGroupOrder={!isStation && !isClosed}
          onDeliveryChoice={isClosed ? undefined : handleDeliveryChoice}
          showDelivery={restaurantStatus.delivery_enabled}
          dineIn={dineIn}
          soldierFundEnabled={restaurantStatus.soldier_fund_enabled !== false}
          onSoldierContinueOrder={isClosed ? undefined : (amount, termsAt) => {
            savePendingDonation(amount, termsAt);
            toast.success(`🫡 ₪${amount} ל'הזמן חייל/ת' יתווספו בתשלום - עכשיו בוחרים מה לאכול`);
          }}
          onSoldierDonateOnly={(amount, termsAt) => {
            savePendingDonation(amount, termsAt);
            setDonationOnlyCheckout(true);
            setCheckoutOpen(true);
          }}
        />
        </Reveal>
      )}
      {isClosed ? (
<Reveal distance={20}>
        <ClosedOrderCard
          state={isStation ? "outsideHours" : websiteState}
          nextOpenTime={businessStatus.nextOpenTime}
          minutesUntilOpen={businessStatus.minutesUntilOpen}
          nextOpenDay={businessStatus.nextOpenDay}
          nextOpenAt={businessStatus.nextOpenAt}
          todayIndex={new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem" })).getDay()}
          onBuildOrder={buildOrderAhead}
          notified={reopenRegistered}
          onNotifyMe={isStation ? undefined : () => setReopenModalOpen(true)}
        />
        </Reveal>
      ) : dineIn !== null ? (
        <Reveal distance={20}>
          <MenuSection onAddItem={handleAddItem} dineIn={dineIn} onDineInChange={setDineIn} isAvailable={isAvailable} isKiosk={isStation} cartCounts={cartCounts} onAddBeer={isStation ? undefined : handleAddBeer} onAddSide={isStation ? undefined : handleAddSide} />
        </Reveal>
      ) : null}

      {isClosed && browseMenuOpen && (
        <Suspense fallback={null}>
          <div className="pb-10">
            <div className="sticky top-[72px] z-40 bg-amber-100 dark:bg-amber-950 border-y border-amber-200 dark:border-amber-800 py-3 px-4">
              <p className="text-center text-amber-900 dark:text-amber-100 font-black text-sm md:text-base">
                ⚠️ המטבח סגור כרגע להזמנות. ההזמנה תישמר אצלכם - חזרו ושלחו אותה בעצמכם כשנפתח.
              </p>
            </div>
            <MenuSection
              onAddItem={handleAddItem}
              dineIn={false}
              onDineInChange={() => {}}
              isAvailable={isAvailable}
              isKiosk={isStation}
              cartCounts={cartCounts}
              onAddBeer={isStation ? undefined : handleAddBeer} onAddSide={isStation ? undefined : handleAddSide}
            />
          </div>
        </Suspense>
      )}

      <Suspense fallback={null}>
        {customizerItem && (
          <ItemCustomizer
            item={customizerItem}
            onClose={() => {
              // If a favorite-modal flow is awaiting this customizer, cancel it.
              if (customizerResolverRef.current) {
                customizerResolverRef.current(null);
                customizerResolverRef.current = null;
              } else if (!editingCartId) {
                // Opened and closed without adding: hesitated.
                noteHesitation(customizerItem?.id);
              }
              setCustomizerItem(null);
              setEditingCartId(null);
              setCustomizerInitial(undefined);
            }}
            onConfirm={handleCustomizerConfirm}
            isAvailable={isAvailable}
            dineIn={isClosed ? false : dineIn}
            initialState={customizerInitial}
            nameMode={dishNameMode(cart, dishNameSkipped)}
            onNameSkipped={() => setDishNameSkipped(true)}
          />
        )}

        {drinkItem && (
          <DrinkSelector
            item={drinkItem}
            onClose={() => setDrinkItem(null)}
            onConfirm={handleDrinkConfirm}
            isAvailable={isAvailable}
          />
        )}

        {dealOpen && (
          <DealCustomizer
            open={dealOpen}
            onClose={() => setDealOpen(false)}
            onConfirm={handleDealConfirm}
            isAvailable={isAvailable}
          />
        )}

        {familyDealOpen && (
          <FamilyDealCustomizer
            open={familyDealOpen}
            onClose={() => setFamilyDealOpen(false)}
            onConfirm={handleFamilyDealConfirm}
            isAvailable={isAvailable}
          />
        )}

        {arayesItem && (
          <ArayesCustomizer
            item={arayesItem}
            onClose={() => setArayesItem(null)}
            onConfirm={(it, quantity, toppings) => {
              setCart((prev) => [
                ...prev,
                {
                  id: `${it.id}-${Date.now()}`,
                  menuItemId: it.id,
                  name: it.name,
                  price: it.price,
                  quantity,
                  toppings,
                  removals: [],
                  withMeal: false,
                },
              ]);
              setArayesItem(null);
              flyFromCenter();
            }}
          />
        )}


        {cartOpen && (
          <KioskCartDrawer
            open={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cart}
            onUpdateQuantity={updateQuantity}
            onCheckout={() => {
              if (isClosed) {
                setCartOpen(false);
                setSavedConfirmOpen(true);
                setOrderSavedForLater(true);
                return;
              }
              if (deliveryInfo && getTotal() < DELIVERY_MINIMUM) {
                toast.error(`מינימום הזמנה למשלוח ${DELIVERY_MINIMUM}₪`, {
                  description: `הסכום הנוכחי: ${getTotal()}₪. יש להוסיף עוד ${Math.max(0, DELIVERY_MINIMUM - getTotal())}₪`,
                });
                return;
              }
              setCartOpen(false);
              if (dineIn === false && freeSauces > 0) {
                setSauceSelectorOpen(true);
              } else {
                setCheckoutOpen(true);
              }
            }}
            onQuickAdd={(item) => {
              if (item.id === "arayes-special" || item.id === "arayes-special-4") {
                setCartOpen(false);
                openItemFlow(item);
                return;
              }
              addToCartDirect(item);
            }}
            onSelectDrink={(item) => {
              setCartOpen(false);
              setDrinkItem(item);
            }}
            onBackToMenu={() => {
              setCartOpen(false);
              setTimeout(() => {
                document.getElementById("menu")?.scrollIntoView({ behavior: scrollKind() });
              }, 100);
            }}
            isAvailable={isAvailable}
            onEditItem={handleEditCartItem}
            onNameItem={!isStation && dineIn === false ? (id, name) => setCart((prev) => prev.map((c) => (c.id === id ? { ...c, ownerName: name || undefined } : c))) : undefined}
            isKiosk={isStation}
            isClosed={isClosed}
            soldierDonation={pendingDonation?.amount ?? 0}
            onEditDonation={() => setEditDonationOpen(true)}
            onRemoveDonation={() => {
              clearPendingDonation();
              toast.info("התרומה ל'הזמן חייל/ת' הוסרה מההזמנה");
            }}
          />
        )}

        {/* Edit the pending "הזמן חייל/ת" amount from the cart */}
        {editDonationOpen && (
          <Suspense fallback={null}>
            <SoldierFundHowItWorks
              open={editDonationOpen}
              onOpenChange={setEditDonationOpen}
              approved
              onApprove={() => { /* already approved when first chosen */ }}
              donate={{
                canOrder: !isClosed,
                onContinueOrder: (amount) => {
                  savePendingDonation(amount, pendingDonation?.termsAt ?? new Date().toISOString());
                  setEditDonationOpen(false);
                  toast.success(`🫡 עודכן ל־₪${amount} ל'הזמן חייל/ת'`);
                },
                onDonateOnly: (amount) => {
                  savePendingDonation(amount, pendingDonation?.termsAt ?? new Date().toISOString());
                  setEditDonationOpen(false);
                  toast.success(`🫡 עודכן ל־₪${amount} ל'הזמן חייל/ת'`);
                },
              }}
            />
          </Suspense>
        )}

        {sauceSelectorOpen && (
          <SauceSelector
            open={sauceSelectorOpen}
            freeSauces={freeSauces}
            isAvailable={isAvailable}
            isKiosk={isStation}
            onClose={() => setSauceSelectorOpen(false)}
            onConfirm={(sauces) => {
              setSelectedSauces(sauces);
              setSauceSelectorOpen(false);
              setCheckoutOpen(true);
            }}
          />

        )}
      </Suspense>
      <ItemPreview
        item={previewItem}
        onClose={() => {
          if (previewItem && !previewAddedRef.current) noteHesitation(previewItem.id);
          previewAddedRef.current = false;
          setPreviewItem(null);
        }}
        onAdd={(item) => { previewAddedRef.current = true; addToCartDirect(item); }}
        cartButtonRef={cartButtonRef}
        onDrop={isStation ? undefined : (item) => dropItem(item.id, undefined, () => cartButtonRef.current?.getBoundingClientRect() ?? null, flyFromCenter)}
      />

      <Suspense fallback={null}>
        <AnimatePresence>
          {checkoutOpen && (
            <CheckoutForm
              dineIn={donationOnlyCheckout ? null : dineIn}
              donationOnly={donationOnlyCheckout}
              items={donationOnlyCheckout ? [] : cart}
              total={donationOnlyCheckout ? 0 : getTotal()}
              sauces={!donationOnlyCheckout && dineIn === false ? selectedSauces : []}
              freeSauces={freeSauces}
              skipDetails={checkoutSkipDetails}
              delivery={deliveryInfo ?? undefined}
              onClose={() => {
                setCheckoutOpen(false); setCheckoutSkipDetails(false);
                if (donationOnlyCheckout) { setDonationOnlyCheckout(false); clearPendingDonation(); }
              }}
              onSuccess={(orderNumber, phone, _method, orderId) => {
                clearPendingDonation();
                if (donationOnlyCheckout) {
                  setDonationOnlyCheckout(false);
                  setCheckoutOpen(false);
                  toast.success("תודה רבה! 🫡 התשלום ל'הזמן חייל/ת' התקבל");
                  return;
                }
                // Snapshot the cart BEFORE clearing - used for the
                // "save as your regular" post-order prompt.
                const orderedSnapshot = cart.slice();
                setCheckoutOpen(false);
                setCheckoutSkipDetails(false);
                setCart([]);
                clearHesitation();
                setDeliveryInfo(null);
                // Order was placed - discard any saved cart so the
                // "continue previous order" modal doesn't pop up later.
                suppressNextSave();
                void discardSaved();
                if (isStation) {
                  setShowKioskWelcome(true);
                } else if (orderNumber) {
                  const trackedOrder = { orderNumber, phone, notificationsEnabled: false, soundEnabled: false };
                  setTrackedOrder(trackedOrder);
                  setLiveTrackerOrder({ orderNumber, phone: phone ?? "" });
                  window.dispatchEvent(new CustomEvent("track-order", { detail: trackedOrder }));
                  setSuccessOrder({ orderNumber, readySms: getsReadySms(orderId) });
                  // Offer push notifications to users who haven't decided yet
                  if (typeof Notification !== "undefined" && Notification.permission === "default") {
                    setTimeout(() => {
                      window.dispatchEvent(new CustomEvent("request-notify-permission"));
                    }, 2500);
                  }
                  // Save-as-favorite prompt is now shown BEFORE payment
                  // (inside CheckoutForm), not after the order completes.
                }
              }}
            />
          )}
        </AnimatePresence>
      </Suspense>

      {look && !isStation && <GroupsCard />}
      {!isStation && <StoryLink />}
      {!isStation && <Reveal><PressSection /></Reveal>}

      {!isStation && (
        <Reveal distance={16}>
        <footer className="py-8 text-center border-t border-border space-y-3">
          <p className="text-foreground font-bold">הַבִּקְתָּה - המבורגר של מושבניקים 🐄</p>
          <p className="text-muted-foreground text-sm">
            כשר בהשגחת רבנות שדות נגב ·{" "}
            <a href={kosherCertificate} target="_blank" rel="noopener noreferrer" className="text-primary underline">לצפייה בתעודת הכשרות</a>
          </p>
          <address className="not-italic text-muted-foreground text-sm space-y-1">
            <p>המבורגר הבקתה - שלזינגר אבישי-אברהם, עוסק מורשה 213877103</p>
            <p>דרך ערבי נחל 21, תושיה (כפר מימון), ישראל</p>
            <p>
              <a href="mailto:habiktaburger@gmail.com" className="text-primary hover:underline">habiktaburger@gmail.com</a>
            </p>
          </address>
          <a
            href="tel:+972584633555"
            className="inline-flex items-center gap-2 text-primary hover:underline text-sm"
          >
            <Phone size={14} />
            058-4633555
          </a>
          <nav aria-label="מאמרים" className="text-xs text-muted-foreground pt-2">
            <p className="font-bold text-foreground mb-1">מאמרים</p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
              <a href="/hamburger-kasher-netivot" className="hover:text-foreground transition-colors">המבורגר כשר ליד נתיבות</a>
              <a href="/eat-evening-otef" className="hover:text-foreground transition-colors">איפה לאכול בערב בעוטף</a>
              <a href="/faq" className="hover:text-foreground transition-colors">שאלות נפוצות</a>
              <a href="/our-story" className="hover:text-foreground transition-colors">הסיפור של הבקתה</a>
              <a href="/otef-aza" className="hover:text-foreground transition-colors">המבורגר בעוטף עזה</a>
              <a href="/otef-tour-lunch" className="hover:text-foreground transition-colors">איפה לאכול בסיור בעוטף</a>
              <a href="/groups" className="hover:text-foreground transition-colors">אוכל לקבוצות</a>
              <a href="/events" className="hover:text-foreground transition-colors">אירועים ושולחן שוק</a>
              <a href="/en/groups" lang="en" className="hover:text-foreground transition-colors">Groups in English</a>
            </div>
          </nav>
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-muted-foreground pt-2">
            <a href="/about" className="hover:text-foreground transition-colors">אודות</a>
            <span>·</span>
            <a href="/privacy" className="hover:text-foreground transition-colors">מדיניות פרטיות</a>
            <span>·</span>
            <a href="/terms" className="hover:text-foreground transition-colors">תנאי שימוש</a>
            <span>·</span>
            <a href="/cookie-policy" className="hover:text-foreground transition-colors">מדיניות עוגיות</a>
            <span>·</span>
            <a href="/game-rules" className="hover:text-foreground transition-colors">תקנון התחרות</a>
            <span>·</span>
            <a href="/accessibility-statement" className="hover:text-foreground transition-colors">הצהרת נגישות</a>
            <span>·</span>
            <a href="/unsubscribe" className="hover:text-foreground transition-colors">הסרה מרשימת תפוצה</a>
          </div>

        </footer>
        </Reveal>
      )}

      <Suspense fallback={null}>
        {authModalOpen && (
          <CustomerAuthModal open={authModalOpen} onClose={() => setAuthModalOpen(false)} />
        )}

        {alcoholConsent.consentOpen && (
          <AlcoholConsentModal
            open={alcoholConsent.consentOpen}
            isKiosk={isStation}
            onConfirm={alcoholConsent.confirm}
            onCancel={alcoholConsent.cancel}
          />
        )}

        {reopenModalOpen && (
          <ReopenNotifyModal open={reopenModalOpen} onClose={() => setReopenModalOpen(false)} onRegistered={() => setReopenRegistered(true)} nextOpenDay={businessStatus.nextOpenDay} nextOpenAt={businessStatus.nextOpenAt} />
        )}

        {savedConfirmOpen && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center p-4" dir="rtl">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSavedConfirmOpen(false)}
              className="absolute inset-0 bg-black/60"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.92, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 20 }}
              className="relative bg-card text-card-foreground rounded-3xl shadow-2xl w-full max-w-sm p-6 text-center"
            >
              <div className="mx-auto w-16 h-16 rounded-full bg-green-100 dark:bg-green-900/40 flex items-center justify-center mb-4">
                <Check size={32} className="text-green-600 dark:text-green-400" />
              </div>
              <h3 className="text-2xl font-black mb-2">ההזמנה נשמרה אצלכם ✅</h3>
              <p className="text-muted-foreground mb-5 leading-relaxed">
                אפשר לצאת מהאתר. כשהמטבח יפתח להזמנות, חזרו והשלימו את השליחה בעצמכם - ההזמנה לא תישלח אוטומטית.
              </p>
              {/* Offer the "we're open" SMS right when the order is saved (ReopenNotifyModal). */}
              {isStation ? (
                <button
                  onClick={() => setSavedConfirmOpen(false)}
                  className="w-full rounded-2xl py-3.5 font-black text-white bg-primary hover:bg-primary/90 transition-colors"
                >
                  הבנתי
                </button>
              ) : (
              <>
              <p className="font-black text-lg mb-3">לעדכן אותך ב-SMS כשנפתח?</p>
              <div className="space-y-2">
                <button
                  onClick={() => { setSavedConfirmOpen(false); setReopenModalOpen(true); }}
                  className="w-full rounded-2xl py-3.5 font-black text-white bg-primary hover:bg-primary/90 transition-colors"
                >
                  עדכנו אותי
                </button>
                <button
                  onClick={() => setSavedConfirmOpen(false)}
                  className="w-full rounded-2xl py-3 font-bold bg-secondary text-muted-foreground hover:bg-secondary/80 transition-colors"
                >
                  לא תודה
                </button>
              </div>
              </>
              )}
            </motion.div>
          </div>
        )}

        {/* SaveAsFavoriteModal moved into CheckoutForm (pre-payment). */}

        {!!savedCart && !savedPromptDismissed && cart.length === 0 && !checkoutOpen && !isStation && savedCart.items.reduce((s, i) => s + (i.quantity || 0), 0) >= 3 && (
          <SavedCartModal
            open={true}
            savedCart={savedCart}
            customerName={customer?.name ?? null}
            onResume={handleResumeSavedCart}
            onStartOver={handleStartOver}
            onDismiss={() => setSavedPromptDismissed(true)}
          />
        )}

        {historyModalOpen && (
          <OrderHistoryModal
            open={historyModalOpen}
            onClose={() => setHistoryModalOpen(false)}
            isAvailable={isAvailable}
            onReorder={(newItems) => {
              setCart((prev) => [...prev, ...newItems]);
              setCartOpen(true);
            }}
          />
        )}

        {successOrder && (
          <OrderSuccessModal
            note={successOrder.note}
            readySms={successOrder.readySms}
            orderNumber={successOrder.orderNumber}
            phone={getTrackedOrder()?.phone}
            offerGames={!isStation}
            onClose={() => setSuccessOrder(null)}
          />
        )}

        {liveTrackerOrder && (
          <OrderLiveTracker
            orderNumber={liveTrackerOrder.orderNumber}
            phone={liveTrackerOrder.phone}
            onClose={() => setLiveTrackerOrder(null)}
          />
        )}

        <IosInstallModal open={installModalOpen} onClose={() => setInstallModalOpen(false)} />
        {deliveryFlowOpen && (
          <DeliveryFlow
            open={deliveryFlowOpen}
            onClose={() => setDeliveryFlowOpen(false)}
            onApproved={handleDeliveryApproved}
            activeSearch={deliverySearch}
            onSearchStarted={setDeliverySearch}
            onSearchEnded={() => setDeliverySearch(null)}
          />
        )}
        <IosInstallModal
          open={postInstallInstructionsOpen}
          postInstallOpen
          onClose={() => setPostInstallInstructionsOpen(false)}
        />

        <FavoriteOrderModal
          open={favoriteModalOpen}
          onClose={() => { setFavoriteModalOpen(false); setFavoriteStartInSetup(false); }}
          currentCart={cart}
          startInSetup={favoriteStartInSetup}
          customizeMenuItem={customizeMenuItem}
          onUseFavorite={(items, mode) => {
            setCart((prev) => [...prev, ...items]);
            if (mode === "checkout") {
              setCartOpen(false);
              setCheckoutSkipDetails(true);
              setCheckoutOpen(true);
            } else {
              setCartOpen(true);
            }
          }}
        />
      </Suspense>
    </div>
  );
};

export default Index;
