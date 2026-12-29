-- Run in production on 30.12.2026 with the owner's OK (after game_plays.sql); safe to run again. One transaction.
-- Kept here as a record only: do not move it into a migrations folder.
--
-- Where people leave the kitchen game (bon): every row of game_plays also says which shift it was and how it ended.
-- Still anonymous: no device or player is kept. The phone says by itself whether this is its first time on that shift.
--
--   shift       : sun, mon, tue, wed, thu, sat, fast, pesach, free
--   first_shift : this phone's first time on this shift
--   result      : passed (a star or more), failed (lost), left (went out in the middle).
--                 A shift with no end at all (ended_at is null) is also someone who left.
--   stars       : 0-3
--   served      : dishes served
--
-- The site works before and after this file: the new arguments have defaults, so the older site's calls stay the same,
-- and the newer site falls back to them while the functions here are not there. An unknown value is kept as null.

begin;

alter table public.game_plays
  add column if not exists shift text,
  add column if not exists first_shift boolean,
  add column if not exists result text,
  add column if not exists stars smallint,
  add column if not exists served smallint;

-- One function of each name, or the api cannot choose between them.
drop function if exists public.game_play(text, boolean, boolean);
drop function if exists public.game_play_end(uuid);

create or replace function public.game_play(p_game text, p_first boolean, p_today boolean,
    p_shift text default null, p_first_shift boolean default null)
returns uuid language plpgsql security definer set search_path to '' as $f$
declare v uuid; v_shift text;
begin
  if p_game is null or p_game not in ('field', 'catch', 'cow', 'bon', 'tube', 'battle', 'courier') then return null; end if;
  -- Against floods only.
  if (select count(*) from public.game_plays where started_at > now() - interval '1 hour') >= 5000 then return null; end if;
  if p_game = 'bon' and p_shift in ('sun', 'mon', 'tue', 'wed', 'thu', 'sat', 'fast', 'pesach', 'free') then v_shift := p_shift; end if;
  insert into public.game_plays (game, first_ever, first_today, shift, first_shift)
    values (p_game, coalesce(p_first, false), coalesce(p_today, false), v_shift,
            case when v_shift is not null then p_first_shift end) returning id into v;
  return v;
end $f$;

create or replace function public.game_play_end(p_id uuid,
    p_result text default null, p_stars numeric default null, p_served numeric default null)
returns void language sql security definer set search_path to '' as $f$
  update public.game_plays set ended_at = now(),
         result = case when game = 'bon' and p_result in ('passed', 'failed', 'left') then p_result end,
         stars = case when game = 'bon' and p_stars in (0, 1, 2, 3) then p_stars::smallint end,
         served = case when game = 'bon' and p_served between 0 and 10000 then round(p_served)::smallint end
   where id = p_id and ended_at is null and started_at > now() - interval '1 hour';
$f$;

do $g$ declare f text; begin
  foreach f in array array['game_play(text, boolean, boolean, text, boolean)', 'game_play_end(uuid, text, numeric, numeric)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
end $g$;

notify pgrst, 'reload schema';

commit;

-- Reading the numbers. A row with no end counts as left only after an hour; before that it may still be played.
-- Seconds are by the clock from start to end, also while the phone was locked or on another app.
--
-- (1) The funnel by shift, in the order of the week. first_time_phones is the number of phones that started the shift.
-- select s.shift,
--        count(*) filter (where p.first_shift) as first_time_phones,
--        count(*) as plays,
--        count(*) filter (where p.result = 'passed') as passed,
--        count(*) filter (where p.result = 'failed') as failed,
--        count(*) filter (where p.result = 'left' or (p.ended_at is null and p.started_at < now() - interval '1 hour')) as left_in_middle,
--        round(avg(extract(epoch from p.ended_at - p.started_at))) as avg_seconds,
--        round(avg(p.served) filter (where p.result = 'left'), 1) as avg_dishes_when_left
--   from unnest(array['sun', 'mon', 'tue', 'wed', 'thu', 'sat', 'fast', 'pesach', 'free']) with ordinality as s(shift, n)
--   join public.game_plays p on p.shift = s.shift and p.game = 'bon'
--  group by s.shift, s.n
--  order by s.n;
--
-- (2) How far into the first shift (Sunday) people leave. "no time" = left without the end reaching the server.
-- select case when ended_at is null then 'no time'
--             when ended_at - started_at < interval '15 seconds' then '0-15'
--             when ended_at - started_at < interval '30 seconds' then '15-30'
--             when ended_at - started_at < interval '60 seconds' then '30-60'
--             else '60+' end as seconds,
--        count(*) as left_in_middle,
--        count(*) filter (where first_shift) as of_them_first_time
--   from public.game_plays
--  where game = 'bon' and shift = 'sun'
--    and (result = 'left' or (ended_at is null and started_at < now() - interval '1 hour'))
--  group by 1
--  order by min(coalesce(ended_at - started_at, interval '1 day'));
