-- NOT run yet. To be run once in production, with the owner's OK; safe to run again.
-- Kept here as a record only: do not move it into a migrations folder.
--
-- How many play each game: one anonymous row for every game played (src/lib/gamePlays.ts).
-- No device, player, phone or address is kept. The phone says by itself whether this is its first play of
-- that game ever, and its first today.
--
-- game_play     : a game started; returns the id of the row.
-- game_play_end : the game ended (or was left); written once, within an hour of the start.
-- The table has no policies and no grants: it is written only through these functions and read only by
-- the owner, through the database.

create table if not exists public.game_plays (
  id uuid primary key default gen_random_uuid(),
  game text not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  first_ever boolean not null default false,
  first_today boolean not null default false
);
create index if not exists game_plays_started on public.game_plays (started_at);
alter table public.game_plays enable row level security;
revoke all on table public.game_plays from public, anon, authenticated;

create or replace function public.game_play(p_game text, p_first boolean, p_today boolean)
returns uuid language plpgsql security definer set search_path to '' as $f$
declare v uuid;
begin
  if p_game is null or p_game not in ('field', 'catch', 'cow', 'bon', 'tube', 'battle', 'courier') then return null; end if;
  -- Against floods only.
  if (select count(*) from public.game_plays where started_at > now() - interval '1 hour') >= 5000 then return null; end if;
  insert into public.game_plays (game, first_ever, first_today)
    values (p_game, coalesce(p_first, false), coalesce(p_today, false)) returning id into v;
  return v;
end $f$;

create or replace function public.game_play_end(p_id uuid)
returns void language sql security definer set search_path to '' as $f$
  update public.game_plays set ended_at = now()
   where id = p_id and ended_at is null and started_at > now() - interval '1 hour';
$f$;

do $g$ declare f text; begin
  foreach f in array array['game_play(text, boolean, boolean)', 'game_play_end(uuid)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $g$;

notify pgrst, 'reload schema';

-- Reading the numbers (days are Israel days).
-- Game names: field = הטרקטור, catch = תופסים את ההזמנה, cow = הפרה, bon = הבונים, tube = המסלולים, battle = הקרב, courier = השליח.
-- "Players" are counted per game: one phone that played two games in a day is counted once in each.
-- Minutes count only games that reported their end (a closed page does not).
--
-- By day and game:
-- select (started_at at time zone 'Asia/Jerusalem')::date as day, game,
--        count(*) as plays,
--        count(*) filter (where first_today) as players,
--        count(*) filter (where first_ever) as new_players,
--        round((percentile_cont(0.5) within group (order by extract(epoch from ended_at - started_at)) / 60)::numeric, 1) as median_minutes,
--        round((sum(extract(epoch from ended_at - started_at)) / 60)::numeric, 1) as total_minutes
--   from public.game_plays
--  group by 1, 2
--  order by 1 desc, plays desc;
--
-- By game, all the time:
-- select game,
--        count(*) as plays,
--        count(*) filter (where first_ever) as players,
--        count(*) filter (where first_today) as player_days,
--        round((percentile_cont(0.5) within group (order by extract(epoch from ended_at - started_at)) / 60)::numeric, 1) as median_minutes,
--        round((sum(extract(epoch from ended_at - started_at)) / 60)::numeric, 1) as total_minutes
--   from public.game_plays
--  group by game
--  order by plays desc;
