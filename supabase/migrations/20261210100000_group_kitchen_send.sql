-- Stuck group order, owner's request 10.12: no auto-send.
-- 1) The kitchen alert rings together with the organizer's SMS (15 minutes
--    after the first payment), with the organizer's name and a call QR.
-- 2) From the alert the kitchen can send the group as it is (people who did
--    not pay are left out) - kitchen_send_group - or let them keep ordering
--    (kitchen_ack_stuck_group, unchanged).

-- Every minute: 15 minutes after the first payment, the organizer gets the SMS
-- AND the kitchen alert rings at the same moment (it used to wait for 30).
create or replace function public.group_stuck_tick()
returns void language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare r record; v_mode text; v_url text; v_token text; v_claimed boolean;
begin
  select value into v_mode from public.internal_config where key = 'sms_ready_mode';
  for r in
    select g.id, g.code, g.organizer_name, g.notify_phone, g.stuck_sms_at, g.stuck_alert_at,
      (select min(coalesce(o.paid_at, o.updated_at)) from public.orders o
        where o.group_id = g.id and o.status not in ('pending_payment', 'cancelled', 'payment_failed')) as first_paid
    from public.order_groups g
    where g.status in ('open', 'locked') and g.created_at > now() - interval '12 hours'
      and (g.stuck_sms_at is null or g.stuck_alert_at is null)
  loop
    continue when r.first_paid is null;

    if r.stuck_sms_at is null and r.first_paid < now() - interval '15 minutes' then
      update public.order_groups set stuck_sms_at = now() where id = r.id and stuck_sms_at is null;
      v_claimed := found;
      if v_claimed and coalesce(v_mode, 'off') <> 'off' and coalesce(r.notify_phone, '') ~ '^05\d{8}$'
         and (v_mode <> 'test' or position(r.notify_phone in coalesce(
               (select value from public.internal_config where key = 'sms_test_phones'), '')) > 0) then
        begin
          v_url := public.staff_config('staff_worker_url');
          if v_url is not null then
            v_token := public.group_token();
            update public.order_groups set manage_hash = public.group_hash(v_token) where id = r.id;
            perform net.http_post(url := v_url || '/sms/group-stuck',
              headers := jsonb_build_object('Content-Type', 'application/json'),
              body := jsonb_build_object('phone', r.notify_phone, 'name', r.organizer_name,
                        'code', r.code, 'token', v_token,
                        'vapid_private', public.staff_config('staff_vapid_private')));
          end if;
        exception when others then
          null; -- an SMS problem never stops the kitchen alert
        end;
      end if;
    end if;

    if r.stuck_alert_at is null and r.first_paid < now() - interval '15 minutes' then
      update public.order_groups set stuck_alert_at = now() where id = r.id and stuck_alert_at is null;
    end if;
  end loop;
end $f$;

revoke execute on function public.group_stuck_tick() from public, anon, authenticated;

-- ===== Safety (owner, 10.12: "שלא יהיו גנבות") =====
-- An order whose card page is open right now (payment session created in the
-- last 15 minutes, still pending) must never be cancelled: the payment callback
-- only flips 'pending_payment' orders, so a customer could pay for an order
-- that was already cancelled - charged, and no food. Removing / sending
-- without them waits until that payment ends.
create or replace function public.group_order_in_payment(o public.orders)
returns boolean language sql stable set search_path to 'public' as $f$
  select o.status = 'pending_payment' and o.payment_session_id is not null
     and o.updated_at > now() - interval '15 minutes';
$f$;
revoke execute on function public.group_order_in_payment(public.orders) from public, anon, authenticated;

create or replace function public.group_remove(p_code text, p_order uuid, p_secret text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare g public.order_groups; m public.order_group_members; o public.orders;
begin
  select * into g from public.order_groups where code = upper(trim(p_code));
  select * into m from public.order_group_members where order_id = p_order and group_id = g.id;
  if g.id is null or m.order_id is null then raise exception 'not_found'; end if;
  if not public.group_is_organizer(g, p_secret) and m.token_hash <> public.group_hash(p_secret) then
    raise exception 'not_allowed';
  end if;
  select * into o from public.orders where id = p_order for update;
  if public.group_order_in_payment(o) then raise exception 'payment_in_progress'; end if;
  update public.orders set status = 'cancelled' where id = p_order and status = 'pending_payment';
  if not found then raise exception 'not_unpaid'; end if;
  perform public.group_try_release(g.id);
  return jsonb_build_object('ok', true);
end $f$;

create or replace function public.group_send_without_unpaid(p_code text, p_secret text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare g public.order_groups;
begin
  select * into g from public.order_groups where code = upper(trim(p_code)) for update;
  if g.id is null or not public.group_is_organizer(g, p_secret) then raise exception 'not_organizer'; end if;
  if g.status not in ('open', 'locked') then raise exception 'group_closed'; end if;
  if not exists (select 1 from public.orders where group_id = g.id
                 and status not in ('pending_payment', 'cancelled', 'payment_failed')) then
    raise exception 'nobody_paid';
  end if;
  if exists (select 1 from public.orders o where o.group_id = g.id and public.group_order_in_payment(o)) then
    raise exception 'payment_in_progress';
  end if;
  update public.order_groups set status = 'locked', locked_at = coalesce(locked_at, now()) where id = g.id;
  update public.orders set status = 'cancelled' where group_id = g.id and status = 'pending_payment';
  perform public.group_try_release(g.id);
  return jsonb_build_object('ok', true, 'sent', (select status = 'sent' from public.order_groups where id = g.id));
end $f$;

create or replace function public.kitchen_send_group(p_group uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare g public.order_groups;
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'kitchen')) then
    raise exception 'forbidden';
  end if;
  select * into g from public.order_groups where id = p_group for update;
  if g.id is null then raise exception 'not_found'; end if;
  if g.status not in ('open', 'locked') then
    return jsonb_build_object('ok', true, 'sent', g.status = 'sent');
  end if;
  if not exists (select 1 from public.orders where group_id = g.id
                 and status not in ('pending_payment', 'cancelled', 'payment_failed')) then
    raise exception 'nobody_paid';
  end if;
  if exists (select 1 from public.orders o where o.group_id = g.id and public.group_order_in_payment(o)) then
    raise exception 'payment_in_progress';
  end if;
  update public.order_groups set status = 'locked', locked_at = coalesce(locked_at, now()), stuck_ack_at = now() where id = g.id;
  update public.orders set status = 'cancelled' where group_id = g.id and status = 'pending_payment';
  perform public.group_try_release(g.id);
  return jsonb_build_object('ok', true, 'sent', (select status = 'sent' from public.order_groups where id = g.id));
end $f$;

-- Paying for someone else returns that person's phone (Z-Credit needs it):
-- only to the organizer or someone who ordered in this group, not to anyone
-- who guesses a group code.
create or replace function public.group_pay_info(p_code text, p_order uuid, p_secret text)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare g public.order_groups;
begin
  select * into g from public.order_groups where code = upper(trim(p_code));
  if g.id is null then return null; end if;
  if not public.group_is_organizer(g, p_secret)
     and not exists (select 1 from public.order_group_members m
                     where m.group_id = g.id and m.token_hash = public.group_hash(p_secret)) then
    raise exception 'not_allowed';
  end if;
  return (select jsonb_build_object('order_id', o.id, 'total', o.total, 'name', o.customer_name, 'phone', o.customer_phone)
            from public.orders o where o.group_id = g.id and o.id = p_order and o.status = 'pending_payment');
end $f$;
grant execute on function public.group_pay_info(text, uuid, text) to anon, authenticated;
revoke execute on function public.kitchen_send_group(uuid) from public, anon;
grant execute on function public.kitchen_send_group(uuid) to authenticated;
-- The old 2-argument version (no check) - run AFTER the new site is live:
-- drop function if exists public.group_pay_info(text, uuid);
