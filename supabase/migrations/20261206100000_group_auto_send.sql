-- Group order: send to the kitchen by itself.
-- An organizer forgot to press "לשלוח את ההזמנה למטבח" (5.12) and the paid
-- order waited ~40 minutes. Now, every minute: an open group where everyone
-- who ordered has paid, and nothing new happened for 5 minutes (no new
-- order, no new payment), is closed and released to the kitchen exactly as
-- if the organizer pressed the button. Groups with someone still unpaid keep
-- the existing flow (SMS to the organizer at 15 min, kitchen alert at 30).

create or replace function public.group_auto_send_tick()
returns void language plpgsql security definer set search_path to 'public' as $f$
declare r record;
begin
  for r in
    select g.id
    from public.order_groups g
    where g.status = 'open'
      and g.created_at > now() - interval '12 hours'
      and exists (select 1 from public.orders o where o.group_id = g.id
                  and o.status not in ('pending_payment', 'cancelled', 'payment_failed'))
      and not exists (select 1 from public.orders o where o.group_id = g.id and o.status = 'pending_payment')
      -- updated_at moves when the order is paid (paid_at is only set on release)
      and (select max(greatest(o.created_at, o.updated_at))
             from public.orders o
            where o.group_id = g.id and o.status not in ('cancelled', 'payment_failed')) < now() - interval '5 minutes'
  loop
    update public.order_groups set status = 'locked', locked_at = now() where id = r.id and status = 'open';
    if found then
      begin perform public.group_try_release(r.id); exception when others then null; end;
    end if;
  end loop;
end $f$;

revoke execute on function public.group_auto_send_tick() from public, anon, authenticated;

select cron.schedule('group-stuck-tick', '* * * * *',
  $cron$ select public.group_auto_send_tick(); select public.group_stuck_tick(); $cron$);
