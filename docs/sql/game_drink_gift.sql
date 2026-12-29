-- NOT run yet. Needs the owner's OK. Safe to run again. Run it whole, in one transaction, BEFORE the site goes up.
-- Kept here as a record only: do not move it into a migrations folder.
--
-- "שתייה חינם" from the kitchen game ("סרוויס בבקתה"): one can with a burger, for whoever passed the fourth shift.
-- The same mechanism as the tractor's topping (docs/sql/game_friends_gift.sql): the same table, codes, hold and done.
-- As there, the gift is a note for the kitchen, so the price of the order never changes and create-order stays as it is.
--
-- What changes for the tractor's gift: nothing it does. game_gift counts only its own gifts in the daily 20
-- (one added condition), and game_gift_hold answers 'drink' instead of 'ok' for a drink code only.
-- Before running, see that those two are still as in game_friends_gift.sql:
--   select proname, prosrc from pg_proc where proname in ('game_gift', 'game_gift_hold') and pronamespace = 'public'::regnamespace;

begin;

alter table public.game_gifts add column if not exists kind text not null default 'topping';
-- a drink has no contest and no player behind it, only the phone and the play (run_id is then the id in game_plays)
alter table public.game_gifts alter column contest_id drop not null, alter column entry_id drop not null;
alter table public.game_gifts drop constraint if exists game_gifts_kind;
alter table public.game_gifts add constraint game_gifts_kind
  check (kind = 'drink' or (kind = 'topping' and contest_id is not null and entry_id is not null));
create unique index if not exists game_gifts_drink_device on public.game_gifts (device) where kind = 'drink';
create unique index if not exists game_gifts_drink_play on public.game_gifts (run_id) where kind = 'drink';

-- The tractor's gift, as it is today; only the daily count looks at its own kind.
create or replace function public.game_gift(p_run uuid, p_device text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; v public.game_gifts; e uuid;
begin
  select * into r from public.game_runs where id = p_run;
  if coalesce(length(p_device), 0) not between 8 and 64 or r.entry_id is null or r.score is null or r.score < 400 or r.play is null or public.game_bot(r.play)
     or r.finished_at < now() - interval '1 hour' then return null; end if;
  e := public.game_entry_of(r.entry_id);
  select * into v from public.game_gifts where run_id = r.id;
  if v.id is not null then return jsonb_build_object('code', v.code, 'until', v.expires_at); end if;
  if exists (select 1 from public.game_gifts where contest_id = r.contest_id and (entry_id = e or device = p_device)) then return null; end if;
  perform pg_advisory_xact_lock(hashtext('game_gift'));
  if (select count(*) from public.game_gifts where kind = 'topping' and (created_at at time zone 'Asia/Jerusalem')::date = (now() at time zone 'Asia/Jerusalem')::date) >= 20 then
    return jsonb_build_object('full', true);
  end if;
  for i in 1..5 loop
    begin
      insert into public.game_gifts (contest_id, entry_id, run_id, device, expires_at, code)
        values (r.contest_id, e, r.id, p_device,
          (select ((ends_at at time zone 'Asia/Jerusalem')::date + 1)::timestamp at time zone 'Asia/Jerusalem' from public.game_contests where id = r.contest_id),
          lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 100000000)::text, 8, '0'));
      exit;
    exception when unique_violation then null;
    end;
  end loop;
  select * into v from public.game_gifts where run_id = r.id;
  if v.id is null then return null; end if;
  return jsonb_build_object('code', v.code, 'until', v.expires_at);
end $f$;

-- As it is today; a drink code answers 'drink', so the checkout offers cans and not toppings.
create or replace function public.game_gift_hold(p_code text, p_topping text, p_by text)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare v public.game_gifts;
begin
  select * into v from public.game_gifts where code = regexp_replace(coalesce(p_code, ''), '\D', '', 'g') for update;
  if v.id is null or coalesce(p_by, '') = '' then return 'unknown'; end if;
  if v.expires_at < now() then return 'expired'; end if;
  if v.order_id is not null and exists (select 1 from public.orders o where o.id = v.order_id
       and o.status::text not in ('cancelled', 'pending_payment', 'payment_failed', 'declined')) then return 'used'; end if;
  if v.held_by is distinct from p_by and v.held_at > now() - interval '3 minutes' then return 'used'; end if;
  update public.game_gifts set held_by = p_by, held_at = now(), topping = left(p_topping, 60), order_id = null, used_at = null where id = v.id;
  return case when v.kind = 'drink' then 'drink' else 'ok' end;
end $f$;

-- Is this gift in an order that counts?
create or replace function public.game_drink_spent(p_order uuid)
returns boolean language sql stable security definer set search_path to '' as $f$
  select exists (select 1 from public.orders o where o.id = p_order
    and o.status::text not in ('cancelled', 'pending_payment', 'payment_failed', 'declined'));
$f$;

-- Did this phone number already get a free can? Read from the orders themselves: no number is kept with the games.
create or replace function public.game_drink_phone_used(p_phone text, p_but uuid)
returns boolean language sql stable security definer set search_path to '' as $f$
  select length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 9 and exists (
    select 1 from public.game_gifts g join public.orders o on o.id = g.order_id
     where g.kind = 'drink' and g.id <> p_but
       and o.status::text not in ('cancelled', 'pending_payment', 'payment_failed', 'declined')
       and right(regexp_replace(o.customer_phone, '\D', '', 'g'), 9) = right(regexp_replace(p_phone, '\D', '', 'g'), 9));
$f$;

-- The code. One for a phone, 20 a day (Israel days), good for 14 days after today.
-- p_play: a game of the kitchen that was finished, from game_plays; without it only the code this phone already has.
-- The stars are kept only on the phone, so what is checked is that a kitchen game really ran for a while. A phone can clear
-- its id: the 20 a day is what bounds the cost.
create or replace function public.game_drink_gift(p_play uuid, p_device text)
returns jsonb language plpgsql security definer set search_path to '' as $f$
declare p public.game_plays; v public.game_gifts; h jsonb; v_ip text;
begin
  if coalesce(length(p_device), 0) not between 8 and 64 then return null; end if;
  select * into v from public.game_gifts where kind = 'drink' and device = p_device;
  if v.id is null and p_play is not null then
    begin   -- the visitor's address as in otp_request; only a hash of it is kept, for a day
      h := nullif(current_setting('request.headers', true), '')::jsonb;
      v_ip := coalesce(nullif(trim(split_part(h->>'sb-forwarded-for', ',', 1)), ''), h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1));
      if v_ip like '2a06:98c0:%' or v_ip like '2606:4700:%' then v_ip := null; end if;
    exception when others then v_ip := null; end;
    if v_ip <> '' then
      if not public.check_rate_limit('drink_gift', md5(v_ip), 30, interval '24 hours') then return null; end if;
      perform public.record_rate_limit_attempt('drink_gift', md5(v_ip));
    end if;
    select * into p from public.game_plays where id = p_play;
    if p.id is null or p.game <> 'bon' or p.ended_at is null or p.ended_at - p.started_at < interval '40 seconds'
       or p.ended_at < now() - interval '14 days' then return null; end if;
    perform pg_advisory_xact_lock(hashtext('game_drink_gift'));
    select * into v from public.game_gifts where kind = 'drink' and (device = p_device or run_id = p.id) limit 1;
    if v.id is not null and v.device <> p_device then return null; end if;      -- this game already gave a code to another phone
    if v.id is null then
      if (select count(*) from public.game_gifts where kind = 'drink'
            and (created_at at time zone 'Asia/Jerusalem')::date = (now() at time zone 'Asia/Jerusalem')::date) >= 20 then
        return jsonb_build_object('full', true);
      end if;
      for i in 1..5 loop
        begin
          insert into public.game_gifts (kind, run_id, device, expires_at, code)
            values ('drink', p.id, p_device,
              ((now() at time zone 'Asia/Jerusalem')::date + 15)::timestamp at time zone 'Asia/Jerusalem',
              lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 100000000)::text, 8, '0'))
            returning * into v;
          exit;
        exception when unique_violation then null;
        end;
      end loop;
    end if;
  end if;
  if v.id is null then return null; end if;
  return jsonb_build_object('code', v.code, 'until', v.expires_at, 'used', public.game_drink_spent(v.order_id));
end $f$;

-- At the checkout, for whoever holds the code: may this phone number use it? null: he does not hold it.
create or replace function public.game_drink_phone(p_code text, p_by text, p_phone text)
returns boolean language sql stable security definer set search_path to '' as $f$
  select not public.game_drink_phone_used(p_phone, g.id) from public.game_gifts g
   where g.kind = 'drink' and g.code = regexp_replace(coalesce(p_code, ''), '\D', '', 'g') and g.held_by = p_by;
$f$;

-- The last word is the server's, when the dishes of an order are saved. Only an order whose note starts with the free can is
-- looked at: a code that is held now, on the site, with a burger, and a phone number that did not get one yet. Then the code is
-- spent; otherwise the free can is taken out of the note, before the kitchen prints it. It can never stop an order.
-- What is not a burger is listed, not what is: a new burger on the menu works by itself (drinkGift.test.ts keeps the list right).
create or replace function public.game_drink_order()
returns trigger language plpgsql security definer set search_path to '' as $f$
declare o record; v public.game_gifts;
begin
  for o in select r.id, r.notes, r.customer_phone, r.order_source from public.orders r
            where r.id in (select f.order_id from fresh f) and r.notes like 'מתנה מהמשחק (בחינם): פחית %' loop
    perform pg_advisory_xact_lock(hashtext('game_drink_order'));
    v := null;
    select * into v from public.game_gifts where kind = 'drink' and code = substring(o.notes from '^[^|]*\| קוד (\d{8})') for update;
    if v.order_id = o.id then continue; end if;          -- the order is being edited
    if v.id is not null and v.order_id is null and v.held_at > now() - interval '10 minutes' and v.expires_at > now()
       and o.order_source::text = 'website' and not public.game_drink_phone_used(o.customer_phone, v.id)
       and exists (select 1 from public.order_items i where i.order_id = o.id and i.item_id is not null and i.item_id not in (
         'fries', 'sweet-potato-fries', 'onion-rings', 'tempura-onion', 'friends-mix', 'arayes-special', 'arayes-special-4',
         'can', 'bottle', 'water', 'flavored-water', 'soda', 'beer-regular', 'beer-premium', 'beer-weiss', 'beer-shapira', 'beer-maccabi', 'fuze-tea',
         'terminal-test')) then
      update public.game_gifts set order_id = o.id, used_at = now() where id = v.id;
    else
      update public.orders set notes = nullif(regexp_replace(o.notes, '^מתנה מהמשחק \(בחינם\): פחית [^|]*(\| קוד \d{8})?( \| )?', ''), '') where id = o.id;
    end if;
  end loop;
  return null;
exception when others then
  raise warning 'game_drink_order: %', sqlerrm;
  return null;
end $f$;
drop trigger if exists game_drink_order on public.order_items;
create trigger game_drink_order after insert on public.order_items
  referencing new table as fresh for each statement execute function public.game_drink_order();

do $g$ declare f text; begin
  foreach f in array array['game_drink_spent(uuid)', 'game_drink_phone_used(text, uuid)', 'game_drink_order()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['game_gift(uuid, text)', 'game_gift_hold(text, text, text)', 'game_drink_gift(uuid, text)', 'game_drink_phone(text, text, text)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $g$;
revoke all on public.game_gifts from public, anon, authenticated;

commit;
notify pgrst, 'reload schema';

-- How many a day, and how many were used:
-- select (created_at at time zone 'Asia/Jerusalem')::date as day, count(*) as codes, count(used_at) as used
--   from public.game_gifts where kind = 'drink' group by 1 order by 1 desc;
--
-- To stop it at once, without a new version of the site (codes already given keep working):
-- revoke execute on function public.game_drink_gift(uuid, text) from anon, authenticated;
