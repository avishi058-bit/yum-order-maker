-- NOT APPLIED YET (25.12.2026): the owner said yes, but the database refused queries at that moment. Run directly, no migration file.
-- 1. A search that no courier took ends after 10 minutes, also when the customer closed the page.
create or replace function public.cancel_idle_delivery_requests()
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare n integer; m integer;
begin
  update public.delivery_requests set status = 'cancelled'
   where status = 'approved' and courier_id is not null and order_id is null
     and cart_started_at is null and courier_called_at is null
     and claimed_at < now() - interval '10 minutes'
     and claimed_at > now() - interval '1 day';
  get diagnostics n = row_count;
  -- a paid order whose courier gave up keeps looking: only searches without an order end
  update public.delivery_requests set status = 'rejected'
   where status = 'pending' and order_id is null and updated_at < now() - interval '10 minutes';
  get diagnostics m = row_count;
  return n + m;
end $function$;

-- 2. "I can't make it": the delivery goes back to all couriers, who get a push again.
--    Not once the food is out of the kitchen.
create or replace function public.courier_release_delivery(p_request_id uuid)
 returns boolean language plpgsql security definer set search_path to 'public', 'extensions'
as $function$
declare d public.delivery_requests%rowtype; v_out boolean;
begin
  select * into d from public.delivery_requests where id = p_request_id for update;
  if not found then raise exception 'not_found'; end if;
  if d.courier_id is null or d.courier_id is distinct from public.current_courier_id() then raise exception 'not_allowed'; end if;
  if d.status not in ('approved', 'completed') or d.delivered_at is not null then raise exception 'invalid_status'; end if;
  select exists (select 1 from public.orders o where (o.delivery_request_id = d.id or o.id = d.order_id)
    and o.status in ('ready', 'completed')) into v_out;
  if v_out then raise exception 'already_out'; end if;
  perform set_config('app.mark_delivered', 'on', true);
  update public.delivery_requests
     set status = 'pending', courier_id = null, claimed_at = null, courier_called_at = null, courier_on_way_at = null
   where id = p_request_id;
  perform set_config('app.mark_delivered', 'off', true);
  begin
    perform net.http_post(
      url := 'https://kdkcygokopwvutwvrgnp.supabase.co/functions/v1/notify-couriers-new-delivery',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', public.get_webhook_secret()),
      body := jsonb_build_object('request_id', p_request_id::text));
  exception when others then null;
  end;
  return true;
end $function$;
revoke all on function public.courier_release_delivery(uuid) from public, anon;
grant execute on function public.courier_release_delivery(uuid) to authenticated;

-- 3. The courier's card: the order number the kitchen uses, and what is still to be paid for the food (cash on delivery).
drop function if exists public.courier_my_deliveries();
create function public.courier_my_deliveries()
 returns table(id uuid, order_status text, order_number integer, food_to_collect numeric)
 language sql stable security definer set search_path to 'public'
as $function$
  select d.id, o.status, coalesce(o.bon_queue_number, o.order_number),
    case when o.status is null then null when o.payment_method in ('cash', 'counter') and o.paid_at is null then o.total else 0 end
  from public.delivery_requests d
  left join lateral (select o.status, o.bon_queue_number, o.order_number, o.payment_method, o.paid_at, o.total from public.orders o
      where o.delivery_request_id = d.id or o.id = d.order_id
      order by o.created_at desc limit 1) o on true
  where public.current_courier_id() is not null and d.courier_id = public.current_courier_id()
  order by d.created_at desc limit 50
$function$;
revoke all on function public.courier_my_deliveries() from public, anon;
grant execute on function public.courier_my_deliveries() to authenticated;
