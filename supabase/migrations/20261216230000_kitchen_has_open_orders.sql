-- The website asks this only when it is closed, to choose between
-- "סגור כרגע עקב עומס" (kitchen still busy) and "סגרנו להיום · נתראה מחר"
-- (website + kiosk closed and nothing left in the kitchen). Returns only yes/no.
CREATE OR REPLACE FUNCTION public.kitchen_has_open_orders()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.orders
    WHERE status IN ('new', 'preparing')
      AND created_at > now() - interval '12 hours'
  );
$$;

REVOKE ALL ON FUNCTION public.kitchen_has_open_orders() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.kitchen_has_open_orders() TO anon, authenticated;
