-- One-time import key for moving the Caspit history in.
--
-- The Caspit back office page cannot hand data to our back office page (different
-- sites, and the register's browser opens every popup in the same tab). So a
-- signed-in staff member creates a short-lived key in our back office; the Caspit
-- page sends the sales straight to caspit_import_with_key with that key. The key
-- can only add rows to the Caspit archive (insert-only, duplicates skipped) and
-- expires after two hours.

CREATE TABLE IF NOT EXISTS public.caspit_import_keys (
  key uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT now() + interval '2 hours'
);
ALTER TABLE public.caspit_import_keys ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.caspit_import_keys FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.caspit_insert_rows(p_rows jsonb, p_by uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) > 500 THEN
    RAISE EXCEPTION 'קובץ ייבוא לא תקין';
  END IF;
  INSERT INTO public.caspit_sales (caspit_id, invoice_number, invoice_type, doc_type, sold_at, amount, vatable_amount, vat_rate,
    discount, pos_number, cashier_name, customer_name, customer_phone, order_number, remarks, status, items, payments, imported_by)
  SELECT (r->>'caspit_id')::bigint, (r->>'invoice_number')::bigint, (r->>'invoice_type')::integer, left(r->>'doc_type', 60),
    (r->>'sold_at')::timestamptz, (r->>'amount')::numeric, (r->>'vatable_amount')::numeric, (r->>'vat_rate')::numeric,
    (r->>'discount')::numeric, left(r->>'pos_number', 20), left(r->>'cashier_name', 80), left(r->>'customer_name', 120),
    left(r->>'customer_phone', 30), (r->>'order_number')::integer, left(r->>'remarks', 500), left(r->>'status', 30),
    coalesce(r->'items', '[]'::jsonb), coalesce(r->'payments', '[]'::jsonb), p_by
  FROM jsonb_array_elements(p_rows) AS r
  ON CONFLICT (caspit_id) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE ALL ON FUNCTION public.caspit_insert_rows(jsonb, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.caspit_import(p_rows jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'אין הרשאה';
  END IF;
  RETURN public.caspit_insert_rows(p_rows, auth.uid());
END $$;

CREATE OR REPLACE FUNCTION public.caspit_import_key() RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE k uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'אין הרשאה';
  END IF;
  INSERT INTO public.caspit_import_keys (created_by) VALUES (auth.uid()) RETURNING key INTO k;
  RETURN k;
END $$;
REVOKE ALL ON FUNCTION public.caspit_import_key() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caspit_import_key() TO authenticated;

CREATE OR REPLACE FUNCTION public.caspit_import_with_key(p_key uuid, p_rows jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE who uuid;
BEGIN
  SELECT created_by INTO who FROM public.caspit_import_keys WHERE key = p_key AND expires_at > now();
  IF who IS NULL THEN
    RAISE EXCEPTION 'מפתח הייבוא לא תקף';
  END IF;
  RETURN public.caspit_insert_rows(p_rows, who);
END $$;
REVOKE ALL ON FUNCTION public.caspit_import_with_key(uuid, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.caspit_import_with_key(uuid, jsonb) TO anon, authenticated;
