-- 14.12-15.12 changes, applied to production through the database tool.
-- This file records them so the repo matches the live database. Every
-- statement is safe to run again.

-- 1. (14.12) Phone code: count each visitor by their real address, never the
--    proxy's shared Cloudflare address (that blocked every customer at once).
CREATE OR REPLACE FUNCTION public.otp_request(p_phone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  ph text := public.otp_norm_phone(p_phone);
  v_ip text;
  cur public.otp_codes;
  code text;
  req bigint;
  v_url text := public.staff_config('staff_worker_url');
begin
  if ph !~ '^05\d{8}$' then return jsonb_build_object('error', 'מספר טלפון לא תקין'); end if;
  perform pg_advisory_xact_lock(hashtext('otp:' || ph));
  select * into cur from public.otp_codes where phone = ph;
  if cur.phone is not null and cur.sent_at > now() - interval '60 seconds' then
    return jsonb_build_object('ok', true, 'cooldown', true, 'req', cur.req_id);
  end if;
  begin
    -- Behind the lovable.cloud proxy cf-connecting-ip is the proxy's shared
    -- Cloudflare address for every visitor. The gateway overwrites
    -- sb-forwarded-for with the visitor's real address, so prefer it.
    v_ip := nullif(trim(split_part(current_setting('request.headers', true)::json->>'sb-forwarded-for', ',', 1)), '');
    v_ip := coalesce(v_ip,
                     current_setting('request.headers', true)::json->>'cf-connecting-ip',
                     split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1));
    -- Never count all customers together under a Cloudflare address.
    if v_ip like '2a06:98c0:%' or v_ip like '2606:4700:%' then v_ip := null; end if;
  exception when others then v_ip := null; end;
  if (select count(*) from public.otp_sends s where s.phone = ph and created_at > now() - interval '24 hours') >= 5
     or (v_ip is not null and (select count(*) from public.otp_sends s where s.ip = v_ip and created_at > now() - interval '1 hour') >= 6)
     or (select count(*) from public.otp_sends s where s.created_at > now() - interval '24 hours') >= 150
     or v_url is null then
    return jsonb_build_object('ok', false, 'skip', true);
  end if;
  code := lpad((('x' || encode(gen_random_bytes(4), 'hex'))::bit(32)::bigint % 1000000)::text, 6, '0');
  req := net.http_post(url := v_url || '/sms/otp',
    headers := jsonb_build_object('Content-Type', 'application/json'),
    body := jsonb_build_object('phone', ph, 'code', code, 'vapid_private', public.staff_config('staff_vapid_private')));
  insert into public.otp_codes (phone, code_hash, sent_at, tries, req_id)
  values (ph, encode(digest(ph || ':' || code, 'sha256'), 'hex'), now(), 0, req)
  on conflict (phone) do update set code_hash = excluded.code_hash, sent_at = now(), tries = 0, req_id = excluded.req_id;
  insert into public.otp_sends (phone, ip) values (ph, v_ip);
  delete from public.otp_sends where created_at < now() - interval '3 days';
  return jsonb_build_object('ok', true, 'req', req);
end $function$;

-- 2. (15.12) Group orders: the kitchen button and the organizer's "send without
--    who hasn't paid" always send the paid orders, even while someone is on the
--    card page. That order is not cancelled; if it is paid later it reaches the
--    kitchen on its own (group_late_member below).
CREATE OR REPLACE FUNCTION public.kitchen_send_group(p_group uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare g public.order_groups; v_bon int; v_first uuid; r record;
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'kitchen')) then
    raise exception 'forbidden';
  end if;
  select * into g from public.order_groups where id = p_group for update;
  if g.id is null then raise exception 'not_found'; end if;
  if g.status not in ('open', 'locked') then
    return jsonb_build_object('ok', true, 'sent', g.status = 'sent');
  end if;
  if not exists (select 1 from public.orders where group_id = g.id
                 and status not in ('pending_payment', 'cancelled', 'payment_failed')) then
    raise exception 'nobody_paid';
  end if;
  update public.order_groups set status = 'locked', locked_at = coalesce(locked_at, now()), stuck_ack_at = now() where id = g.id;
  -- Cancel unpaid orders, except one whose payment page is open right now.
  update public.orders o set status = 'cancelled'
   where o.group_id = g.id and o.status = 'pending_payment' and not public.group_order_in_payment(o);
  if public.group_try_release(g.id) then
    return jsonb_build_object('ok', true, 'sent', true);
  end if;
  -- Still blocked only by a payment in progress: send the paid orders now.
  select * into g from public.order_groups where id = p_group for update;
  if g.status <> 'locked' then
    return jsonb_build_object('ok', true, 'sent', g.status = 'sent');
  end if;
  select min(bon_queue_number) into v_bon from public.orders where group_id = g.id and status not in ('cancelled', 'payment_failed');
  select id into v_first from public.orders where group_id = g.id and status = 'new' order by created_at limit 1;
  if v_first is null then raise exception 'nobody_paid'; end if;
  update public.orders set group_hold = false, bon_queue_number = coalesce(v_bon, bon_queue_number)
   where group_id = g.id and status not in ('cancelled', 'payment_failed');
  update public.order_groups set status = 'sent', sent_at = now() where id = g.id;
  for r in select id from public.orders where group_id = g.id and status = 'new' order by created_at loop
    begin perform public.eta_record(r.id); exception when others then null; end;
  end loop;
  begin
    perform net.http_post(
      url := 'https://kdkcygokopwvutwvrgnp.supabase.co/functions/v1/notify-kitchen-new-order',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', public.get_webhook_secret()),
      body := jsonb_build_object('order_id', v_first::text));
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'sent', true);
end $function$;
REVOKE ALL ON FUNCTION public.kitchen_send_group(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.kitchen_send_group(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.group_send_without_unpaid(p_code text, p_secret text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare g public.order_groups; v_bon int; v_first uuid; r record;
begin
  select * into g from public.order_groups where code = upper(trim(p_code)) for update;
  if g.id is null or not public.group_is_organizer(g, p_secret) then raise exception 'not_organizer'; end if;
  if g.status not in ('open', 'locked') then raise exception 'group_closed'; end if;
  if not exists (select 1 from public.orders where group_id = g.id
                 and status not in ('pending_payment', 'cancelled', 'payment_failed')) then
    raise exception 'nobody_paid';
  end if;
  update public.order_groups set status = 'locked', locked_at = coalesce(locked_at, now()) where id = g.id;
  update public.orders o set status = 'cancelled'
   where o.group_id = g.id and o.status = 'pending_payment' and not public.group_order_in_payment(o);
  if public.group_try_release(g.id) then
    return jsonb_build_object('ok', true, 'sent', true);
  end if;
  select * into g from public.order_groups where id = g.id for update;
  if g.status <> 'locked' then
    return jsonb_build_object('ok', true, 'sent', g.status = 'sent');
  end if;
  select min(bon_queue_number) into v_bon from public.orders where group_id = g.id and status not in ('cancelled', 'payment_failed');
  select id into v_first from public.orders where group_id = g.id and status = 'new' order by created_at limit 1;
  if v_first is null then raise exception 'nobody_paid'; end if;
  update public.orders set group_hold = false, bon_queue_number = coalesce(v_bon, bon_queue_number)
   where group_id = g.id and status not in ('cancelled', 'payment_failed');
  update public.order_groups set status = 'sent', sent_at = now() where id = g.id;
  for r in select id from public.orders where group_id = g.id and status = 'new' order by created_at loop
    begin perform public.eta_record(r.id); exception when others then null; end;
  end loop;
  begin
    perform net.http_post(
      url := 'https://kdkcygokopwvutwvrgnp.supabase.co/functions/v1/notify-kitchen-new-order',
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-internal-secret', public.get_webhook_secret()),
      body := jsonb_build_object('order_id', v_first::text));
  exception when others then null; end;
  return jsonb_build_object('ok', true, 'sent', true);
end $function$;

-- 3. (15.12) Late member: their group was already sent without them and they
--    pay later. The order goes to the kitchen on its own (new bon, normal
--    kitchen alert). If they chose "with the group" (the default), on the same
--    business day its note says which group it belongs to.
ALTER TABLE public.order_group_members ADD COLUMN IF NOT EXISTS late_separate boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.group_late_member()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g public.order_groups; v_bon int; v_separate boolean;
begin
  if old.status <> 'pending_payment' or new.status in ('pending_payment', 'cancelled', 'payment_failed')
     or new.group_id is null then
    return new;
  end if;
  select * into g from public.order_groups where id = new.group_id;
  if g.id is null or g.status <> 'sent' then return new; end if;
  select coalesce(m.late_separate, false) into v_separate from public.order_group_members m
   where m.group_id = g.id and m.order_id = new.id;
  select min(bon_queue_number) into v_bon from public.orders
   where group_id = g.id and id <> new.id and status not in ('cancelled', 'payment_failed', 'pending_payment');
  if not coalesce(v_separate, false)
     and ((coalesce(g.sent_at, g.created_at) - interval '6 hours') at time zone 'Asia/Jerusalem')::date
       = ((now() - interval '6 hours') at time zone 'Asia/Jerusalem')::date then
    new.notes := trim(both ' ' from coalesce(new.notes, '') || ' (שייך לקבוצה של ' || coalesce(g.organizer_name, '')
                 || coalesce(', בון ' || v_bon::text, '') || ')');
  end if;
  new.group_id := null;
  new.group_hold := false;
  new.bon_queue_number := null;
  return new;
end $function$;
REVOKE ALL ON FUNCTION public.group_late_member() FROM public, anon, authenticated;

DROP TRIGGER IF EXISTS group_late_member ON public.orders;
CREATE TRIGGER group_late_member BEFORE UPDATE OF status ON public.orders
  FOR EACH ROW WHEN (old.status = 'pending_payment' and new.group_id is not null)
  EXECUTE FUNCTION public.group_late_member();

-- The late member (or the organizer) says how their order goes: with the
-- group (labelled) or separately (a plain order). Only while the group is
-- already sent and the order is still unpaid.
CREATE OR REPLACE FUNCTION public.group_late_choice(p_code text, p_order uuid, p_secret text, p_separate boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare g public.order_groups;
begin
  select * into g from public.order_groups where code = upper(trim(p_code));
  if g.id is null then raise exception 'not_found'; end if;
  if not public.group_is_organizer(g, p_secret)
     and not exists (select 1 from public.order_group_members m
                     where m.group_id = g.id and m.order_id = p_order and m.token_hash = public.group_hash(p_secret)) then
    raise exception 'not_allowed';
  end if;
  if g.status <> 'sent' then raise exception 'group_not_sent'; end if;
  if not exists (select 1 from public.orders o where o.id = p_order and o.group_id = g.id and o.status = 'pending_payment') then
    raise exception 'not_unpaid';
  end if;
  update public.order_group_members set late_separate = coalesce(p_separate, false)
   where group_id = g.id and order_id = p_order;
  return jsonb_build_object('ok', true);
end $function$;
REVOKE ALL ON FUNCTION public.group_late_choice(text, uuid, text, boolean) FROM public;
GRANT EXECUTE ON FUNCTION public.group_late_choice(text, uuid, text, boolean) TO anon, authenticated;

-- 4. (15.12) Push sign-ups. Only logged-in kitchen staff or an admin may
--    register a kitchen device. Customer order-status sign-ups check the order
--    through a server function, because visitors cannot read orders (since
--    15.07 every customer sign-up had failed).
CREATE OR REPLACE FUNCTION public.push_caller_is_staff()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select auth.uid() is not null and (public.has_role(auth.uid(), 'admin'::app_role) or public.has_role(auth.uid(), 'kitchen'::app_role));
$function$;
REVOKE ALL ON FUNCTION public.push_caller_is_staff() FROM public;
GRANT EXECUTE ON FUNCTION public.push_caller_is_staff() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.push_sub_order_ok(p_order uuid, p_phone text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.orders o
    where o.id = p_order
      and o.created_at > now() - interval '48 hours'
      and (p_phone is null or o.customer_phone = p_phone)
  );
$function$;
REVOKE ALL ON FUNCTION public.push_sub_order_ok(uuid, text) FROM public;
GRANT EXECUTE ON FUNCTION public.push_sub_order_ok(uuid, text) TO anon, authenticated;

DROP POLICY IF EXISTS "Only staff can register kitchen devices" ON public.push_subscriptions;
CREATE POLICY "Only staff can register kitchen devices" ON public.push_subscriptions
  AS RESTRICTIVE FOR INSERT TO anon, authenticated
  WITH CHECK (((is_kitchen IS NOT TRUE) AND (receives_daily_summary IS NOT TRUE)) OR public.push_caller_is_staff());

DROP POLICY IF EXISTS "Anyone can subscribe to push" ON public.push_subscriptions;
CREATE POLICY "Anyone can subscribe to push" ON public.push_subscriptions
  FOR INSERT TO anon, authenticated
  WITH CHECK ((endpoint IS NOT NULL) AND (length(endpoint) < 2000) AND (for_reopen IS NOT TRUE)
    AND (((order_id IS NULL) AND (customer_phone IS NULL))
         OR ((order_id IS NOT NULL) AND public.push_sub_order_ok(order_id, customer_phone))));
