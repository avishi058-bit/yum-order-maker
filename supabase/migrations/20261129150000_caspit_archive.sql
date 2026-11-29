-- Archive of the sales made on the previous register (Caspit / Hyp), April 2024 onward.
--
-- Kept apart from the register's own documents (pos_documents) on purpose: these
-- are documents Caspit already issued under its own numbering, so they are shown
-- as "מכספית" and never added to our invoice series, VAT totals or Z reports.
-- Rows are keyed by Caspit's sale id, so importing the same file twice adds
-- nothing. Once stored, a row cannot be changed or deleted.

CREATE TABLE IF NOT EXISTS public.caspit_sales (
  caspit_id bigint PRIMARY KEY,
  source text NOT NULL DEFAULT 'caspit' CHECK (source = 'caspit'),
  invoice_number bigint,
  invoice_type integer,
  doc_type text,
  sold_at timestamptz NOT NULL,
  amount numeric(12,2) NOT NULL,
  vatable_amount numeric(12,2),
  vat_rate numeric(5,2),
  discount numeric(12,2),
  pos_number text,
  cashier_name text,
  customer_name text,
  customer_phone text,
  order_number integer,
  remarks text,
  status text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  payments jsonb NOT NULL DEFAULT '[]'::jsonb,
  imported_at timestamptz NOT NULL DEFAULT now(),
  imported_by uuid
);

CREATE INDEX IF NOT EXISTS caspit_sales_sold_at_idx ON public.caspit_sales (sold_at);
CREATE INDEX IF NOT EXISTS caspit_sales_invoice_idx ON public.caspit_sales (invoice_number);

CREATE OR REPLACE FUNCTION public.caspit_sales_lock() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ארכיון כספית אינו ניתן לשינוי';
END $$;

DROP TRIGGER IF EXISTS caspit_sales_lock ON public.caspit_sales;
CREATE TRIGGER caspit_sales_lock BEFORE UPDATE OR DELETE ON public.caspit_sales
  FOR EACH ROW EXECUTE FUNCTION public.caspit_sales_lock();

ALTER TABLE public.caspit_sales ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "caspit_sales staff read" ON public.caspit_sales;
CREATE POLICY "caspit_sales staff read" ON public.caspit_sales FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));
REVOKE ALL ON public.caspit_sales FROM anon, authenticated;
GRANT SELECT ON public.caspit_sales TO authenticated;

-- Import a batch (array of sales as sent by the back office). Returns how many were new.
CREATE OR REPLACE FUNCTION public.caspit_import(p_rows jsonb) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n integer;
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'אין הרשאה';
  END IF;
  IF jsonb_typeof(p_rows) <> 'array' OR jsonb_array_length(p_rows) > 500 THEN
    RAISE EXCEPTION 'קובץ ייבוא לא תקין';
  END IF;
  INSERT INTO public.caspit_sales (caspit_id, invoice_number, invoice_type, doc_type, sold_at, amount, vatable_amount, vat_rate,
    discount, pos_number, cashier_name, customer_name, customer_phone, order_number, remarks, status, items, payments, imported_by)
  SELECT (r->>'caspit_id')::bigint, (r->>'invoice_number')::bigint, (r->>'invoice_type')::integer, left(r->>'doc_type', 60),
    (r->>'sold_at')::timestamptz, (r->>'amount')::numeric, (r->>'vatable_amount')::numeric, (r->>'vat_rate')::numeric,
    (r->>'discount')::numeric, left(r->>'pos_number', 20), left(r->>'cashier_name', 80), left(r->>'customer_name', 120),
    left(r->>'customer_phone', 30), (r->>'order_number')::integer, left(r->>'remarks', 500), left(r->>'status', 30),
    coalesce(r->'items', '[]'::jsonb), coalesce(r->'payments', '[]'::jsonb), auth.uid()
  FROM jsonb_array_elements(p_rows) AS r
  ON CONFLICT (caspit_id) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;

REVOKE ALL ON FUNCTION public.caspit_import(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.caspit_import(jsonb) TO authenticated;
