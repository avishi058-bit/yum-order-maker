-- Runs in production (the owner's OK, 29.12). The site code that calls it is live since 29.12.
-- Kept here as a record: do not move it into a migrations folder.

-- "לכל הטבלה": the tractor contest down to place 50. The same contest, the same rows and the same order as
-- "leaders" in game_contest (docs/sql/game_contest.sql), so the two tables always agree. Read only.
-- Names, scores and places only: entry ids are the players' secret sign-in and never leave the database.
create or replace function public.game_table(p_game text, p_entry uuid default null)
returns jsonb language plpgsql stable security definer set search_path to 'public' as $f$
declare c public.game_contests; me public.game_entries; v_rows jsonb; v_rank int;
begin
  select * into c from public.game_contests
   where game = p_game and starts_at <= now() and ends_at > now() - interval '7 days'
   order by ends_at desc limit 1;
  if c.id is null then return null; end if;
  select * into me from public.game_entries where id = public.game_entry_of(p_entry) and contest_id = c.id;
  if me.best > 0 then
    select count(*) + 1 into v_rank from public.game_entries e
     where e.contest_id = c.id and (e.best > me.best or (e.best = me.best and e.best_at < me.best_at));
  end if;
  select jsonb_agg(jsonb_build_object('rank', t.place, 'name', t.name, 'score', t.best, 'me', coalesce(t.id = me.id, false)) order by t.place) into v_rows
    from (select id, name, best, row_number() over (order by best desc, best_at) as place
            from public.game_entries where contest_id = c.id and best > 0 and merged_into is null
           order by best desc, best_at limit 50) t;
  return jsonb_build_object('rows', coalesce(v_rows, '[]'::jsonb),
    'me', case when v_rank is null then null else jsonb_build_object('rank', v_rank, 'name', me.name, 'score', me.best) end);
end $f$;
revoke execute on function public.game_table(text, uuid) from public;
grant execute on function public.game_table(text, uuid) to anon, authenticated;
notify pgrst, 'reload schema';
