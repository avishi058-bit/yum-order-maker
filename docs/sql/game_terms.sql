-- 25.12: who accepted the rules of the contest (/game-rules), and which version.
alter table public.game_entries add column if not exists terms_version text, add column if not exists terms_at timestamptz;
create or replace function public.game_terms(p_entry uuid, p_version text)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  update public.game_entries set terms_version = left(p_version, 20), terms_at = now()
   where id = public.game_entry_of(p_entry) and terms_version is distinct from left(p_version, 20);
  return found;
end $f$;
revoke execute on function public.game_terms(uuid, text) from public;
grant execute on function public.game_terms(uuid, text) to anon, authenticated;
notify pgrst, 'reload schema';
