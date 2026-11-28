-- POS register (the counter till on the Sunmi T2 Mini).
-- pos_shifts:        opening declaration of the till (cash in the drawer when opening).
-- pos_transactions:  every till action, kept forever: sales (cash / credit), drawer openings.
-- Only kitchen/admin users can read or write. No delete policy: history is never removed.
-- Safe to run again (applied by hand on 29.11 via the Lovable SQL editor).

CREATE TABLE IF NOT EXISTS public.pos_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  opened_at timestamptz NOT NULL DEFAULT now(),
  opened_by uuid DEFAULT auth.uid(),
  opened_by_name text CHECK (char_length(opened_by_name) <= 80),
  opening_cash numeric(10,2) NOT NULL CHECK (opening_cash >= 0 AND opening_cash <= 100000),
  opening_note text CHECK (char_length(opening_note) <= 500),
  device text CHECK (char_length(device) <= 120),
  closed_at timestamptz,
  closing_cash numeric(10,2) CHECK (closing_cash IS NULL OR closing_cash >= 0),
  closing_note text CHECK (char_length(closing_note) <= 500)
);

CREATE INDEX IF NOT EXISTS pos_shifts_opened_at_idx ON public.pos_shifts (opened_at DESC);

CREATE TABLE IF NOT EXISTS public.pos_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  shift_id uuid REFERENCES public.pos_shifts(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('sale', 'drawer_open')),
  payment_method text CHECK (payment_method IN ('cash', 'credit')),
  status text NOT NULL DEFAULT 'ok' CHECK (status IN ('ok', 'failed')),
  amount numeric(10,2) NOT NULL DEFAULT 0,
  cash_received numeric(10,2),
  change_given numeric(10,2),
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  order_number text,
  invoice_number text,
  approval_number text,
  card4 text CHECK (card4 IS NULL OR card4 ~ '^[0-9]{4}$'),
  items jsonb,
  note text CHECK (char_length(note) <= 500),
  created_by uuid DEFAULT auth.uid()
);

CREATE INDEX IF NOT EXISTS pos_transactions_created_at_idx ON public.pos_transactions (created_at DESC);
CREATE INDEX IF NOT EXISTS pos_transactions_shift_idx ON public.pos_transactions (shift_id);

ALTER TABLE public.pos_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pos_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "pos_shifts staff read" ON public.pos_shifts;
CREATE POLICY "pos_shifts staff read" ON public.pos_shifts FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "pos_shifts staff insert" ON public.pos_shifts;
CREATE POLICY "pos_shifts staff insert" ON public.pos_shifts FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "pos_shifts staff update" ON public.pos_shifts;
CREATE POLICY "pos_shifts staff update" ON public.pos_shifts FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));

DROP POLICY IF EXISTS "pos_transactions staff read" ON public.pos_transactions;
CREATE POLICY "pos_transactions staff read" ON public.pos_transactions FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS "pos_transactions staff insert" ON public.pos_transactions;
CREATE POLICY "pos_transactions staff insert" ON public.pos_transactions FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'kitchen') OR public.has_role(auth.uid(), 'admin'));

GRANT SELECT, INSERT, UPDATE ON public.pos_shifts TO authenticated;
GRANT SELECT, INSERT ON public.pos_transactions TO authenticated;
