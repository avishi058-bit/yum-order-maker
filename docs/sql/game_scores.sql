-- The live place tag in the tractor game ("מקום 14 מתוך 78"): every other player's best score, without names.
create or replace function public.game_scores(p_game text, p_entry uuid default null)
returns integer[] language sql stable security definer set search_path to 'public' as $f$
  select coalesce(array_agg(e.best order by e.best desc), '{}')
    from public.game_entries e
   where e.best > 0 and e.id is distinct from p_entry
     and e.contest_id = (select id from public.game_contests
       where game = p_game and starts_at <= now() and ends_at > now() order by ends_at desc limit 1);
$f$;
revoke execute on function public.game_scores(text, uuid) from public;
grant execute on function public.game_scores(text, uuid) to anon, authenticated;
notify pgrst, 'reload schema';
