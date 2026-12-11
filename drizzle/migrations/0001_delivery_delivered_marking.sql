ALTER TABLE public.delivery_requests
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS delivered_by text NULL;
ALTER TABLE public.delivery_requests
  ADD CONSTRAINT delivery_requests_delivered_by_check CHECK (delivered_by IN ('courier','customer','kitchen'));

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
    THEN
      RAISE EXCEPTION 'courier updates are limited to status and courier_id';
    END IF;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_delivery_delivered(p_request_id uuid)
 RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  r public.delivery_requests%ROWTYPE;
  v_by text;
BEGIN
  SELECT * INTO r FROM public.delivery_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
  IF public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'kitchen') THEN
    v_by := 'kitchen';
  ELSIF r.courier_id IS NOT NULL AND r.courier_id = public.current_courier_id() THEN
    v_by := 'courier';
  ELSE
    RAISE EXCEPTION 'not_allowed';
  END IF;
  IF r.status NOT IN ('approved','completed') THEN RAISE EXCEPTION 'invalid_status'; END IF;
  IF r.delivered_at IS NOT NULL THEN RETURN r.delivered_at; END IF;
  PERFORM set_config('app.mark_delivered', 'on', true);
  UPDATE public.delivery_requests SET delivered_at = now(), delivered_by = v_by
    WHERE id = p_request_id AND delivered_at IS NULL
    RETURNING delivered_at INTO r.delivered_at;
  PERFORM set_config('app.mark_delivered', 'off', true);
  RETURN r.delivered_at;
END;
$function$;
REVOKE EXECUTE ON FUNCTION public.mark_delivery_delivered(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.mark_delivery_delivered(uuid) TO authenticated;

ALTER POLICY "courier claim own" ON public.delivery_requests
  WITH CHECK (public.is_approved_courier(auth.uid()) AND courier_id = public.current_courier_id());