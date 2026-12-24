-- 24.12: "להתחרות עם חברים" (a table of their own behind a link) and a topping as a gift for passing 300.
-- Tables are closed; everything goes through the functions below.
create table if not exists public.game_groups (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.game_contests (id) on delete cascade,
  owner uuid not null references public.game_entries (id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.game_group_members (
  group_id uuid not null references public.game_groups (id) on delete cascade,
  entry_id uuid not null references public.game_entries (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, entry_id)
);
-- One gift for a player and for a phone in a contest, one use, good until the end of the contest's last day, 20 a day at most.
create table if not exists public.game_gifts (
  id uuid primary key default gen_random_uuid(),
  contest_id uuid not null references public.game_contests (id) on delete cascade,
  entry_id uuid not null references public.game_entries (id) on delete cascade,
  run_id uuid not null,
  code text not null unique,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  device text not null,
  topping text,
  held_by text,
  held_at timestamptz,
  order_id uuid references public.orders (id) on delete set null,
  used_at timestamptz,
  unique (contest_id, entry_id),
  unique (contest_id, device)
);
alter table public.game_groups enable row level security;
alter table public.game_group_members enable row level security;
alter table public.game_gifts enable row level security;
revoke all on public.game_groups, public.game_group_members, public.game_gifts from anon, authenticated;

-- The player's own table: opened once, the same one after that.
create or replace function public.game_group_open(p_entry uuid)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare e public.game_entries; v text; g uuid;
begin
  select * into e from public.game_entries where id = public.game_entry_of(p_entry);
  if e.id is null then return null; end if;
  perform pg_advisory_xact_lock(hashtext('game_group' || e.id));
  select code into v from public.game_groups where owner = e.id and contest_id = e.contest_id limit 1;
  if v is not null then return v; end if;
  v := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  insert into public.game_groups (contest_id, owner, code) values (e.contest_id, e.id, v) returning id into g;
  insert into public.game_group_members (group_id, entry_id) values (g, e.id);
  return v;
end $f$;

create or replace function public.game_group_join(p_code text, p_entry uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
declare g public.game_groups; e public.game_entries;
begin
  select * into g from public.game_groups where code = lower(p_code);
  select * into e from public.game_entries where id = public.game_entry_of(p_entry);
  if g.id is null or e.id is null or g.contest_id <> e.contest_id then return false; end if;
  if (select count(*) from public.game_group_members where group_id = g.id) >= 200 then return false; end if;
  insert into public.game_group_members (group_id, entry_id) values (g.id, e.id) on conflict do nothing;
  return true;
end $f$;

-- The scores are those of the contest, so one game counts in both tables.
create or replace function public.game_group(p_code text, p_entry uuid default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare g public.game_groups; me uuid := public.game_entry_of(p_entry);
begin
  select * into g from public.game_groups where code = lower(p_code);
  if g.id is null then return null; end if;
  return jsonb_build_object('code', g.code, 'owner', (select name from public.game_entries where id = g.owner),
    'in', exists (select 1 from public.game_group_members where group_id = g.id and entry_id = me),
    'players', (select jsonb_agg(jsonb_build_object('name', e.name, 'score', e.best, 'me', e.id is not distinct from me) order by e.best desc, e.best_at nulls last)
                  from public.game_group_members m join public.game_entries e on e.id = m.entry_id where m.group_id = g.id));
end $f$;

-- The gift: a game of more than 300 that was just played, by a person, with its play data.
-- p_device is a random id kept on the phone. It can be cleared, so the daily limit is what bounds the cost.
create or replace function public.game_gift(p_run uuid, p_device text)
returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare r public.game_runs; v public.game_gifts; e uuid;
begin
  select * into r from public.game_runs where id = p_run;
  if coalesce(length(p_device), 0) not between 8 and 64 or r.entry_id is null or r.score is null or r.score <= 300 or r.play is null or public.game_bot(r.play)
     or r.finished_at < now() - interval '1 hour' then return null; end if;
  e := public.game_entry_of(r.entry_id);
  select * into v from public.game_gifts where run_id = r.id;
  if v.id is not null then return jsonb_build_object('code', v.code, 'until', v.expires_at); end if;
  if exists (select 1 from public.game_gifts where contest_id = r.contest_id and (entry_id = e or device = p_device)) then return null; end if;
  perform pg_advisory_xact_lock(hashtext('game_gift'));
  if (select count(*) from public.game_gifts where (created_at at time zone 'Asia/Jerusalem')::date = (now() at time zone 'Asia/Jerusalem')::date) >= 20 then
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

-- Before the order is sent: held for this checkout (p_by), so that two orders cannot use it together.
-- An order that was never paid, or was cancelled, gives the gift back.
create or replace function public.game_gift_hold(p_code text, p_topping text, p_by text)
returns text language plpgsql security definer set search_path to 'public' as $f$
declare v public.game_gifts;
begin
  select * into v from public.game_gifts where code = regexp_replace(coalesce(p_code, ''), '\D', '', 'g') for update;
  if v.id is null or coalesce(p_by, '') = '' then return 'unknown'; end if;
  if v.expires_at < now() then return 'expired'; end if;
  if v.order_id is not null and exists (select 1 from public.orders o where o.id = v.order_id
       and o.status::text not in ('cancelled', 'pending_payment', 'payment_failed', 'declined')) then return 'used'; end if;
  if v.held_by is distinct from p_by and v.held_at > now() - interval '3 minutes' then return 'used'; end if;
  update public.game_gifts set held_by = p_by, held_at = now(), topping = left(p_topping, 60), order_id = null, used_at = null where id = v.id;
  return 'ok';
end $f$;

create or replace function public.game_gift_done(p_code text, p_by text, p_order uuid)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  if not exists (select 1 from public.orders where id = p_order and created_at > now() - interval '1 hour') then return false; end if;
  update public.game_gifts set order_id = p_order, used_at = now()
   where code = regexp_replace(coalesce(p_code, ''), '\D', '', 'g') and held_by = p_by and order_id is null;
  return found;
end $f$;

do $m$ declare f text; begin
  foreach f in array array['game_group_open(uuid)', 'game_group_join(text, uuid)', 'game_group(text, uuid)', 'game_gift(uuid, text)', 'game_gift_hold(text, text, text)', 'game_gift_done(text, text, uuid)'] loop
    execute 'revoke execute on function public.' || f || ' from public';
    execute 'grant execute on function public.' || f || ' to anon, authenticated';
  end loop;
end $m$;
notify pgrst, 'reload schema';
