-- 24.12, 21:45: orders that came from the "hungry?" button in the games. A separate table: the orders are not touched.
-- Read by the owner through the database; visitors can only add a mark to an order that was just placed.
create table if not exists public.game_orders (
  order_id uuid primary key references public.orders (id) on delete cascade,
  game text not null default '',
  created_at timestamptz not null default now()
);
alter table public.game_orders enable row level security;
revoke all on public.game_orders from anon, authenticated;
create or replace function public.game_order(p_order uuid, p_game text)
returns boolean language plpgsql security definer set search_path to 'public' as $f$
begin
  if not exists (select 1 from public.orders where id = p_order and created_at > now() - interval '3 hours') then return false; end if;
  insert into public.game_orders (order_id, game) values (p_order, left(coalesce(p_game, ''), 20)) on conflict do nothing;
  return true;
end $f$;
revoke execute on function public.game_order(uuid, text) from public;
grant execute on function public.game_order(uuid, text) to anon, authenticated;
notify pgrst, 'reload schema';
