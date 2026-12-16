-- The courier app showed no requests: the RLS policies on delivery_requests
-- ("couriers see open and own", "courier claim own") call current_courier_id(),
-- but EXECUTE on it was revoked from authenticated in 20260715105044, so every
-- courier read failed with "permission denied for function current_courier_id".
-- The function only returns the caller's own approved courier id.
GRANT EXECUTE ON FUNCTION public.current_courier_id() TO authenticated;
