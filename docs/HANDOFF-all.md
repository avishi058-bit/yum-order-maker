# Handoff - everything done in the previous chat (site and systems)

Read this first, then `docs/HANDOFF-group-order.md` for the open feature.
Private business items (accounting, invoices) are NOT here on purpose - the repo is public. The owner has them separately.

## Rules (from the owner)
- Answer in Hebrew ONLY - every message, summary and question. He gets angry when a reply slips into English. Short hyphens (-) only. Every change goes through the owner; show the final wording before anything is sent or published. For analysis tasks: come with conclusions before changing anything.
- Never break the live site. Work on copies/branches, never delete the Lovable project.
- The owner types passwords, keys, tokens and payment details himself; Claude only opens the page. Never solve CAPTCHAs; on cookie banners only decline.
- No customer data in the repo (public).
- Messages in his name are signed "אבישי, הבעלים של המבורגר הבקתה", no emoji. Kosher wording: "רבנות שדות נגב", never "מהדרין". Don't invent facts (groups came from the USA, Canada and China = 3 countries; no Google rating is known). Don't fake reviews. Don't touch ads.
- Never edit `src/integrations/supabase/client.ts` or `types.ts`. SEO only in `src/seo/pages.ts`. No full rebuilds. Verify after every deploy.
- He does not want design proposals pushed at him.

## How things run
- Push to `main` -> Cloudflare Pages project `habikta-burger` builds in about 2-3 minutes. Branch pushes get a preview `<branch>.habikta-burger.pages.dev`. `git pull --rebase` before pushing (Lovable bot commits land in main).
- Backend: Supabase via Lovable Cloud. SQL only through the Lovable database tool. Edge functions are locked: put logic in SQL RPCs, triggers and pg_net. Test SQL in `DO` blocks that `RAISE EXCEPTION` to roll back.
- Staff worker `habikta-staff` (`workers/staff/`, deployed by Workers Builds from GitHub): `https://api.habikta-burger.com` (used by the site) and the workers.dev address (used by the DB via `internal_config.staff_worker_url`). Endpoints `/notify`, `/calendar`, `/receipt`, `/sms/otp`, `/sms/ready`, `/sms/reopen`, `/sms/group-stuck`, `/health`. It deploys only from `main`. The DB authenticates with the staff VAPID private key.
- Images uploaded in Lovable (`/__l5e/...`) are served by `functions/__l5e/[[path]].js` (proxy with cache).

## Done and live
1. Customer SMS through SMS4Free (`workers/staff/src/sms.js`, secrets set by the owner, sender "HaBikta"):
   - Phone code (OTP) on website checkout, fully in the DB: `otp_request` (lock, 60s cooldown, per phone / IP / day limits), `otp_request_status`, `otp_verify` -> `verified_phones`. Migration `20261123090000_phone_otp_db.sql`.
   - Every phone is verified once per device, remembered until logout (`habikta_verified_phones`). Returning customers too. The code popup opens immediately (`src/components/auth/SignInSheet.tsx`, Apple-style), with the consent text about saving name and phone.
   - Sign-in (`CustomerAuthModal`): phone -> code -> name only if unknown.
   - "Ready" SMS: automatic for pickup / delivery; opt-in button for dine-in and kiosk ("הולכים לסיבוב וחוזרים?"). Migration `20261123080000_order_ready_sms.sql`, `internal_config.sms_ready_mode` = on. Texts start with the customer's name; pickup includes the Waze link and "בתאבון".
   - Flag `CUSTOMER_SMS: true` in `src/config/runtimeFlags.ts`.
2. Logo redone as an exact circle (`src/assets/logo.webp`).
3. Cart suggestions put items the customer hesitated over first (sides and drinks only, not burgers): `src/lib/hesitation.ts`, wired in `Index.tsx`, `Kiosk.tsx`, `KioskCartDrawer.tsx`.
4. Privacy page line about SMS verification (`PrivacyContent.tsx`); CSP allows `api.habikta-burger.com`.

5. (25.11) Z-Credit refused payment pages when the name had a geresh/quote ("Input Error - Parameter 'AdditionalText'"). Fix: `src/lib/zcreditText.ts` strips quotes only from what is sent to Z-Credit (CheckoutForm, Pay.tsx, group "pay for").
6. (25.11) Name on the dish (take-away): 1st/2nd burger - small optional button "+ רוצה להוסיף שם על המנה?" in the burger sheet footer; from the 3rd burger the old "של מי המנה? :)" popup; after a skip with no names it returns to the button (`src/lib/dishOwners.ts`, `ItemCustomizer.tsx`).
7. (25.11) Meal upgrade window: "שדרגו לי! 🍟🥤 (צ׳יפס + שתייה)", "להוסיף רק צ׳יפס" / "להוסיף רק שתייה" (open the extras list with +/-), "לא תודה" adds the burger directly.
8. (25.11) "עדכנו אותי כשנפתח" by SMS: migration `20261125100000_reopen_sms.sql` (applied), table `reopen_sms`, trigger on `restaurant_status.website_open` false->true sends ONE SMS per request via `/sms/reopen`. Text: "<name>, מעדכנים שפתחנו את הבקתה. עכשיו אפשר להיכנס ולהזמין 🙂 / https://habikta-burger.com / המבורגר הבקתה". Signed-in customers register at once, others sign in with the SMS code (`ReopenNotifyModal.tsx`). Also offered after saving an order for later (Index.tsx saved-order window).
   - (24.12) Owner rules: a request is good for its own day only (Israel date, changes at midnight) - no SMS the next day. Every opening is logged in `reopen_sms_runs`. Kitchen shows "ממתינים ל-SMS: N" next to "זמינות" while the site is closed, and a popup with how many got the SMS when it opens (`useReopenSmsStats`, RPC `reopen_sms_staff_stats`, counts only). Migration `20261224170000_reopen_sms_same_day_stats.sql`.
9. (25.11) Kitchen: the sound prompt floats at the bottom (it used to make the screen jump on the first tap). Kiosk sauce window is big and centered. Ticket prints the pickled jalapeño sauce as "- בצד".
10. (25.11, branch `release`) Deals (`DealCustomizer`, `FamilyDealCustomizer`) rebuilt from shared parts in `src/components/deals/` to look exactly like the single-burger sheet; out-of-stock toppings hidden; "של מי המנה?" popup per deal burger, button after two skips. Group order merged too (see its handoff). Check whether `release` is in `main` before redoing anything.

Owner decisions (25.11): no number confirmation on the "ready" SMS opt-in and keep the name in it (no OTP needed - transactional message).

## Built, not live (waiting for the owner)
- Group order - merged into branch `release` (see `docs/HANDOFF-group-order.md`); never tested end-to-end with two phones in opening hours.
- Compact home redesign - branch `compact-home` (flag `COMPACT_HOME`), preview https://compact-home.habikta-burger.pages.dev . The owner said not to put it live.


## Older open items
- Diners / Amex note at payment; deal-oranges mapping; kiosk Assigned Access; 2FA.
- Scheduled task: ETA accuracy report on Thursday 26.11 at 12:30.

## Live since 25.12 (branch `a11y-place`, the owner approved)
- The accessibility button no longer floats: it sits in a header spot (`AccessibilitySlot`) on the home/menu bar, dish, sauces, drinks, basket, checkout, deals, kiosk; on pages without a header it takes the top-left corner and hides while scrolling down. Not in the meal-upgrade window (owner). Groups and story pages: moved into their own header.
- Basket rows show the dish as ordered (`CartDishPicture`): the burger layers, side and drink.
- Fries or a drink alone ("להוסיף רק צ׳יפס / שתייה"): the hand sets them beside the burger too, they fall with it into the basket, and the burger's basket picture shows them (`besideBurger.ts`). They stay basket lines of their own; removing the line removes it from the picture. Also: adding them while editing a dish used to be lost, now they are added.
- Beer bottles beside the burger are a little taller than the can (x1.15), Weihenstephan the biggest (x1.45) - `drinkSize` in `besideBurger.ts`. Only beside the burger (dish sheet, drop, basket picture), not in the lists.
- Tempura onion rings have a tray picture now (`meal/side-tempura.webp`, from the owner).
- Sides stand behind the burger, a little bigger (x1.17), and "מיקס חברים" clearly bigger (x1.65); everything moves a little right to make room (`sideSize` in `besideBurger.ts`). Out of stock, tempura is hidden from the meal sides too.
- Deals have pictures (`menu/friends-deal.webp`, `menu/family-deal.webp`), put together from the burger layers, the fries tray and the cans. Carlsberg is shown as "קרלסברג" everywhere, but leaves with the order as "קלסטברג" (`orderedName` in `menu.ts`): the stock function in the database knows only the old spellings.
- Closed window redesigned (`ClosedOrderCard`): the SMS button drops in like a phone message (`NotifyMeButton`, owner chose option 2), and an SMS animation after "עדכנו אותי" (`ReopenSmsScene`). On a preview, `?closed` shows it at any hour and registers nobody.
- After an order (`ReadySmsBanner`): when the tractor has left, a message drops from the top: "נעדכן אותך ב-SMS כשיהיה מוכן. תהיה זמין אה ;)". Only for orders that really get the ready SMS (`readySmsNote.ts`). On a preview: `?received`, then a tap. A short sound comes with both SMS animations (`messageSound.ts`); phones allow it only after a tap on the same page, so after paying on the hosted card page it is usually silent.
- Applied 25.12 with his OK: `docs/sql/reopen_sms_friday.sql` (run directly; do not add a migration file for it) - a request made on Friday gets its SMS at the Saturday night opening.
- (25.12, live, except the clippings that wait for his OK) Basket picture of a deal shows every burger as ordered and up to 3 drinks; a can in the basket shows its own picture (`lineDrinkImage`); "הזמן שוב" brings back toppings, changes, sides and deals (`lib/reorder.ts`; before, it lost them all); press section is a pile of clippings (`PressClippings`).
- (25.12, preview only) Suggested looks: `?look=clean`, `?look=wood`, `?look=field`, `?look=now` (`lib/look.ts`): tidier home, groups link moved to the bottom and the side menu because people press it by mistake. When he picks one, make it permanent and delete `look.ts`.
- Basket animation options he has to pick from (video only): two thin flaps / sliding doors / deep 3D box.
- Demo page with more animations he liked: artifact 3796309c-fba0-4566-9366-e2c04c479087. On the site: burger build, tractor. Not on the site: vegetables flung, wrong code flung, doneness, upgrade, swipe out of the basket, waiting screen, order ready, sleeping cow when closed.
- (25.12, live) A small red chili beside a burger with hot pepper jam, and in the corner of its basket picture (`ChiliMark`, `isHot`).
- (25.12, on the branch, NOT approved for live yet) Meal offer: two hands from the sides of the screen hold the fries and the drink (`OfferHands`); what was not chosen is taken back before the next step.
- (25.12, on the branch, NOT approved for live yet) New game "הפרה המשוגעת" (`public/games-app/cow.js`): just another game, its score has nothing to do with the tractor contest (his decision). It borrows drawings from the tractor game (`art`). The games load only when someone opens /games - keep it so.
- The "פופולארי" tag stays where it is (his decision, 25.12). A farm-management game (grow vegetables, cows, chickens, serve customers) is an idea for later.
- Measuring the new ordering screens (he asked, 25.12; check on 8.1.2027). Clean cut: the last evening before them is 24.12, the first evening with them 26.12. Before, kiosk + website, burgers only, `item_id` with or without `meal-`, gluten free bun not counted as a topping:
  60 days (26.10-24.12), 803 orders, 1195 burgers: 30.6% with a paid topping, 0.393 toppings per burger, 62.4% as a meal (website 31.5% / 0.406 / 58.3%, kiosk 29.9% / 0.383 / 65.8%).
  Last 14 days (11-24.12), 195 orders, 285 burgers: 28.8% / 0.382 / 55.8% (website 30.9% / 0.382 / 46.4%, kiosk 27.4% / 0.383 / 61.7%).
  Fries or a drink bought alone with a burger should be looked at too: the same window offers them.
- Couriers screen, checked 25.12 (nothing changed yet, waiting for his OK): no way for a courier to give back a delivery he took; a search with no courier never ends and the customer is not told; the 300 minimum is only said at the basket, after a courier was already found; the courier's card has no order number and does not say how much to collect; never tested end to end with a courier's phone ("on my way" and "delivered" by the courier were never used).
- (25.12, ready on branch `ready`, his OK by voice, NOT live yet) The name on a dish is a circle in the bottom bar on the phone (his choice), and shows in the basket. Editing a dish that is a meal no longer offers the meal again: a line with what was chosen, "לשנות" / "בלי עסקית", and the button saves.
- (25.12, ready on branch `ready`, his OK by voice, NOT live yet) Couriers: a search ends after 10 minutes, the 300 minimum is said before the search, "לא יכול להגיע" gives a delivery back, the card has the order number and what to collect. Database part: `docs/sql/courier_ready.sql`, NOT applied yet. Still to do: one test order with a real courier's phone; the approved courier has no signed agreement. Deliveries stay off until the owner turns them on.
- (25.12) After an update to main the live home page broke for about 10 minutes (16:10-16:23) and was rolled back. Cause: a script asked for while the new version was still spreading came back as the home page and was kept for a year. Fix on branch `ready`: `functions/[[path]].js` answers a missing /assets file with a 404 nobody keeps; pictures moved to /img.
