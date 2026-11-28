-- Register tax documents (bookkeeping rules), for CASH sales on the counter register.
-- Credit-card sales keep their official invoice from Z-Credit (issued by pinpad-charge).
--
-- Rules enforced here, in the database, not in the app:
-- * Running numbers per document type, no gaps and no repeats (a locked counter row,
--   not a sequence, so a failed issue never burns a number).
-- * A document can never be changed or deleted - only its print count goes up
--   (first print = "מקור", every later print = "העתק נאמן למקור").
-- * A cancellation is a credit invoice (חשבונית זיכוי) pointing at the original,
--   at most one per original.
-- * Amounts come from the order in the database, never from the screen.
-- * Every document carries a hash of the previous one (tamper evidence) and every
--   action is written to an audit log that also cannot be changed.
-- * Daily Z report: running number, totals, first/last document, cash count.
-- Only kitchen/admin staff, only through the functions below. Safe to run again.

-- ---------- tables ----------
CREATE TABLE IF NOT EXISTS public.pos_doc_counters (
  doc_type text PRIMARY KEY CHECK (doc_type IN ('tax_invoice_receipt', 'credit_invoice', 'z_report')),
  last_number bigint NOT NULL DEFAULT 0
);
INSERT INTO public.pos_doc_counters (doc_type) VALUES ('tax_invoice_receipt'), ('credit_invoice'), ('z_report')
ON CONFLICT (doc_type) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.pos_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seq bigint GENERATED ALWAYS AS IDENTITY,
  doc_type text NOT NULL CHECK (doc_type IN ('tax_invoice_receipt', 'credit_invoice')),
  doc_number bigint NOT NULL,
  issued_at timestamptz NOT NULL DEFAULT now(),
  issued_by uuid,
  shift_id uuid REFERENCES public.pos_shifts(id) ON DELETE RESTRICT,
  order_id uuid REFERENCES public.orders(id) ON DELETE RESTRICT,
  order_number text,
  refers_to uuid REFERENCES public.pos_documents(id) ON DELETE RESTRICT,
  reason text CHECK (char_length(reason) <= 300),
  business jsonb NOT NULL,
  customer_name text,
  items jsonb NOT NULL,
  vat_rate numeric(5,2) NOT NULL,
  total numeric(12,2) NOT NULL CHECK (total >= 0),
  before_vat numeric(12,2) NOT NULL,
  vat_amount numeric(12,2) NOT NULL,
  payment_method text NOT NULL CHECK (payment_method IN ('cash')),
  cash_received numeric(12,2),
  change_given numeric(12,2),
  print_count integer NOT NULL DEFAULT 0 CHECK (print_count >= 0),
  prev_hash text,
  hash text NOT NULL,
  UNIQUE (doc_type, doc_number)
);
CREATE UNIQUE INDEX IF NOT EXISTS pos_documents_one_invoice_per_order ON public.pos_documents (order_id) WHERE doc_type = 'tax_invoice_receipt';
CREATE UNIQUE INDEX IF NOT EXISTS pos_documents_one_credit_per_doc ON public.pos_documents (refers_to) WHERE doc_type = 'credit_invoice';
CREATE INDEX IF NOT EXISTS pos_documents_issued_idx ON public.pos_documents (issued_at DESC);

CREATE TABLE IF NOT EXISTS public.pos_z_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  z_number bigint NOT NULL UNIQUE,
  closed_at timestamptz NOT NULL DEFAULT now(),
  closed_by uuid,
  closed_by_name text,
  from_seq bigint,
  to_seq bigint,
  report jsonb NOT NULL,
  counted_cash numeric(12,2),
  note text CHECK (char_length(note) <= 500)
);

CREATE TABLE IF NOT EXISTS public.pos_audit_log (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  at timestamptz NOT NULL DEFAULT now(),
  user_id uuid,
  action text NOT NULL,
  document_id uuid,
  details jsonb
);

-- ---------- nothing can be changed or deleted ----------
CREATE OR REPLACE FUNCTION public.pos_block_changes() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'מסמכי קופה אינם ניתנים למחיקה';
  END IF;
  IF TG_TABLE_NAME = 'pos_documents' THEN
    -- Only the print counter may go up; every other column must stay as issued.
    IF (to_jsonb(NEW) - 'print_count') IS DISTINCT FROM (to_jsonb(OLD) - 'print_count')
       OR NEW.print_count < OLD.print_count THEN
      RAISE EXCEPTION 'מסמך שהופק אינו ניתן לשינוי - ביטול רק בחשבונית זיכוי';
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'רשומה זו אינה ניתנת לשינוי';
END $$;

DROP TRIGGER IF EXISTS pos_documents_lock ON public.pos_documents;
CREATE TRIGGER pos_documents_lock BEFORE UPDATE OR DELETE ON public.pos_documents
  FOR EACH ROW EXECUTE FUNCTION public.pos_block_changes();
DROP TRIGGER IF EXISTS pos_z_reports_lock ON public.pos_z_reports;
CREATE TRIGGER pos_z_reports_lock BEFORE UPDATE OR DELETE ON public.pos_z_reports
  FOR EACH ROW EXECUTE FUNCTION public.pos_block_changes();
DROP TRIGGER IF EXISTS pos_audit_log_lock ON public.pos_audit_log;
CREATE TRIGGER pos_audit_log_lock BEFORE UPDATE OR DELETE ON public.pos_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.pos_block_changes();
DROP TRIGGER IF EXISTS pos_transactions_lock ON public.pos_transactions;
CREATE TRIGGER pos_transactions_lock BEFORE UPDATE OR DELETE ON public.pos_transactions
  FOR EACH ROW EXECUTE FUNCTION public.pos_block_changes();
-- The counters table is only touched inside the functions below; no direct access.

-- ---------- access: read for staff, write only through the functions ----------
ALTER TABLE public.pos_doc_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_z_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pos_documents staff read" ON public.pos_documents;
CREATE POLICY "pos_documents staff read" ON public.pos_documents FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "pos_z_reports staff read" ON public.pos_z_reports;
CREATE POLICY "pos_z_reports staff read" ON public.pos_z_reports FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "pos_audit_log admin read" ON public.pos_audit_log;
CREATE POLICY "pos_audit_log admin read" ON public.pos_audit_log FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

REVOKE ALL ON public.pos_doc_counters, public.pos_documents, public.pos_z_reports, public.pos_audit_log FROM anon, authenticated;
GRANT SELECT ON public.pos_documents, public.pos_z_reports, public.pos_audit_log TO authenticated;

-- ---------- helpers ----------
CREATE OR REPLACE FUNCTION public.pos_require_staff() RETURNS void
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin')) THEN
    RAISE EXCEPTION 'אין הרשאה';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.pos_next_number(p_type text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n bigint;
BEGIN
  UPDATE public.pos_doc_counters SET last_number = last_number + 1
   WHERE doc_type = p_type RETURNING last_number INTO n;   -- row lock until commit: no gaps, no repeats
  IF n IS NULL THEN RAISE EXCEPTION 'סוג מסמך לא מוכר'; END IF;
  RETURN n;
END $$;

CREATE OR REPLACE FUNCTION public.pos_doc_hash(p_prev text, p_payload jsonb) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT encode(extensions.digest(coalesce(p_prev, '') || p_payload::text, 'sha256'), 'hex');
$$;

CREATE OR REPLACE FUNCTION public.pos_business() RETURNS jsonb
LANGUAGE sql IMMUTABLE AS $$
  SELECT jsonb_build_object('name', 'הבקתה', 'dealer_id', '213877103',
                            'address', 'דרך ערבי נחל 21, תושיה (כפר מימון)');
$$;

-- ---------- issue a tax invoice-receipt for a cash sale ----------
-- p_order_id: the paid cash order sent to the kitchen (menu items, priced by the server), or NULL.
-- p_extra_items: "פריט כללי" lines typed on the register: [{"name","qty","price"}], staff only.
CREATE OR REPLACE FUNCTION public.pos_issue_cash_invoice(p_order_id uuid, p_extra_items jsonb, p_cash_received numeric, p_shift_id uuid)
RETURNS public.pos_documents
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o record; v_items jsonb := '[]'::jsonb; extra jsonb := coalesce(p_extra_items, '[]'::jsonb);
  v_total numeric := 0; v_rate numeric := 18; n bigint; prev text; doc public.pos_documents; payload jsonb; e jsonb;
  v_order_number text; v_customer text;
BEGIN
  PERFORM public.pos_require_staff();
  IF jsonb_typeof(extra) <> 'array' OR jsonb_array_length(extra) > 30 THEN RAISE EXCEPTION 'פריטים לא תקינים'; END IF;
  FOR e IN SELECT * FROM jsonb_array_elements(extra) LOOP
    IF coalesce(trim(e->>'name'), '') = '' OR char_length(e->>'name') > 80
       OR (e->>'qty')::numeric IS NULL OR (e->>'qty')::numeric <= 0 OR (e->>'qty')::numeric > 999
       OR (e->>'price')::numeric IS NULL OR (e->>'price')::numeric <= 0 OR (e->>'price')::numeric > 100000 THEN
      RAISE EXCEPTION 'פריט כללי לא תקין';
    END IF;
    v_items := v_items || jsonb_build_array(jsonb_build_object('name', trim(e->>'name'), 'qty', (e->>'qty')::numeric, 'price', round((e->>'price')::numeric, 2)));
    v_total := v_total + round((e->>'qty')::numeric * round((e->>'price')::numeric, 2), 2);
  END LOOP;

  IF p_order_id IS NOT NULL THEN
    SELECT id, order_number, total, payment_method, paid_at, customer_name INTO o
      FROM public.orders WHERE id = p_order_id FOR UPDATE;
    IF o.id IS NULL THEN RAISE EXCEPTION 'ההזמנה לא נמצאה'; END IF;
    IF o.payment_method NOT IN ('cash', 'counter') OR o.paid_at IS NULL THEN
      RAISE EXCEPTION 'אפשר להפיק חשבונית רק להזמנה ששולמה במזומן';
    END IF;
    SELECT * INTO doc FROM public.pos_documents WHERE order_id = p_order_id AND doc_type = 'tax_invoice_receipt';
    IF doc.id IS NOT NULL THEN RETURN doc; END IF;   -- already issued: same document, never a second number
    v_items := coalesce((SELECT jsonb_agg(jsonb_build_object('name', item_name, 'qty', quantity, 'price', price) ORDER BY created_at)
                       FROM public.order_items WHERE order_id = p_order_id), '[]'::jsonb) || v_items;
    v_total := v_total + round(o.total::numeric, 2);
    v_order_number := o.order_number::text;
    v_customer := nullif(o.customer_name, '');
  END IF;

  IF jsonb_array_length(v_items) = 0 OR v_total <= 0 THEN RAISE EXCEPTION 'אין מה לחייב'; END IF;
  IF p_cash_received IS NOT NULL AND p_cash_received < v_total THEN RAISE EXCEPTION 'הסכום שהתקבל קטן מהסכום לתשלום'; END IF;

  n := public.pos_next_number('tax_invoice_receipt');
  SELECT hash INTO prev FROM public.pos_documents ORDER BY seq DESC LIMIT 1;
  payload := jsonb_build_object('type', 'tax_invoice_receipt', 'number', n, 'order', p_order_id, 'items', v_items, 'total', v_total);

  INSERT INTO public.pos_documents (doc_type, doc_number, issued_by, shift_id, order_id, order_number, business,
      customer_name, items, vat_rate, total, before_vat, vat_amount, payment_method, cash_received, change_given, prev_hash, hash)
  VALUES ('tax_invoice_receipt', n, auth.uid(), p_shift_id, p_order_id, v_order_number, public.pos_business(),
      v_customer, v_items, v_rate, v_total, round(v_total / (1 + v_rate / 100), 2), v_total - round(v_total / (1 + v_rate / 100), 2),
      'cash', coalesce(p_cash_received, v_total), coalesce(p_cash_received, v_total) - v_total, prev, public.pos_doc_hash(prev, payload))
  RETURNING * INTO doc;

  INSERT INTO public.pos_audit_log (user_id, action, document_id, details)
  VALUES (auth.uid(), 'issue_tax_invoice_receipt', doc.id, jsonb_build_object('number', n, 'total', v_total, 'order', p_order_id, 'general_items', jsonb_array_length(extra)));
  RETURN doc;
END $$;

-- ---------- cancel = credit invoice for the whole original ----------
CREATE OR REPLACE FUNCTION public.pos_issue_credit_invoice(p_document_id uuid, p_reason text)
RETURNS public.pos_documents
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE orig public.pos_documents; doc public.pos_documents; n bigint; prev text; payload jsonb;
BEGIN
  PERFORM public.pos_require_staff();
  IF coalesce(trim(p_reason), '') = '' THEN RAISE EXCEPTION 'חובה לרשום סיבת ביטול'; END IF;
  SELECT * INTO orig FROM public.pos_documents WHERE id = p_document_id FOR UPDATE;
  IF orig.id IS NULL OR orig.doc_type <> 'tax_invoice_receipt' THEN RAISE EXCEPTION 'אפשר לזכות רק חשבונית מס קבלה'; END IF;
  IF EXISTS (SELECT 1 FROM public.pos_documents WHERE refers_to = orig.id) THEN RAISE EXCEPTION 'החשבונית הזאת כבר זוכתה'; END IF;

  n := public.pos_next_number('credit_invoice');
  SELECT hash INTO prev FROM public.pos_documents ORDER BY seq DESC LIMIT 1;
  payload := jsonb_build_object('type', 'credit_invoice', 'number', n, 'refers_to', orig.id, 'total', orig.total);

  INSERT INTO public.pos_documents (doc_type, doc_number, issued_by, shift_id, order_id, order_number, refers_to, reason, business,
      customer_name, items, vat_rate, total, before_vat, vat_amount, payment_method, cash_received, change_given, prev_hash, hash)
  VALUES ('credit_invoice', n, auth.uid(), orig.shift_id, NULL, orig.order_number, orig.id, left(trim(p_reason), 300), public.pos_business(),
      orig.customer_name, orig.items, orig.vat_rate, orig.total, orig.before_vat, orig.vat_amount, 'cash', NULL, NULL, prev, public.pos_doc_hash(prev, payload))
  RETURNING * INTO doc;

  INSERT INTO public.pos_audit_log (user_id, action, document_id, details)
  VALUES (auth.uid(), 'issue_credit_invoice', doc.id, jsonb_build_object('number', n, 'refers_to_number', orig.doc_number, 'total', orig.total, 'reason', p_reason));
  RETURN doc;
END $$;

-- ---------- printing: returns how many times it was printed BEFORE (0 = original) ----------
CREATE OR REPLACE FUNCTION public.pos_mark_printed(p_document_id uuid) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE before integer;
BEGIN
  PERFORM public.pos_require_staff();
  UPDATE public.pos_documents SET print_count = print_count + 1 WHERE id = p_document_id
  RETURNING print_count - 1 INTO before;
  IF before IS NULL THEN RAISE EXCEPTION 'המסמך לא נמצא'; END IF;
  INSERT INTO public.pos_audit_log (user_id, action, document_id, details)
  VALUES (auth.uid(), CASE WHEN before = 0 THEN 'print_original' ELSE 'print_copy' END, p_document_id, jsonb_build_object('print', before + 1));
  RETURN before;
END $$;

-- ---------- daily Z report ----------
CREATE OR REPLACE FUNCTION public.pos_close_day(p_counted_cash numeric, p_closed_by_name text, p_note text)
RETURNS public.pos_z_reports
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  last_z public.pos_z_reports; z public.pos_z_reports; since timestamptz; from_s bigint; to_s bigint;
  r jsonb; n bigint; opening numeric; cash_sales numeric; cash_credits numeric; card_sales numeric;
BEGIN
  PERFORM public.pos_require_staff();
  SELECT * INTO last_z FROM public.pos_z_reports ORDER BY z_number DESC LIMIT 1;
  since := coalesce(last_z.closed_at, '-infinity'::timestamptz);
  SELECT min(seq), max(seq) INTO from_s, to_s FROM public.pos_documents WHERE seq > coalesce(last_z.to_seq, 0);

  SELECT coalesce(sum(total), 0) INTO cash_sales FROM public.pos_documents WHERE seq > coalesce(last_z.to_seq, 0) AND doc_type = 'tax_invoice_receipt';
  SELECT coalesce(sum(total), 0) INTO cash_credits FROM public.pos_documents WHERE seq > coalesce(last_z.to_seq, 0) AND doc_type = 'credit_invoice';
  SELECT coalesce(sum(amount), 0) INTO card_sales FROM public.pos_transactions WHERE created_at > since AND kind = 'sale' AND payment_method = 'credit' AND status = 'ok';
  SELECT coalesce(sum(opening_cash), 0) INTO opening FROM public.pos_shifts WHERE opened_at > since AND closed_at IS NULL;

  r := jsonb_build_object(
    'since', CASE WHEN last_z.id IS NULL THEN NULL ELSE since END,
    'invoices', (SELECT jsonb_build_object('count', count(*), 'first', min(doc_number), 'last', max(doc_number), 'total', coalesce(sum(total), 0),
                   'before_vat', coalesce(sum(before_vat), 0), 'vat', coalesce(sum(vat_amount), 0))
                 FROM public.pos_documents WHERE seq > coalesce(last_z.to_seq, 0) AND doc_type = 'tax_invoice_receipt'),
    'credits', (SELECT jsonb_build_object('count', count(*), 'first', min(doc_number), 'last', max(doc_number), 'total', coalesce(sum(total), 0))
                 FROM public.pos_documents WHERE seq > coalesce(last_z.to_seq, 0) AND doc_type = 'credit_invoice'),
    'card_sales', jsonb_build_object('count', (SELECT count(*) FROM public.pos_transactions WHERE created_at > since AND kind = 'sale' AND payment_method = 'credit' AND status = 'ok'), 'total', card_sales),
    'drawer_opens', (SELECT count(*) FROM public.pos_transactions WHERE created_at > since AND kind = 'drawer_open'),
    'opening_cash', opening,
    'expected_cash', opening + cash_sales - cash_credits,
    'counted_cash', p_counted_cash,
    'difference', CASE WHEN p_counted_cash IS NULL THEN NULL ELSE p_counted_cash - (opening + cash_sales - cash_credits) END
  );

  n := public.pos_next_number('z_report');
  INSERT INTO public.pos_z_reports (z_number, closed_by, closed_by_name, from_seq, to_seq, report, counted_cash, note)
  VALUES (n, auth.uid(), left(p_closed_by_name, 80), from_s, coalesce(to_s, last_z.to_seq), r, p_counted_cash, left(p_note, 500))
  RETURNING * INTO z;

  UPDATE public.pos_shifts SET closed_at = now(), closing_cash = p_counted_cash WHERE opened_at > since AND closed_at IS NULL;
  INSERT INTO public.pos_audit_log (user_id, action, details) VALUES (auth.uid(), 'z_report', jsonb_build_object('z', n, 'report', r));
  RETURN z;
END $$;

REVOKE ALL ON FUNCTION public.pos_next_number(text), public.pos_require_staff() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pos_issue_cash_invoice(uuid, jsonb, numeric, uuid), public.pos_issue_credit_invoice(uuid, text),
  public.pos_mark_printed(uuid), public.pos_close_day(numeric, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pos_issue_cash_invoice(uuid, jsonb, numeric, uuid), public.pos_issue_credit_invoice(uuid, text),
  public.pos_mark_printed(uuid), public.pos_close_day(numeric, text, text) TO authenticated;
