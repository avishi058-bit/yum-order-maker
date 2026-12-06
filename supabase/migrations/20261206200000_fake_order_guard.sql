-- Fake unpaid website orders (audit 6.12).
--
-- create-order (edge function, locked) accepts website orders paid "at the
-- counter" or in cash without checking the SMS code on the server, and accepts
-- "counter" even when website cash is turned off. This trigger closes that in
-- the database, without blocking real customers:
--   1. A website "counter" order is refused when website cash is off (the site
--      never shows that button then, so only a direct call can send it).
--   2. A website cash/counter order whose phone was never verified by SMS and
--      has no earlier paid/completed order is flagged phone_unverified = true.
--      The kitchen screen and both printers show "טלפון לא אומת" on it, so the
--      staff call before cooking. The order itself still goes through, because
--      the site skips the SMS step on purpose when an SMS cannot be sent.
--   3. When the daily SMS-code cap (150) is reached, the owner gets one push a
--      day: from then on the site stops asking for codes until the next day.

alter table public.orders add column if not exists phone_unverified boolean not null default false;

create or replace function public.trg_orders_fake_guard()
returns trigger language plpgsql security definer set search_path to 'public' as $function$
declare
  ph text;
  v_cash boolean;
begin
  if new.order_source is distinct from 'website' or new.payment_method not in ('cash', 'counter') then
    return new;
  end if;

  if new.payment_method = 'counter' then
    select cash_enabled into v_cash from public.restaurant_status limit 1;
    if coalesce(v_cash, false) = false then
      raise exception 'counter_payment_disabled' using errcode = 'P0001';
    end if;
  end if;

  ph := public.otp_norm_phone(new.customer_phone);
  new.phone_unverified := not (
    exists (select 1 from public.verified_phones v where v.phone = ph)
    or exists (
      select 1 from public.orders o
       where o.created_at > now() - interval '365 days'
         and public.otp_norm_phone(o.customer_phone) = ph
         and (o.paid_at is not null or o.status = 'completed')
    )
  );
  return new;
end $function$;

drop trigger if exists trg_orders_fake_guard on public.orders;
create trigger trg_orders_fake_guard
  before insert on public.orders
  for each row execute function public.trg_orders_fake_guard();

-- One push a day to the owner when the daily SMS-code cap is reached.
create table if not exists public.otp_cap_alerts (
  day date primary key,
  created_at timestamptz not null default now()
);
alter table public.otp_cap_alerts enable row level security;

create or replace function public.otp_cap_alert()
returns void language plpgsql security definer set search_path to 'public' as $function$
declare
  v_day date := (now() at time zone 'Asia/Jerusalem')::date;
begin
  insert into public.otp_cap_alerts (day) values (v_day) on conflict (day) do nothing;
  if not found then return; end if;
  perform public.staff_send_messages((select coalesce(jsonb_agg(jsonb_build_object(
    'staff_id', o.id, 'tag', 'otp-cap-' || v_day,
    'title', 'הגענו לתקרת קודי ה-SMS היומית',
    'body', 'נשלחו 150 קודים ב-24 שעות. עד מחר האתר לא מבקש קוד - הזמנות בקופה יסומנו "טלפון לא אומת".',
    'url', '/kitchen')), '[]'::jsonb)
    from public.staff_members o where o.is_owner and o.active));
exception when others then
  -- An alert must never break sending codes.
  null;
end $function$;
revoke execute on function public.otp_cap_alert() from public, anon, authenticated;

-- Same as 20261123090000_phone_otp_db.sql, plus the cap alert.
create or replace function public.otp_request(p_phone text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $function$
declare
  ph text := public.otp_norm_phone(p_phone);
  v_ip text;
  cur public.otp_codes;
  code text;
  req bigint;
  v_url text := public.staff_config('staff_worker_url');
begin
  if ph !~ '^05\d{8}$' then return jsonb_build_object('error', 'מספר טלפון לא תקין'); end if;
  perform pg_advisory_xact_lock(hashtext('otp:' || ph));
  select * into cur from public.otp_codes where phone = ph;
  -- A code went out less than a minute ago: it is still valid, send nothing.
  if cur.phone is not null and cur.sent_at > now() - interval '60 seconds' then
    return jsonb_build_object('ok', true, 'cooldown', true, 'req', cur.req_id);
  end if;
  begin
    v_ip := coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip',
                   split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1));
  exception when others then v_ip := null; end;
  -- Daily cap for the whole site: tell the owner once, then skip as before.
  if (select count(*) from public.otp_sends s where s.created_at > now() - interval '24 hours') >= 150 then
    perform public.otp_cap_alert();
    return jsonb_build_object('ok', false, 'skip', true);
  end if;
  -- Limits; over one, the customer continues without the check (never blocked).
  if (select count(*) from public.otp_sends s where s.phone = ph and created_at > now() - interval '24 hours') >= 5
     or (v_ip is not null and (select count(*) from public.otp_sends s where s.ip = v_ip and created_at > now() - interval '1 hour') >= 6)
     or v_url is null then
    return jsonb_build_object('ok', false, 'skip', true);
  end if;
  code := lpad((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  req := net.http_post(url := v_url || '/sms/otp',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('phone', ph, 'code', code, 'vapid_private', public.staff_config('staff_vapid_private')));
  insert into public.otp_codes (phone, code_hash, sent_at, tries, req_id)
  values (ph, encode(digest(ph || ':' || code, 'sha256'), 'hex'), now(), 0, req)
  on conflict (phone) do update set code_hash = excluded.code_hash, sent_at = now(), tries = 0, req_id = excluded.req_id;
  insert into public.otp_sends (phone, ip) values (ph, v_ip);
  delete from public.otp_sends where created_at < now() - interval '3 days';
  return jsonb_build_object('ok', true, 'req', req);
end $function$;

revoke execute on function public.otp_request(text) from public;
grant execute on function public.otp_request(text) to anon, authenticated;
