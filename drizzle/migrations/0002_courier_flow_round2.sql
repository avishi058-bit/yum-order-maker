ALTER TABLE public.delivery_requests
  ADD COLUMN IF NOT EXISTS found_sms_sent_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS courier_called_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS courier_on_way_at timestamptz NULL;

INSERT INTO public.internal_config (key, value) VALUES ('sms_courier_found_mode', 'off')
ON CONFLICT (key) DO NOTHING;

CREATE OR REPLACE FUNCTION public.enforce_courier_delivery_update()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
BEGIN
  IF public.is_approved_courier(auth.uid())
     AND NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'kitchen'))
     AND current_setting('app.mark_delivered', true) IS DISTINCT FROM 'on'
  THEN
    IF NEW.customer_name  IS DISTINCT FROM OLD.customer_name
       OR NEW.customer_phone IS DISTINCT FROM OLD.customer_phone
       OR NEW.address        IS DISTINCT FROM OLD.address
       OR NEW.zone_id        IS DISTINCT FROM OLD.zone_id
       OR NEW.zone_name      IS DISTINCT FROM OLD.zone_name
       OR NEW.price          IS DISTINCT FROM OLD.price
       OR NEW.payout         IS DISTINCT FROM OLD.payout
       OR NEW.lat            IS DISTINCT FROM OLD.lat
       OR NEW.lng            IS DISTINCT FROM OLD.lng
       OR NEW.order_id       IS DISTINCT FROM OLD.order_id
       OR NEW.client_token   IS DISTINCT FROM OLD.client_token
       OR NEW.created_at     IS DISTINCT FROM OLD.created_at
       OR NEW.delivered_at   IS DISTINCT FROM OLD.delivered_at
       OR NEW.delivered_by   IS DISTINCT FROM OLD.delivered_by
       OR NEW.found_sms_sent_at IS DISTINCT FROM OLD.found_sms_sent_at
       OR NEW.courier_called_at IS DISTINCT FROM OLD.courier_called_at
       OR NEW.courier_on_way_at IS DISTINCT FROM OLD.courier_on_way_at
    THEN
      RAISE EXCEPTION 'courier updates are limited to status and courier_id';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.delivery_courier_found_sms()
 RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
declare v_mode text; v_url text; v_phone text; v_id uuid;
begin
  if new.status = 'approved' and old.status = 'pending' and new.found_sms_sent_at is null then
    begin
      v_mode := coalesce((select value from public.internal_config where key = 'sms_courier_found_mode'), 'off');
      if v_mode = 'off' then return null; end if;
      v_phone := regexp_replace(coalesce(new.customer_phone, ''), '\D', '', 'g');
      if v_phone like '972%' then v_phone := '0' || substr(v_phone, 4); end if;
      if v_phone !~ '^05\d{8}$' then return null; end if;
      if v_mode = 'test' and position(v_phone in coalesce((select value from public.internal_config where key = 'sms_test_phones'), '')) = 0 then
        return null;
      end if;
      v_url := public.staff_config('staff_worker_url');
      if v_url is null then return null; end if;
      perform set_config('app.mark_delivered', 'on', true);
      update public.delivery_requests set found_sms_sent_at = now()
        where id = new.id and found_sms_sent_at is null returning id into v_id;
      perform set_config('app.mark_delivered', 'off', true);
      if v_id is null then return null; end if;
      perform net.http_post(url := v_url || '/sms/courier-found',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('phone', v_phone, 'name', new.customer_name,
                  'vapid_private', public.staff_config('staff_vapid_private')));
    exception when others then
      perform set_config('app.mark_delivered', 'off', true);
    end;
  end if;
  return null;
end $function$;

DROP TRIGGER IF EXISTS delivery_courier_found_sms ON public.delivery_requests;
CREATE TRIGGER delivery_courier_found_sms AFTER UPDATE OF status ON public.delivery_requests
  FOR EACH ROW EXECUTE FUNCTION public.delivery_courier_found_sms();

CREATE OR REPLACE FUNCTION public.call_delivery_courier(p_request_id uuid)
 RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public', 'extensions'
AS $function$
declare v_courier uuid; v_status text; v_called timestamptz; v_order uuid; v_order2 uuid; v_first boolean;
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'kitchen')) then
    raise exception 'not_allowed';
  end if;
  select d.courier_id, d.status, d.courier_called_at, d.order_id into v_courier, v_status, v_called, v_order2
    from public.delivery_requests d where d.id = p_request_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_courier is null or v_status not in ('approved', 'completed') then raise exception 'invalid_status'; end if;
  v_first := v_called is null;
  if v_first then
    update public.delivery_requests set courier_called_at = now() where id = p_request_id
      returning courier_called_at into v_called;
  end if;
  begin
    perform net.http_post(
      url := 'https://kdkcygokopwvutwvrgnp.supabase.co/functions/v1/notify-courier-called',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', public.get_webhook_secret()),
      body := jsonb_build_object('request_id', p_request_id::text));
    if v_first then
      select o.id into v_order from public.orders o where o.delivery_request_id = p_request_id order by o.created_at desc limit 1;
      v_order := coalesce(v_order, v_order2);
      if v_order is not null then
        perform net.http_post(
          url := 'https://kdkcygokopwvutwvrgnp.supabase.co/functions/v1/send-order-ready-push',
          headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', public.get_webhook_secret()),
          body := jsonb_build_object('order_id', v_order::text, 'type', 'delivery_almost'));
      end if;
    end if;
  exception when others then null;
  end;
  return v_called;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_on_my_way(p_request_id uuid)
 RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
declare v_courier uuid; v_status text; v_ts timestamptz;
begin
  select d.courier_id, d.status, d.courier_on_way_at into v_courier, v_status, v_ts
    from public.delivery_requests d where d.id = p_request_id for update;
  if not found then raise exception 'not_found'; end if;
  if v_courier is null or v_courier is distinct from public.current_courier_id() then raise exception 'not_allowed'; end if;
  if v_status not in ('approved', 'completed') then raise exception 'invalid_status'; end if;
  if v_ts is not null then return v_ts; end if;
  perform set_config('app.mark_delivered', 'on', true);
  update public.delivery_requests set courier_on_way_at = now() where id = p_request_id
    returning courier_on_way_at into v_ts;
  perform set_config('app.mark_delivered', 'off', true);
  return v_ts;
end $function$;

CREATE OR REPLACE FUNCTION public.courier_my_deliveries()
 RETURNS TABLE (id uuid, order_status text)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  select d.id,
    (select o.status from public.orders o
      where o.delivery_request_id = d.id or o.id = d.order_id
      order by o.created_at desc limit 1)
  from public.delivery_requests d
  where public.current_courier_id() is not null and d.courier_id = public.current_courier_id()
  order by d.created_at desc limit 50
$function$;

CREATE OR REPLACE FUNCTION public.kitchen_deliveries_today()
 RETURNS TABLE (id uuid, customer_name text, address text, status text, courier_id uuid,
   courier_name text, courier_phone text, claimed_at timestamptz, delivered_at timestamptz,
   delivered_by text, courier_called_at timestamptz, courier_on_way_at timestamptz,
   created_at timestamptz, bon_queue_number integer, order_status text)
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'kitchen')) then
    raise exception 'not_allowed';
  end if;
  return query
  select d.id, d.customer_name, d.address, d.status, d.courier_id, c.name, c.phone,
    d.claimed_at, d.delivered_at, d.delivered_by, d.courier_called_at, d.courier_on_way_at,
    d.created_at, o.bon_queue_number::integer, o.status::text
  from public.delivery_requests d
  left join public.couriers c on c.id = d.courier_id
  left join lateral (select x.bon_queue_number, x.status from public.orders x
     where x.delivery_request_id = d.id or x.id = d.order_id order by x.created_at desc limit 1) o on true
  where d.status in ('approved', 'completed')
    and (d.created_at at time zone 'Asia/Jerusalem')::date = (now() at time zone 'Asia/Jerusalem')::date
  order by d.created_at desc;
end $function$;

REVOKE EXECUTE ON FUNCTION public.call_delivery_courier(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.courier_on_my_way(uuid) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.courier_my_deliveries() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.kitchen_deliveries_today() FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.delivery_courier_found_sms() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.call_delivery_courier(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.courier_on_my_way(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.courier_my_deliveries() TO authenticated;
GRANT EXECUTE ON FUNCTION public.kitchen_deliveries_today() TO authenticated;