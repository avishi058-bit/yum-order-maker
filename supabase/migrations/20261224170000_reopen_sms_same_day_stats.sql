-- "עדכנו אותי כשנפתח" - owner's rules (24.12):
-- 1. A request is good for its own business day only (Israel, day starts 06:00).
--    If we don't open that day, no SMS the next day.
-- 2. Every opening is logged with how many SMS went out (reopen_sms_runs).
-- 3. The kitchen screen reads only counts (reopen_sms_staff_stats), never phones or names.

create table if not exists public.reopen_sms_runs (
  id bigserial primary key,
  opened_at timestamptz not null default now(),
  sent_count integer not null
);
alter table public.reopen_sms_runs enable row level security;

create or replace function public.reopen_sms_send_all()
returns integer language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare v_mode text; v_url text; v_tests text; r record; n int := 0;
  v_day date := ((now() - interval '6 hours') at time zone 'Asia/Jerusalem')::date;
begin
  select value into v_mode from public.internal_config where key = 'sms_ready_mode';
  if coalesce(v_mode, 'off') = 'off' then return 0; end if;
  v_url := public.staff_config('staff_worker_url');
  if v_url is null then return 0; end if;
  select coalesce(value, '') into v_tests from public.internal_config where key = 'sms_test_phones';
  for r in
    update public.reopen_sms set sent_at = now()
     where sent_at is null
       and ((requested_at - interval '6 hours') at time zone 'Asia/Jerusalem')::date = v_day
       and (v_mode <> 'test' or position(phone in coalesce(v_tests, '')) > 0)
    returning phone, name
  loop
    begin
      perform net.http_post(url := v_url || '/sms/reopen',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('phone', r.phone, 'name', r.name,
                  'vapid_private', public.staff_config('staff_vapid_private')));
      n := n + 1;
    exception when others then null;
    end;
  end loop;
  insert into public.reopen_sms_runs (sent_count) values (n);
  return n;
end $f$;

create or replace function public.reopen_sms_staff_stats()
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare v_day date := ((now() - interval '6 hours') at time zone 'Asia/Jerusalem')::date;
  v_last_at timestamptz; v_last_n integer;
begin
  if not (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'kitchen')) then
    return null;
  end if;
  select opened_at, sent_count into v_last_at, v_last_n from public.reopen_sms_runs order by opened_at desc limit 1;
  return jsonb_build_object(
    'waiting', (select count(*) from public.reopen_sms
                 where sent_at is null
                   and ((requested_at - interval '6 hours') at time zone 'Asia/Jerusalem')::date = v_day),
    'last_opened_at', v_last_at,
    'last_sent', v_last_n);
end $f$;

revoke execute on function public.reopen_sms_send_all() from public, anon, authenticated;
revoke execute on function public.reopen_sms_staff_stats() from public, anon;
grant execute on function public.reopen_sms_staff_stats() to authenticated;
