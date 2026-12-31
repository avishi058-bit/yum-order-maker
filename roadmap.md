# Task roadmap

## Done
- [x] Visitor-IP rate limits: validate gateway visitor IPs, extract unchanged Cloudflare ranges, preserve geo-check, and verify 28 tests; nine functions pass Deno check, create-order retains four confirmed baseline errors outside this change.
- [x] Groups campaign only: WhatsApp contact, reversible booking disablement, uploaded video and first-frame poster
- [x] Kiosk soldier fund: visible entry action, kiosk-sized donation dialog, cart editing and donation-only checkout
- [x] Kiosk menu: compact white navigation on the right, with click navigation and continuous category scrolling
- [x] Kiosk welcome: full-screen "לחצו להתחלה", then animated dine-in/takeaway choices
- [x] Dashboard lock: compact card + small "נתוני הכנסות מלאים" button, compact code box, trusted device (verified in browser)
- [x] Color inversion / accessibility widget stays visible (portal + filters on app root)
- [x] Kiosk keyboards redesigned to brand style (numeric + Hebrew)
- [x] Bon numbers restart each business day, no skipped numbers
- [x] Dashboard: months back, day-over-day comparison, 12-month chart, top dishes, weekday performance
- [x] Remove internal order numbers from all visible screens, notifications and printouts; retain daily bon numbers
- [x] Inventory: simplified daily view with search, filters, priority alerts and progressive product actions

- [x] SEO: self canonicals, prerendered /groups /otef-aza /en/groups, English groups page, hreflang, sitemap
- [x] Targeted public SEO: metadata and prerender six sitemap pages; preserve the home fallback and verify self canonicals
- [x] Website evening states: additive migration, dated hours, customer messaging, kitchen close-tonight control and targeted verification

- [x] Staff clock: all active employees can clock in/out without an assignment; unscheduled entries keep shift_id null and the owner is not a default choice

## Open
- [x] Strips-meat display follow-up: entrecote labels across stored-order views, kitchen cards and browser/BT receipts, with unchanged counts; 15 focused tests and both customer switch states checked in preview
- [x] Targeted kitchen strips-meat switch: additive column, reversible customer wording including saved descriptions, nine tests and mocked preview checks; not published
- [ ] Recruitment residence and conditional transport, private list fields and draft verification
- [x] Revised recruitment fields, active-owner staff RPCs and push, private management card, end-to-end verification
- [x] Recruitment: public form, private admin list, additive storage and validated handler, SEO, draft end-to-end checks
- [ ] Targeted customer-name validation: shared rules, customer/staff inputs, server enforcement, minimum-letter DB guard and concrete tests
- [ ] Paybox: turn the switch on in "הגדרות עמדה" on the kitchen screen, then test an order (blocked: needs staff action on the till)
- [ ] Invoice by email: run a 0.10 ₪ test charge with an email so the invoice can be confirmed (blocked: Z-Credit returns -80 "Transaction was not found" for the till's transaction id)
- [ ] Accessibility widget: verify the remaining fixes on a real screen (button position, video pause, image descriptions)
