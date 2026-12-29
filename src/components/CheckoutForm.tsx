import AccessibilitySlot from "@/components/AccessibilitySlot";
import { scrollKind } from "@/lib/stillMotion";
import SoldierDonation from "@/components/SoldierDonation";
import { maxSplitCards } from "../../supabase/functions/_shared/menu-pricing";
import { SOLDIER_PENDING_KEY } from "@/components/SoldierFundHowItWorks";
import { useState, useEffect, useRef, useCallback, forwardRef } from "react";
import { motion } from "framer-motion";
import { CartItem } from "@/components/CartDrawer";
import { toppings, removalDisplayNames, mealSideOptions, mealDrinkOptions, orderedName } from "@/data/menu";
import { findTopping } from "@/lib/toppingsLookup";
import { shouldChargeMealUpgrade, MEAL_UPGRADE_PRICE } from "@/lib/cartPricing";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useRestaurantStatus } from "@/hooks/useRestaurantStatus";
import { useCustomerAuth, rememberLastOrderCustomer, takePendingMarketingConsent, clearPendingMarketingConsent } from "@/contexts/CustomerAuthContext";
import { addLocalOrder } from "@/lib/localOrderHistory";
import { markGameOrder } from "@/lib/gameOrderMark";
import { GiftCode, type GiftChoice } from "@/components/GiftCode";
import { forgetGift, giftDone, giftHolder, giftNote, giftWaitsFor, hasBurger } from "@/lib/gameFriends";
import { DRINK_NEEDS_BURGER, drinkNote, drinkProblem, giftOrdered, holdAnyGift, isDrinkCode, savedDrink } from "@/lib/drinkGift";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { validateIsraeliPhone } from "@/lib/utils";
import { Banknote, CreditCard, Store, ArrowRight, ArrowUp, Smartphone } from "lucide-react";
import TermsModal from "@/components/TermsModal";
import PrivacyModal from "@/components/PrivacyModal";
import SaveAsFavoriteModal from "@/components/SaveAsFavoriteModal";
import TurnstileWidget from "@/components/TurnstileWidget";
import { RUNTIME_FLAGS } from "@/config/runtimeFlags";
import { containsSixtySeven, useSkibidiGuard } from "@/components/SkibidiGuard";
import { validateCustomerName, cleanCustomerName, CUSTOMER_NAME_MESSAGE, CUSTOMER_NAME_REPEAT_MESSAGE, STAFF_NAME_MESSAGE, NOTES_MESSAGE, containsProfanity, stripBlockedWords } from "@/lib/nameValidation";
import { nameValidationAnimation } from "@/config/uiConfig";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import SmsReadyOptIn from "@/components/SmsReadyOptIn";
import { SignInSheet, SheetTitle, SheetSub, SheetFine, ResendLine } from "@/components/auth/SignInSheet";
import { CodeFloor, dropKeyboard, holdKeyboard, seenOk } from "@/components/auth/CodeFloor";
import { readySound } from "@/lib/codeSound";
import { getActiveGroup, attachToGroup } from "@/lib/groupSession";
import { armMessageSound } from "@/lib/messageSound";
import { noteReadySms } from "@/lib/readySmsNote";
import { isPreviewSite } from "@/lib/siteOpenState";
import { smsEnabled, isPhoneVerified, sendPhoneCode, verifyPhoneCode, optInReadySms } from "@/lib/sms";
import { dishName } from "@/lib/dishName";
import { zcreditSafeText } from "@/lib/zcreditText";

export interface CheckoutSauce {
  id: string;
  name: string;
  quantity: number;
}

interface CheckoutFormProps {
  items: CartItem[];
  total: number;
  sauces?: CheckoutSauce[];
  freeSauces?: number;
  onClose: () => void;
  onSuccess: (orderNumber?: number, phone?: string, paymentMethod?: "cash" | "credit" | "counter" | "paybox", orderId?: string, customerName?: string) => void;
  /** When true, skip the "details" (סיום הזמנה) step and jump straight to payment method selection. */
  skipDetails?: boolean;
  /** Customer's actual dining choice. Passed to the server so the kitchen receipt shows the real choice, not just the order source. */
  dineIn?: boolean | null;
  /** When set, this is a delivery order. Adds required legal ack + passes delivery data to create-order. */
  delivery?: {
    requestId: string;
    clientToken: string;
    address: string;
    fee: number;
    zoneName: string;
    customerName: string;
    customerPhone: string;
  };
  /** "הזמן חייל/ת" only - no food, pay just the donation (credit only). */
  donationOnly?: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const resolveInvoiceEmail = (value: string): string | undefined => {
  const trimmed = value.trim().toLowerCase();
  if (!trimmed) return undefined;
  const completed = trimmed.includes("@") ? trimmed : `${trimmed}@gmail.com`;
  return EMAIL_PATTERN.test(completed) ? completed : undefined;
};

const CheckoutForm = forwardRef<HTMLDivElement, CheckoutFormProps>(({ items, total: cartTotal, sauces = [], freeSauces = 0, onClose, onSuccess, skipDetails = false, dineIn, delivery, donationOnly = false }, ref) => {
  // A donation picked on the entry page ("הזמן חייל/ת") is carried here.
  const pendingDonation = (() => {
    try { return JSON.parse(sessionStorage.getItem(SOLDIER_PENDING_KEY) || "null") as { amount: number; termsAt: string | null } | null; } catch { return null; }
  })();
  const [soldierDonation, setSoldierDonation] = useState(() => pendingDonation?.amount ?? 0);
  // Regulation (תקנון) approval for the soldier-fund donation - required when
  // donating; logged server-side in consent_events via create-order.
  const [soldierTermsAt, setSoldierTermsAt] = useState<string | null>(() => pendingDonation?.termsAt ?? null);
  const total = Math.round((cartTotal + soldierDonation) * 100) / 100;
  // A free topping, or a free can, won in the games. It is a note for the kitchen: the price of the order never changes.
  const [giftChoice, setGiftChoice] = useState<GiftChoice | null>(null);
  const [giftBy] = useState(giftHolder);
  const { trigger: triggerSkibidi } = useSkibidiGuard();
  // Lock background scroll while the checkout modal is mounted (iOS-safe).
  useBodyScrollLock(true);
  const { customer, isLoggedIn, linkFromOrder, favoriteItems, signInVerified } = useCustomerAuth();
  // Ordering into a group (src/pages/GroupOrder.tsx): card only, and the order
  // joins the group before the payment page opens.
  const [group] = useState(() => (donationOnly ? null : getActiveGroup()));
  // Kiosk context → larger touch-friendly checkbox + modal
  const isKiosk = typeof window !== "undefined" && /^\/kiosk\/?$/.test(window.location.pathname);
  const { isStaff } = useAuth();
  const nameContext = !isKiosk && localStorage.getItem("habakta_station") === "true" && isStaff() ? "staff" : "customer";
  const [nameTouched, setNameTouched] = useState(false);
  const [nameShake, setNameShake] = useState(0);

  const giftHere = !isKiosk && !donationOnly && localStorage.getItem("habakta_station") !== "true";
  const giftAllowed = giftHere && hasBurger(items);
  // Half a choice (a code with no topping, or the other way round) waits for the rest. A saved code alone never blocks.
  const giftHalf = giftAllowed && !!giftChoice && !!giftChoice.code.trim() !== !!giftChoice.topping;

  // Kiosk uses a high-contrast light theme for readability on the kiosk screen.
  const th = isKiosk
    ? {
        surface: "bg-white",
        textMain: "text-gray-900",
        textMuted: "text-gray-500",
        secondary: "bg-gray-100",
        secondarySoft: "bg-gray-50",
        border: "border-gray-200",
        inputBg: "bg-white",
        inputBorder: "border-gray-300",
        inputFocus: "focus:ring-primary/50",
      }
    : {
        surface: "bg-card",
        textMain: "text-foreground",
        textMuted: "text-muted-foreground",
        secondary: "bg-secondary",
        secondarySoft: "bg-secondary/40",
        border: "border-border",
        inputBg: "bg-secondary",
        inputBorder: "border-border",
        inputFocus: "focus:ring-primary/50",
      };

  // ─── Temporary soft-launch flow ───────────────────────────────────────────
  // Kiosk: never collect phone (KIOSK_SKIP_PHONE) → start at details.
  // Website: skip OTP entirely (WEBSITE_SKIP_OTP) → start at details (phone still required there).
  // Logged-in customers always skip straight to details.
  // IMPORTANT: compute initial step synchronously so the OTP modal NEVER
  // flashes on first render in the kiosk.
  // The "details" step only collects optional notes (when logged in or in
  // kiosk mode). Per product decision: skip it entirely in those cases and
  // jump straight to payment-method selection. Only keep details when we
  // genuinely need to collect name/phone (website + not logged in).
  // Skip the details step only when we already have everything we need:
  // logged-in customers (we have their saved name + phone). Otherwise we MUST
  // collect at least a name (kiosk) or name + phone (website without OTP).
  // Without this step, create-order rejects the request because customerName
  // would be an empty string and Zod validation fails - exactly the bug that
  // caused "שגיאה" when tapping payment in the kiosk.
  const effectiveSkipDetails = skipDetails || isLoggedIn;
  const computeInitialStep = (): "phone" | "otp" | "details" | "payment" => {
    const detailsOrPayment: "details" | "payment" = effectiveSkipDetails ? "payment" : "details";
    if (isLoggedIn && customer) return detailsOrPayment;
    if (isKiosk && RUNTIME_FLAGS.KIOSK_SKIP_PHONE) return detailsOrPayment;
    if (!isKiosk && RUNTIME_FLAGS.WEBSITE_SKIP_OTP) return detailsOrPayment;
    return "phone";
  };

  const [form, setForm] = useState({
    name: group?.name || (isLoggedIn && customer ? customer.name : ""),
    phone: isLoggedIn && customer ? customer.phone : "",
    notes: "",
  });
  const nameValid = validateCustomerName(form.name, { context: nameContext }).ok;
  // Kiosk: the on-screen keyboard never blurs the field and the continue button
  // is disabled, so show the reason as soon as a real attempt at a name is typed.
  const nameInvalid = (nameTouched || (isKiosk && cleanCustomerName(form.name).length >= 2)) && !nameValid;
  // A blocked word was just removed from the name or the notes: say why.
  const [strippedField, setStrippedField] = useState<null | "name" | "notes">(null);
  useEffect(() => {
    if (!strippedField) return;
    const t = setTimeout(() => setStrippedField(null), 6000);
    return () => clearTimeout(t);
  }, [strippedField]);
  // nameShake counts invalid attempts; from the second one the tone gets firmer.
  const nameMessage = nameContext === "staff" ? STAFF_NAME_MESSAGE : nameShake >= 2 ? CUSTOMER_NAME_REPEAT_MESSAGE : CUSTOMER_NAME_MESSAGE;
  const notesInvalid = containsProfanity(form.notes);
  // Kiosk: focus the name once when it mounts, so the on-screen keyboard opens.
  // A stable callback - an inline ref ran on every render and pulled the focus
  // back from the notes field after each key, sending the letters to the name.
  const kioskNameAutoFocus = useCallback((el: HTMLInputElement | null) => {
    if (el && isKiosk) setTimeout(() => el.focus({ preventScroll: true }), 50);
  }, [isKiosk]);
  // Kiosk: while the notes field is focused, add room below the form and scroll
  // it above the on-screen keyboard so the customer sees the text and the message.
  const [kioskNotesFocused, setKioskNotesFocused] = useState(false);
  const checkName = () => {
    setNameTouched(true);
    if (!nameValid) setNameShake((value) => value + 1);
    return nameValid && !notesInvalid;
  };
  const [step, setStep] = useState<"phone" | "otp" | "details" | "payment">(computeInitialStep);
  const [otpCode, setOtpCode] = useState("");
  const [otpResult, setOtpResult] = useState<"ok" | "wrong" | null>(null);
  const [otpError, setOtpError] = useState("");
  // Customer SMS (phone code + "SMS me when ready"), see src/lib/sms.ts.
  const [smsOn] = useState(smsEnabled);
  const [smsReady, setSmsReady] = useState(false);
  const [smsPhone, setSmsPhone] = useState("");
  // Returning customers too: every phone is checked once per device (then remembered until logout).
  // Group orders: only the organizer verifies a phone and gets the ready SMS (when opening the group).
  const smsCheckPhone = !isKiosk && smsOn && !group && !isPreviewSite() && localStorage.getItem("habakta_station") !== "true";
  // Payment method chosen before the code was asked for; continued after it is verified.
  const [smsPendingMethod, setSmsPendingMethod] = useState<"cash" | "credit" | "counter" | "paybox" | null>(null);
  // A ref, not state: the retry below runs in the same tick and must see it.
  const smsSkipped = useRef(false);
  const lastCodeSent = useRef<{ phone: string; at: number } | null>(null);
  // SMS can't be sent right now: carry on without the check (never block an order).
  const continueWithoutSms = () => {
    smsSkipped.current = true;
    const m = smsPendingMethod;
    setSmsPendingMethod(null);
    if (m) { setStep("payment"); handlePaymentSelect(m); } else continueToPayment();
  };
  const showSmsOptIn = smsOn && !donationOnly && !group && (isKiosk || dineIn === true) && localStorage.getItem("habakta_station") !== "true";
  const smsNeedsPhone = isKiosk || !validateIsraeliPhone(form.phone).valid;
  const smsTargetPhone = smsNeedsPhone ? smsPhone : form.phone;
  const [submitting, setSubmitting] = useState(false);
  const [pinpadState, setPinpadState] = useState<"waiting" | null>(null);
  const [pinpadError, setPinpadError] = useState<string | null>(null);
  // Terminal attempts: each kiosk charge gets an id so a customer can leave a
  // stuck "swipe your card" screen. A late answer from a cancelled attempt is
  // still honoured if it succeeded (the card was charged), unless a newer
  // attempt has started meanwhile.
  const pinpadAttemptRef = useRef(0);
  const pinpadCancelledRef = useRef<number | null>(null);
  const [pinpadCanCancel, setPinpadCanCancel] = useState(false);
  // Kiosk split payment (several cards for one order). The order is created
  // once; every card pays a part; the kitchen gets it only when fully paid.
  const [split, setSplit] = useState<null | { orderId: string; orderNumber: number; total: number; paid: number; cards: number }>(null);
  const [splitMode, setSplitMode] = useState<"items" | "amount">("items");
  const [splitPicked, setSplitPicked] = useState<number[]>([]);
  const [splitPaidLines, setSplitPaidLines] = useState<number[]>([]);
  const [splitAmount, setSplitAmount] = useState("");
  const splitLocked = !!split && split.paid > 0;
  useEffect(() => {
    // While the terminal is charging, or a split order is partly paid, the
    // kiosk idle timer must not reset the order; it reads this flag.
    try {
      if (pinpadState === "waiting" || splitLocked) document.body.dataset.kioskPaying = "1";
      else delete document.body.dataset.kioskPaying;
    } catch { /* ignore */ }
    if (pinpadState !== "waiting") { setPinpadCanCancel(false); return; }
    const t = setTimeout(() => setPinpadCanCancel(true), 0);
    return () => clearTimeout(t);
  }, [pinpadState, splitLocked]);
  const cancelPinpadWait = () => {
    pinpadCancelledRef.current = pinpadAttemptRef.current;
    setPinpadState(null);
    setSubmitting(false);
    setPinpadError("התשלום בוטל. אם הכרטיס חויב בכל זאת, ההזמנה תגיע למטבח אוטומטית");
  };
  // Kiosk: invoice-by-email request collected BEFORE payment method selection.
  // Sent automatically only if the card payment succeeds.
  const [invoiceOpen, setInvoiceOpen] = useState(false);
  const [invoiceEmail, setInvoiceEmail] = useState("");
  const [invoiceName, setInvoiceName] = useState("");
  const [invoiceSaved, setInvoiceSaved] = useState(false);


  // Set when the server detects an identical order sent minutes ago - we ask
  // the customer to confirm before creating a second one.
  const [duplicateInfo, setDuplicateInfo] = useState<{ orderNumber?: number; method: "cash" | "credit" | "counter" | "paybox" } | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [customerName, setCustomerName] = useState<string | null>(
    isLoggedIn && customer ? customer.name : null
  );
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "credit" | "counter" | "paybox" | null>(null);
  const [payboxConfirmOpen, setPayboxConfirmOpen] = useState(false);
  const [payboxAck, setPayboxAck] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsModalOpen, setTermsModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [saveFavoritePromptOpen, setSaveFavoritePromptOpen] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [otpTurnstileToken, setOtpTurnstileToken] = useState<string | null>(null);
  const [verifyCaptchaRequired, setVerifyCaptchaRequired] = useState(false);
  const [verifyTurnstileToken, setVerifyTurnstileToken] = useState<string | null>(null);
  const { status: restaurantStatus } = useRestaurantStatus();
  const soldierFundOn = restaurantStatus.soldier_fund_enabled !== false;
  // Switched off from the kitchen → drop any donation from this checkout.
  useEffect(() => {
    if (!soldierFundOn && !donationOnly) setSoldierDonation(0);
  }, [soldierFundOn, donationOnly]);
  const [termsWarning, setTermsWarning] = useState(false);
  // Preorder scheduling - pick a future pickup time within the allowed window.

  const [preorderEnabled, setPreorderEnabled] = useState(false);
  const [preorderTime, setPreorderTime] = useState<string>(""); // "HH:MM" today
  const [deliveryAck, setDeliveryAck] = useState(false);

  // Safety net: if auth state changes after mount, re-route past the phone/OTP steps.
  useEffect(() => {
    const target: "details" | "payment" = effectiveSkipDetails ? "payment" : "details";
    if (isLoggedIn && customer) {
      setForm(prev => ({ ...prev, name: customer.name, phone: customer.phone }));
      setCustomerName(customer.name);
      // Not while the SMS code is on screen: that is our own phone check.
      if (step === "phone") setStep(target);
      return;
    }
    if (isKiosk && RUNTIME_FLAGS.KIOSK_SKIP_PHONE && (step === "phone" || step === "otp")) {
      setStep(target);
      return;
    }
    if (!isKiosk && RUNTIME_FLAGS.WEBSITE_SKIP_OTP && step === "otp" && !smsCheckPhone) {
      setStep(target);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn, customer, isKiosk]);

  // Sends the SMS code. Returns false when SMS is unavailable right now, so the
  // caller lets the customer continue without the check.
  const handleSendOtp = async (): Promise<boolean> => {
    readySound();
    const phoneCheck = validateIsraeliPhone(form.phone);
    if (!phoneCheck.valid) {
      toast({ title: phoneCheck.error, variant: "destructive" });
      return true;
    }
    if (sendingOtp) return true;
    // A code went to this number less than a minute ago: show the code box again, send nothing.
    const last = lastCodeSent.current;
    if (last && last.phone === form.phone && Date.now() - last.at < 60_000) {
      setOtpResult(null);
      setOtpError("");
      setStep("otp");
      if (step === "otp") toast({ title: "הקוד נשלח לפני רגע, אפשר לבקש חדש בעוד דקה" });
      return true;
    }
    // Open the code box right away (showing "sending") so nothing seems to vanish.
    const wasOtp = step === "otp";
    const back = step;
    setSendingOtp(true);
    holdKeyboard();
    if (!wasOtp) { setOtpCode(""); setOtpResult(null); setOtpError(""); setStep("otp"); }
    try {
      const r = await sendPhoneCode(form.phone);
      if (r.result === "sent") lastCodeSent.current = { phone: form.phone, at: Date.now() };
      if (r.result === "skip") {
        if (!wasOtp) setStep(back);
        return false;
      }
      if (r.result === "error") {
        if (!wasOtp) setStep(back);
        toast({ title: r.error, variant: "destructive" });
        return true;
      }
      if (r.cooldown && wasOtp) toast({ title: "הקוד נשלח לפני רגע, אפשר לבקש חדש בעוד דקה" });
      return true;
    } finally {
      dropKeyboard();
      setSendingOtp(false);
    }
  };

  const handleVerifyOtp = async (code = otpCode) => {
    if (code.length !== 6) {
      toast({ title: "אנא הכנס קוד בן 6 ספרות", variant: "destructive" });
      return;
    }
    if (verifying) return;
    setVerifying(true);
    try {
      const r = await verifyPhoneCode(form.phone, code);
      if (!r.ok) {
        setOtpError(r.error || "קוד שגוי");
        setOtpResult("wrong");
        return;
      }
      setOtpResult("ok");
      await seenOk();
      // Signed in from now on (until logout); a returning customer gets his name back.
      const name = form.name.trim() || (r.name ?? "").trim();
      if (!form.name.trim() && r.name) setForm((prev) => ({ ...prev, name: r.name ?? prev.name }));
      if (!isLoggedIn && name) signInVerified(form.phone, name);
      if (smsPendingMethod) {
        const m = smsPendingMethod;
        setSmsPendingMethod(null);
        setStep("payment");
        handlePaymentSelect(m);
      } else {
        continueToPayment();
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleDetailsSubmit = (e?: React.FormEvent | React.MouseEvent) => {
    if (e && "preventDefault" in e) e.preventDefault();
    if (!checkName()) return;
    // Website (no logged-in user, OTP skipped) → phone is required.
    // Kiosk → phone field is hidden, no validation.
    if (!isKiosk && RUNTIME_FLAGS.WEBSITE_SKIP_OTP && !isLoggedIn) {
      const phoneCheck = validateIsraeliPhone(form.phone);
      if (!phoneCheck.valid) {
        toast({ title: phoneCheck.error, variant: "destructive" });
        return;
      }
    }
    // Website: check the phone with an SMS code once per device (if SMS works now).
    if (smsCheckPhone && !smsSkipped.current && !isPhoneVerified(form.phone)) {
      handleSendOtp().then((handled) => { if (!handled) continueWithoutSms(); });
      return;
    }
    continueToPayment();
  };

  const continueToPayment = () => {
    // Logged-in customer with no saved favorite → offer to save before payment.
    const eligibleForFavorite = items.filter(
      (it) => (it as CartItem & { menuItemId?: string }).menuItemId && it.name !== "רטבים",
    );
    if (
      !isKiosk &&
      isLoggedIn &&
      (!favoriteItems || favoriteItems.length === 0) &&
      eligibleForFavorite.length > 0 &&
      !saveFavoritePromptOpen
    ) {
      setSaveFavoritePromptOpen(true);
      return;
    }
    setStep("payment");
  };

  const handlePaymentSelect = async (method: "cash" | "credit" | "counter" | "paybox") => {
    armMessageSound(); // inside the tap, for the message after the order
    // Guard against double-clicks while a previous submission is in flight
    if (submitting) return;
    if (!checkName()) {
      setStep("details");
      return;
    }
    // Hard gate: terms + privacy must be accepted before any payment can proceed
    if (!termsAccepted) {
      setTermsWarning(true);
      setTimeout(() => setTermsWarning(false), 3000);
      return;
    }

    // Anti-bot gate: Turnstile can be disabled during soft launch for mobile
    // browsers where the Cloudflare iframe stays blank.
    if (!isKiosk && RUNTIME_FLAGS.WEBSITE_REQUIRE_TURNSTILE && !turnstileToken) {
      toast({
        title: "יש לאמת את תיבת \"אני לא רובוט\"",
        variant: "destructive",
      });
      return;
    }
    // Delivery: force ack before any payment path
    if (delivery && !deliveryAck) {
      toast({
        title: "יש לאשר את הודעת המשלוח",
        description: "יש לסמן שהתשלום על המשלוח יתבצע ישירות לשליח",
        variant: "destructive",
      });
      return;
    }
    // Paybox requires an explicit acknowledgement that the customer transfers
    // the money now and shows the confirmation screenshot to the cashier.
    if (method === "paybox" && !payboxAck) {
      setPayboxConfirmOpen(true);
      return;
    }

    // Returning customers skip the details screen, so the phone check happens here.
    if (smsCheckPhone && !smsSkipped.current && validateIsraeliPhone(form.phone).valid && !isPhoneVerified(form.phone)) {
      if (sendingOtp) return;
      setSmsPendingMethod(method);
      handleSendOtp().then((handled) => {
        if (!handled) {
          smsSkipped.current = true;
          setSmsPendingMethod(null);
          handlePaymentSelect(method);
        }
      });
      return;
    }

    if (showSmsOptIn && smsReady && !validateIsraeliPhone(smsTargetPhone).valid) {
      toast({ title: "כדי לקבל SMS כשמוכן, צריך מספר נייד תקין", variant: "destructive" });
      return;
    }

    setPaymentMethod(method);

    if (method === "credit") {
      await handleCreditPayment();
      return;
    }

    // Cash or counter - submit order immediately (no online payment).
    await submitOrder(method);
  };

  // Map a cart item to the create-order Edge Function payload.
  // Includes Hebrew names for removals/dealBurger removals so they're stored as-is.
  const buildServerItem = (item: CartItem) => {
    // Keep doneness-* entries as-is - the kitchen receipt + chef summary read
    // them directly via the "doneness-" prefix. Stripping them here caused the
    // bon to always fall back to "MW" (or show nothing) regardless of choice.
    const removalNames = item.removals
      .map((rId) => (rId.startsWith("doneness-") ? rId : removalDisplayNames[rId] || rId))
      .filter(Boolean) as string[];
    // `id` may be a unique cart key like `classic-1776430479457`. Use `menuItemId` as the
    // canonical pricing id; fall back to `id` for legacy carts that don't have it.
    const menuItemId = (item as CartItem & { menuItemId?: string }).menuItemId ?? item.id;
    // Owner name is shown on the printed receipt only - we encode it as a
    // sentinel-prefixed entry inside removalNames (which the receipt builder
    // already iterates over). The receipt extracts and removes it before
    // rendering. Stored as text only - no DB schema change required.
    const ownerName = (item as CartItem & { ownerName?: string }).ownerName?.trim();
    const isFavorite = !!(item as CartItem & { isFavorite?: boolean }).isFavorite;
    const removalNamesWithMeta = [
      ...(isFavorite ? ["__FAVORITE__"] : []),
      ...(ownerName ? [`__OWNER__:${ownerName}`] : []),
      ...removalNames,
    ];
    return {
      itemId: menuItemId,
      // Send the cart's display name (e.g. "פחית - קולה") so the kitchen sees
      // the selected sub-variant instead of the canonical menu name.
      nameOverride: orderedName(item.name),
      quantity: item.quantity,
      toppings: item.toppings,
      removals: item.removals,
      removalNames: removalNamesWithMeta,
      withMeal: item.withMeal,
      mealSideId: item.mealSideId ?? null,
      mealDrinkId: item.mealDrinkId ?? null,
      dealBurgers: item.dealBurgers
        ? item.dealBurgers.map((b) => ({
            name: b.name,
            removals: b.removals ?? [],
            removalNames: (b.removals ?? [])
              .map((rId) => removalDisplayNames[rId] || rId)
              .filter(Boolean) as string[],
            toppings: b.toppings ?? [],
          }))
        : null,
      dealDrinks: item.dealDrinks
        ? item.dealDrinks.map((d) => ({ optionId: d.id }))
        : null,
    };
  };

  const callCreateOrder = async (
    paymentMethod: "cash" | "credit" | "counter" | "paybox",
    status: "new" | "pending_payment",
    allowDuplicate = false,
  ) => {
    if (!checkName()) throw new Error(nameMessage);
    // Branch preview: a trial run only, nothing reaches the kitchen or the card page.
    if (isPreviewSite()) throw new Error("גרסת בדיקה - ההזמנה לא נשלחה. באתר האמיתי כאן היא הייתה יוצאת למטבח או לדף התשלום.");
    // Soldier-fund donations require regulation approval (also enforced server-side).
    if (soldierDonation > 0 && !soldierTermsAt) {
      throw new Error("כדי לתרום ל'הזמן חייל/ת' יש לאשר קודם את תקנון 'הזמן חייל/ת'");
    }
    const isStation = localStorage.getItem("habakta_station") === "true";
    const isKioskPath = isKiosk;
    const orderSource: "website" | "kiosk" | "station" = isKioskPath
      ? "kiosk"
      : isStation
      ? "station"
      : "website";

    const gift = giftAllowed && giftChoice?.code.trim() && giftChoice.topping ? giftChoice : null;
    if (gift) {
      const problem = await holdAnyGift(gift.code, gift.topping, giftBy)
        ?? (isDrinkCode(gift.code) ? await drinkProblem(gift.code, gift.topping, giftBy, form.phone) : null);
      if (problem) throw new Error(problem);
    }

    const { data, error } = await supabase.functions.invoke("create-order", {
      body: {
        customerName: cleanCustomerName(form.name),
        // Kiosk skip-phone flow: send empty string; server normalizes to placeholder.
        customerPhone: (isKioskPath && RUNTIME_FLAGS.KIOSK_SKIP_PHONE) ? "" : form.phone,
        notes: (!gift ? form.notes : isDrinkCode(gift.code) ? drinkNote(gift.topping, gift.code, form.notes) : giftNote(gift.topping, form.notes)) || null,
        paymentMethod,
        orderSource,
        dineIn: dineIn ?? null,
        status,
        // Server-recorded proof that the customer accepted the terms at order time
        termsAcceptedAt: new Date().toISOString(),
        items: items.map(buildServerItem),
        // Sauces (chef-summary only): qty per sauce + how many were free.
        // Server adds extra-sauce charge to the total and stores them as a
        // synthetic "רטבים" line so the kitchen receipt shows them.
        sauces: sauces
          .filter((s) => s.quantity > 0)
          .map((s) => ({ id: s.id, name: s.name, quantity: s.quantity })),
        freeSauces,
        soldierDonation,
        donationOnly,
        // Regulation approval timestamp - required (server-verified) whenever
        // soldierDonation > 0, and recorded in consent_events.
        soldierFundTermsAcceptedAt: soldierDonation > 0 ? soldierTermsAt : null,
        // Preorder pickup time (optional). ISO datetime built from today + HH:MM.
        scheduledFor: (() => {
          if (group || !preorderEnabled || !preorderTime) return null;
          const [h, m] = preorderTime.split(":").map(Number);
          if (Number.isNaN(h) || Number.isNaN(m)) return null;
          const d = new Date();
          d.setHours(h, m, 0, 0);
          if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1);
          return d.toISOString();
        })(),
        // Delivery order (website only). Delivery fee NOT collected here.
        deliveryRequestId: delivery?.requestId ?? null,
        // Ownership proof - server verifies this before marking the delivery
        // request completed. Without it the server won't touch the row.
        deliveryRequestClientToken: delivery?.clientToken ?? null,
        deliveryAddress: delivery?.address ?? null,
        deliveryFee: delivery?.fee ?? null,
        // Cloudflare Turnstile anti-bot token (verified server-side when enabled).
        turnstileToken: RUNTIME_FLAGS.WEBSITE_REQUIRE_TURNSTILE ? (turnstileToken || undefined) : undefined,
        // True only when the customer confirmed they really want to resend an
        // identical order (duplicate guard).
        allowDuplicate,
        // Marketing opt-in chosen on this device - recorded server-side only
        // together with this order.
        marketingConsent: !isKioskPath && !!form.phone && takePendingMarketingConsent(form.phone),
      },
    });

    if (error) {
      // Try to surface server-side error message
      let serverMsg = error.message || "שגיאה ביצירת ההזמנה";
      try {
        const ctx: any = (error as any).context;
        if (ctx && typeof ctx.json === "function") {
          const parsed = await ctx.json();
          if (parsed?.duplicate) {
            const dupErr: any = new Error(parsed.error || "הזמנה זהה כבר נשלחה");
            dupErr.duplicate = true;
            dupErr.existingOrderNumber = parsed.existingOrderNumber;
            throw dupErr;
          }
          if (parsed?.error) serverMsg = parsed.error;
        }
      } catch (e: any) {
        if (e?.duplicate) throw e;
      }
      throw new Error(serverMsg);
    }
    if (data?.error) throw new Error(data.error);
    if (!data?.orderId) throw new Error("שגיאה ביצירת ההזמנה");
    if (group && paymentMethod === "credit") {
      try {
        await attachToGroup(group.code, data.orderId, cleanCustomerName(form.name));
      } catch (e) {
        throw new Error((e as Error).message === "group_closed" ? "המארגן כבר סגר את הקבוצה, אי אפשר להוסיף מנות" : "לא הצלחנו לצרף את ההזמנה לקבוצה, נסו שוב");
      }
      try { sessionStorage.setItem("habikta_group_return", JSON.stringify({ orderId: data.orderId, code: group.code })); } catch { /* ignore */ }
    }
    if (showSmsOptIn && smsReady && validateIsraeliPhone(smsTargetPhone).valid) void optInReadySms(data.orderId, smsTargetPhone);
    noteReadySms(data.orderId, smsOn && !isKioskPath && !isStation && !donationOnly && !group && validateIsraeliPhone(form.phone).valid && (dineIn !== true || (showSmsOptIn && smsReady)));
    clearPendingMarketingConsent();
    // Device-only order history (never on shared kiosk/station screens).
    if (gift) { void giftDone(gift.code, giftBy, data.orderId); giftOrdered(gift.code, data.orderId, paymentMethod === "credit", () => paymentMethod === "credit" ? giftWaitsFor(data.orderId) : forgetGift()); }
    if (!isKioskPath && !isStation && !donationOnly) {
      markGameOrder(data.orderId);
      addLocalOrder({
        id: data.orderId,
        order_number: data.orderNumber ?? null,
        created_at: new Date().toISOString(),
        total: Number(data.total) || 0,
        payment_method: paymentMethod,
        notes: form.notes || null,
        items: items.map((it) => ({
          item_id: it.menuItemId,
          item_name: it.name,
          price: it.price,
          quantity: it.quantity,
          toppings: it.toppings ?? [],
          removals: it.removals ?? [],
          with_meal: !!it.withMeal,
          meal_side: it.mealSideId ?? null,
          meal_drink: it.mealDrinkId ?? null,
          deal_burgers: it.dealBurgers ?? null,
          deal_drinks: it.dealDrinks ?? null,
        })),
        // Card orders appear only after the payment is confirmed.
        confirmed: paymentMethod !== "credit",
      });
    }
    // Delivery request finalization now happens inside create-order server-side
    // (validated by client_token). Client-side UPDATE is intentionally removed -
    // anon writes on delivery_requests are blocked by RLS.
    try { sessionStorage.removeItem(SOLDIER_PENDING_KEY); } catch { /* ignore */ }
    return data as { orderId: string; orderNumber: number; total: number };
  };

  // Full price of every cart line (base + paid toppings + meal/side/drink
  // upgrades). Shared by the web invoice and the kiosk split-payment screen.
  const priceLines = () => items.map((item) => {
        let unitPrice = item.price;
        const descParts: string[] = [];

        if (item.dealBurgers) {
          // Deals: base price already includes drink extras baked in.
          // Add per-burger paid toppings on top (charged extra over the deal price).
          const dealToppingsCost = item.dealBurgers.reduce((s, b) => {
            return s + (b.toppings ?? []).reduce((ss, tId) => {
              const t = findTopping(tId);
              return ss + (t?.price || 0);
            }, 0);
          }, 0);
          unitPrice += dealToppingsCost;
          descParts.push(dealToppingsCost > 0 ? `דיל (כולל תוספות +₪${dealToppingsCost})` : "דיל");
        } else {
          // Toppings cost
          const toppingsCost = item.toppings.reduce((s, tId) => {
            const t = findTopping(tId);
            return s + (t?.price || 0);
          }, 0);
          if (toppingsCost > 0) {
            const counts = new Map<string, number>();
            item.toppings.forEach((tId) => counts.set(tId, (counts.get(tId) || 0) + 1));
            const toppingNames = Array.from(counts.entries())
              .map(([tId, count]) => {
                const name = findTopping(tId)?.name;
                if (!name) return null;
                return count > 1 ? `${name} × ${count}` : name;
              })
              .filter(Boolean);
            descParts.push(`תוספות: ${toppingNames.join(", ")}`);
          }
          unitPrice += toppingsCost;

          // Meal upgrade cost - only when upgrading a burger to a meal.
          // Items already in the "meal" category include the upgrade in their base price.
          if (item.withMeal) {
            if (shouldChargeMealUpgrade(item)) {
              unitPrice += MEAL_UPGRADE_PRICE;
            }
            descParts.push("ארוחה");
          }

          // Side upgrade cost
          if (item.mealSideId) {
            const sideOption = mealSideOptions.find(s => s.id === item.mealSideId);
            if (sideOption && sideOption.price > 0) {
              unitPrice += sideOption.price;
              descParts.push(`תוספת צד: ${sideOption.name}`);
            }
          }

          // Drink upgrade cost
          if (item.mealDrinkId) {
            const drinkOption = mealDrinkOptions.find(d => d.id === item.mealDrinkId);
            if (drinkOption && drinkOption.price > 0) {
              unitPrice += drinkOption.price;
              descParts.push(`שתייה: ${drinkOption.name}`);
            }
          }
        }

        return {
          name: item.name,
          price: unitPrice,
          quantity: item.quantity,
          description: descParts.length > 0 ? descParts.join(" | ") : item.name,
        };
      });

  // Lines the split screen offers for V-selection: each cart line at its full
  // price, plus one line for whatever else the total holds (sauces, donation).
  const splitLines = () => {
    // One row per dish (quantity 2 = two rows), named the way the customer
    // ordered it: "עסקית קלאסי" for an upgraded burger, plus the diner's name.
    const priced = priceLines();
    const lines: { label: string; amount: number }[] = [];
    items.forEach((it, idx) => {
      const unit = Math.round((priced[idx]?.price ?? it.price) * 100) / 100;
      const base = it.withMeal && !/^(ארוחת|עסקית)/.test(it.name) ? `עסקית ${it.name}` : it.name;
      const label = it.ownerName?.trim() ? `${base} - ${it.ownerName.trim()}` : base;
      const n = Math.max(1, Math.floor(it.quantity || 1));
      for (let k = 0; k < n; k++) lines.push({ label: n > 1 ? `${label} (${k + 1}/${n})` : label, amount: unit });
    });
    const rest = Math.round((total - lines.reduce((a, l) => a + l.amount, 0)) * 100) / 100;
    if (rest > 0) lines.push({ label: "רטבים, תרומה ותוספות", amount: rest });
    return lines;
  };

  const startSplit = async () => {
    if (split) return;
    setSubmitting(true);
    setPaymentMethod("credit");
    try {
      // The customer is standing at the kiosk; a failed earlier attempt must not
      // block the split behind the duplicate-order guard.
      const order = await callCreateOrder("credit", "pending_payment", true);
      setSplit({ orderId: order.orderId, orderNumber: order.orderNumber, total: Number(order.total) || total, paid: 0, cards: 0 });
      setSplitPicked([]); setSplitPaidLines([]); setSplitAmount(""); setSplitMode("items");
      supabase.functions.invoke("pinpad-charge", { body: { warmup: true } }).catch(() => {});
    } catch (e: any) {
      toast({ title: "לא הצלחנו לפתוח חלוקת תשלום", description: e?.message || "נסה שוב", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  const chargeSplitPart = async (amount: number, note: string, lineIdx: number[]) => {
    if (!split) return;
    const remaining = Math.round((split.total - split.paid) * 100) / 100;
    const part = Math.min(Math.round(amount * 100) / 100, remaining);
    if (!(part > 0)) return;
    const attempt = ++pinpadAttemptRef.current;
    const ignore = (paid: boolean) =>
      pinpadCancelledRef.current === attempt && (!paid || pinpadAttemptRef.current !== attempt);
    setPinpadState("waiting");
    try {
      const resolvedInvoiceEmail = invoiceSaved ? resolveInvoiceEmail(invoiceEmail) : undefined;
      const { data: pin, error: pinErr } = await supabase.functions.invoke("pinpad-charge", {
        body: {
          orderId: split.orderId,
          amount: part,
          note: note.slice(0, 200) || undefined,
          invoiceEmail: resolvedInvoiceEmail,
          invoiceName: (invoiceName.trim() || form.name || "").slice(0, 100) || undefined,
        },
      });
      if (ignore(!pinErr && !!pin?.success)) return;
      if (pinErr || !pin?.success) {
        setPinpadState(null);
        setPinpadError(pin?.message || "העסקה לא אושרה במסוף");
        return;
      }
      setPinpadState(null);
      setPinpadError(null);
      const paidNow = Number(pin.paidNow) || part;
      const nextPaid = Math.round((split.paid + paidNow) * 100) / 100;
      setSplitPaidLines((prev) => [...prev, ...lineIdx]);
      setSplitPicked([]);
      setSplitAmount("");
      if (pin.partial) {
        setSplit({ ...split, paid: nextPaid, cards: split.cards + 1 });
        toast({ title: `שולמו ₪${paidNow} ✅`, description: `נשאר לשלם ₪${Number(pin.remaining ?? split.total - nextPaid)}` });
        return;
      }
      setSplit(null);
      toast({ title: "התשלום הושלם! 🎉", description: "ההזמנה נשלחה למטבח" });
      onSuccess(split.orderNumber, form.phone, "credit", split.orderId, form.name);
    } catch {
      if (ignore(false)) return;
      setPinpadState(null);
      setPinpadError("(נסה שוב :) (לא מכבדים אמריקן אקספרס ודיינרס");
    }
  };

  const handleCreditPayment = async (allowDuplicate = false) => {
    setSubmitting(true);
    try {
      // Kiosk: show the "swipe your card" screen immediately and wake the
      // terminal function (cold start) while the order is still being created.
      if (isKiosk) {
        setPinpadState("waiting");
        supabase.functions
          .invoke("pinpad-charge", { body: { warmup: true } })
          .catch(() => {});
      }

      const order = await callCreateOrder("credit", "pending_payment", allowDuplicate);
      // Persist for cross-context recovery (PWA install after the order).
      if (form.phone && form.name) {
        rememberLastOrderCustomer(form.phone, form.name);
      }
      // Non-blocking: linking the customer must never delay the terminal.
      if (!isLoggedIn && form.phone && form.name) {
        void linkFromOrder(form.phone, form.name).catch(() => {});
      }

      // Kiosk: charge the physical PinPad standing next to the screen instead
      // of opening the hosted web payment page. Amount + credentials are
      // enforced server-side in the `pinpad-charge` edge function.
      if (isKiosk) {
        const attempt = ++pinpadAttemptRef.current;
        // A cancelled attempt is ignored unless it turns out the card WAS
        // charged and no newer attempt is running.
        const ignore = (paid: boolean) =>
          pinpadCancelledRef.current === attempt && (!paid || pinpadAttemptRef.current !== attempt);
        try {
          const resolvedInvoiceEmail = invoiceSaved ? resolveInvoiceEmail(invoiceEmail) : undefined;
          const { data: pin, error: pinErr } = await supabase.functions.invoke("pinpad-charge", {
            body: {
              orderId: order.orderId,
              invoiceEmail: resolvedInvoiceEmail,
              invoiceName: (invoiceName.trim() || form.name || "").slice(0, 100) || undefined,
            },
          });
          if (ignore(!pinErr && !!pin?.success)) return;
          if (pinErr) {
            setPinpadState(null);
            setPinpadError("שגיאה בתקשורת עם המסוף");
            return;
          }
          if (!pin?.success) {
            setPinpadState(null);
            setPinpadError(pin?.message || "העסקה לא אושרה במסוף");
            return;
          }
          setPinpadState(null);
          setPinpadError(null);
          if (!pin?.invoiceCreated) {
            toast({
              title: "התשלום עבר, אך הפקת החשבונית נכשלה",
              description: pin?.invoiceMessage || "אפשר לפנות לצוות להפקה חוזרת",
              variant: "destructive",
            });
          } else if (resolvedInvoiceEmail) {
            toast({
              title: pin?.invoiceEmailed ? "החשבונית הופקה ונשלחה למייל ✅" : "החשבונית הופקה, אך המייל לא נשלח",
              description: pin?.invoiceEmailed ? resolvedInvoiceEmail : (pin?.invoiceMessage || "אפשר לפנות לצוות ולבקש שליחה חוזרת"),
              variant: pin?.invoiceEmailed ? "default" : "destructive",
            });
          }
          toast({
            title: "התשלום אושר! 🎉",
            description: "ההזמנה נשלחה למטבח",
          });
          onSuccess(order.orderNumber, form.phone, "credit", order.orderId, form.name);
        } catch (e: any) {
          if (ignore(false)) return;
          setPinpadState(null);
          setPinpadError("(נסה שוב :) (לא מכבדים אמריקן אקספרס ודיינרס");
        }
        return;
      }







      // Build item descriptions for Z-Credit invoice with FULL prices including all add-ons
      const zcreditItems = priceLines();

      // If total includes extras (like sauces) not in cart items, add a reconciliation line
      const itemsSum = zcreditItems.reduce((s, i) => s + i.price * i.quantity, 0);
      if (total > itemsSum) {
        zcreditItems.push({
          name: "תוספות נוספות",
          price: total - itemsSum,
          quantity: 1,
          description: "רטבים ותוספות",
        });
      }

      // NOTE: successUrl / cancelUrl / callbackUrl are hard-coded server-side
      // in the create-payment edge function. Do NOT pass them from the client -
      // otherwise an attacker can redirect payment notifications to their own
      // server. The server enforces amount = order.total as well.
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-payment`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "apikey": import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          },
          body: JSON.stringify({
            total: order.total,
            items: zcreditItems,
            customerName: zcreditSafeText(form.name),
            customerPhone: form.phone,
            // Optional: Z-Credit emails the invoice to this address.
            customerEmail: !isKiosk ? resolveInvoiceEmail(invoiceEmail) ?? "" : "",
            orderId: order.orderId,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "שגיאה ביצירת עמוד תשלום");
      }

      // Redirect to Z-Credit payment page
      window.location.href = result.sessionUrl;
    } catch (error: any) {
      console.error("Credit payment error:", error);
      if (error?.duplicate) {
        setDuplicateInfo({ orderNumber: error.existingOrderNumber, method: "credit" });
      } else {
        toast({ title: error.message || "שגיאה בתשלום באשראי", variant: "destructive" });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitOrder = async (method: "cash" | "credit" | "counter" | "paybox", allowDuplicate = false) => {
    setSubmitting(true);
    try {
      const order = await callCreateOrder(method, "new", allowDuplicate);
      // Silently link/create customer from the order details so the next visit
      // auto-logs in (no OTP needed).
      if (!isLoggedIn && form.phone && form.name) {
        await linkFromOrder(form.phone, form.name).catch(() => {});
      }
      // Persist last-order details on this device (localStorage + cookie) so that if the
      // user later installs the PWA, the standalone app can auto-link them on first open.
      if (form.phone && form.name) {
        rememberLastOrderCustomer(form.phone, form.name);
      }
      toast({
        title: "ההזמנה נשלחה בהצלחה! 🎉",
        description: "ההזמנה נשלחה למטבח",
      });
      onSuccess(order.orderNumber, form.phone, method, order.orderId, form.name);
    } catch (error: any) {
      console.error("Order error:", error);
      if (error?.duplicate) {
        // Same order was already received minutes ago - ask before sending again.
        setDuplicateInfo({ orderNumber: error.existingOrderNumber, method });
      } else {
        toast({ title: error.message || "שגיאה בשליחת ההזמנה, נסה שוב", variant: "destructive" });
      }
    } finally {
      setSubmitting(false);
    }
  };


  const availablePaymentMethods = {
    cash: !donationOnly && !group && (isKiosk ? restaurantStatus.kiosk_cash_enabled : restaurantStatus.cash_enabled),
    credit: isKiosk ? restaurantStatus.kiosk_credit_enabled : restaurantStatus.credit_enabled,
    // Paybox - kiosk only, controlled by its own kitchen toggle.
    paybox: !donationOnly && !group && isKiosk && restaurantStatus.kiosk_paybox_enabled,
  };

  // Payment buttons require terms + Turnstile only when the soft-launch flag enforces it.
  // "הזמן חייל/ת": a chosen amount without regulation approval blocks payment.
  const soldierOk = (soldierDonation === 0 || !!soldierTermsAt) && (!donationOnly || soldierDonation > 0);
  const canSubmit = nameValid && !giftHalf && soldierOk && termsAccepted && (isKiosk || !RUNTIME_FLAGS.WEBSITE_REQUIRE_TURNSTILE || !!turnstileToken);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[10000] flex items-center justify-center p-4"
    >
      <div
        className="absolute inset-0 bg-black/60"
        onClick={(e) => {
          // Only close when the click actually lands on the backdrop itself.
          // Prevents iOS edge cases where a child click is reported on the parent.
          if (e.target === e.currentTarget && !isKiosk) onClose();
        }}
      />
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.9, opacity: 0 }}
        className={`relative ${th.surface} rounded-2xl p-6 w-full max-w-lg border ${th.border} max-h-[90vh] overflow-y-auto`}
        dir="rtl"
        onClick={(e) => e.stopPropagation()}
      >
        <AccessibilitySlot className="absolute left-5 top-5 h-10 w-10" />
        <h2 className={`beside-a11y text-2xl font-black mb-6 ${th.textMain}`}>
          {step === "phone" && "הכנס מספר טלפון"}
          {step === "otp" && "הכנס קוד אימות"}
          {step === "details" && "סיום הזמנה"}
          {step === "payment" && "בחר אמצעי תשלום"}
        </h2>

        {/* Step 1: Phone */}
        {step === "phone" && (
          <div className="space-y-4">
            <div>
              <label className={`block text-sm font-medium mb-1 ${th.textMain}`}>
                מספר טלפון <span className="text-destructive">*</span>
              </label>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={`w-full ${th.inputBg} border ${th.inputBorder} rounded-lg px-4 py-3 ${th.textMain} placeholder:text-gray-500/60 focus:outline-none focus:ring-2 ${th.inputFocus}`}
                placeholder="05X-XXXXXXX"
                dir="ltr"
              />
              <p className={`text-xs mt-1 ${th.textMain}`}>אין חובה חוקית למסור את הפרטים, אבל בלעדיהם לא נוכל לטפל בהזמנה.</p>
            </div>
            <div className={`rounded-xl border ${th.border} ${th.secondarySoft} p-4 space-y-2`}>
              <p className={`text-sm font-bold ${th.textMain}`}>אימות אבטחה</p>
              <TurnstileWidget
                action="send-otp"
                onVerify={setOtpTurnstileToken}
                onExpire={() => setOtpTurnstileToken(null)}
                onError={() => setOtpTurnstileToken(null)}
              />
              <p className={`text-xs ${th.textMuted}`}>יש לאמת את התיבה למעלה כדי לקבל קוד.</p>
            </div>
            <div className="large-wrap flex gap-3 pt-2">
              <motion.button
                type="button"
                whileHover={{ scale: otpTurnstileToken && !sendingOtp ? 1.02 : undefined }}
                whileTap={{ scale: otpTurnstileToken && !sendingOtp ? 0.98 : undefined }}
                disabled={sendingOtp || !otpTurnstileToken}
                onClick={handleSendOtp}
                className="flex-1 bg-primary text-primary-foreground font-bold py-3 rounded-full disabled:opacity-50"
              >
                {sendingOtp ? "שולח..." : "שלח קוד אימות 📱"}
              </motion.button>
              <button
                type="button"
                onClick={onClose}
                className={`px-6 py-3 rounded-full border ${th.border} ${th.textMuted} hover:${th.textMain} transition-colors`}
              >
                ביטול
              </button>
            </div>
          </div>
        )}

        {/* Step 2: OTP */}
        {step === "otp" && (
          <SignInSheet dark labelledBy="otp-title" onClose={() => { setStep(smsPendingMethod ? "payment" : "details"); setSmsPendingMethod(null); setOtpCode(""); }}>
            <SheetTitle id="otp-title">{sendingOtp && !lastCodeSent.current ? "שולחים לך קוד..." : "הזן את הקוד"}</SheetTitle>
            <SheetSub>
              {customerName ? `${customerName.split(" ")[0]}, ` : ""}שלחנו 6 ספרות ב-SMS ל-<b dir="ltr" className="text-[#1c1917]">{form.phone}</b>
              <br />פעם אחת בלבד: מאז נשאיר אותך מחובר/ת.
            </SheetSub>
            <CodeFloor value={otpCode} onChange={(v) => { setOtpCode(v); setOtpError(""); }} onComplete={(v) => handleVerifyOtp(v)} busy={verifying} result={otpResult} error={otpError} onBroke={() => { setOtpCode(""); setOtpResult(null); }} />
            <button type="button" className="block mx-auto text-[0.9375rem] font-semibold text-[#b45309] mt-5"
              onClick={() => { setStep(smsPendingMethod ? "payment" : "details"); setSmsPendingMethod(null); setOtpCode(""); }}>
              שינוי מספר
            </button>
            {lastCodeSent.current && (
              <ResendLine sentAt={lastCodeSent.current.at} busy={sendingOtp}
                onResend={() => handleSendOtp().then((handled) => { if (!handled) continueWithoutSms(); })} />
            )}
            <SheetFine>
              בהזנת הקוד את/ה מאשר/ת שנשמור את השם והטלפון שלך כדי לזכור אותך ולשלוח לך SMS כשההזמנה מוכנה.
              אפשר להתנתק בכל רגע ולבקש מחיקה. <a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline text-[#78716c]">מדיניות הפרטיות</a>
            </SheetFine>
          </SignInSheet>
        )}

        {/* Step 3: Details + Order Summary */}
        {step === "details" && (
          <>
            {customerName && (
              <p className="text-primary font-bold text-lg mb-4">כיף שחזרת, {customerName} :)</p>
            )}

            <div className={`mb-6 ${th.secondarySoft} rounded-lg p-4 space-y-1 border ${th.border}`}>
              {items.map((item) => {
                const tCounts = new Map<string, number>();
                item.toppings.forEach((tId) => tCounts.set(tId, (tCounts.get(tId) || 0) + 1));
                const toppingNames = Array.from(tCounts.entries())
                  .map(([tId, count]) => {
                    const name = findTopping(tId)?.name;
                    if (!name) return null;
                    return count > 1 ? `${name} × ${count}` : name;
                  })
                  .filter(Boolean);
                return (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span>
                      {isKiosk ? item.name : dishName(item)} x{item.quantity}
                      {toppingNames.length > 0 && (
                        <span className={`${th.textMuted}`}> ({toppingNames.join(", ")})</span>
                      )}
                    </span>
                  </div>
                );
              })}
              <div className={`border-t ${th.border} pt-2 mt-2 flex justify-between font-bold`}>
                <span>סה״כ</span>
                <span className="text-primary">₪{total}</span>
              </div>
            </div>

            <form onSubmit={handleDetailsSubmit} className="space-y-4">
              {(!isLoggedIn || !nameValid || nameTouched) && (
                <div>
                  <style>{nameValidationAnimation.keyframes + nameValidationAnimation.css}</style>
                  <label htmlFor="checkout-customer-name" className={`block text-sm font-medium mb-1 ${th.textMain}`}>
                    שם מלא <span className="text-destructive">*</span>
                  </label>
                  <input
                    id="checkout-customer-name"
                    type="text"
                    required
                    autoFocus={isKiosk}
                    ref={kioskNameAutoFocus}
                    value={form.name}
                    aria-invalid={nameInvalid}
                    aria-describedby={nameInvalid ? "checkout-customer-name-error" : undefined}
                    onBlur={() => {
                      if (nameContext === "customer") {
                        const r = stripBlockedWords(form.name, { kind: "name", final: true });
                        if (r.removed) { setForm((f) => ({ ...f, name: r.text })); setStrippedField("name"); setNameShake((v) => v + 1); }
                      }
                      checkName();
                    }}
                    onChange={(e) => {
                      let val = e.target.value;
                      if (nameContext === "customer") {
                        const r = stripBlockedWords(val, { kind: "name" });
                        if (r.removed) { val = r.text; setStrippedField("name"); setNameTouched(true); setNameShake((v) => v + 1); }
                      }
                      setForm({ ...form, name: val });
                    }}
                    className={`w-full ${th.inputBg} border ${nameInvalid ? "border-destructive focus:ring-destructive" : `${th.inputBorder} ${th.inputFocus}`} rounded-lg px-4 py-3 ${th.textMain} placeholder:${th.textMuted} focus:outline-none focus:ring-2`}
                  />
                  {(nameInvalid || strippedField === "name") && <p key={nameShake} id="checkout-customer-name-error" role="alert" className={`animate-customer-name-shake mt-2 text-destructive ${isKiosk ? "text-lg font-bold" : "text-sm"}`}>{nameMessage}</p>}
                </div>
              )}
              {/* Website (no logged-in user) → phone field shown here when OTP is bypassed.
                  Kiosk → phone is never collected. */}
              {!isKiosk && !isLoggedIn && RUNTIME_FLAGS.WEBSITE_SKIP_OTP && (
                <div>
                  <label className={`block text-sm font-medium mb-1 ${th.textMain}`}>
                    מספר טלפון <span className="text-destructive">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className={`w-full ${th.inputBg} border ${th.inputBorder} rounded-lg px-4 py-3 ${th.textMain} placeholder:text-gray-500/60 focus:outline-none focus:ring-2 ${th.inputFocus}`}
                    placeholder="05X-XXXXXXX"
                    dir="ltr"
                  />
                  <p className={`text-xs mt-1 ${th.textMain}`}>אין חובה חוקית למסור את הפרטים, אבל בלעדיהם לא נוכל לטפל בהזמנה.</p>
                </div>
              )}
              <div>
                <label className={`block text-sm font-medium mb-1 ${th.textMain}`}>הערות</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (containsSixtySeven(val)) {
                      triggerSkibidi();
                      setForm({ ...form, notes: "" });
                      return;
                    }
                    const r = stripBlockedWords(val, { kind: "notes" });
                    if (r.removed) setStrippedField("notes");
                    setForm({ ...form, notes: r.text });
                  }}
                  onFocus={(e) => {
                    if (!isKiosk) return;
                    setKioskNotesFocused(true);
                    const el = e.currentTarget;
                    setTimeout(() => el.scrollIntoView({ block: "start", behavior: scrollKind() }), 80);
                  }}
                  onBlur={() => {
                    setKioskNotesFocused(false);
                    const r = stripBlockedWords(form.notes, { kind: "notes", final: true });
                    if (r.removed) { setForm((f) => ({ ...f, notes: r.text })); setStrippedField("notes"); }
                  }}
                  className={`w-full ${th.inputBg} border ${th.inputBorder} rounded-lg px-4 py-3 ${th.textMain} placeholder:${th.textMuted} focus:outline-none focus:ring-2 ${th.inputFocus} resize-none`}
                  rows={2}
                  placeholder="הערות להזמנה"
                  aria-invalid={notesInvalid}
                  aria-describedby={notesInvalid ? "checkout-notes-error" : undefined}
                />
                {(notesInvalid || strippedField === "notes") && <p id="checkout-notes-error" role="alert" className={`animate-customer-name-shake mt-2 text-destructive ${isKiosk ? "text-lg font-bold" : "text-sm"}`}>{NOTES_MESSAGE}</p>}
              </div>
              <div className="large-wrap flex gap-3 pt-2">
                <Button
                  type="submit"
                  disabled={!nameValid || notesInvalid}
                  className="finish-order flex-1 bg-primary text-primary-foreground font-bold py-3 rounded-full active:scale-[0.98] transition-transform"
                >
                  המשך לתשלום 💳
                </Button>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onClose(); }}
                  className={`px-6 py-3 rounded-full border ${th.border} ${th.textMuted} hover:${th.textMain} transition-colors`}
                >
                  ביטול
                </button>
              </div>
              {isKiosk && kioskNotesFocused && <div aria-hidden style={{ height: "45vh" }} />}
            </form>
          </>
        )}

        {/* Step 4: Payment Method */}
        {step === "payment" && (
          <div className="space-y-4">
            {giftAllowed && <GiftCode value={giftChoice} by={giftBy} onChange={setGiftChoice} paidCan={items.some((i) => (i.menuItemId ?? i.id) === "can")} />}
            {giftHere && !giftAllowed && savedDrink() && <p role="status" className="rounded-xl border border-primary/50 bg-primary/5 p-3 text-center text-base font-bold text-foreground">🎁 {DRINK_NEEDS_BURGER}</p>}
            {giftHalf && <p role="alert" className="text-sm font-semibold text-destructive">{giftChoice?.topping ? "חסר קוד המתנה" : giftChoice?.ok ? isDrinkCode(giftChoice.code) ? "בוחרים פחית, או מוחקים את הקוד" : "בוחרים תוספת במתנה, או מוחקים את הקוד" : "כדי להמשיך, מתקנים את קוד המתנה או מוחקים אותו"}</p>}
            {(soldierFundOn || donationOnly) && <SoldierDonation
              donationOnly={donationOnly}
              value={soldierDonation}
              onChange={setSoldierDonation}
              termsAcceptedAt={soldierTermsAt}
              onTermsAccept={(a) => setSoldierTermsAt(a ? new Date().toISOString() : null)}
            />}
            {showSmsOptIn && (
              <SmsReadyOptIn on={smsReady} onToggle={setSmsReady} askPhone={smsNeedsPhone}
                phone={smsPhone} onPhone={setSmsPhone} kiosk={isKiosk} th={th} />
            )}
            <p className="text-muted-foreground text-sm mb-2">סה״כ לתשלום: <span className="text-primary font-bold text-lg">₪{total}</span></p>

            {/* 🛵 Delivery notice - website only, when this is a delivery order */}
            {delivery && (
              <div className="rounded-xl border-2 border-yellow-500/60 bg-yellow-500/10 p-4 space-y-3">
                <div className="text-sm text-foreground leading-relaxed">
                  <div className="font-black text-base mb-1">🛵 שים לב - הזמנת משלוח</div>
                  באתר זה אתה משלם רק על ההזמנה.<br />
                  את דמי המשלוח (<b>{delivery.fee}₪</b> - {delivery.zoneName}) משלמים <b>ישירות לשליח</b> בעת קבלת ההזמנה.<br />
                  ניתן לשלם לשליח באמצעות <b>Bit</b> או במזומן בלבד.
                </div>
                <div className={`text-xs ${th.textMuted}`}>
                  כתובת: {delivery.address}
                </div>
                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deliveryAck}
                    onChange={(e) => setDeliveryAck(e.target.checked)}
                    className="mt-1 w-5 h-5 accent-primary"
                  />
                  <span className={`text-sm font-bold ${th.textMain}`}>
                    קראתי והבנתי שהתשלום על המשלוח יתבצע ישירות לשליח.
                  </span>
                </label>
              </div>
            )}


            {/* 🕒 Preorder - schedule pickup for later within the allowed window */}
            {/* Not for group orders: the group goes to the kitchen as soon as everyone paid. */}
            {restaurantStatus.preorder_enabled && !group && (() => {
              const start = (restaurantStatus.preorder_start_time || "10:00").slice(0, 5);
              const end = (restaurantStatus.preorder_end_time || "22:00").slice(0, 5);
              return (
                <div className={`rounded-2xl border p-4 transition-colors ${preorderEnabled ? "border-primary/50 bg-primary/5" : `${th.border} ${th.secondarySoft}`}`}>
                  {/* A button, not a checkbox: on the kiosk it sat right above the
                      terms checkbox and customers ticked it by mistake. */}
                  <button
                    type="button"
                    aria-pressed={preorderEnabled}
                    onClick={() => { setPreorderEnabled((v) => !v); if (preorderEnabled) setPreorderTime(""); }}
                    className={`w-full rounded-xl font-bold transition-colors ${isKiosk ? "py-4 text-xl" : "py-3 text-base"} ${
                      preorderEnabled ? "bg-primary text-white" : `border-2 border-primary/60 ${th.surface} ${th.textMain}`
                    }`}
                  >
                    {preorderEnabled ? "🕒 הזמנה לשעה מאוחרת יותר - לביטול לחצו כאן" : "🕒 רוצים לאסוף מאוחר יותר? לחצו לבחירת שעה"}
                  </button>
                  {preorderEnabled && (() => {
                    // Next three quarter-hour slots (at least 30 min ahead) inside the allowed window.
                    const toMin = (hm: string) => { const [h, m] = hm.split(":").map(Number); return h * 60 + m; };
                    const fmt = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
                    const il = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Jerusalem" }));
                    const first = Math.max(toMin(start), Math.ceil((il.getHours() * 60 + il.getMinutes() + 30) / 15) * 15);
                    const slots: string[] = [];
                    for (let t = first; t <= toMin(end) && slots.length < 3; t += 15) slots.push(fmt(t));
                    const custom = !!preorderTime && !slots.includes(preorderTime);
                    const chip = (active: boolean) =>
                      `${isKiosk ? "h-14 px-5 text-lg" : "h-11 px-4 text-[0.9375rem]"} rounded-xl font-bold transition-colors ${active ? `border-2 border-primary bg-primary/15 ${th.textMain}` : `border ${th.border} ${th.surface} ${th.textMain} hover:border-primary/40`}`;
                    return (
                      <div className="mt-3 flex flex-col gap-2">
                        <span className={`text-sm ${th.textMuted}`}>שעת איסוף</span>
                        <div className="flex flex-wrap gap-2">
                          {slots.map((slot) => (
                            <button key={slot} type="button" aria-pressed={preorderTime === slot} onClick={() => setPreorderTime(slot)} className={chip(preorderTime === slot)}>
                              {slot}
                            </button>
                          ))}
                          <label className={`${chip(custom)} inline-flex items-center gap-2 cursor-pointer`}>
                            <span>שעה אחרת</span>
                            <input
                              type="time"
                              min={start}
                              max={end}
                              value={custom ? preorderTime : ""}
                              onChange={(e) => setPreorderTime(e.target.value)}
                              aria-label="שעת איסוף אחרת"
                              className={`bg-transparent ${th.textMain} w-[5.5rem] focus:outline-none`}
                            />
                          </label>
                        </div>
                        <span className={`text-xs ${th.textMuted}`}>אפשר להזמין לאיסוף בין {start} ל-{end}</span>
                      </div>
                    );
                  })()}
                </div>
              );
            })()}



            {/* Required terms acceptance - gates both payment buttons */}
            <label
              className={`flex items-start gap-3 rounded-xl border-2 transition-colors cursor-pointer select-none ${
                isKiosk ? "p-5" : "p-4"
              } ${
                termsAccepted
                  ? "border-primary/40 bg-primary/5"
                  : "border-border bg-secondary/40 hover:border-primary/30"
              }`}
            >
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => setTermsAccepted(e.target.checked)}
                aria-label="אישור תנאי שימוש"
                className={`mt-0.5 shrink-0 rounded border-border accent-primary cursor-pointer ${
                  isKiosk ? "w-7 h-7" : "w-5 h-5"
                }`}
              />
              <span className={`text-foreground ${isKiosk ? "text-lg leading-relaxed" : "text-sm leading-relaxed"}`}>
                {isKiosk ? "מאשר/ת " : "קראתי ואני מסכים/ה ל"}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setTermsModalOpen(true);
                  }}
                  className="text-primary hover:opacity-80 underline font-semibold mx-1"
                >
                  תנאי השימוש
                </button>
                ול
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setPrivacyModalOpen(true);
                  }}
                  className="text-primary hover:opacity-80 underline font-semibold mx-1"
                >
                  מדיניות הפרטיות
                </button>
                <span className="text-destructive">*</span>
              </span>
            </label>

            {/* Cloudflare Turnstile - anti-bot verification before payment */}
            {!isKiosk && RUNTIME_FLAGS.WEBSITE_REQUIRE_TURNSTILE && (
              <div className={`rounded-xl border ${th.border} ${th.secondarySoft} p-4 space-y-2`}>
                <p className={`text-sm font-bold ${th.textMain}`}>אימות אבטחה</p>
                <TurnstileWidget
                  action="submit-order"
                  onVerify={setTurnstileToken}
                  onExpire={() => setTurnstileToken(null)}
                  onError={() => setTurnstileToken(null)}
                />
                <p className={`text-xs ${th.textMuted}`}>יש לאמת את התיבה למעלה כדי להשלים את ההזמנה.</p>
              </div>
            )}

            {!soldierOk && (
              <p className="rounded-xl border-2 border-destructive/60 bg-destructive/10 p-3 text-center text-sm font-black text-destructive">
                {soldierDonation > 0 ? "🫡 יש לאשר את תקנון 'הזמן חייל/ת' כדי להמשיך לתשלום" : "🫡 יש לבחור סכום"}
              </p>
            )}
            {isKiosk && !canSubmit && !submitting && (
              <div className="flex flex-col items-center gap-1 rounded-xl border-2 border-dashed border-amber-500/60 bg-amber-500/10 p-3 text-amber-700 animate-pulse">
                <ArrowUp size={28} className="text-amber-600" />
                <p className="text-center text-base font-black">
                  יש לסמן את התיבה למעלה כדי לבחור תשלום
                </p>
              </div>
            )}

            {group && (
              <p className="rounded-xl bg-primary/10 p-3 text-center text-sm font-bold text-foreground">
                הזמנה קבוצתית של {group.organizer}: משלמים באשראי על המנה שלך. ההזמנה יוצאת למטבח כשכולם שילמו.
              </p>
            )}
            {/* Website: optional invoice by email, passed to Z-Credit with the
                card payment (same idea as the kiosk button). */}
            {!isKiosk && !group && availablePaymentMethods.credit && localStorage.getItem("habakta_station") !== "true" && (
              <div className={`rounded-xl border ${th.border} ${th.secondarySoft} p-3`}>
                {!invoiceOpen ? (
                  <button
                    type="button"
                    onClick={() => setInvoiceOpen(true)}
                    className={`w-full text-sm font-bold ${th.textMain} hover:text-primary transition-colors`}
                  >
                    {resolveInvoiceEmail(invoiceEmail)
                      ? `📧 החשבונית תישלח אל ${resolveInvoiceEmail(invoiceEmail)} - לעריכה`
                      : "📧 לשלוח לי את החשבונית למייל"}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <label htmlFor="checkout-invoice-email" className={`block text-sm font-bold ${th.textMain}`}>
                      המייל לחשבונית (בתשלום באשראי, לא חובה)
                    </label>
                    <input
                      id="checkout-invoice-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      dir="ltr"
                      value={invoiceEmail}
                      onChange={(e) => setInvoiceEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      className={`w-full ${th.inputBg} border ${th.inputBorder} rounded-lg px-4 py-2.5 text-center ${th.textMain} focus:outline-none focus:ring-2 ${th.inputFocus}`}
                    />
                    {invoiceEmail.trim() && !resolveInvoiceEmail(invoiceEmail) && (
                      <p className="text-xs font-bold text-destructive text-center">כתובת המייל אינה תקינה</p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={!resolveInvoiceEmail(invoiceEmail)}
                        onClick={() => setInvoiceOpen(false)}
                        className="flex-1 rounded-lg bg-primary py-2 text-sm font-bold text-primary-foreground disabled:opacity-50"
                      >
                        שמירה
                      </button>
                      <button
                        type="button"
                        onClick={() => { setInvoiceOpen(false); setInvoiceEmail(""); }}
                        className={`flex-1 rounded-lg border ${th.border} py-2 text-sm font-bold ${th.textMain}`}
                      >
                        בלי חשבונית במייל
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className={isKiosk ? "grid grid-cols-2 gap-4" : "grid grid-cols-1 gap-3"}>
              {/* קיוסק: אשראי מימין, מזומן משמאל (RTL). אתר: סדר קודם. */}
              {availablePaymentMethods.credit && (
                <motion.button
                  whileHover={!submitting && canSubmit ? { scale: 1.02 } : undefined}
                  whileTap={!submitting && canSubmit ? { scale: 0.98 } : undefined}
                  onClick={() => handlePaymentSelect("credit")}
                  disabled={submitting || !canSubmit}
                  aria-busy={submitting && paymentMethod === "credit"}
                  aria-disabled={!canSubmit}
                  title={!canSubmit ? "יש לסמן את התיבה מעלה כדי לבחור תשלום" : undefined}
                  className={`rounded-xl border-2 transition-colors disabled:cursor-not-allowed ${
                    isKiosk
                      ? "aspect-square flex flex-col items-center justify-center gap-4 p-4 disabled:bg-gray-200/60 disabled:border-gray-300/50 disabled:text-gray-400 bg-white text-gray-900 border-border hover:border-primary"
                      : "flex items-center gap-4 p-5 bg-secondary border-border hover:border-primary disabled:opacity-50 disabled:hover:border-border"
                  }`}
                >
                  <div className={`rounded-full flex items-center justify-center ${isKiosk ? "w-20 h-20 disabled:bg-gray-300/40" : "w-12 h-12"} ${isKiosk && canSubmit ? "bg-blue-500/20" : !isKiosk ? "bg-blue-500/20" : "bg-gray-300/30"}`}>
                    <CreditCard size={isKiosk ? 40 : 24} className={`${isKiosk && !canSubmit ? "text-gray-400" : "text-blue-600"}`} />
                  </div>
                  <div className={isKiosk ? "text-center" : "text-right"}>
                    <div className={`font-black ${isKiosk ? "text-3xl" : "text-lg"} ${isKiosk ? (canSubmit ? "text-gray-900" : "text-gray-400") : "text-foreground"}`}>
                      {submitting && paymentMethod === "credit" ? "מעביר לתשלום..." : "אשראי"}
                    </div>
                    {!isKiosk && <div className="text-sm text-muted-foreground">תשלום מאובטח בכרטיס אשראי</div>}
                  </div>
                </motion.button>
              )}

              {isKiosk && availablePaymentMethods.cash && (
                <motion.button
                  whileHover={!submitting && canSubmit ? { scale: 1.02 } : undefined}
                  whileTap={!submitting && canSubmit ? { scale: 0.98 } : undefined}
                  onClick={() => handlePaymentSelect("cash")}
                  disabled={submitting || !canSubmit}
                  aria-busy={submitting && paymentMethod === "cash"}
                  aria-disabled={!canSubmit}
                  title={!canSubmit ? "יש לסמן את התיבה מעלה כדי לבחור תשלום" : undefined}
                  className={`rounded-xl border-2 transition-colors disabled:cursor-not-allowed ${
                    isKiosk
                      ? "aspect-square flex flex-col items-center justify-center gap-4 p-4 disabled:bg-gray-200/60 disabled:border-gray-300/50 disabled:text-gray-400 bg-white text-gray-900 border-border hover:border-primary"
                      : "flex items-center gap-4 p-5 bg-secondary border-border hover:border-primary disabled:opacity-50 disabled:hover:border-border"
                  }`}
                >
                  <div className={`rounded-full flex items-center justify-center ${isKiosk ? "w-20 h-20" : "w-12 h-12"} ${isKiosk && canSubmit ? "bg-green-500/20" : !isKiosk ? "bg-green-500/20" : "bg-gray-300/30"}`}>
                    <Banknote size={isKiosk ? 40 : 24} className={`${isKiosk && !canSubmit ? "text-gray-400" : "text-green-600"}`} />
                  </div>
                  <div className={isKiosk ? "text-center" : "text-right"}>
                    <div className={`font-black ${isKiosk ? "text-3xl" : "text-lg"} ${isKiosk ? (canSubmit ? "text-gray-900" : "text-gray-400") : "text-foreground"}`}>
                      {submitting && paymentMethod === "cash" ? "שולח הזמנה..." : "מזומן"}
                    </div>
                    {!isKiosk && <div className="text-sm text-muted-foreground">תשלום במזומן בעת המסירה</div>}
                  </div>
                </motion.button>
              )}

              {!isKiosk && availablePaymentMethods.cash && (
                <motion.button
                  whileHover={!submitting && canSubmit ? { scale: 1.02 } : undefined}
                  whileTap={!submitting && canSubmit ? { scale: 0.98 } : undefined}
                  onClick={() => handlePaymentSelect("cash")}
                  disabled={submitting || !canSubmit}
                  aria-busy={submitting && paymentMethod === "cash"}
                  aria-disabled={!canSubmit}
                  title={!canSubmit ? "יש לאשר תנאי שימוש" : undefined}
                  className="flex items-center gap-4 p-5 rounded-xl border-2 border-border hover:border-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border bg-secondary"
                >
                  <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center">
                    <Banknote size={24} className="text-green-600" />
                  </div>
                  <div className="text-right">
                    <div className="font-bold text-lg text-foreground">
                      {submitting && paymentMethod === "cash" ? "שולח הזמנה..." : "מזומן במסירה 💵"}
                    </div>
                    <div className="text-sm text-muted-foreground">תשלום במזומן בעת המסירה</div>
                  </div>
                </motion.button>
              )}


              {/* Website cash payment - order goes to the kitchen right away and the
                  customer pays in person. Controlled by the website cash toggle. */}
              {!isKiosk && RUNTIME_FLAGS.ENABLE_PAY_AT_COUNTER && availablePaymentMethods.cash && (
                <motion.button
                  whileHover={!submitting && canSubmit ? { scale: 1.02 } : undefined}
                  whileTap={!submitting && canSubmit ? { scale: 0.98 } : undefined}
                  onClick={() => handlePaymentSelect("counter")}
                  disabled={submitting || !canSubmit}
                  aria-busy={submitting && paymentMethod === "counter"}
                  aria-disabled={!canSubmit}
                  title={!canSubmit ? "יש לאשר תנאי שימוש" : undefined}
                  className={`flex items-center gap-4 p-5 rounded-xl border-2 border-border hover:border-primary transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border ${isKiosk ? "bg-white text-gray-900" : "bg-secondary"}`}
                >
                  <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center">
                    <Banknote size={24} className="text-green-600" />
                  </div>
                  <div className="text-right">
                    <div className={`font-bold text-lg ${isKiosk ? "text-gray-900" : "text-foreground"}`}>
                      {submitting && paymentMethod === "counter" ? "שולח הזמנה..." : isKiosk ? "מזומן בקופה💵" : "תשלום בקופה 🏪"}
                    </div>
                    <div className={`text-sm ${isKiosk ? "text-gray-600" : "text-muted-foreground"}`}>משלמים במקום, בעת האיסוף</div>
                  </div>
                </motion.button>
              )}

              {isKiosk && availablePaymentMethods.paybox && (
                <motion.button
                  whileHover={!submitting && canSubmit ? { scale: 1.02 } : undefined}
                  whileTap={!submitting && canSubmit ? { scale: 0.98 } : undefined}
                  onClick={() => handlePaymentSelect("paybox")}
                  disabled={submitting || !canSubmit}
                  aria-busy={submitting && paymentMethod === "paybox"}
                  aria-disabled={!canSubmit}
                  title={!canSubmit ? "יש לסמן את התיבה מעלה כדי לבחור תשלום" : undefined}
                  className="rounded-xl border-2 transition-colors disabled:cursor-not-allowed aspect-square flex flex-col items-center justify-center gap-4 p-4 disabled:bg-gray-200/60 disabled:border-gray-300/50 disabled:text-gray-400 bg-white text-gray-900 border-border hover:border-primary"
                >
                  <div className={`rounded-full flex items-center justify-center w-20 h-20 ${canSubmit ? "bg-purple-500/20" : "bg-gray-300/30"}`}>
                    <Smartphone size={40} className={canSubmit ? "text-purple-600" : "text-gray-400"} />
                  </div>
                  <div className="text-center">
                    <div className={`font-black text-3xl ${canSubmit ? "text-gray-900" : "text-gray-400"}`}>
                      {submitting && paymentMethod === "paybox" ? "שולח הזמנה..." : "פייבוקס"}
                    </div>
                  </div>
                </motion.button>
              )}

              {!availablePaymentMethods.cash && !availablePaymentMethods.credit && !availablePaymentMethods.paybox && (

                <div className="text-center py-8 text-muted-foreground">
                  <p className="text-lg font-bold">אין אמצעי תשלום זמינים כרגע</p>
                  <p className="text-sm mt-1">אנא נסה שוב מאוחר יותר</p>
                </div>
              )}
            </div>

            {isKiosk && availablePaymentMethods.credit && !donationOnly && total > 0 && maxSplitCards(items.map((it) => ({ itemId: it.menuItemId, quantity: it.quantity, dealBurgerCount: it.dealBurgers?.length }))) > 1 && (
              <button
                type="button"
                onClick={() => void startSplit()}
                disabled={submitting || !canSubmit}
                className="w-full mt-4 py-4 rounded-xl border-2 border-dashed border-blue-400 text-blue-700 bg-white font-black text-2xl disabled:opacity-40"
              >
                💳💳 לחלק את התשלום בין כמה כרטיסים
              </button>
            )}

            {/* 🧾 Invoice by email - kiosk only, collected BEFORE payment.
                Sent automatically after a successful card charge. */}
            {isKiosk && availablePaymentMethods.credit && (
              <div className="mt-2">
                {invoiceSaved && !invoiceOpen ? (
                  <button
                    type="button"
                    onClick={() => setInvoiceOpen(true)}
                    className="w-full rounded-2xl border-4 border-green-500 bg-green-50 py-4 text-2xl font-black text-green-700 active:scale-95 transition-transform"
                  >
                    ✅ חשבונית תישלח למייל - לחצו לעריכה
                  </button>
                ) : !invoiceOpen ? (
                  <button
                    type="button"
                    onClick={() => setInvoiceOpen(true)}
                    className="w-full rounded-2xl border-4 border-primary bg-white py-4 text-2xl font-black text-primary active:scale-95 transition-transform"
                  >
                    לשלוח חשבונית במייל? 📧
                  </button>
                ) : (
                  <div className="rounded-2xl border-4 border-primary/40 bg-white p-4 space-y-3">
                    <p className="text-xl font-black text-gray-900">לשלוח חשבונית? (למשלמים באשראי בלבד)</p>
                    <input
                      type="email"
                      inputMode="email"
                      dir="ltr"
                      autoFocus
                      value={invoiceEmail}
                      onChange={(e) => setInvoiceEmail(e.target.value)}
                      placeholder="המייל שלכם"
                      className="w-full rounded-2xl border-2 border-gray-300 px-4 py-4 text-2xl text-center text-gray-900"
                    />
                    {invoiceEmail.trim() && !invoiceEmail.includes("@") && (
                      <p className="text-lg text-gray-500 text-center" dir="ltr">
                        {invoiceEmail.trim()}@gmail.com
                      </p>
                    )}
                    {invoiceEmail.trim() && !resolveInvoiceEmail(invoiceEmail) && (
                      <p className="text-base font-bold text-destructive text-center">
                        כתובת המייל אינה תקינה
                      </p>
                    )}
                    <p className="text-lg font-bold text-gray-900">לכבוד (לא חובה - ברירת מחדל: שם ההזמנה)</p>
                    <input
                      type="text"
                      value={invoiceName}
                      onChange={(e) => setInvoiceName(e.target.value)}
                      placeholder={form.name || "שם ההזמנה"}
                      className="w-full rounded-2xl border-2 border-gray-300 px-4 py-4 text-2xl text-center text-gray-900"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        type="button"
                        disabled={!resolveInvoiceEmail(invoiceEmail)}
                        onClick={() => { setInvoiceSaved(true); setInvoiceOpen(false); }}
                        className="rounded-2xl bg-primary py-4 text-2xl font-black text-primary-foreground disabled:opacity-50 active:scale-95 transition-transform"
                      >
                        שמירה
                      </button>
                      <button
                        type="button"
                        onClick={() => { setInvoiceOpen(false); setInvoiceSaved(false); setInvoiceEmail(""); setInvoiceName(""); }}
                        className="rounded-2xl border-2 border-gray-300 py-4 text-2xl font-black text-gray-700 active:scale-95 transition-transform"
                      >
                        חזרה
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {termsWarning && (
              <div className="flex justify-center">
                <p className="text-sm font-bold text-center text-destructive bg-destructive/10 rounded-full px-4 py-2 animate-pulse">
                  יש לאשר את תנאי השימוש
                </p>
              </div>
            )}

            {submitting && (
              <div className="text-center text-primary font-bold py-2">שולח הזמנה...</div>
            )}


            <button
              type="button"
              onClick={() => setStep("details")}
              className="w-full px-6 py-3 rounded-full border border-border text-muted-foreground hover:text-foreground transition-colors text-center"
            >
              חזור
            </button>
          </div>
        )}
      </motion.div>

      {/* Kiosk: split payment between several cards */}
      {split && (() => {
        const lines = splitLines();
        const remaining = Math.round((split.total - split.paid) * 100) / 100;
        const pickedSum = Math.round(splitPicked.reduce((a, i) => a + (lines[i]?.amount || 0), 0) * 100) / 100;
        const typed = Number(splitAmount.replace(",", "."));
        // Owner rule (also enforced server-side): at most one card per dish.
        // The last allowed card must pay everything that is left.
        const maxCards = maxSplitCards(items.map((it) => ({ itemId: it.menuItemId, quantity: it.quantity, dealBurgerCount: it.dealBurgers?.length })));
        const cardsLeft = Math.max(1, maxCards - split.cards);
        const partOk = (v: number) => v > 0 && v <= remaining && (v === remaining || cardsLeft > 1);
        const amountOk = partOk(Math.round(typed * 100) / 100);
        const payItems = Math.min(pickedSum, remaining);
        const itemsOk = partOk(payItems);
        return (
          <div className="fixed inset-0 z-[10040] flex items-center justify-center bg-black/70 p-6" dir="rtl">
            <div className="bg-white rounded-3xl p-8 max-w-xl w-full shadow-2xl max-h-[92vh] overflow-y-auto">
              <h3 className="text-3xl font-black text-gray-900 text-center">חלוקת תשלום</h3>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-gray-100 p-3"><div className="text-sm text-gray-500">סה״כ</div><div className="text-2xl font-black">₪{split.total}</div></div>
                <div className="rounded-xl bg-green-100 p-3"><div className="text-sm text-gray-500">שולם</div><div className="text-2xl font-black text-green-700">₪{split.paid}</div></div>
                <div className="rounded-xl bg-amber-100 p-3"><div className="text-sm text-gray-500">נשאר</div><div className="text-2xl font-black text-amber-700">₪{remaining}</div></div>
              </div>

              <p className="mt-3 text-center text-lg font-bold text-gray-600">
                {cardsLeft <= 1 ? "זה הכרטיס האחרון - משלמים את כל היתרה" : `אפשר לחלק לעוד ${cardsLeft} כרטיסים לכל היותר (כרטיס אחד לכל מנה)`}
              </p>

              <div className="mt-4 grid grid-cols-2 gap-2">
                <button onClick={() => setSplitMode("items")} className={`py-3 rounded-xl font-bold text-xl border-2 ${splitMode === "items" ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-300"}`}>לפי מוצרים</button>
                <button onClick={() => setSplitMode("amount")} className={`py-3 rounded-xl font-bold text-xl border-2 ${splitMode === "amount" ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-300"}`}>לפי סכום</button>
              </div>

              {splitMode === "items" ? (
                <div className="mt-4 space-y-2">
                  <p className="text-lg text-gray-600">סמנו V על מה שמשלמים עכשיו:</p>
                  {lines.map((l, i) => {
                    const paid = splitPaidLines.includes(i);
                    const on = splitPicked.includes(i);
                    return (
                      <button
                        key={i}
                        disabled={paid}
                        onClick={() => setSplitPicked((prev) => (on ? prev.filter((x) => x !== i) : [...prev, i]))}
                        className={`w-full flex items-center justify-between gap-3 p-4 rounded-xl border-2 text-xl ${paid ? "bg-gray-100 text-gray-400 border-gray-200 line-through" : on ? "border-primary bg-primary/10 text-gray-900" : "border-gray-300 text-gray-900"}`}
                      >
                        <span className="flex items-center gap-3"><span className={`w-8 h-8 rounded-md border-2 flex items-center justify-center font-black ${on ? "bg-primary border-primary text-white" : "border-gray-400"}`}>{on ? "✓" : ""}</span>{l.label}</span>
                        <span className="font-black">{paid ? "שולם" : `₪${l.amount}`}</span>
                      </button>
                    );
                  })}
                  <button
                    disabled={!itemsOk}
                    onClick={() => void chargeSplitPart(payItems, splitPicked.map((i) => lines[i]?.label).join(", "), splitPicked)}
                    className="w-full mt-2 py-5 rounded-xl bg-primary text-white font-black text-2xl disabled:opacity-40"
                  >
                    {itemsOk ? `לתשלום ₪${payItems} במסוף` : payItems > 0 ? `זה הכרטיס האחרון - יש לשלם את כל היתרה (₪${remaining})` : "בחרו מוצרים לתשלום"}
                  </button>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <p className="text-lg text-gray-600">כמה משלמים בכרטיס הזה?</p>
                  <input
                    inputMode="decimal"
                    value={splitAmount}
                    onChange={(e) => setSplitAmount(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 8))}
                    placeholder={`עד ₪${remaining}`}
                    className="w-full p-4 rounded-xl border-2 border-gray-300 text-3xl text-center font-black text-gray-900"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setSplitAmount(String(Math.round((remaining / 2) * 100) / 100))} className="py-3 rounded-xl border-2 border-gray-300 font-bold text-xl text-gray-800">חצי (₪{Math.round((remaining / 2) * 100) / 100})</button>
                    <button onClick={() => setSplitAmount(String(remaining))} className="py-3 rounded-xl border-2 border-gray-300 font-bold text-xl text-gray-800">כל היתרה (₪{remaining})</button>
                  </div>
                  <button
                    disabled={!amountOk}
                    onClick={() => void chargeSplitPart(typed, "תשלום על חלק מההזמנה", [])}
                    className="w-full py-5 rounded-xl bg-primary text-white font-black text-2xl disabled:opacity-40"
                  >
                    {amountOk ? `לתשלום ₪${Math.round(typed * 100) / 100} במסוף` : cardsLeft <= 1 ? `זה הכרטיס האחרון - יש לשלם את כל היתרה (₪${remaining})` : `הקלידו סכום עד ₪${remaining}`}
                  </button>
                </div>
              )}

              {split.paid === 0 ? (
                <button onClick={() => setSplit(null)} className="w-full mt-6 py-3 rounded-xl text-gray-500 font-bold text-lg">ביטול חלוקה</button>
              ) : (
                <p className="mt-6 text-center text-lg font-bold text-amber-700">ההזמנה תישלח למטבח רק אחרי שכל הסכום ישולם</p>
              )}
            </div>
          </div>
        );
      })()}

      {/* Kiosk: physical terminal prompt while the card is being charged */}
      {pinpadState === "waiting" && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/60 p-6" dir="rtl">
          <div className="bg-white rounded-3xl p-10 text-center max-w-md w-full shadow-2xl flex flex-col items-center">
            <div className="text-7xl mb-6 animate-pulse">💳</div>
            <h3 className="text-3xl font-black text-gray-900 mb-3">העבר/י כרטיס במסוף</h3>
            <p className="text-xl text-gray-500 mb-6">
              הצמד/י או הכנס/י את הכרטיס למכשיר שלצד המסך
            </p>
            <motion.div
              className="flex items-center justify-center gap-2 mt-4 text-primary"
              animate={{ x: [0, 8, 0] }}
              transition={{ repeat: Infinity, duration: 1.2, ease: "easeInOut" }}
            >
              <span className="text-lg font-bold text-gray-700">למסוף</span>
              <ArrowRight className="w-10 h-10" />
            </motion.div>
            <p className="text-base text-gray-400 mt-2">ממתינים לאישור…</p>
            <p className="text-2xl font-bold text-gray-800 mt-8">מקבלים פייטר למילואימניקים 🥰</p>
            {pinpadCanCancel && (
              <button
                onClick={cancelPinpadWait}
                className="mt-8 w-full py-4 rounded-xl border-2 border-gray-300 text-gray-700 font-bold text-lg hover:bg-gray-100 transition-colors"
              >
                ✕ ביטול סליקה (המסוף לא מגיב? אפשר לנסות שוב)
              </button>
            )}
          </div>
        </div>
      )}

      {pinpadError && (
        <div className="fixed inset-0 z-[10060] flex items-center justify-center bg-black/70 p-6" dir="rtl">
          <div className="bg-white rounded-3xl p-8 text-center max-w-md w-full shadow-2xl">
            <h3 className="text-3xl font-black text-gray-900 mb-8 leading-snug">
              {pinpadError}
            </h3>
            <button
              onClick={() => setPinpadError(null)}
              className="w-full py-4 rounded-xl bg-primary text-white font-bold text-lg hover:bg-primary/90 transition-colors"
            >
              נסה שוב
            </button>
          </div>
        </div>
      )}


      {/* Terms + Privacy modals - rendered inside the checkout overlay so they stack above it */}
      <TermsModal open={termsModalOpen} onClose={() => setTermsModalOpen(false)} isKiosk={isKiosk} />
      <PrivacyModal open={privacyModalOpen} onClose={() => setPrivacyModalOpen(false)} isKiosk={isKiosk} />

      {/* Save-as-favorite prompt - appears AFTER customer details, BEFORE payment.
          Logged-in customers without a saved favorite get one chance to save the
          dishes they're about to order as their "regular". */}
      <SaveAsFavoriteModal
        open={saveFavoritePromptOpen}
        items={items}
        onClose={() => setSaveFavoritePromptOpen(false)}
        onDone={() => {
          setSaveFavoritePromptOpen(false);
          setStep("payment");
        }}
      />

      {/* Paybox acknowledgement - the customer must confirm they transfer the
          money now and show the confirmation screenshot to the cashier. */}
      {payboxConfirmOpen && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center p-4" dir="rtl">
          <div className="absolute inset-0 bg-black/70" onClick={() => setPayboxConfirmOpen(false)} />
          <div className={`relative rounded-2xl p-6 w-full max-w-md text-center space-y-4 shadow-2xl ${isKiosk ? "bg-white text-gray-900" : "bg-card border border-border"}`}>
            <div className="text-5xl">📲</div>
            <h3 className={`${isKiosk ? "text-3xl" : "text-xl"} font-black`}>תשלום בפייבוקס</h3>
            <p className={`${isKiosk ? "text-xl text-gray-700" : "text-sm text-muted-foreground"} font-bold leading-relaxed`}>
              עליך להעביר את התשלום בפייבוקס עם שליחת ההזמנה,
              <br />
              ולהראות את צילום המסך של ההעברה למוכר.
            </p>
            <div className="flex flex-col gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setPayboxAck(true);
                  setPayboxConfirmOpen(false);
                  setPaymentMethod("paybox");
                  void submitOrder("paybox");
                }}
                className={`w-full rounded-xl bg-primary text-primary-foreground font-black disabled:opacity-60 ${isKiosk ? "py-5 text-2xl" : "py-3"}`}
              >
                מאשר/ת - שולח הזמנה ✅
              </button>
              <button
                type="button"
                onClick={() => setPayboxConfirmOpen(false)}
                className={`w-full rounded-xl font-bold ${isKiosk ? "py-4 text-xl border-2 border-gray-300 text-gray-700" : "py-3 border border-border text-muted-foreground"}`}
              >
                חזרה לבחירת אמצעי תשלום ↩
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate-order confirmation - prevents accidentally ordering twice */}
      {duplicateInfo && (
        <div className="fixed inset-0 z-[10050] flex items-center justify-center p-4" dir="rtl">
          <div className="absolute inset-0 bg-black/70" onClick={() => setDuplicateInfo(null)} />
          <div className="relative bg-card border border-border rounded-2xl p-6 w-full max-w-sm text-center space-y-4 shadow-2xl">
            <div className="text-5xl">🤔</div>
            <h3 className="text-xl font-black">כבר קיבלנו הזמנה זהה</h3>
            <p className={`${th.textMuted} text-sm`}>
              הזמנה זהה על שמך נקלטה כבר לפני רגע ונמצאת בטיפול.
              <br />
              לשלוח הזמנה נוספת בכל זאת?
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setDuplicateInfo(null)}
                className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-black"
              >
                לא, ההזמנה שלי כבר נשלחה ✅
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  const method = duplicateInfo.method;
                  setDuplicateInfo(null);
                  if (method === "credit") void handleCreditPayment(true);
                  else void submitOrder(method, true);
                }}
                className="w-full py-3 rounded-xl border border-border text-muted-foreground font-bold disabled:opacity-60"
              >
                כן, שלח הזמנה נוספת
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
});

CheckoutForm.displayName = "CheckoutForm";

export default CheckoutForm;
