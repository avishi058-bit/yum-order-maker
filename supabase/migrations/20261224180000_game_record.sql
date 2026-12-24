-- The tractor game: one record for all customers. Whoever beats it sets the new
-- record and wins free fries (owner's rules, 24.12).
--
-- game_status  : the record to show.
-- game_start   : opens a run. The clock is the server's, so a score that could
--                not be reached in that time is refused.
-- game_finish  : closes a run once. A score above the record becomes the record.
-- game_claim   : the winner proves his phone by SMS code (otp_verify) and gets the
--                prize. One prize per phone in 7 days, claimed within 24 hours.
-- game_prize   : state of a prize, by its secret id.
-- game_redeem  : uses the prize, exactly once.
-- The run and prize ids are random uuids known only to that device. Tables have no
-- policies: everything goes through these functions, and none returns a phone.

create table if not exists public.game_records (
  game text primary key,
  score integer not null,
  set_at timestamptz not null default now()
);
insert into public.game_records (game, score) values ('tractor', 600) on conflict (game) do nothing;

create table if not exists public.game_runs (
  id uuid primary key default gen_random_uuid(),
  game text not null references public.game_records (game),
  ip text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score integer,
  won boolean not null default false
);
create index if not exists game_runs_started on public.game_runs (started_at);

create table if not exists public.game_prizes (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null unique references public.game_runs (id),
  phone text not null,
  score integer not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '30 days',
  redeemed_at timestamptz
);
create index if not exists game_prizes_phone on public.game_prizes (phone, created_at);

alter table public.game_records enable row level security;
alter table public.game_runs enable row level security;
alter table public.game_prizes enable row level security;

create or replace function public.game_status(p_game text)
returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('record', score) from public.game_records where game = p_game;
$f$;

create or replace function public.game_start(p_game text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v_ip text; v_run uuid; v_rec int;
begin
  select score into v_rec from public.game_records where game = p_game;
  if v_rec is null then return jsonb_build_object('error', 'no game'); end if;
  begin
    v_ip := coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip',
                   split_part(current_setting('request.headers', true)::json->>'x-forwarded-for', ',', 1));
  exception when others then v_ip := null; end;
  -- Against floods only. Over the limit the game still works, without a chance at the record.
  if (select count(*) from public.game_runs where started_at > now() - interval '1 hour') >= 3000 then
    return jsonb_build_object('record', v_rec);
  end if;
  delete from public.game_runs r where r.started_at < now() - interval '2 days'
    and not exists (select 1 from public.game_prizes p where p.run_id = r.id);
  insert into public.game_runs (game, ip) values (p_game, v_ip) returning id into v_run;
  return jsonb_build_object('run', v_run, 'record', v_rec);
end $f$;

create or replace function public.game_finish(p_run uuid, p_score integer)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; v_rec int; v_sec numeric; v_won boolean := false;
begin
  select * into r from public.game_runs where id = p_run for update;
  if r.id is null then return jsonb_build_object('error', 'no run'); end if;
  -- The record row is locked, so two winners at once are handled one after the other.
  select score into v_rec from public.game_records where game = r.game for update;
  if r.finished_at is not null then return jsonb_build_object('record', v_rec, 'won', r.won); end if;
  v_sec := extract(epoch from now() - r.started_at);
  -- Even a perfect player collects under 3.7 burgers a second.
  if p_score > v_rec and p_score <= v_sec * 4 + 8 and v_sec < 2400 then
    v_won := true;
    update public.game_records set score = p_score, set_at = now() where game = r.game;
  end if;
  update public.game_runs set finished_at = now(), score = p_score, won = v_won where id = p_run;
  return jsonb_build_object('record', case when v_won then p_score else v_rec end, 'won', v_won);
end $f$;

create or replace function public.game_claim(p_run uuid, p_phone text, p_code text)
returns jsonb language plpgsql security definer set search_path to 'public', 'extensions' as $f$
declare r public.game_runs; ph text := public.otp_norm_phone(p_phone); v jsonb; pr public.game_prizes;
begin
  select * into r from public.game_runs where id = p_run for update;
  if r.id is null or not r.won or r.finished_at < now() - interval '24 hours' then
    return jsonb_build_object('error', 'הזכייה כבר לא בתוקף', 'gone', true);
  end if;
  select * into pr from public.game_prizes where run_id = p_run;
  if pr.id is not null then return jsonb_build_object('error', 'הפרס הזה כבר נלקח', 'gone', true); end if;
  v := public.otp_verify(p_phone, p_code);
  if not coalesce((v->>'ok')::boolean, false) then return jsonb_build_object('error', coalesce(v->>'error', 'קוד שגוי')); end if;
  perform pg_advisory_xact_lock(hashtext('game_prize:' || ph));
  if exists (select 1 from public.game_prizes where phone = ph and created_at > now() - interval '7 days') then
    return jsonb_build_object('error', 'כבר זכית השבוע. השיא החדש נרשם, והפרס הבא מחכה בשבוע הבא', 'gone', true);
  end if;
  insert into public.game_prizes (run_id, phone, score) values (p_run, ph, r.score) returning * into pr;
  return jsonb_build_object('ok', true, 'prize', pr.id, 'score', pr.score, 'expires', pr.expires_at);
end $f$;

create or replace function public.game_prize(p_prize uuid)
returns jsonb language sql stable security definer set search_path to 'public' as $f$
  select jsonb_build_object('score', score, 'expires', expires_at, 'redeemed', redeemed_at, 'expired', expires_at < now())
    from public.game_prizes where id = p_prize;
$f$;

create or replace function public.game_redeem(p_prize uuid)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare pr public.game_prizes;
begin
  update public.game_prizes set redeemed_at = now()
   where id = p_prize and redeemed_at is null and expires_at > now() returning * into pr;
  if pr.id is not null then return jsonb_build_object('ok', true, 'redeemed', pr.redeemed_at); end if;
  select * into pr from public.game_prizes where id = p_prize;
  return jsonb_build_object('ok', false, 'redeemed', pr.redeemed_at,
    'error', case when pr.id is null then 'הפרס לא נמצא' when pr.redeemed_at is not null then 'הפרס כבר מומש' else 'תוקף הפרס פג' end);
end $f$;

do $g$ declare f text; begin
  foreach f in array array['game_status(text)', 'game_start(text)', 'game_finish(uuid, integer)', 'game_claim(uuid, text, text)', 'game_prize(uuid)', 'game_redeem(uuid)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $g$;
