-- Run in production through the Lovable database tool, first on 24.12.2026.
-- Kept here as a record only: do not move it into a migrations folder.

-- A contest in the tractor game: the highest score by the closing time wins
-- (owner's rules, 24.12: until 20:00, the prize is a burger).
--
-- game_contest : the contest, its leaders, and the asking device's own place.
-- game_start   : opens a run. The clock is the server's, so a score that could not
--                be reached in that time is refused.
-- game_finish  : closes a run once, and only until the closing time.
-- game_enter   : joins with a name; the run just played can be counted.
-- Entry and run ids are random uuids known only to that device. Tables have no
-- policies: everything goes through these functions. No phone or email is kept.

create table if not exists public.game_contests (
  id uuid primary key default gen_random_uuid(),
  game text not null,
  prize text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null
);
create table if not exists public.game_entries (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.game_contests (id),
  name text not null,
  best integer not null default 0,
  best_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists game_entries_name on public.game_entries (contest_id, lower(name));
create table if not exists public.game_runs (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.game_contests (id),
  entry_id uuid references public.game_entries (id),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score integer
);
create index if not exists game_runs_started on public.game_runs (started_at);

alter table public.game_contests enable row level security;
alter table public.game_entries enable row level security;
alter table public.game_runs enable row level security;

create or replace function public.game_contest(p_game text, p_entry uuid default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare c public.game_contests; me public.game_entries; v_top jsonb; v_rank int;
begin
  select * into c from public.game_contests
   where game = p_game and starts_at <= now() and ends_at > now() - interval '20 hours'
   order by ends_at desc limit 1;
  if c.id is null then return null; end if;
  select jsonb_agg(jsonb_build_object('name', t.name, 'score', t.best) order by t.best desc, t.best_at) into v_top
    from (select name, best, best_at from public.game_entries where contest_id = c.id and best > 0
           order by best desc, best_at limit 3) t;
  select * into me from public.game_entries where id = p_entry and contest_id = c.id;
  if me.best > 0 then
    select count(*) + 1 into v_rank from public.game_entries e
     where e.contest_id = c.id and (e.best > me.best or (e.best = me.best and e.best_at < me.best_at));
  end if;
  return jsonb_build_object('prize', c.prize, 'ends', c.ends_at, 'over', now() >= c.ends_at,
    'top', coalesce(v_top, '[]'::jsonb),
    'me', case when me.id is null then null else jsonb_build_object('name', me.name, 'score', me.best, 'rank', v_rank) end);
end $f$;

create or replace function public.game_start(p_game text, p_entry uuid default null)
returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare c uuid; v_run uuid;
begin
  select id into c from public.game_contests where game = p_game and starts_at <= now() and ends_at > now()
   order by ends_at desc limit 1;
  if c is null then return null; end if;
  -- Against floods only.
  if (select count(*) from public.game_runs where started_at > now() - interval '1 hour') >= 5000 then return null; end if;
  insert into public.game_runs (contest_id, entry_id)
    values (c, (select id from public.game_entries where id = p_entry and contest_id = c)) returning id into v_run;
  return v_run;
end $f$;

create or replace function public.game_finish(p_run uuid, p_score integer)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; v_sec numeric;
begin
  select * into r from public.game_runs where id = p_run for update;
  if r.id is null then return 'refused'; end if;
  if r.finished_at is not null then return case when r.score is null then 'refused' else 'ok' end; end if;
  if now() >= (select ends_at from public.game_contests where id = r.contest_id) then return 'late'; end if;
  v_sec := extract(epoch from now() - r.started_at);
  -- Even a perfect player collects under 3.7 burgers a second.
  if p_score is null or p_score < 0 or p_score > v_sec * 4 + 8 or v_sec > 2400 then
    update public.game_runs set finished_at = now() where id = p_run;
    return 'refused';
  end if;
  update public.game_runs set finished_at = now(), score = p_score where id = p_run;
  update public.game_entries set best = p_score, best_at = now() where id = r.entry_id and best < p_score;
  return 'ok';
end $f$;

create or replace function public.game_enter(p_game text, p_name text, p_run uuid default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c uuid; v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')); e uuid; r public.game_runs;
begin
  select id into c from public.game_contests where game = p_game and starts_at <= now() and ends_at > now()
   order by ends_at desc limit 1;
  if c is null then return jsonb_build_object('error', 'התחרות נגמרה'); end if;
  if char_length(v_name) < 2 or char_length(v_name) > 20 then return jsonb_build_object('error', 'השם צריך להיות בין 2 ל-20 תווים'); end if;
  if (select count(*) from public.game_entries where contest_id = c) >= 5000 then return jsonb_build_object('error', 'אי אפשר להצטרף כרגע'); end if;
  insert into public.game_entries (contest_id, name) values (c, v_name) on conflict do nothing returning id into e;
  if e is null then return jsonb_build_object('error', 'השם הזה כבר בתחרות. הוסיפו שם משפחה או כינוי'); end if;
  select * into r from public.game_runs where id = p_run and contest_id = c for update;
  if r.id is not null and r.entry_id is null then
    update public.game_runs set entry_id = e where id = r.id;
    if r.score > 0 then update public.game_entries set best = r.score, best_at = r.finished_at where id = e; end if;
  end if;
  return jsonb_build_object('entry', e);
end $f$;

do $g$ declare f text; begin
  foreach f in array array['game_contest(text, uuid)', 'game_start(text, uuid)', 'game_finish(uuid, integer)', 'game_enter(text, text, uuid)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $g$;

insert into public.game_contests (game, prize, ends_at)
select 'tractor', 'המבורגר', '2026-12-24 20:00:00+02'
 where not exists (select 1 from public.game_contests where game = 'tractor' and ends_at = '2026-12-24 20:00:00+02');

-- 24.12, later: a weekly contest, a prize for second place, winners shown for a week.
alter table public.game_contests add column if not exists prize2 text, add column if not exists prize3 text;
create or replace function public.game_contest(p_game text, p_entry uuid default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare c public.game_contests; me public.game_entries; v_top jsonb; v_rank int;
begin
  select * into c from public.game_contests
   where game = p_game and starts_at <= now() and ends_at > now() - interval '7 days'
   order by ends_at desc limit 1;
  if c.id is null then return null; end if;
  select jsonb_agg(jsonb_build_object('name', t.name, 'score', t.best) order by t.best desc, t.best_at) into v_top
    from (select name, best, best_at from public.game_entries where contest_id = c.id and best > 0
           order by best desc, best_at limit 3) t;
  select * into me from public.game_entries where id = p_entry and contest_id = c.id;
  if me.best > 0 then
    select count(*) + 1 into v_rank from public.game_entries e
     where e.contest_id = c.id and (e.best > me.best or (e.best = me.best and e.best_at < me.best_at));
  end if;
  return jsonb_build_object('prize', c.prize, 'prize2', c.prize2, 'prize3', c.prize3, 'ends', c.ends_at, 'over', now() >= c.ends_at,
    'top', coalesce(v_top, '[]'::jsonb),
    'me', case when me.id is null then null else jsonb_build_object('name', me.name, 'score', me.best, 'rank', v_rank) end);
end $f$;
update public.game_contests set prize = 'עסקית', prize2 = 'צ''יפס', prize3 = 'שתייה', ends_at = '2026-12-31 20:00:00+02'
 where game = 'tractor' and ends_at = '2026-12-24 20:00:00+02';

-- With the levels: golden burgers and the magnet let a perfect player collect a little faster.
create or replace function public.game_finish(p_run uuid, p_score integer)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; v_sec numeric;
begin
  select * into r from public.game_runs where id = p_run for update;
  if r.id is null then return 'refused'; end if;
  if r.finished_at is not null then return case when r.score is null then 'refused' else 'ok' end; end if;
  if now() >= (select ends_at from public.game_contests where id = r.contest_id) then return 'late'; end if;
  v_sec := extract(epoch from now() - r.started_at);
  -- Even a perfect player collects under 4 burgers a second, treats included.
  if p_score is null or p_score < 0 or p_score > v_sec * 5 + 10 or v_sec > 2400 then
    update public.game_runs set finished_at = now() where id = p_run;
    return 'refused';
  end if;
  update public.game_runs set finished_at = now(), score = p_score where id = p_run;
  update public.game_entries set best = p_score, best_at = now() where id = r.entry_id and best < p_score;
  return 'ok';
end $f$;

-- 24.12, 19:05: one player took two places ("דוד סמיט" and "דוד סמיט 1").
-- A merged entry keeps working on its own device, but plays for the entry it was merged into.
alter table public.game_entries add column if not exists merged_into uuid references public.game_entries (id);

create or replace function public.game_entry_of(p_entry uuid)
returns uuid language sql stable security definer set search_path to 'public' as $f$
  select coalesce(merged_into, id) from public.game_entries where id = p_entry;
$f$;
revoke execute on function public.game_entry_of(uuid) from public, anon, authenticated;

-- The same name with a digit, a dot, a space or one letter changed is the same name.
create or replace function public.game_same_name(a text, b text)
returns boolean language plpgsql immutable set search_path to 'public' as $f$
declare x text := regexp_replace(lower(a), '[^א-תa-z]', '', 'g'); y text := regexp_replace(lower(b), '[^א-תa-z]', '', 'g'); n int; p int := 0; s int := 0;
begin
  if x = '' or y = '' then return lower(btrim(a)) = lower(btrim(b)); end if;
  if x = y then return true; end if;
  n := greatest(length(x), length(y));
  if n < 6 or abs(length(x) - length(y)) > 1 then return false; end if;
  while p < least(length(x), length(y)) and substr(x, p + 1, 1) = substr(y, p + 1, 1) loop p := p + 1; end loop;
  while s < least(length(x), length(y)) - p and substr(x, length(x) - s, 1) = substr(y, length(y) - s, 1) loop s := s + 1; end loop;
  return p + s >= n - 1;
end $f$;
create or replace function public.game_contest(p_game text, p_entry uuid default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare c public.game_contests; me public.game_entries; v_top jsonb; v_rank int;
begin
  select * into c from public.game_contests
   where game = p_game and starts_at <= now() and ends_at > now() - interval '7 days'
   order by ends_at desc limit 1;
  if c.id is null then return null; end if;
  select jsonb_agg(jsonb_build_object('name', t.name, 'score', t.best) order by t.best desc, t.best_at) into v_top
    from (select name, best, best_at from public.game_entries where contest_id = c.id and best > 0
           order by best desc, best_at limit 3) t;
  select * into me from public.game_entries where id = public.game_entry_of(p_entry) and contest_id = c.id;
  if me.best > 0 then
    select count(*) + 1 into v_rank from public.game_entries e
     where e.contest_id = c.id and (e.best > me.best or (e.best = me.best and e.best_at < me.best_at));
  end if;
  return jsonb_build_object('prize', c.prize, 'prize2', c.prize2, 'prize3', c.prize3, 'ends', c.ends_at, 'over', now() >= c.ends_at,
    'top', coalesce(v_top, '[]'::jsonb),
    'me', case when me.id is null then null else jsonb_build_object('name', me.name, 'score', me.best, 'rank', v_rank) end);
end $f$;
create or replace function public.game_start(p_game text, p_entry uuid default null)
returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare c uuid; v_run uuid;
begin
  select id into c from public.game_contests where game = p_game and starts_at <= now() and ends_at > now()
   order by ends_at desc limit 1;
  if c is null then return null; end if;
  -- Against floods only.
  if (select count(*) from public.game_runs where started_at > now() - interval '1 hour') >= 5000 then return null; end if;
  insert into public.game_runs (contest_id, entry_id)
    values (c, (select id from public.game_entries where id = public.game_entry_of(p_entry) and contest_id = c)) returning id into v_run;
  return v_run;
end $f$;
create or replace function public.game_enter(p_game text, p_name text, p_run uuid default null)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare c uuid; v_name text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')); e uuid; r public.game_runs;
begin
  select id into c from public.game_contests where game = p_game and starts_at <= now() and ends_at > now()
   order by ends_at desc limit 1;
  if c is null then return jsonb_build_object('error', 'התחרות נגמרה'); end if;
  if char_length(v_name) < 2 or char_length(v_name) > 20 then return jsonb_build_object('error', 'השם צריך להיות בין 2 ל-20 תווים'); end if;
  if (select count(*) from public.game_entries where contest_id = c) >= 5000 then return jsonb_build_object('error', 'אי אפשר להצטרף כרגע'); end if;
  perform pg_advisory_xact_lock(hashtext('game_enter'));
  if exists (select 1 from public.game_entries g where g.contest_id = c and public.game_same_name(g.name, v_name)) then
    return jsonb_build_object('error', 'השם הזה כבר בתחרות. הוסיפו שם משפחה או כינוי');
  end if;
  insert into public.game_entries (contest_id, name) values (c, v_name) on conflict do nothing returning id into e;
  if e is null then return jsonb_build_object('error', 'השם הזה כבר בתחרות. הוסיפו שם משפחה או כינוי'); end if;
  select * into r from public.game_runs where id = p_run and contest_id = c for update;
  if r.id is not null and r.entry_id is null then
    update public.game_runs set entry_id = e where id = r.id;
    if r.score > 0 then update public.game_entries set best = r.score, best_at = r.finished_at where id = e; end if;
  end if;
  return jsonb_build_object('entry', e);
end $f$;

do $m$ declare keep uuid; extra uuid; begin
  select id into keep from public.game_entries where name = 'דוד סמיט' and merged_into is null;
  select id into extra from public.game_entries where name = 'דוד סמיט 1' and merged_into is null;
  if keep is null or extra is null then return; end if;
  update public.game_entries k set best = e.best, best_at = e.best_at from public.game_entries e where k.id = keep and e.id = extra and e.best > k.best;
  update public.game_runs set entry_id = keep where entry_id = extra;
  update public.game_entries set best = 0, best_at = null, merged_into = keep where id = extra;
end $m$;

-- 24.12, 19:40: the table shows the first five ("leaders"); "top" stays three for pages opened before.
create or replace function public.game_contest(p_game text, p_entry uuid default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare c public.game_contests; me public.game_entries; v_top jsonb; v_rank int;
begin
  select * into c from public.game_contests
   where game = p_game and starts_at <= now() and ends_at > now() - interval '7 days'
   order by ends_at desc limit 1;
  if c.id is null then return null; end if;
  select jsonb_agg(jsonb_build_object('name', t.name, 'score', t.best) order by t.best desc, t.best_at) into v_top
    from (select name, best, best_at from public.game_entries where contest_id = c.id and best > 0
           order by best desc, best_at limit 5) t;
  select * into me from public.game_entries where id = public.game_entry_of(p_entry) and contest_id = c.id;
  if me.best > 0 then
    select count(*) + 1 into v_rank from public.game_entries e
     where e.contest_id = c.id and (e.best > me.best or (e.best = me.best and e.best_at < me.best_at));
  end if;
  return jsonb_build_object('prize', c.prize, 'prize2', c.prize2, 'prize3', c.prize3, 'ends', c.ends_at, 'over', now() >= c.ends_at,
    'top', coalesce(jsonb_path_query_array(v_top, '$[0 to 2]'), '[]'::jsonb), 'leaders', coalesce(v_top, '[]'::jsonb),
    'me', case when me.id is null then null else jsonb_build_object('name', me.name, 'score', me.best, 'rank', v_rank) end);
end $f$;

-- 24.12, 20:15: how each game was played, to look into suspicious scores (docs in gameContest.ts, saveCheck).
-- Written once, within 10 minutes of the end of the run; read only by the owner, through the database.
alter table public.game_runs add column if not exists play jsonb;
create or replace function public.game_check(p_run uuid, p_data jsonb)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 60000 then return false; end if;
  update public.game_runs set play = p_data
   where id = p_run and play is null and finished_at > now() - interval '10 minutes';
  return found;
end $f$;
revoke execute on function public.game_check(uuid, jsonb) from public;
grant execute on function public.game_check(uuid, jsonb) to anon, authenticated;

-- 24.12, 21:15: no software in the contest. The owner: never disqualify a real person. So a game is out only when
-- most of its taps are marked by the browser as made by a program (a finger or a mouse never is), or when the
-- browser itself is a driven one. A game without this data still counts; it is only looked at before a prize.
-- A disqualified score stays in "claimed", so it can be given back.
alter table public.game_runs add column if not exists claimed integer;
create or replace function public.game_bot(p jsonb)
returns boolean language sql immutable set search_path to 'public' as $f$
  select case when jsonb_typeof(p) is distinct from 'object' then false
    else coalesce(p->'auto' = 'true'::jsonb, false)
      or (jsonb_typeof(p->'fake') = 'number' and jsonb_typeof(p->'n') = 'number'
          and (p->>'fake')::numeric >= 3 and (p->>'fake')::numeric * 2 > (p->>'n')::numeric) end;
$f$;
create or replace function public.game_void(p_run uuid)
returns void language plpgsql security definer set search_path to 'public' as $f$
declare e uuid;
begin
  update public.game_runs set claimed = score, score = null where id = p_run and score is not null returning entry_id into e;
  if e is null then return; end if;
  update public.game_entries g set
    best = coalesce((select max(score) from public.game_runs where entry_id = e), 0),
    best_at = (select finished_at from public.game_runs where entry_id = e and score > 0 order by score desc, finished_at limit 1)
   where g.id = e;
end $f$;
revoke execute on function public.game_bot(jsonb) from public, anon, authenticated;
revoke execute on function public.game_void(uuid) from public, anon, authenticated;

create or replace function public.game_check(p_run uuid, p_data jsonb)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  if p_data is null or jsonb_typeof(p_data) <> 'object' or length(p_data::text) > 60000 then return false; end if;
  update public.game_runs set play = p_data
   where id = p_run and play is null and finished_at > now() - interval '10 minutes';
  if not found then return false; end if;
  if public.game_bot(p_data) then perform public.game_void(p_run); end if;
  return true;
end $f$;

-- The score together with how it was played, so that the answer can say "fake" at once.
create or replace function public.game_finish(p_run uuid, p_score integer, p_play jsonb)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare v text := public.game_finish(p_run, p_score);
begin
  if v = 'ok' then perform public.game_check(p_run, p_play); end if;
  if exists (select 1 from public.game_runs where id = p_run and claimed is not null and score is null) then return 'fake'; end if;
  return v;
end $f$;
revoke execute on function public.game_finish(uuid, integer, jsonb) from public;
grant execute on function public.game_finish(uuid, integer, jsonb) to anon, authenticated;

-- The games already played by a program leave the contest; the player keeps his best honest game.
do $m$ declare r uuid; begin
  for r in select id from public.game_runs where score is not null and public.game_bot(play) loop perform public.game_void(r); end loop;
end $m$;
notify pgrst, 'reload schema';
