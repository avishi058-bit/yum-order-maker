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
- (25.12, approved by him by voice) Basket picture of a deal shows every burger as ordered and up to 3 drinks; a can in the basket shows its own picture (`lineDrinkImage`); "הזמן שוב" brings back toppings, changes, sides and deals (`lib/reorder.ts`); a small red chili beside a burger with hot pepper jam and on its basket picture (`ChiliMark`). Clippings, looks and the meal-offer hands wait on branch `a11y-place`.
- (25.12, ready on branch `ready`, his OK by voice, live since 25.12 evening) The name on a dish is a circle in the bottom bar on the phone (his choice), and shows in the basket. Editing a dish that is a meal no longer offers the meal again: a line with what was chosen, "לשנות" / "בלי עסקית", and the button saves.
- (25.12, ready on branch `ready`, his OK by voice, live since 25.12 evening) Couriers: a search ends after 10 minutes, the 300 minimum is said before the search, "לא יכול להגיע" gives a delivery back, the card has the order number and what to collect. Database part: `docs/sql/courier_ready.sql`, applied 25.12. Still to do: one test order with a real courier's phone; the approved courier has no signed agreement. Deliveries stay off until the owner turns them on.
- (25.12) After an update to main the live home page broke for about 10 minutes (16:10-16:23) and was rolled back. Cause: a script asked for while the new version was still spreading came back as the home page and was kept for a year. Fix on branch `ready`: `functions/[[path]].js` answers a missing /assets file with a 404 nobody keeps; pictures moved to /img.
- (25.12, on `ready`, his OK in chat, live since 25.12 evening) New game "הפרה המשוגעת" (`public/games-app/cow.js`), not part of the tractor contest. The games load only when /games is opened.
- (25.12 evening, his OK in chat) Press articles as newspaper clippings (`PressClippings.tsx`) went live with the couriers, meal editing, name circle and cow game. The version before it is kept on branch `backup-live-2512`: to go back, revert the commits on `main` after it, never force-push.
- (25.12 evening, live, his OK in chat) Walnut-and-honey look made permanent for the customers' site only (`lib/look.ts`; kitchen, kiosk, courier, staff unchanged); finish buttons in honey with a darker frame (`.finish-order`); the finish button dances after 15 seconds with food in the basket and nothing new (`useStuckNudge`); the burger builds itself in both deals too (`DealBurgerHero`). The basket says what is different in each burger of a deal. The two hands in the meal offer (`OfferHands`) went live too. The version before this one is on branch `backup-live-2512-b`.
- (25.12 evening, live 25.12 evening, his OK in chat) The basket button opens into a deep 3D box for the burger (his choice, option 3, no sound): `lib/basketBox.ts`, used by `dropBurger`. Site only, the kiosk keeps the old drop.
- (25.12 evening, live 25.12 evening, his OK in chat) Everything falls into the box on the site: fries, drinks, beers, arayes, deals (`dropItem`, `dropDeal`); a picture with a background falls as a tile (arayes, malti, fuze tea). Meal offer: button says only "שדרגו לי!", "+ צ׳יפס + שתייה" is bold. Changing any burger never opens the meal offer; a line on top has "לשדרג". "Only a drink" uses the meal's grid of tiles (no beers, as before). A burger made a meal is called "ארוחת ..." in the basket and the checkout (`dishName`), not in the kitchen. When closed, the first button says "לצפייה בתפריט".
- (same branch) In the basket, fries, waffle fries, rings and the mix show the cut-out picture from the animations, not the photo. Waiting for his pick: gentler ways into the basket than the box (video habikta-quiet-options, 3 options).
- (same branch) "שדרגו לי!": the offer hands carry the fries and the drink beside the burger and leave (`lib/handOver.ts`, phones only). From then on the dish is called "ארוחת ..." in its title too. The summary before paying shows the pictures of the dishes (`LinePicture`), and the basket recommendations the cut-out ones.
- (same branch) On the site, take-away: a name can be added, changed or removed from the basket line (`DishNameTag`). Not for deals yet.
- (25.12 evening) Everything from `basket3d` is live, his OK in chat. The version before it is on branch `backup-live-2512-c`: to go back, revert the commits on `main` after it, never force-push.
- (25.12 20:05) He asked to take the last upload back: `main` has the code of `backup-live-2512-c` (1391a72, the honey version) again. Everything on `basket3d` is NOT live, whatever the lines above say. Put nothing of it back without asking about each thing.
- (25.12 20:10, branch `one-fries`, live 25.12 evening, his OK in chat) "להוסיף רק צ׳יפס" on the site: one side is picked, no plus and minus. Built on `main` alone, without `basket3d`.
- (branch `one-fries`, live 25.12 evening, his OK in chat) Basket recommendations: the full list again (fries and drinks also for whoever took a meal; `cartSuggestions` removed), with "התמונות אנימציה שלנו" - his name for the cut-out pictures of the sides and drinks. Arayes has none.
- (branch `one-fries`, live 25.12 evening, his OK in chat) Basket on the site: fries added alone show only on their own line; a drink added alone shares the burger's line ("קלאסי + פאנטה", one price, `drinksWith`, display only). Fries, waffle fries, rings and the mix show our animation pictures. A real meal still shows all three. The kiosk is unchanged.
- (branch `one-fries`, live 25.12 evening, his OK in chat) A name can be put on a dish from the basket (`DishNameTag`, under the price), and every "add a name" button opens the keyboard at once (focus inside the tap; iPhone blocks a delayed one).
- (25.12 21:55) `one-fries` is live, his OK in chat to a list of six things. The version before it is on branch `backup-live-2512-d`: to go back, revert the commits on `main` after it, never force-push. `basket3d` is still NOT live.
- (25.12 22:06) Live, his OK in chat (version before it: branch `backup-live-2512-e`): an upgraded burger is "ארוחת X" in the basket and the checkout summary (`dishName`, site only); the meal offer button says only "שדרגו לי!" and the line "המבורגר + צ׳יפס + שתייה" is bold (site only).
- (25.12 22:15) On `one-fries`, NOT live: the finish button does not dance any more (he finds it annoying).
- (25.12 22:45) On `one-fries`, NOT live: fried sides, drinks and beers fall into the basket like the burger (`dropItem`, site only). Not arayes and not the deals.
- (25.12 22:45) On `one-fries`, NOT live: the owner's new veggie patty picture (`src/assets/burger/veggie.webp`, same size as before; also on the kiosk and for an extra vegan patty).
- (25.12 23:58) On `one-fries`, NOT live: a fried side opens in its own place in the menu (`OpenSide`, site only, his choice "2"): picture, quantity, "הוספה להזמנה" / "לא תודה". Nothing goes in before the button. Not arayes, not drinks; the kiosk is unchanged. Next: a hand with a salt shaker over it on the way to the basket (waits for his picture).
- (26.12 00:05) On `one-fries`, NOT live: the SMS code field (`CodeFloor`, all three places: header sign-in, checkout, group) after a reel he sent: the digits stand on the floor of the field and it bends; a wrong code snaps it and they slide off, the right one turns it straight and green (650 ms before the next screen). `CodeBoxes` is gone.
- (26.12 00:15) On `one-fries`, NOT live: the SMS code field rebuilt exactly after the reel he sent (`CodeFloor` on one canvas + `codeSound`, made with WebAudio): digits turn into balls, the floor bends; a wrong code breaks it and the balls roll off; the right one turns it green and the balls run into a check mark. An eye shows the digits. The sign-in sheet is walnut+honey (`SignInSheet dark`); contest and games sheets are unchanged. Supersedes the note above.
- (26.12 00:20) On `one-fries`, NOT live: after "הוספה להזמנה" on a fried side, a hand with a salt shaker (the owner's picture, `salt-hand.webp`, `saltHand.ts`) salts it before it goes into the basket. Site only, only when ordered on its own. The grains are fine and stay on the food (spots read from the picture). In the menu rows the fried sides show our animation pictures too.
- (26.12 00:40) On `one-fries`, NOT live: SMS code autofill. The SMS is bound to habikta-burger.com, so an iPhone offers the code only on the live domain, never on a pages.dev preview. `holdKeyboard` keeps the keyboard open from the tap to the code field (that is where the iPhone shows the code); Android fills it by itself in all three places (WebOTP moved into `CodeFloor`).
- (26.12 01:05) On `one-fries`, NOT live: the site is clean black with white text instead of walnut brown (his choice "2"); honey stays. Colors only, in `.look-wood` and `.sheet-dark` (`index.css`).
