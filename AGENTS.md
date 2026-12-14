# Project architecture rules

- Resolve customer website closure messaging through the pure siteOpenState helper and Israel 06:00 business dates; dated hours affect website displays only, leaving staff weekly-hours functions and station behavior unchanged.

- Keep the groups campaign booking gate local to the groups page, retaining its disabled form for reactivation without affecting other ordering flows.

- Keep `orders.order_number` as an internal tracking/payment key only; never expose it in UI, notifications, invoices, or printouts. Use the daily `bon_queue_number` for staff-facing identification because it resets each business day and avoids confusing customers.
- Keep inventory workflows progressive: daily actions stay visible, while reports and destructive or uncommon item actions remain behind labeled menus to prevent operational mistakes.
- Rate-limit callers use `_shared/clientIp.ts`: validated gateway-overwritten sb-forwarded-for only when cf-connecting-ip is absent or Cloudflare-owned, otherwise cf then right-most x-forwarded-for; geo-check retains its legacy IP selection so rate-limit fixes do not change country gating. Cloudflare ranges live in `_shared/cloudflareIp.ts` to avoid drift.
- The business signature lives only in the admin-only `business_private_settings` table and is attached to event contracts by `submit-event-booking`, so clients can never supply or read it.
- Inventory access tokens are stored as SHA-256 hashes and compared by hash, so a database leak does not expose working links.
- Browser CORS for shared edge helpers is an exact-origin allowlist (ALLOWED_ORIGINS env, else built-in list, plus PUBLIC_APP_URL and localhost), never wildcard subdomains, so other hosted sites cannot call our functions.
- Test customers live in the admin-managed `test_customers` table and every report/summary reads from it, so no personal data is hardcoded.
- Order edits apply through the `edit_order_apply` RPC in one transaction, priced server-side with admin overrides, so a mid-way failure cannot leave an empty order.
- Customer identity, favorites and order history live only in the customer's device storage; `customer-auth`/`get-customer-orders` are disabled stubs and saved carts use only the private guest_id, because there is no OTP to prove phone ownership. Marketing consent is recorded only inside `create-order` with a real order.
- Public-page SEO (title, description, canonical, hreflang, JSON-LD, crawler text) lives only in `src/seo/pages.ts`, read by both `<Seo />` and the build-time prerender plugin in `vite.config.ts`, so raw HTML and the running app never disagree; `index.html` keeps no canonical because it is the fallback for every route.
- Keep the built `dist/index.html` canonical-free as the shared SPA fallback; the home route sets its canonical at runtime, while non-root SEO routes get both `<route>/index.html` and `<route>.html`, so unknown routes never inherit a home canonical.
- `create-order` rejects credit orders whose status is not `pending_payment`; only payment-callback, get-payment-status and pinpad-charge may move a credit order to `new` after the charge is confirmed, so nobody can create a "paid by credit" order without paying.
- `pinpad-charge` claims the order by writing a `pinpad:` marker into the otherwise unused `payment_session_id` before charging and releases it only on an explicit decline, so concurrent calls can never charge one order twice.
- Contract signatures must be plain base64 image data URLs (checked in `submit-event-booking`) and are set on `<img>` elements as properties in `eventContract.ts`, never interpolated into HTML, because the admin renders stored customer signatures.
- Customer-name validation has one pure implementation in edge `_shared/nameValidation.ts`, re-exported by `src/lib/nameValidation.ts`, because edge deployments cannot import src; staff exceptions require server-verified admin/kitchen roles, never a client source flag.
- Hebrew SEO articles (/hamburger-kasher-netivot, /eat-evening-otef, /faq, /our-story) render through the shared `src/pages/ArticlePage.tsx` with all text in `SEO_PAGES`, so the visible page and prerendered crawler HTML stay identical.

- Courier push readiness is synchronized through `src/lib/courierPush.ts`; permission alone never enables the UI, because only a saved device subscription is deliverable.

- Recruitment validation is shared from submit-job-application/schema.ts with a local Deno import map; only the server inserts applications, and administrator RLS controls all reading and processing. Recruitment staff RPCs verify active owners via staff_owner_by_token, and the insert trigger uses staff_send_messages with a /staff?tab=manage link, catching notification errors so submissions always persist.
