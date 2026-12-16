-- Delivery without Lovable's Google Maps connector (16.12).
--
-- The edge functions calculate-delivery-price / create-delivery-request reach
-- Google through Lovable's connector gateway, which refuses every call once the
-- Lovable account runs out of credits (403), so delivery stopped working.
-- Now the customer's browser asks Google for the driving route with the
-- site's own Maps key, and this function opens the request. The price is
-- computed HERE from the route (same formula as before: (minutes + km) * 1.7,
-- .5 rounds down, up to 25 minutes) and the route is checked against the
-- straight-line distance from the restaurant, so a made-up short route is
-- refused.

CREATE OR REPLACE FUNCTION public.delivery_request_create(
  p_name text, p_phone text, p_address text,
  p_lat double precision, p_lng double precision,
  p_km numeric, p_minutes numeric
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o_lat constant double precision := 31.4347276;  -- the restaurant (תושיה)
  o_lng constant double precision := 34.5416983;
  v_name text := left(trim(coalesce(p_name, '')), 100);
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[^0-9+]', '', 'g');
  v_address text := left(trim(coalesce(p_address, '')), 300);
  v_air numeric;
  v_raw numeric;
  v_price integer;
  r public.delivery_requests;
BEGIN
  IF length(v_name) < 2 THEN RETURN jsonb_build_object('error', 'invalid_name'); END IF;
  IF length(v_phone) < 9 OR length(v_phone) > 15 THEN RETURN jsonb_build_object('error', 'invalid_phone'); END IF;
  IF p_lat IS NULL OR p_lng IS NULL OR p_lat NOT BETWEEN 29 AND 34 OR p_lng NOT BETWEEN 34 AND 36 THEN
    RETURN jsonb_build_object('error', 'invalid_location');
  END IF;
  IF p_km IS NULL OR p_minutes IS NULL OR p_km <= 0 OR p_minutes <= 0 THEN
    RETURN jsonb_build_object('error', 'invalid_route');
  END IF;
  IF v_address ~ '(תושיה|כפר מימון)' THEN
    RETURN jsonb_build_object('error', 'excluded', 'message', 'לצערנו איננו מבצעים משלוחים לתושיה / כפר מימון.');
  END IF;
  IF length(v_address) < 3 THEN v_address := round(p_lat::numeric, 6) || ',' || round(p_lng::numeric, 6); END IF;

  -- Straight-line distance (km). A real drive is never shorter, and a drive
  -- more than 3x longer (+3 km) than the straight line is not believable here.
  v_air := (2 * 6371 * asin(sqrt(
    power(sin(radians(p_lat - o_lat) / 2), 2) +
    cos(radians(o_lat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - o_lng) / 2), 2))))::numeric;
  IF p_km < v_air * 0.97 OR p_km > v_air * 3 + 3 THEN RETURN jsonb_build_object('error', 'invalid_route'); END IF;
  -- Minutes for that distance: no faster than 130 km/h, no slower than 6 km/h.
  IF p_minutes < p_km * 60 / 130 OR p_minutes > p_km * 10 + 5 THEN RETURN jsonb_build_object('error', 'invalid_route'); END IF;
  IF p_minutes > 25 THEN
    RETURN jsonb_build_object('error', 'out_of_range', 'message', 'אנחנו מבצעים משלוחים עד 25 דקות נסיעה בלבד.');
  END IF;

  -- Limits: 5 requests per phone in 10 minutes, 60 in total in 10 minutes.
  IF (SELECT count(*) FROM public.delivery_requests WHERE customer_phone = v_phone AND created_at > now() - interval '10 minutes') >= 5
     OR (SELECT count(*) FROM public.delivery_requests WHERE created_at > now() - interval '10 minutes') >= 60 THEN
    RETURN jsonb_build_object('error', 'rate_limited', 'message', 'יותר מדי ניסיונות. נסו שוב מאוחר יותר.');
  END IF;

  v_raw := (p_minutes + p_km) * 1.7;
  v_price := CASE WHEN v_raw - floor(v_raw) > 0.5 THEN floor(v_raw)::int + 1 ELSE floor(v_raw)::int END;

  INSERT INTO public.delivery_requests (customer_name, customer_phone, address, zone_id, zone_name, price, payout, lat, lng, status)
  VALUES (v_name, v_phone, v_address, NULL,
          round(p_km, 1) || ' ק"מ · ' || round(p_minutes) || ' דק''',
          v_price, v_price, p_lat, p_lng, 'pending')
  RETURNING * INTO r;

  RETURN jsonb_build_object('id', r.id, 'client_token', r.client_token, 'price', r.price);
END $$;

REVOKE ALL ON FUNCTION public.delivery_request_create(text, text, text, double precision, double precision, numeric, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delivery_request_create(text, text, text, double precision, double precision, numeric, numeric) TO anon, authenticated;
