-- Online booking with a 15% card deposit for events (/events) and tour groups
-- (/events?for=group, linked from /groups). The contract is still saved by the
-- submit-event-booking edge function (unchanged); the deposit is a
-- payment-request order (never reaches the kitchen) paid through the usual
-- Z-Credit checkout (create-payment / payment-callback / get-payment-status).
-- Prices are checked here, server-side, against the same list as
-- src/data/eventPackages.ts (a unit test keeps the two in step).

ALTER TABLE public.event_bookings
  ADD COLUMN IF NOT EXISTS deposit_amount numeric(10,2),
  ADD COLUMN IF NOT EXISTS balance_due numeric(10,2),
  ADD COLUMN IF NOT EXISTS deposit_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS deposit_paid_at timestamptz,
  ADD COLUMN IF NOT EXISTS booking_source text NOT NULL DEFAULT 'events' CHECK (booking_source IN ('events','groups'));
CREATE INDEX IF NOT EXISTS event_bookings_deposit_order_idx ON public.event_bookings(deposit_order_id);

-- Event price list (keep in step with src/data/eventPackages.ts).
CREATE OR REPLACE FUNCTION public.event_quote(p_package text, p_guests integer, p_addons jsonb)
RETURNS numeric LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_pkg numeric; v_sum numeric; v_min numeric; a jsonb; v_price numeric; v_partial boolean; v_qty numeric;
BEGIN
  v_pkg := CASE p_package
    WHEN 'classic' THEN 69
    WHEN 'upgraded' THEN 82
    WHEN 'premium' THEN 109
    WHEN 'all-inclusive' THEN 139
    WHEN 'meat-bar' THEN 250
  END;
  IF v_pkg IS NULL OR p_guests IS NULL OR p_guests < 1 THEN RAISE EXCEPTION 'invalid_package'; END IF;
  v_sum := v_pkg * p_guests;
  FOR a IN SELECT value FROM jsonb_array_elements(coalesce(p_addons, '[]'::jsonb)) LOOP
    v_price := NULL; v_partial := NULL;
    SELECT x.price, x.partial INTO v_price, v_partial FROM (VALUES
      ('unlimited-drinks', 9, false),
      ('roastbeef', 18, false),
      ('tempura-onion', 5, false),
      ('vegan', 4, true),
      ('gluten-free', 4, true)
    ) AS x(id, price, partial) WHERE x.id = a->>'id';
    IF v_price IS NULL THEN RAISE EXCEPTION 'invalid_addon'; END IF;
    v_qty := CASE WHEN v_partial
      THEN least(p_guests, greatest(0, floor(coalesce(nullif(a->>'quantity', '')::numeric, 0))))
      ELSE p_guests END;
    v_sum := v_sum + v_price * v_qty;
  END LOOP;
  SELECT minimum_amount INTO v_min FROM public.event_settings WHERE id = 1;
  RETURN greatest(v_sum, coalesce(v_min, 2000));
END $$;

-- 15% deposit in whole shekels; the rest is paid on the day.
CREATE OR REPLACE FUNCTION public.event_deposit_split(p_total numeric, OUT deposit numeric, OUT balance numeric)
LANGUAGE sql IMMUTABLE AS $$ SELECT round(p_total * 0.15), p_total - round(p_total * 0.15) $$;

-- Customer starts (or retries) paying the deposit of a booking they just signed.
-- The phone given at booking proves it is theirs (create-payment checks it again).
CREATE OR REPLACE FUNCTION public.event_deposit_start(p_booking uuid, p_phone text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  b public.event_bookings; o public.orders; v_total numeric; v_dep numeric; v_bal numeric; v_order uuid;
  v_digits text := regexp_replace(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g'), '^972', '0');
BEGIN
  SELECT * INTO b FROM public.event_bookings WHERE id = p_booking FOR UPDATE;
  IF b.id IS NULL OR v_digits = ''
     OR v_digits <> regexp_replace(regexp_replace(coalesce(b.customer_phone, ''), '\D', '', 'g'), '^972', '0') THEN
    RAISE EXCEPTION 'not_found';
  END IF;
  IF b.status = 'cancelled' THEN RAISE EXCEPTION 'cancelled'; END IF;
  IF b.deposit_paid_at IS NOT NULL THEN RAISE EXCEPTION 'already_paid'; END IF;
  -- Bookings from the groups page carry this event type (src/data/eventPackages.ts).
  b.booking_source := CASE WHEN b.event_type = 'עצירת צהריים לקבוצת סיור' THEN 'groups' ELSE 'events' END;

  v_total := public.event_quote(b.package_id, b.guests_count, b.addons);
  IF abs(v_total - coalesce(b.total_price, 0)) > 0.5 THEN RAISE EXCEPTION 'price_mismatch'; END IF;
  SELECT d.deposit, d.balance INTO v_dep, v_bal FROM public.event_deposit_split(v_total) d;

  -- A date that was closed meanwhile (another paid event, or closed by the owner).
  IF EXISTS (SELECT 1 FROM public.event_blocked_dates WHERE blocked_date = b.event_date) THEN
    RAISE EXCEPTION 'date_taken';
  END IF;

  IF b.deposit_order_id IS NOT NULL THEN
    SELECT * INTO o FROM public.orders WHERE id = b.deposit_order_id FOR UPDATE;
  END IF;
  IF o.id IS NOT NULL AND o.paid_at IS NOT NULL THEN RAISE EXCEPTION 'already_paid'; END IF;
  IF o.id IS NOT NULL AND o.status = 'payment_failed' THEN
    UPDATE public.orders SET status = 'pending_payment', payment_session_id = NULL WHERE id = o.id;
    o.status := 'pending_payment';
  END IF;

  IF o.id IS NOT NULL AND o.status = 'pending_payment' AND o.total = v_dep THEN
    v_order := o.id;
  ELSE
    INSERT INTO public.orders(customer_name, customer_phone, total, status, payment_method, payment_request, order_source, notes)
    VALUES (left(btrim(b.customer_name), 80), b.customer_phone, v_dep, 'pending_payment', 'credit', true, 'payment_request',
      left('מקדמה 15% - ' || CASE WHEN b.booking_source = 'groups' THEN 'קבוצה' ELSE 'אירוע' END || ' '
        || to_char(b.event_date, 'DD/MM/YYYY') || ' - ' || b.guests_count || ' איש', 120))
    RETURNING id INTO v_order;
  END IF;

  UPDATE public.event_bookings
     SET deposit_amount = v_dep, balance_due = v_bal, deposit_order_id = v_order, booking_source = b.booking_source
   WHERE id = b.id;

  RETURN jsonb_build_object('order_id', v_order, 'total', v_dep, 'deposit', v_dep, 'balance', v_bal,
    'booking_total', v_total, 'name', b.customer_name, 'phone', b.customer_phone);
END $$;

-- What the customer's screen shows after paying (no contact details).
CREATE OR REPLACE FUNCTION public.event_deposit_status(p_booking uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.event_bookings; o public.orders;
BEGIN
  SELECT * INTO b FROM public.event_bookings WHERE id = p_booking;
  IF b.id IS NULL THEN RETURN NULL; END IF;
  IF b.deposit_order_id IS NOT NULL THEN SELECT * INTO o FROM public.orders WHERE id = b.deposit_order_id; END IF;
  RETURN jsonb_build_object(
    'event_date', b.event_date, 'start_time', b.start_time, 'end_time', b.end_time,
    'event_type', b.event_type, 'guests', b.guests_count, 'package_name', b.package_name,
    'at_venue', b.at_venue, 'source', b.booking_source, 'status', b.status,
    'total', b.total_price, 'deposit', b.deposit_amount, 'balance', b.balance_due,
    'order_id', b.deposit_order_id,
    'paid', b.deposit_paid_at IS NOT NULL,
    'failed', o.status = 'payment_failed');
END $$;

REVOKE ALL ON FUNCTION public.event_quote(text, integer, jsonb), public.event_deposit_start(uuid, text),
  public.event_deposit_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.event_quote(text, integer, jsonb), public.event_deposit_start(uuid, text),
  public.event_deposit_status(uuid) TO anon, authenticated;

-- A signed booking no longer closes its date by itself; the date closes when
-- the deposit is paid (event_deposit_paid below). Tour groups never close the
-- whole day (several groups can come on one day).
CREATE OR REPLACE FUNCTION public.auto_block_event_date()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'deposit_paid' AND NEW.event_date IS NOT NULL AND NEW.booking_source <> 'groups' THEN
    INSERT INTO public.event_blocked_dates (blocked_date, reason)
    VALUES (NEW.event_date, 'אירוע: ' || coalesce(NEW.customer_name, ''))
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END $$;

-- Deposit paid: mark the booking, close the date, tell the owner what is left.
CREATE OR REPLACE FUNCTION public.event_deposit_paid()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE b public.event_bookings;
BEGIN
  IF NEW.paid_at IS NULL OR OLD.paid_at IS NOT NULL THEN RETURN NULL; END IF;
  UPDATE public.event_bookings
     SET deposit_paid_at = now(),
         status = CASE WHEN status = 'signed' THEN 'deposit_paid' ELSE status END
   WHERE deposit_order_id = NEW.id AND deposit_paid_at IS NULL
   RETURNING * INTO b;
  IF b.id IS NULL THEN RETURN NULL; END IF;

  IF b.status = 'deposit_paid' AND b.booking_source <> 'groups' THEN
    INSERT INTO public.event_blocked_dates (blocked_date, reason)
    VALUES (b.event_date, 'אירוע: ' || coalesce(b.customer_name, ''))
    ON CONFLICT DO NOTHING;
  END IF;

  BEGIN
    PERFORM public.staff_send_messages((SELECT coalesce(jsonb_agg(jsonb_build_object(
      'staff_id', m.id, 'tag', 'event-deposit-' || b.id,
      'title', 'מקדמה התקבלה: ' || to_char(b.deposit_amount, 'FM999G990') || ' ₪',
      'body', coalesce(b.customer_name, '') || ' · ' || to_char(b.event_date, 'DD/MM/YYYY')
        || ' · ' || b.guests_count || ' איש · ' || coalesce(b.package_name, '')
        || ' · סה״כ ' || to_char(b.total_price, 'FM999G990') || ' ₪'
        || ' · נשאר לתשלום ביום האירוע: ' || to_char(b.balance_due, 'FM999G990') || ' ₪',
      'url', '/events/admin')), '[]'::jsonb)
      FROM public.staff_members m WHERE m.is_owner AND m.active));
  EXCEPTION WHEN others THEN NULL;
  END;
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS event_deposit_paid ON public.orders;
CREATE TRIGGER event_deposit_paid AFTER UPDATE OF paid_at ON public.orders
  FOR EACH ROW WHEN (NEW.payment_request) EXECUTE FUNCTION public.event_deposit_paid();

REVOKE ALL ON FUNCTION public.event_deposit_paid() FROM PUBLIC, anon, authenticated;
