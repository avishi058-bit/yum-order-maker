-- The customer's browser polls this while a courier search runs (the customer
-- cannot read delivery_requests directly - RLS lets only staff and couriers in).
-- The client_token returned by delivery_request_create is the proof of ownership.
CREATE OR REPLACE FUNCTION public.delivery_request_status(p_id uuid, p_token uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT status FROM public.delivery_requests WHERE id = p_id AND client_token = p_token;
$$;

REVOKE ALL ON FUNCTION public.delivery_request_status(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.delivery_request_status(uuid, uuid) TO anon, authenticated;
