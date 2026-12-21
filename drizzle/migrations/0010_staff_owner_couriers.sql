-- Couriers in the staff app (ניהול tab), for owners only (staff token):
-- list with delivery counts and earnings, approve / suspend, view the
-- driving licence. Owners get a push when a new courier signs the agreement.

CREATE OR REPLACE FUNCTION public.staff_owner_couriers(p_token text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE v_month timestamptz := date_trunc('month', now() AT TIME ZONE 'Asia/Jerusalem') AT TIME ZONE 'Asia/Jerusalem';
BEGIN
  PERFORM public.staff_owner_by_token(p_token);
  RETURN (
    SELECT coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'phone', c.phone, 'status', c.status,
      'created_at', c.created_at, 'approved_at', c.approved_at,
      'signed', EXISTS (SELECT 1 FROM public.courier_agreements a WHERE a.courier_id = c.id),
      'has_license', EXISTS (SELECT 1 FROM public.courier_documents d WHERE d.courier_id = c.id AND d.kind = 'driving_license'),
      'deliveries', s.deliveries, 'earned', s.earned,
      'month_deliveries', s.month_deliveries, 'month_earned', s.month_earned,
      'cancelled', s.cancelled, 'last_delivery_at', s.last_at
    ) ORDER BY (c.status = 'pending') DESC, c.created_at DESC), '[]'::jsonb)
    FROM public.couriers c
    CROSS JOIN LATERAL (
      SELECT count(*) FILTER (WHERE r.status = 'completed') AS deliveries,
             coalesce(sum(coalesce(r.payout, r.price)) FILTER (WHERE r.status = 'completed'), 0) AS earned,
             count(*) FILTER (WHERE r.status = 'completed' AND r.claimed_at >= v_month) AS month_deliveries,
             coalesce(sum(coalesce(r.payout, r.price)) FILTER (WHERE r.status = 'completed' AND r.claimed_at >= v_month), 0) AS month_earned,
             count(*) FILTER (WHERE r.status = 'cancelled') AS cancelled,
             max(coalesce(r.delivered_at, r.claimed_at)) FILTER (WHERE r.status = 'completed') AS last_at
      FROM public.delivery_requests r WHERE r.courier_id = c.id
    ) s
  );
END $$;

CREATE OR REPLACE FUNCTION public.staff_owner_courier_update(p_token text, p_courier_id uuid, p_action text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_user uuid;
BEGIN
  PERFORM public.staff_owner_by_token(p_token);
  IF p_action = 'approve' THEN
    UPDATE public.couriers SET status = 'approved', approved_at = now()
     WHERE id = p_courier_id AND status <> 'approved' RETURNING user_id INTO v_user;
    IF v_user IS NOT NULL THEN
      INSERT INTO public.user_roles (user_id, role) VALUES (v_user, 'courier') ON CONFLICT DO NOTHING;
    END IF;
  ELSIF p_action = 'suspend' THEN
    UPDATE public.couriers SET status = 'suspended' WHERE id = p_courier_id AND status = 'approved';
  ELSE
    RAISE EXCEPTION 'invalid_action';
  END IF;
  IF NOT FOUND THEN RAISE EXCEPTION 'not_found'; END IF;
END $$;

CREATE OR REPLACE FUNCTION public.staff_owner_courier_license(p_token text, p_courier_id uuid)
RETURNS text LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.staff_owner_by_token(p_token);
  RETURN (SELECT d.image FROM public.courier_documents d
          WHERE d.courier_id = p_courier_id AND d.kind = 'driving_license'
          ORDER BY d.created_at DESC LIMIT 1);
END $$;

REVOKE ALL ON FUNCTION public.staff_owner_couriers(text), public.staff_owner_courier_update(text, uuid, text), public.staff_owner_courier_license(text, uuid) FROM public;
GRANT EXECUTE ON FUNCTION public.staff_owner_couriers(text), public.staff_owner_courier_update(text, uuid, text), public.staff_owner_courier_license(text, uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_staff_courier_signed() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    PERFORM public.staff_send_messages((SELECT coalesce(jsonb_agg(jsonb_build_object(
      'staff_id', s.id, 'tag', 'courier-signup-' || NEW.courier_id,
      'title', 'שליח חדש נרשם', 'body', NEW.full_name || ' חתם על ההסכם ומחכה לאישור שלך',
      'url', '/staff?tab=manage')), '[]'::jsonb)
      FROM public.staff_members s WHERE s.is_owner AND s.active));
  EXCEPTION WHEN OTHERS THEN NULL;
  END;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.notify_staff_courier_signed() FROM public, anon, authenticated;
DROP TRIGGER IF EXISTS courier_signed_staff_notification ON public.courier_agreements;
CREATE TRIGGER courier_signed_staff_notification AFTER INSERT ON public.courier_agreements
  FOR EACH ROW EXECUTE FUNCTION public.notify_staff_courier_signed();
