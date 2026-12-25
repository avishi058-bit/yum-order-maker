/**
 * Runtime feature flags - temporary toggles for the soft-launch period.
 *
 * IMPORTANT: We are NOT removing any auth/OTP feature. Each flag below is a
 * single switch that bypasses behavior. Flip back to restore originals.
 */

export const RUNTIME_FLAGS = {
  /**
   * Website checkout: when true, skip the WhatsApp OTP step entirely.
   * Customer still enters name + phone (both required), and goes directly
   * to the payment step. Set to `false` to re-enable OTP verification.
   */
  WEBSITE_SKIP_OTP: true,

  /**
   * Website checkout: when false, temporarily bypass Cloudflare Turnstile.
   * This prevents mobile in-app browsers / Safari cases where the security box
   * stays blank from blocking real customers during soft launch.
   */
  WEBSITE_REQUIRE_TURNSTILE: false,

  /**
   * Kiosk checkout: when true, do NOT collect a phone number on the kiosk.
   * Orders are placed with the customer name only. Set to `false` to
   * restore the phone field in the kiosk flow.
   */
  KIOSK_SKIP_PHONE: true,

  /**
   * Show "תשלום בקופה בעסק" (pay at counter) as an additional payment
   * method, alongside cash and credit. The order is sent to the kitchen
   * immediately and the customer pays physically at the counter.
   */
  ENABLE_PAY_AT_COUNTER: false,

  /**
   * Customer SMS (src/lib/sms.ts): phone code on website checkout and the
   * "SMS me when ready" button for dine-in and kiosk orders. While false, only
   * a device opened once with ?smstest=1 sees them (owner testing).
   */
  CUSTOMER_SMS: true,

  /**
   * The burger that is built on the website's toppings screen (BurgerBuild.tsx).
   * Set to `false` to go back to the photo that folds away completely.
   */
  BURGER_BUILD: true,
} as const;
