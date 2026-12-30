-- NOT run in production yet. Waits for the owner's OK. One transaction, safe to run again.
-- Runs BEFORE bon_contest.sql, which uses game_bon_bot from here. It does not need the contest: it can go live alone.
-- Kept here as a record only: do not move it into a migrations folder.
--
-- No software in the kitchen game ("סרוויס בבקתה"): a shift played by software brings no free drink.
--
--   game_bon_bot    : new. Was it software? The tractor's rule (game_bot: a driven browser, or most taps made by a script), and
--                     also when most of the clicks on the board were made by a script.
--   game_play_end   : one more argument, with a default: how the shift was touched (public/games-app/bon-touch.js). Only one
--                     yes/no of it is kept, in game_plays.bot. null: not known.
--   game_drink_gift : no code for a shift of software (the answer is {"bot": true}), nor for one that is known to be lost or left.
--                     A passed shift is enough from 15 seconds (it was 40, when only the time was known).
--
-- A real person is never refused for what is missing: a page saved from before, or signs that did not arrive, leave bot null
-- and the code is given. A finger, a mouse, a keyboard, a screen reader and a switch all make real events.
-- The site that is live now keeps working: its calls have one or four arguments, and it reads the new answer as "one more shift".

begin;

-- 1. The functions that are replaced must be the ones this file was written from (or this file's own, on a second run).
do $g$ declare q record; v text; begin
  for q in select * from (values
    ('game_play_end',   '8754736b965d1ce19389886b435b0de8',  '264987f237ba4a38881dcbf3cb35f432'),
    ('game_drink_gift', '004c1ced2ba6a9ddc4a33b1167a08bd1', 'ddd6b83419fdc008d4900463c59e191a')) as t(f, was, own) loop
    select string_agg(md5(regexp_replace(prosrc, '\s+', '', 'g')), ',') into v from pg_proc where proname = q.f and pronamespace = 'public'::regnamespace;
    if v is null or v not in (q.was, q.own) then raise exception 'bon_ai_block: % is not the version this file knows (%)', q.f, v; end if;
  end loop;
  if to_regprocedure('public.game_bot(jsonb)') is null then raise exception 'bon_ai_block: game_bot is missing (game_contest.sql)'; end if;
end $g$;

-- 2. The functions.
alter table public.game_plays add column if not exists bot boolean;

-- n: taps and keys, fake: of them made by a script, clicks: real clicks, soft: clicks of a script on the board, auto: a driven browser.
create or replace function public.game_bon_bot(p jsonb)
returns boolean language sql immutable set search_path to '' as $f$
  select public.game_bot(p) or case
    when jsonb_typeof(p) is distinct from 'object' then false
    when jsonb_typeof(p->'soft') = 'number' and jsonb_typeof(p->'n') = 'number' and jsonb_typeof(p->'fake') = 'number' and jsonb_typeof(p->'clicks') = 'number'
      then (p->>'soft')::numeric >= 3 and (p->>'soft')::numeric > greatest((p->>'n')::numeric - (p->>'fake')::numeric, (p->>'clicks')::numeric)
    else false end;
$f$;

-- One function of each name, or the api cannot choose between them.
drop function if exists public.game_play_end(uuid, text, numeric, numeric);
create or replace function public.game_play_end(p_id uuid,
    p_result text default null, p_stars numeric default null, p_served numeric default null, p_play jsonb default null)
returns void language sql security definer set search_path to '' as $f$
  update public.game_plays set ended_at = now(),
         result = case when game = 'bon' and p_result in ('passed', 'failed', 'left') then p_result end,
         stars = case when game = 'bon' and p_stars in (0, 1, 2, 3) then p_stars::smallint end,
         served = case when game = 'bon' and p_served between 0 and 10000 then round(p_served)::smallint end,
         -- a dish takes seven touches or more, and the bonus of extra hands makes a dish or two in every three by itself:
         -- fewer real touches than dishes means that something else played
         bot = case when game <> 'bon' or jsonb_typeof(p_play) is distinct from 'object' then null
                    when public.game_bon_bot(p_play) then true
                    when jsonb_typeof(p_play->'n') = 'number' and jsonb_typeof(p_play->'fake') = 'number' and jsonb_typeof(p_play->'clicks') = 'number'
                      then coalesce(greatest((p_play->>'n')::numeric - (p_play->>'fake')::numeric, (p_play->>'clicks')::numeric) < p_served, false) end
   where id = p_id and ended_at is null and started_at > now() - interval '1 hour';
$f$;

-- As in game_drink_gift.sql, with two new lines (p.bot, p.result), and 15 seconds instead of 40 for a
-- shift that is known to be passed by a person: the first shift has three dishes, and a quick player ends it in half a minute.
create or replace function public.game_drink_gift(p_play uuid, p_device text)
returns jsonb language plpgsql security definer set search_path to '' as $f$
declare p public.game_plays; v public.game_gifts; h jsonb; v_ip text;
begin
  if coalesce(length(p_device), 0) not between 8 and 64 then return null; end if;
  select * into v from public.game_gifts where kind = 'drink' and device = p_device;
  if v.id is null and p_play is not null then
    begin   -- the visitor's address as in otp_request; only a hash of it is kept, for a day
      h := nullif(current_setting('request.headers', true), '')::jsonb;
      v_ip := coalesce(nullif(trim(split_part(h->>'sb-forwarded-for', ',', 1)), ''), h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1));
      if v_ip like '2a06:98c0:%' or v_ip like '2606:4700:%' then v_ip := null; end if;
    exception when others then v_ip := null; end;
    if v_ip <> '' then
      if not public.check_rate_limit('drink_gift', md5(v_ip), 30, interval '24 hours') then return null; end if;
      perform public.record_rate_limit_attempt('drink_gift', md5(v_ip));
    end if;
    select * into p from public.game_plays where id = p_play;
    if p.bot then return jsonb_build_object('bot', true); end if;
    if p.id is null or p.game <> 'bon' or p.ended_at is null or p.ended_at - p.started_at < (case when p.result = 'passed' and p.bot = false then interval '15 seconds' else interval '40 seconds' end)
       or p.ended_at < now() - interval '14 days' then return null; end if;
    if p.result <> 'passed' then return null; end if;            -- not recorded (null): an older page, given as before
    perform pg_advisory_xact_lock(hashtext('game_drink_gift'));
    select * into v from public.game_gifts where kind = 'drink' and (device = p_device or run_id = p.id) limit 1;
    if v.id is not null and v.device <> p_device then return null; end if;      -- this game already gave a code to another phone
    if v.id is null then
      if (select count(*) from public.game_gifts where kind = 'drink'
            and (created_at at time zone 'Asia/Jerusalem')::date = (now() at time zone 'Asia/Jerusalem')::date) >= 20 then
        return jsonb_build_object('full', true);
      end if;
      for i in 1..5 loop
        begin
          insert into public.game_gifts (kind, run_id, device, expires_at, code)
            values ('drink', p.id, p_device,
              ((now() at time zone 'Asia/Jerusalem')::date + 15)::timestamp at time zone 'Asia/Jerusalem',
              lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 100000000)::text, 8, '0'))
            returning * into v;
          exit;
        exception when unique_violation then null;
        end;
      end loop;
    end if;
  end if;
  if v.id is null then return null; end if;
  return jsonb_build_object('code', v.code, 'until', v.expires_at, 'used', public.game_drink_spent(v.order_id));
end $f$;

do $g$ declare f text; begin
  foreach f in array array['game_play_end(uuid, text, numeric, numeric, jsonb)', 'game_drink_gift(uuid, text)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  revoke execute on function public.game_bon_bot(jsonb) from public, anon, authenticated;
end $g$;

notify pgrst, 'reload schema';
commit;

-- How many shifts were marked, by day (null: an older page, or nothing arrived):
-- select (started_at at time zone 'Asia/Jerusalem')::date as day, count(*) as shifts, count(*) filter (where bot) as software,
--        count(*) filter (where bot is null) as not_known
--   from public.game_plays where game = 'bon' and ended_at is not null group by 1 order by 1 desc;
--
-- If a real person was refused: this forgives the shifts of the last day (he can play one more shift anyway).
-- update public.game_plays set bot = null where bot and started_at > now() - interval '1 day';
