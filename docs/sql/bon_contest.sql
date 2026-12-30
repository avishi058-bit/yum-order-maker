-- NOT run in production yet. Waits for the owner's OK. One transaction, safe to run again.
-- Kept here as a record only: do not move it into a migrations folder.
--
-- The contest in the kitchen game ("סרוויס בבקתה"): the best score (points) of the endless shift wins, beside the tractor's
-- contest and without touching its rows. Runs AFTER bon_ai_block.sql. The same tables, names, terms and table to place 50 as the tractor's
-- (game_contest.sql, game_table.sql, game_terms.sql). Its row has game = 'bon'.
--
-- The site works before and after this file, the version that is live now and the new one: with no row for 'bon' the new site
-- shows no contest. The closing time is only in that row (step 3).
--
-- What changes for the tractor's contest:
--   game_contest : answers also when the contest started ('starts'). Nothing else (the kitchen's also says if the owner approved the winner).
--   game_start   : the flood limit counts each contest alone, so that one game cannot close the other. The kitchen also has
--                  a limit for one address (a hash of it is kept, as in the drink gift).
--   game_finish  : refuses a run of another contest; the kitchen's runs end only in game_bon_finish.
--   game_gift    : the topping is only for a run of the tractor (400 is easy to reach in the kitchen's points).
-- Unchanged: game_enter, game_table, game_scores, game_terms, game_check, the friends' tables and the drink gift.

begin;

-- 1. Before anything: the four functions that are replaced must be the ones this file was written from (or this file's own,
--    on a second run). Otherwise everything stops here and nothing changes.
do $g$ declare q record; v text; begin
  -- production has game_start and game_finish without one comment line each; the code is the same, so their md5 is the live one.
  for q in select * from (values
    ('public.game_contest(text, uuid)',        '419d5513c9ee5af3b21027a0b2ee4c8c', '78ef27859287301ab4ce09b7aaa60eb6', '419d5513c9ee5af3b21027a0b2ee4c8c'),
    ('public.game_start(text, uuid)',          'f7dfa315e1f9f4cd74eb99a2e6d8ec7e', '513740a190e7a71cbc0a8b35e2b09dfb', '034b59ddc9c3bd0a532d8fca2b73c45c'),
    ('public.game_finish(uuid, integer)',      '95f2773b809ecf3cef3b366f686d35d7', '8ff234dba40a5e118cb1ba19f76be715', '61dba67ed8a7e13d610f469be3768436'),
    ('public.game_gift(uuid, text)',           'fd3eba654dc8be13d463461ff3abcc04', 'f0cf7d3b54ba9138a0c6423bf12dd28f', 'fd3eba654dc8be13d463461ff3abcc04')) as t(f, was, own, live) loop
    select md5(regexp_replace(prosrc, '\s+', '', 'g')) into v from pg_proc where oid = to_regprocedure(q.f);
    if v is null or v not in (q.was, q.own, q.live) then raise exception 'bon_contest: % is not the version this file knows (%)', q.f, v; end if;
  end loop;
  if to_regprocedure('public.game_bon_bot(jsonb)') is null then raise exception 'bon_contest: run bon_ai_block.sql first'; end if;
end $g$;

-- 2. The functions.

-- Why a kitchen run is not in the table. A held score waits in "claimed", as a disqualified one does.
alter table public.game_runs add column if not exists held text;
-- The owner looked at this run and its player may take the prize. Of one run only: a later, better one needs its own approval.
alter table public.game_runs add column if not exists approved boolean not null default false;
create index if not exists game_runs_contest_started on public.game_runs (contest_id, started_at);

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
  return jsonb_build_object('prize', c.prize, 'prize2', c.prize2, 'prize3', c.prize3, 'starts', c.starts_at, 'ends', c.ends_at, 'over', now() >= c.ends_at,
    'top', coalesce(jsonb_path_query_array(v_top, '$[0 to 2]'), '[]'::jsonb), 'leaders', coalesce(v_top, '[]'::jsonb),
    'me', case when me.id is null then null else jsonb_build_object('name', me.name, 'score', me.best, 'rank', v_rank) end)
    -- the first place of this moment, with the very run the owner approved
    || case when c.game = 'bon' then jsonb_build_object('approved', exists (select 1 from public.game_runs r
         join (select id, best from public.game_entries where contest_id = c.id and best > 0 order by best desc, best_at limit 1) w
           on r.score = w.best and public.game_entry_of(r.entry_id) = w.id where r.contest_id = c.id and r.approved)) else '{}'::jsonb end;
end $f$;

create or replace function public.game_start(p_game text, p_entry uuid default null)
returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare c uuid; v_run uuid; h jsonb; v_ip text;
begin
  select id into c from public.game_contests where game = p_game and starts_at <= now() and ends_at > now()
   order by ends_at desc limit 1;
  if c is null then return null; end if;
  -- Against floods only.
  if (select count(*) from public.game_runs where contest_id = c and started_at > now() - interval '1 hour') >= 5000 then return null; end if;
  if p_game = 'bon' then
    begin   -- the visitor's address as in game_drink_gift; only a hash of it is kept
      h := nullif(current_setting('request.headers', true), '')::jsonb;
      v_ip := coalesce(nullif(trim(split_part(h->>'sb-forwarded-for', ',', 1)), ''), h->>'cf-connecting-ip', split_part(h->>'x-forwarded-for', ',', 1));
      if v_ip like '2a06:98c0:%' or v_ip like '2606:4700:%' then v_ip := null; end if;
    exception when others then v_ip := null; end;
    if v_ip <> '' then      -- high: a whole base can share one address
      if not public.check_rate_limit('bon_contest', md5(v_ip), 600, interval '1 hour') then return null; end if;
      perform public.record_rate_limit_attempt('bon_contest', md5(v_ip));
    end if;
  end if;
  insert into public.game_runs (contest_id, entry_id)
    values (c, (select id from public.game_entries where id = public.game_entry_of(p_entry) and contest_id = c)) returning id into v_run;
  return v_run;
end $f$;

create or replace function public.game_finish(p_run uuid, p_score integer)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; v_sec numeric;
begin
  select * into r from public.game_runs where id = p_run for update;
  if r.id is null then return 'refused'; end if;
  if (select game from public.game_contests where id = r.contest_id) <> 'tractor' then return 'refused'; end if;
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

create or replace function public.game_gift(p_run uuid, p_device text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; v public.game_gifts; e uuid;
begin
  select * into r from public.game_runs where id = p_run;
  if coalesce(length(p_device), 0) not between 8 and 64 or r.entry_id is null or r.score is null or r.score < 400 or r.play is null or public.game_bot(r.play)
     or (select game from public.game_contests where id = r.contest_id) <> 'tractor'
     or r.finished_at < now() - interval '1 hour' then return null; end if;
  e := public.game_entry_of(r.entry_id);
  select * into v from public.game_gifts where run_id = r.id;
  if v.id is not null then return jsonb_build_object('code', v.code, 'until', v.expires_at); end if;
  if exists (select 1 from public.game_gifts where contest_id = r.contest_id and (entry_id = e or device = p_device)) then return null; end if;
  perform pg_advisory_xact_lock(hashtext('game_gift'));
  if (select count(*) from public.game_gifts where kind = 'topping' and (created_at at time zone 'Asia/Jerusalem')::date = (now() at time zone 'Asia/Jerusalem')::date) >= 20 then
    return jsonb_build_object('full', true);
  end if;
  for i in 1..5 loop
    begin
      insert into public.game_gifts (contest_id, entry_id, run_id, device, expires_at, code)
        values (r.contest_id, e, r.id, p_device,
          (select ((ends_at at time zone 'Asia/Jerusalem')::date + 1)::timestamp at time zone 'Asia/Jerusalem' from public.game_contests where id = r.contest_id),
          lpad((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 100000000)::text, 8, '0'));
      exit;
    exception when unique_violation then null;
    end;
  end loop;
  select * into v from public.game_gifts where run_id = r.id;
  if v.id is null then return null; end if;
  return jsonb_build_object('code', v.code, 'until', v.expires_at);
end $f$;

-- Can this kitchen score be true? null: it looks fine. "לא אפשרי: ...": it cannot be, and is refused. Anything else: unusual,
-- so it waits for the owner. The game itself is not played again here: its rules are a script, not SQL.
-- p_play (public/games-app/bon-contest.js): t the seconds of play, dishes [[second, points], ...], n taps, clicks, hid.
-- The numbers were measured with bots on the endless shift (30.12): one that needs no time at all for a tap gets at most
-- 2,208 points in a minute, 20,865 in five, 46,373 in nine, 630 for a dish and 20 dishes in half a minute, and always loses
-- within 26 minutes. One with 0.4 seconds for a tap and no mistakes gets 52,506 in most games. A change in the game's
-- difficulty or points needs these numbers again.
create or replace function public.game_bon_look(p_score integer, p_play jsonb, p_seconds numeric)
returns text language plpgsql immutable set search_path to 'public' as $f$
declare v_t numeric; v_n int; v_sum numeric; v_top numeric; v_crisp numeric; v_first numeric; v_30 int; v_fast int; v_bad boolean; v_taps numeric; why text[] := '{}';
begin
  if p_score is null or p_score < 0 then return 'לא אפשרי: אין תוצאה'; end if;
  if p_play is null or jsonb_typeof(p_play) <> 'object' or length(p_play::text) > 80000 or jsonb_typeof(p_play->'dishes') is distinct from 'array'
     or jsonb_array_length(p_play->'dishes') > 600 then return 'לא אפשרי: אין נתוני משחק'; end if;
  v_t := (p_play->>'t')::numeric; v_taps := greatest((p_play->>'n')::numeric, (p_play->>'clicks')::numeric);
  if v_t is null or v_t < 0 or v_taps is null then return 'לא אפשרי: אין נתוני משחק'; end if;
  with d as (select n, (q->>0)::numeric as at, (q->>1)::numeric as gain from jsonb_array_elements(p_play->'dishes') with ordinality as x(q, n)),
       s as (select *, sum(gain) over (order by n) as total, at - lag(at) over (order by n) as gap,
                    count(*) over (order by at range between 30 preceding and current row) as half from d)
  select count(*), coalesce(sum(gain), 0), coalesce(max(gain), 0), min(at), coalesce(max(half), 0), count(*) filter (where gap < .15),
         coalesce(bool_or(at is null or gain is null or gain < 100 or gap < 0 or at > v_t + .2 or total > 1500 + 45 * at + .11 * at * at or n > 4 + .3 * at), false)
    into v_n, v_sum, v_top, v_first, v_30, v_fast, v_bad from s;
  v_crisp := (p_score - v_sum) / 20;      -- the only points that are not of a dish: 20 for a crispy smash
  -- the clock of the server; a slow connection can open the run a little after the game began
  if v_t > p_seconds + 10 then return 'לא אפשרי: המשחק ארוך מהזמן שעבר'; end if;
  if v_bad or v_top > 640 or v_first < 6 or v_30 > 25 or v_t > 1800 or p_score > 1500 + 45 * v_t + .11 * v_t * v_t then return 'לא אפשרי: מהר מדי'; end if;
  if v_crisp < 0 or v_crisp <> trunc(v_crisp) or v_crisp > 3 + v_t * .8 then return 'לא אפשרי: הנקודות לא מסתדרות'; end if;
  if p_score > 60000 then why := why || 'תוצאה גבוהה מאוד'::text; end if;
  if v_t > 900 then why := why || 'יותר מ-15 דקות'::text; end if;
  if v_30 > 14 or v_fast > 2 then why := why || 'מנות מהירות מאוד'::text; end if;
  if v_taps < v_n * 3 then why := why || 'מעט מדי לחיצות'::text; end if;
  if v_crisp > v_n * 2 + 10 then why := why || 'נקודות בלי מנות'::text; end if;
  if p_seconds > v_t * 1.5 + 60 and coalesce((p_play->>'hid')::numeric, 0) = 0 then why := why || 'המשחק רץ לאט'::text; end if;
  return nullif(array_to_string(why, ', '), '');
exception when others then return 'לא אפשרי: אין נתוני משחק';
end $f$;

-- Closes a kitchen run once, only until the closing time. ok | late | refused | fake | held (waits for the owner).
create or replace function public.game_bon_finish(p_run uuid, p_score integer, p_play jsonb)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; c public.game_contests; v text;
begin
  select * into r from public.game_runs where id = p_run for update;
  if r.id is null then return 'refused'; end if;
  select * into c from public.game_contests where id = r.contest_id;
  if c.game <> 'bon' then return 'refused'; end if;
  if r.finished_at is null then
    if now() >= c.ends_at then return 'late'; end if;
    v := case when r.started_at < now() - interval '3 hours' then 'לא אפשרי: נפתח לפני יותר מ-3 שעות'
              when public.game_bon_bot(p_play) then 'תוכנה'
              else public.game_bon_look(p_score, p_play, extract(epoch from now() - r.started_at)) end;
    update public.game_runs set finished_at = now(), held = v,
           play = case when length(p_play::text) <= 80000 then p_play end,
           score = case when v is null then p_score end, claimed = case when v is not null then p_score end
     where id = r.id returning * into r;
    if v is null then
      update public.game_entries set best = p_score, best_at = now() where id = public.game_entry_of(r.entry_id) and best < p_score;
    end if;
  end if;
  return case when r.score is not null then 'ok' when r.held = 'תוכנה' then 'fake' when r.held is null or r.held like 'לא אפשרי%' then 'refused' else 'held' end;
end $f$;

-- A held score of someone who had not joined yet: joining puts his name on it, so that the owner knows whose it is.
create or replace function public.game_bon_claim(p_run uuid, p_entry uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  update public.game_runs r set entry_id = e.id from public.game_entries e, public.game_contests c
   where r.id = p_run and r.entry_id is null and r.score is null and r.claimed is not null
     and e.id = public.game_entry_of(p_entry) and e.contest_id = r.contest_id and c.id = r.contest_id and c.game = 'bon';
  return found;
end $f$;

-- The owner, through the database. A held score: it is real, and goes into the table with the time it was made.
-- A score that is in the table, after the closing time: the win is approved, and its player sees that he may take the prize.
-- A held score that also wins needs both: once for the table, and once more for the prize.
create or replace function public.game_bon_approve(p_run uuid)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs;
begin
  update public.game_runs g set approved = true from public.game_contests c
   where g.id = p_run and g.score is not null and g.entry_id is not null and c.id = g.contest_id and c.game = 'bon' and c.ends_at <= now()
     and public.game_entry_of(g.entry_id) = (select id from public.game_entries where contest_id = c.id and best > 0 order by best desc, best_at limit 1)
     and g.score = (select max(best) from public.game_entries where contest_id = c.id) returning g.* into r;
  if r.id is not null then return 'הזכייה אושרה'; end if;
  update public.game_runs g set score = g.claimed, claimed = null, held = null, approved = false
   where g.id = p_run and g.score is null and g.claimed is not null
     and exists (select 1 from public.game_contests c where c.id = g.contest_id and c.game = 'bon') returning * into r;
  if r.id is null then return 'אין תוצאה כזאת שמחכה (זכייה מאשרים רק אחרי שהתחרות נגמרה, ורק למקום הראשון)'; end if;
  update public.game_entries set best = r.score, best_at = r.finished_at where id = public.game_entry_of(r.entry_id) and best < r.score;
  return case when r.entry_id is null then 'אושרה, אבל למשחק הזה אין שם' else 'אושרה ונכנסה לטבלה' end;
end $f$;

do $g$ declare f text; begin
  foreach f in array array['game_contest(text, uuid)', 'game_start(text, uuid)', 'game_finish(uuid, integer)', 'game_gift(uuid, text)', 'game_bon_finish(uuid, integer, jsonb)', 'game_bon_claim(uuid, uuid)'] loop
    execute format('revoke execute on function public.%s from public', f);
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  foreach f in array array['game_bon_look(integer, jsonb, numeric)', 'game_bon_approve(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
end $g$;
revoke all on public.game_contests, public.game_entries, public.game_runs from public, anon, authenticated;

-- ============================================================================================================
-- 3. LAST STEP: the contest itself. From this moment the new site shows it. To put the functions in without
--    opening the contest, leave out this one statement. The closing time is here and nowhere else.
-- ============================================================================================================
insert into public.game_contests (game, prize, ends_at)
select 'bon', 'המבורגר', '2027-01-14 20:00:00+02'
 where not exists (select 1 from public.game_contests where game = 'bon');

notify pgrst, 'reload schema';
commit;

-- Another closing time (every text on the site follows it):
-- update public.game_contests set ends_at = '2027-01-21 20:00:00+02' where game = 'bon';
--
-- To hide the contest at once (names and scores stay; starts_at back to a past time brings it back):
-- update public.game_contests set starts_at = 'infinity' where game = 'bon';
--
-- (1) What waits for the owner, the highest first. "name" is empty when the player had not joined.
-- select r.id, e.name, r.claimed as points, r.held as why, r.finished_at at time zone 'Asia/Jerusalem' as at,
--        r.play->>'t' as seconds, jsonb_array_length(r.play->'dishes') as dishes, r.play->>'n' as taps
--   from public.game_runs r join public.game_contests c on c.id = r.contest_id and c.game = 'bon'
--   left join public.game_entries e on e.id = public.game_entry_of(r.entry_id)
--  where r.score is null and r.claimed is not null order by r.claimed desc;
--      It is real:       select public.game_bon_approve('<id>');
--      It is not:        nothing to do, it is not in the table.
--
-- (2) Before the prize: the best run of the first five. kinds: touch, mouse, key; fake: taps made by a program;
--     steady: how much the time between taps changes, in ms (a person changes by hundreds, a program hardly).
-- select e.name, e.best, r.id, r.play->>'t' as seconds, round(extract(epoch from r.finished_at - r.started_at)) as by_server,
--        jsonb_array_length(r.play->'dishes') as dishes, r.play->>'n' as taps, r.play->>'fake' as fake, r.play->'kinds' as kinds,
--        (select round(stddev(d)) from (select (q->>0)::numeric - lag((q->>0)::numeric) over (order by n) as d
--           from jsonb_array_elements(r.play->'taps') with ordinality as x(q, n)) z) as steady
--   from public.game_entries e join public.game_contests c on c.id = e.contest_id and c.game = 'bon'
--   join lateral (select * from public.game_runs where entry_id = e.id and score = e.best order by finished_at limit 1) r on true
--  order by e.best desc, e.best_at limit 5;
--      The first line is real, after the closing time (until then he reads that it is being checked):
--                        select public.game_bon_approve('<id>');      -- answers: הזכייה אושרה
--
-- (3) A score that is in the table and should not be (the player's best other game takes its place):
-- select public.game_void('<run id>');
