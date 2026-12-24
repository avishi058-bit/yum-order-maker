-- "פטריות מוקפצות": a paid topping. Created switched off (kitchen stock screen turns it on).
-- The stock row comes first, so the topping is never on the menu for a moment.
-- __PRICE__ : the owner's price in shekels.
insert into public.menu_availability (item_id, item_name, category, available, manually_disabled)
select 'sauteed-mushrooms', 'פטריות מוקפצות', 'topping', false, true
where not exists (select 1 from public.menu_availability where item_id = 'sauteed-mushrooms');
insert into public.custom_toppings (item_id, name, price)
select 'sauteed-mushrooms', 'פטריות מוקפצות', __PRICE__
where not exists (select 1 from public.custom_toppings where item_id = 'sauteed-mushrooms');
