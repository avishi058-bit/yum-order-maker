# Moving the backend off Lovable Cloud - plan (16.12.2026)

Status: PLAN ONLY. Nothing here has been done. Nothing in production changes without the owner's OK (see `CLAUDE.md`).
The repo is public: this file holds names of secrets only, never values, and no customer data.

## בקצרה (לבעלים)

- מה עוד תלוי ב-Lovable: מסד הנתונים כולו (הזמנות, תפריט, מלאי, עובדים, שליחים), 29 פונקציות שרת (17 מהן האתר קורא היום, בהן הזמנה, תשלום, פינפד וחשבונית), כניסת עובדים ושליחים, והכתובת `*.lovable.cloud` שהאתר מדבר איתה.
- כבר לא תלוי: SMS (ה-worker שלנו), משלוחים (מאז היום), אחסון האתר (Cloudflare).
- כבר יש לך פרויקט Supabase משלך מניסיון קודם (23.10, הענף `migration`, פרויקט `zadnzblfjdcaufkvwptd`). הוא חי, אבל העותק בו מאוקטובר. התוכנית בונה עליו: משלימים את מה שנוסף מאז ומעתיקים את הנתונים מחדש.
- ההצעה: להמשיך עם הפרויקט הזה, ולא דרך Lovable. אותו קוד בדיוק, בלי לכתוב מחדש. הפונקציות עולות לפרויקט החדש כמו שהן. מעבר ל-Cloudflare Workers אפשר אחר כך, בנחת.
- השבתה: כשעה, בשעה שהבקתה סגורה. אפשר לחזור אחורה תוך דקות (מחזירים את הכתובת הישנה).
- עלות: 25 דולר לחודש (Supabase Pro). חינם אפשרי, אבל אז המסד נרדם אחרי שבוע בלי פעילות - לא מתאים לעסק.
- מה רק אתה עושה: בודק באיזו תוכנית הפרויקט (חינם או Pro), מזין את המפתחות (Z-Credit, Turnstile, VAPID ועוד), מעדכן ב-Z-Credit אם צריך, ומאשר כל שלב.
- הסיכון הגדול: העתקת הנתונים. ל-Lovable Cloud אין גישה ישירה למסד, והפונקציות נעולות. לכן שלב 0 הוא ניסיון קטן לפני הכול.

## 0. Earlier attempt (23.10.2026) - the starting point

- Branch `origin/migration` (4 own commits on top of `cea2a995`, 23.10). It is **358 commits behind `main`**: do not merge it or push it to `main`.
- Target project already exists and belongs to the owner: **`zadnzblfjdcaufkvwptd`** (`https://zadnzblfjdcaufkvwptd.supabase.co`). It is alive. Tables like `orders` and `delivery_requests` are there; `caspit_sales` (added after October) is not, so schema and data are an October copy.
- Workflow `.github/workflows/deploy-supabase-functions.yml` (on that branch only): runs `supabase functions deploy --project-ref zadnzblfjdcaufkvwptd --use-api` on pushes to `migration`. Its three runs on 23.10 **succeeded** (GitHub Actions logs: "Deployed Functions on project zadnzblfjdcaufkvwptd: ..."), so the GitHub secret `SUPABASE_ACCESS_TOKEN` is set and works. The functions there are the October versions.
- Useful commits to carry over (cherry-pick onto a fresh branch from `main`, not the whole branch):
  - `6a171590` the deploy workflow;
  - `c64c9072` `_shared/vapid.ts`: push functions read VAPID keys from `internal_config` when the env secrets are not set, so the VAPID values come over with the data and the owner does not have to re-type them;
  - `dc6d0a3b` the Lovable-hosted images copied into `public/media/` (solves 1.7 `/__l5e`);
  - `d17435b6` `.env` pointing at the new project - apply only at cut-over, and re-check the `cors.ts` origins it added (`habikta.pages.dev`).
- What is missing in the new project: the 63 migrations added to `main` since that copy (151 -> 214 files; first check which ones it really has, see step 0), every function change since 23.10, the secrets that were never set there, and two months of data.

## 1. Inventory: what still depends on Lovable

### 1.1 Database (Supabase project `kdkcygokopwvutwvrgnp`, run by Lovable Cloud)

From the 214 files in `supabase/migrations/` (the live DB may have more; see the SQL in section 2):

| What | Count / names |
|---|---|
| Tables (public) | ~89 |
| SQL functions / RPCs | ~197 (incl. `otp_request`, `otp_verify`, `edit_order_apply`, `delivery_request_create`, `staff_*`, `get_webhook_secret`) |
| Triggers | ~50 (orders -> kitchen push, ready SMS, reopen SMS, group stuck, recruitment, ...) |
| Extensions | `pg_cron`, `pg_net` (both in schema `extensions`) |
| Cron jobs | `notify_orders_almost_ready_every_minute`, `reping-kitchen-pending-orders`, `group-stuck-tick`, `staff-notify-tick`, `staff-tasks-tick`, daily sales summary |
| pg_net targets | edge functions `notify-kitchen-new-order`, `send-order-ready-push`, `notify-couriers-new-delivery`, `daily-sales-summary` (header `x-internal-secret` = `internal_config.webhook_secret`), and the staff worker (`internal_config.staff_worker_url`, workers.dev) |
| Hard-coded project URL | `https://kdkcygokopwvutwvrgnp.supabase.co/functions/v1/...` appears in 16 migrations, so inside function bodies and cron commands. Every live copy must be rewritten to the new URL. |
| Realtime publication | `orders`, `order_items`, `delivery_requests`, `courier_locations`, `restaurant_status`, `site_settings`, `menu_availability`, `custom_toppings`, `inventory_items`, `inventory_movements` |
| Config kept in DB | `internal_config` (keys incl. `webhook_secret`, `staff_worker_url`, `sms_ready_mode`, VAPID private key for the worker), `business_private_settings` (signature), `test_customers`. These travel with the data copy. |

### 1.2 Edge functions (`supabase/functions/`, 29 + `_shared`)

Edge functions are locked today (cannot be redeployed). The deployed versions may differ from the repo; the repo is the only copy we have.

| Function | Who calls it today | Secrets it reads (besides `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`) | Notes |
|---|---|---|---|
| `create-order` | site checkout, kiosk | `SUPABASE_ANON_KEY`, `TURNSTILE_SECRET_KEY`, `WEBSITE_REQUIRE_TURNSTILE` | core |
| `create-payment` | checkout, `/pay/:id`, group pay, event deposit (fetch to `VITE_SUPABASE_URL/functions/v1/create-payment`) | `ZCREDIT_KEY`, `ZCREDIT_CALLBACK_SECRET`, `PUBLIC_APP_URL`, `ALLOWED_ORIGINS` | builds the Z-Credit callback URL from `SUPABASE_URL` |
| `payment-callback` | **Z-Credit servers** | `ZCREDIT_CALLBACK_SECRET` | external caller, see risks |
| `get-payment-status` | order confirmation, pay page | - | `verify_jwt = false` |
| `pinpad-charge` | POS / kitchen | `ZCREDIT_PINPAD_ID`, `ZCREDIT_TERMINAL_NUMBER`, `ZCREDIT_TERMINAL_PASSWORD`, `ZCREDIT_WS_PASSWORD` | `verify_jwt = false` |
| `issue-invoice` | kitchen (bon receipt) | `SUPABASE_ANON_KEY` (+ Z-Credit via `_shared`) | |
| `edit-order` | kitchen / admin | `SUPABASE_ANON_KEY` | |
| `get-order-by-token` | order tracking | - | |
| `cancel-delivery-request`, `confirm-delivery-received` | delivery flow | - | |
| `inventory-action` | inventory pages (10 calls) | - | |
| `manage-saved-cart` | site | - | |
| `geo-check` | `GeoGate` | - | calls ipwho.is |
| `submit-event-booking`, `submit-job-application` | events / jobs pages | - | |
| `unsubscribe-marketing` | `/unsubscribe` | - | |
| `scan-invoice` | inventory / produce scanners | `LOVABLE_API_KEY`, `SUPABASE_ANON_KEY` | uses **Lovable AI gateway** (`ai.gateway.lovable.dev`) - likely broken now. The worker already has `/receipt` (Workers AI). |
| `notify-reopen` | `useRestaurantStatus` | `LOVABLE_API_KEY`, `TWILIO_*`, `VAPID_*` | uses **Lovable Twilio connector**. Replaced by the DB reopen SMS; dead code (already on the "remove" list). |
| `notify-kitchen-new-order`, `send-order-ready-push`, `notify-couriers-new-delivery`, `daily-sales-summary` | the DB (pg_net) | `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT` | |
| `notify-courier-called`, `send-invoice-email` | nobody found in repo | `VAPID_*` / Z-Credit | check live logs before dropping |
| `calculate-delivery-price`, `create-delivery-request` | nobody since 16.12 | `LOVABLE_API_KEY`, `GOOGLE_MAPS_API_KEY` | **Lovable Google Maps connector**; replaced by `delivery_request_create`. Do not move. |
| `send-whatsapp-otp` | nobody (OTP is in the DB now) | `LOVABLE_API_KEY`, `TWILIO_*`, `TURNSTILE_SECRET_KEY` | Lovable connector. Do not move. |
| `customer-auth`, `get-customer-orders` | nobody (disabled stubs) | - | Do not move. |

So **20 functions move, 9 are dropped**.

### 1.3 Lovable connector gateway (`connector-gateway.lovable.dev`, `ai.gateway.lovable.dev`)

Only in: `calculate-delivery-price`, `create-delivery-request` (Google Maps), `send-whatsapp-otp`, `notify-reopen` (Twilio), `scan-invoice` (AI). None of these is needed after the move (see table). `LOVABLE_API_KEY` disappears.

### 1.4 Secrets (names only)

Edge function secrets to set in the new project: `ZCREDIT_KEY`, `ZCREDIT_CALLBACK_SECRET`, `ZCREDIT_TERMINAL_NUMBER`, `ZCREDIT_TERMINAL_PASSWORD`, `ZCREDIT_WS_PASSWORD`, `ZCREDIT_PINPAD_ID`, `TURNSTILE_SECRET_KEY`, `WEBSITE_REQUIRE_TURNSTILE`, `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `VAPID_SUBJECT`, `PUBLIC_APP_URL` (set it to `https://habikta-burger.com`), `ALLOWED_ORIGINS` (optional).
Set automatically by Supabase: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.
Not needed any more: `LOVABLE_API_KEY`, `GOOGLE_MAPS_API_KEY`, `TWILIO_API_KEY`, `TWILIO_WHATSAPP_FROM`.

The VAPID keys must stay the SAME values, or every saved push subscription (kitchen, couriers, staff) stops working. The owner reads them from Lovable's secrets screen (if it shows values) or from his own records. If they cannot be recovered: new keys + every device re-subscribes once (also update `VAPID_PUBLIC_KEY` in `workers/staff/wrangler.toml` and the site).

### 1.5 Auth users and storage

- Auth: email + password only (`useAuth.ts` for admin/kitchen with roles in `user_roles` / `app_role` = admin, kitchen; `Courier.tsx` sign-up + sign-in for couriers). No OAuth, no phone auth. Customers do not have auth users (device storage + `verified_phones`).
- Storage: no buckets used by the code (`storage.from(...)` appears nowhere). Images uploaded in Lovable are served from `habikta-burger.lovable.app/__l5e/...` through `functions/__l5e/[[path]].js` (14 `*.asset.json` files) - a separate Lovable dependency (see 1.7).

### 1.6 The `*.lovable.cloud` proxy

`.env` (committed, built by Cloudflare Pages): `VITE_SUPABASE_URL = https://c--72aeb715-...-prod.lovable.cloud`, `VITE_SUPABASE_PROJECT_ID = kdkcygokopwvutwvrgnp`, `VITE_SUPABASE_PUBLISHABLE_KEY` (anon). The browser reaches REST, RPC, auth, realtime and functions only through that Lovable proxy. The staff worker and the DB's pg_net already use `kdkcygokopwvutwvrgnp.supabase.co` directly. CSP in `index.html` allows `*.supabase.co` and `*.lovable.cloud`.

### 1.7 Other Lovable leftovers (not backend, but same goal)

- `habikta-burger.lovable.app`: Z-Credit still returns customers there when `PUBLIC_APP_URL` is unset (`index.html` redirects them to habikta-burger.com). Also in `FrameGuard.tsx`, worker `ALLOWED_ORIGINS`, `_shared/cors.ts`.
- `/__l5e/*` images are fetched from the lovable.app copy (cached by Cloudflare). Copy the 14 files into `public/` before the Lovable project is ever unpublished.
- Lovable's GitHub bot (`gpt-engineer-app[bot]`, 43 of the last 200 commits) can still write to `main`, including `.env` and `src/integrations/supabase/*`. After the move, disconnect the GitHub integration in Lovable (do not delete the project).

## 2. Step 0 - read-only checks (Lovable SQL editor, no changes)

Run these first; their answers decide the data-copy route. All are `SELECT` only.

```sql
-- sizes
SELECT relname, n_live_tup, pg_size_pretty(pg_total_relation_size(relid))
FROM pg_stat_user_tables WHERE schemaname='public' ORDER BY pg_total_relation_size(relid) DESC;
SELECT pg_size_pretty(pg_database_size(current_database()));
-- auth users (count only) and whether the hash column is readable
SELECT count(*), count(encrypted_password) FROM auth.users;
-- cron jobs and their commands (look for supabase.co URLs)
SELECT jobid, jobname, schedule, left(command,200) FROM cron.job;
-- functions that hard-code the project URL
SELECT p.proname FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
WHERE n.nspname='public' AND p.prosrc LIKE '%kdkcygokopwvutwvrgnp%';
-- realtime tables, storage buckets, extensions, config KEYS (not values)
SELECT tablename FROM pg_publication_tables WHERE pubname='supabase_realtime';
SELECT id, public FROM storage.buckets;
SELECT extname, extversion FROM pg_extension;
SELECT key FROM public.internal_config ORDER BY key;
-- fingerprint of the live schema, to compare with the new project later
SELECT md5(string_agg(p.proname||':'||md5(pg_get_functiondef(p.oid)), ',' ORDER BY p.proname))
FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.prokind='f';
```

In the NEW project (`zadnzblfjdcaufkvwptd`, its own SQL editor, read-only):

```sql
-- which migrations it thinks it has (exists if they were applied with the CLI)
SELECT version FROM supabase_migrations.schema_migrations ORDER BY version DESC LIMIT 10;
-- what is there now
SELECT relname, n_live_tup FROM pg_stat_user_tables WHERE schemaname='public' ORDER BY relname;
SELECT count(*) FROM auth.users;
SELECT jobname, schedule FROM cron.job;   -- must be empty or harmless before cut-over
SELECT key FROM public.internal_config ORDER BY key;
```
Also note its plan (Free pauses after a week idle) and region in the dashboard, and the list of secrets under Edge Functions -> Secrets (names only).

Also ask Lovable (support / Cloud settings) whether they give a `pg_dump` or a direct connection string for a Cloud project, and look at Lovable's database backup / export screen. If they do, the copy is a standard `pg_dump` / `pg_restore` and section 4.2 gets much simpler.

## 3. Target

**Recommended: the owner's own Supabase project - the existing `zadnzblfjdcaufkvwptd` from October (section 0), on the Pro plan.** Check its region and Postgres version in step 0; a fresh project is the fallback.

- Same engine, same RLS, same RPCs, same realtime, same auth, same `supabase-js` client: no code rewrite. The site only needs new `VITE_SUPABASE_*` values.
- Edge functions go to the new project's own Edge Functions with `supabase functions deploy` (same Deno code). This removes the lock: we can deploy fixes again (invoice number, pinpad auth, server OTP check).
- Optional later (phase 2, after a calm month): move single functions to Cloudflare Workers next to `workers/staff` (the Z-Credit ones are the best candidates, so the payment callback URL is on our own domain). Not part of the cut-over: porting 20 Deno functions at the same time as moving the database doubles the risk.
- Optional: put the Supabase URL behind our own domain (e.g. `db.habikta-burger.com`, a Cloudflare Worker proxy incl. websockets, or Supabase's custom-domain add-on) so a future move never changes the URL in the site, Z-Credit or the worker again.

Alternative considered: Postgres elsewhere (Neon, own server) + rewrite auth / realtime / PostgREST. Rejected: weeks of work and every page would change.

## 4. Steps

### 4.1 Preparation (no downtime, live site untouched)

1. Use the existing project `zadnzblfjdcaufkvwptd`. Owner upgrades it to Pro if it is on Free (or right before cut-over). Owner keeps the DB password; Claude never types it. If its region is far from Israel or its Postgres version differs a lot from Lovable's, decide with the owner whether to start a fresh project instead (same steps, empty start).
2. Catch the schema up: new branch `move-db` from `main`, cherry-pick the 4 commits in section 0 (without the `.env` change). Apply the migrations the project does not have yet, in file order (`supabase db push` uses `schema_migrations`; if that table is missing or wrong, mark the October ones as applied with `supabase migration repair` and push the rest). Fix any migration that fails. Then compare with the live fingerprint from step 0 and with `pg_get_functiondef` per function; recreate anything that exists live but not in the repo. Simpler alternative if many migrations clash with the October state: reset the new project and push all 214 from scratch - the data is re-copied anyway.
3. Rewrite the hard-coded `kdkcygokopwvutwvrgnp.supabase.co` in the new project's functions / cron commands (one new migration, `<NEW_REF>`), so pg_net calls go to the new functions.
4. Deploy the 20 functions (section 1.2) with the existing workflow (change its trigger to the `move-db` branch; it uses `SUPABASE_ACCESS_TOKEN`, already in GitHub), and delete from the new project the 9 dead ones the October run deployed. Keep keeping `verify_jwt = false` for `pinpad-charge`, `get-payment-status`, `submit-job-application` (and `payment-callback`, which Z-Credit calls without a JWT - check its current setting).
5. Owner sets the secrets (1.4) in the new project's dashboard (Edge Functions -> Secrets).
6. On a separate test branch (not `move-db`, so `.env` is not carried to `main` by accident), `.env` pointing at the new project -> preview `move-db.habikta-burger.pages.dev` talks to the new project (October data - do not send SMS to real customers from it; set `sms_ready_mode` off there and use test phones). Test: menu loads, OTP SMS, order cash, Z-Credit test payment (callback reaches the new project), pinpad (no real charge), kitchen realtime, courier sign-in, staff page, push. Note: the Google Maps key allows only habikta-burger.com, so delivery cannot be tested on the preview.
7. Rehearsal: run the full data copy (4.2) into the new project once, measure the time, check counts, then wipe it.

### 4.2 Data copy route (decided by step 0)

The October data in the new project is stale and is NOT topped up: at cut-over every public table and the auth users are emptied (`TRUNCATE ... CASCADE`, after a backup of the new project) and copied again in full from the live DB. An incremental top-up is not worth the risk of half-old rows.

In order of preference:
- **A. Lovable gives a dump / connection string**: `pg_dump --data-only` of `public` + `auth.users` / `auth.identities`, `pg_restore` into the new project.
- **B. Lovable's own export / backup**: use it if it includes all tables and `auth.users` with password hashes (reports differ; test with one user).
- **C. Push from the old DB with pg_net (works today, no Lovable help)**: a temporary SQL function in the old DB sends each table in batches of ~500 rows as JSON to the new project's REST API (`/rest/v1/<table>`, header `Prefer: resolution=merge-duplicates`) with the new project's service key. Auth users go to a temporary `public._import_auth_users` / `_import_auth_identities` table in the new project and are moved into `auth.*` by SQL there, so bcrypt hashes stay and passwords keep working. Afterwards: drop the temp function, rotate the new service key. Order matters (parents before children; disable triggers on the target during import: `SET session_replication_role = replica` in the import function on the new side, so no SMS/push fires).
- **D. Last resort**: CSV export per table from Lovable's table view; staff and couriers set new passwords (few users).
- Not possible: community exporters that install a helper edge function (edge functions are locked).

After the copy: `setval` every sequence to max(id) (order numbers, `bon_queue_number` logic), compare row counts per table, compare a few totals (sum of `orders.total` per day).

### 4.3 Cut-over day (planned downtime about 60 minutes, when closed; not Thursday-Saturday evenings)

1. Day before: owner OK on the exact time. Make sure no credit payment is pending (`status = 'pending_payment'` from today), no open group order, `delivery_enabled` off.
2. T-0: `website_open = false` (closed message), kiosk off. Old DB is now read-only in practice.
3. Final data copy (route from 4.2), then counts check.
4. New project: confirm `internal_config.staff_worker_url`, `webhook_secret`, cron jobs active, realtime publication tables.
5. Staff worker: change `SUPABASE_URL` and `SUPABASE_ANON_KEY` in `workers/staff/wrangler.toml` (public anon key, may be committed like today) -> push to `main` (owner OK).
6. Site: `.env` with new `VITE_SUPABASE_URL` (`https://<NEW_REF>.supabase.co`), `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PROJECT_ID` -> push to `main` (owner OK). CSP already allows `*.supabase.co`. Wait for the Pages build, then hard-reload kitchen, kiosk, POS tablets.
7. Old DB: unschedule its cron jobs (`cron.unschedule`) so it stops sending reminders and SMS twice. Keep its data.
8. Everyone signs in again (sessions belong to the old project): owner, kitchen stations, couriers. Station setup links / tokens that live in the DB come over with the data.
9. Smoke test live: menu, OTP, one real small credit order by the owner (callback, kitchen ticket, invoice), cash order, pinpad, ready SMS, push to kitchen, courier app, staff page, back office stats.
10. Open the site. Watch logs of the new functions for the first evening.

### 4.4 Rollback (minutes)

Until the first real order lands in the new DB: revert the `.env` and `wrangler.toml` commits (push), re-enable old cron jobs, open the site. Nothing is lost.
After real orders: same revert, plus copy the new orders back to the old DB (same pg_net route, reversed) or enter them by hand; that is why the first evening is watched closely and the window is short. Keep the Lovable project and its data untouched for at least a month (do not delete, per the owner's rule).

### 4.5 After the move

- Disconnect Lovable's GitHub integration; remove `*.lovable.cloud` and `*.lovable.app` from CSP, CORS, FrameGuard, worker origins.
- Copy the 14 `/__l5e` images into `public/` and drop the proxy.
- Delete the 9 dead functions from the repo; delete `scan-invoice` after moving its callers to the worker's `/receipt`.
- Do the fixes that were blocked by the lock (invoice number from `CallBackJSON`, pinpad auth, server OTP check in `create-order`).
- Turn on Supabase daily backups (Pro has 7 days) and add an own weekly `pg_dump` (GitHub Action to a private place, never this public repo).

## 5. What only the owner can do

- Confirm the project `zadnzblfjdcaufkvwptd` is his and upgrade it to Pro (card).
- Keep the DB password, service key and every secret in 1.4; type them into the dashboard himself.
- Find the Z-Credit values and set them in the new project (VAPID can come from `internal_config` thanks to `_shared/vapid.ts`) (Z-Credit portal / own records). Check with Z-Credit whether the callback address must be registered on their side or is taken from each request (the code sends it per request).
- Approve each push to `main`, each SQL run, and the cut-over time.
- Disconnect Lovable's GitHub integration afterwards.

## 6. Cost (rough, check supabase.com/pricing)

- Supabase Pro for the existing project: about $25 a month per organization (includes a Micro compute, 8 GB DB, 250 GB egress; no pausing). The Free plan pauses after a week without activity and has no backups: not suitable.
- Cloudflare (Pages, worker): unchanged, free today.
- Lovable: no credits needed for the backend after the move. Keep the free project for history and rollback.
- Work: preparation 1-2 sessions, rehearsal 1 session, cut-over evening ~1-2 hours with the owner.

## 7. Risks

| Risk | Why | Mitigation |
|---|---|---|
| Data copy route | No direct DB access, functions locked | Step 0 first; rehearsal before cut-over; route C works without Lovable |
| Z-Credit callbacks | The callback URL is built per payment from `SUPABASE_URL`, so a payment started before the switch calls back the OLD project | Switch only with no pending credit orders; `get-payment-status` re-checks with Z-Credit on the confirmation page; compare Z-Credit's report with orders the next morning |
| Z-Credit return address | `PUBLIC_APP_URL` unset -> customers land on lovable.app | Set `PUBLIC_APP_URL=https://habikta-burger.com` in the new project |
| SMS | Sent by our worker, triggered by DB triggers / cron. Both DBs running cron = double SMS; import with triggers on = SMS to old customers | Unschedule old cron at T-0; import with `session_replication_role = replica` |
| Push notifications | VAPID keys must match saved subscriptions | Keep the same keys; else re-subscribe devices |
| Realtime (kitchen, courier, availability) | New publication + new websocket URL | Check publication list vs step 0; kitchen screens hard-reload after the switch |
| Sign-ins | Old sessions invalid; password hashes may not export | Re-login planned; fallback = new passwords for a handful of staff/couriers |
| Stale October copy | Old rows, old functions, maybe old cron jobs in `zadnzblfjdcaufkvwptd` | Full wipe + re-copy at cut-over; redeploy all functions; check `cron.job` there in step 0 |
| Schema drift | Live DB may differ from the migrations (Lovable SQL editor edits) | Fingerprint compare in 4.1 step 2 |
| Lovable bot | Could push an old `.env` to `main` | Disconnect the integration right after cut-over; check `.env` after every pull |
| Hard-coded URLs | 16 migrations embed the old project URL | Rewrite migration in 4.1 step 3; the step 0 query lists the live ones |

## Sources checked (16.12.2026)

- Supabase KB: no automated transfer out of Lovable Cloud - https://supabase.com/kb/troubleshooting/cant-access-supabase-project-lovable-cloud
- Lovable docs, Cloud and database backups - https://docs.lovable.dev/integrations/cloud , https://docs.lovable.dev/features/database-backups.md
- Keeping password hashes when moving `auth.users` - https://dev.to/andrewk17/lovable-cloud-to-your-own-supabase-without-the-password-resets-20c6
- Supabase pricing - https://supabase.com/pricing
