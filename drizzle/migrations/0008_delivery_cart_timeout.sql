-- Courier delivery flow (approved by the owner 16.12):
-- 1. The customer page cannot read delivery_requests (no anon SELECT), so it
--    polls delivery_request_status() with its client_token to learn that a
--    courier took the delivery.
-- 2. The customer page reports the first item in the cart with
--    delivery_cart_started().
-- 3. A delivery a courier took, whose customer added nothing to the cart
--    within 10 minutes, is cancelled (status 'cancelled') by a cron job,
--    as long as no order exists and the courier was not called to pickup.
--    create-order already refuses a delivery that is not pending/approved.

ALTER TABLE public.delivery_requests ADD COLUMN IF NOT EXISTS cart_started_at timestamptz;

CREATE OR REPLACE FUNCTION public.delivery_request_status(p_id uuid, p_token text)
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT status FROM public.delivery_requests WHERE id = p_id AND client_token::text = p_token;
$$;
REVOKE ALL ON FUNCTION public.delivery_request_status(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.delivery_request_status(uuid, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.delivery_cart_started(p_id uuid, p_token text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_status text;
BEGIN
  UPDATE public.delivery_requests SET cart_started_at = now()
   WHERE id = p_id AND client_token::text = p_token
     AND cart_started_at IS NULL AND status IN ('pending', 'approved');
  SELECT status INTO v_status FROM public.delivery_requests WHERE id = p_id AND client_token::text = p_token;
  RETURN v_status;
END $$;
REVOKE ALL ON FUNCTION public.delivery_cart_started(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.delivery_cart_started(uuid, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.cancel_idle_delivery_requests()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  UPDATE public.delivery_requests SET status = 'cancelled'
   WHERE status = 'approved' AND courier_id IS NOT NULL AND order_id IS NULL
     AND cart_started_at IS NULL AND courier_called_at IS NULL
     AND claimed_at < now() - interval '10 minutes'
     AND claimed_at > now() - interval '1 day';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.cancel_idle_delivery_requests() FROM public, anon, authenticated;

-- Couriers may not set cart_started_at (same list as before, plus that column).
CREATE OR REPLACE FUNCTION public.enforce_courier_delivery_update()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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
       OR NEW.cart_started_at   IS DISTINCT FROM OLD.cart_started_at
    THEN
      RAISE EXCEPTION 'courier updates are limited to status and courier_id';
    END IF;
  END IF;
  RETURN NEW;
END $$;

SELECT cron.unschedule(jobid) FROM cron.job WHERE jobname = 'cancel-idle-delivery-requests';
SELECT cron.schedule('cancel-idle-delivery-requests', '* * * * *', $$SELECT public.cancel_idle_delivery_requests()$$);
