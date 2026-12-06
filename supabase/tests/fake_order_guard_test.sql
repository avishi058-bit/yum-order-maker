-- Run AFTER 20261206200000_fake_order_guard.sql, in the Lovable SQL tool.
-- Everything here is rolled back: the block always ends with RAISE EXCEPTION,
-- whose message carries the results. Nothing is saved, no SMS or push is sent.
-- Expected: random=true verified=false history=false credit=false kiosk=false cash_off=counter_payment_disabled cap_skip=true cap_alert=1
do $$
declare
  r_random boolean; r_verified boolean; r_history boolean; r_credit boolean; r_kiosk boolean;
  r_cash_off text := 'NOT REFUSED';
  r_cap jsonb; r_alert int;
begin
  update public.restaurant_status set cash_enabled = true;

  insert into public.orders (customer_name, customer_phone, total, status, payment_method, order_source)
  values ('בדיקה', '0500000009', 1, 'new', 'counter', 'website') returning phone_unverified into r_random;

  insert into public.verified_phones (phone) values ('0500000008') on conflict do nothing;
  insert into public.orders (customer_name, customer_phone, total, status, payment_method, order_source)
  values ('בדיקה', '050-000-0008', 1, 'new', 'counter', 'website') returning phone_unverified into r_verified;

  insert into public.orders (customer_name, customer_phone, total, status, payment_method, order_source, paid_at)
  values ('בדיקה', '0500000007', 1, 'completed', 'credit', 'website', now());
  insert into public.orders (customer_name, customer_phone, total, status, payment_method, order_source)
  values ('בדיקה', '0500000007', 1, 'new', 'cash', 'website') returning phone_unverified into r_history;

  insert into public.orders (customer_name, customer_phone, total, status, payment_method, order_source)
  values ('בדיקה', '0500000006', 1, 'pending_payment', 'credit', 'website') returning phone_unverified into r_credit;

  insert into public.orders (customer_name, customer_phone, total, status, payment_method, order_source)
  values ('בדיקה', '0500000005', 1, 'new', 'counter', 'kiosk') returning phone_unverified into r_kiosk;

  update public.restaurant_status set cash_enabled = false;
  begin
    insert into public.orders (customer_name, customer_phone, total, status, payment_method, order_source)
    values ('בדיקה', '0500000004', 1, 'new', 'counter', 'website');
  exception when others then r_cash_off := sqlerrm;
  end;

  insert into public.otp_sends (phone, ip) select '0500000003', 'test' from generate_series(1, 150);
  r_cap := public.otp_request('0500000002');
  select count(*) into r_alert from public.otp_cap_alerts where day = (now() at time zone 'Asia/Jerusalem')::date;

  raise exception 'TEST RESULTS (rolled back): random=% verified=% history=% credit=% kiosk=% cash_off=% cap_skip=% cap_alert=%',
    r_random, r_verified, r_history, r_credit, r_kiosk, r_cash_off, coalesce(r_cap->>'skip', 'false'), r_alert;
end $$;
