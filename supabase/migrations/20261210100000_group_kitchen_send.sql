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

-- Kitchen: send the group to the kitchen now, as it is (unpaid people out).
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
  update public.order_groups set status = 'locked', locked_at = coalesce(locked_at, now()), stuck_ack_at = now() where id = g.id;
  update public.orders set status = 'cancelled' where group_id = g.id and status = 'pending_payment';
  perform public.group_try_release(g.id);
  return jsonb_build_object('ok', true, 'sent', (select status = 'sent' from public.order_groups where id = g.id));
end $f$;

revoke execute on function public.kitchen_send_group(uuid) from public, anon;
grant execute on function public.kitchen_send_group(uuid) to authenticated;
revoke execute on function public.group_stuck_tick() from public, anon, authenticated;
