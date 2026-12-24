-- מאלטי (no alcohol, sold as a "בירה" variant at 18): kitchen on/off switch and stock item.
INSERT INTO public.menu_availability (item_id, item_name, category, available, manually_disabled)
VALUES ('drink-malti', 'מאלטי', 'drink', true, false)
ON CONFLICT (item_id) DO UPDATE SET item_name = EXCLUDED.item_name, category = EXCLUDED.category, updated_at = now();

WITH ins AS (
  INSERT INTO public.inventory_items (name, category, unit, quantity, low_threshold, presets, menu_item_id, sort_order, unit_cost, fridge_target, fridge_qty)
  SELECT 'מאלטי', 'בירות', 'unit', 0, 0,
    '[{"label":"ארגז 24","amount":24},{"label":"+ יחידה","amount":1},{"label":"- יחידה","amount":-1}]'::jsonb,
    'drink-malti', 71, 0, 0, 0
  WHERE NOT EXISTS (SELECT 1 FROM public.inventory_items WHERE menu_item_id = 'drink-malti')
  RETURNING id
), item AS (
  SELECT id FROM ins UNION SELECT id FROM public.inventory_items WHERE menu_item_id = 'drink-malti'
)
INSERT INTO public.inventory_recipes (menu_item_id, inventory_item_id, amount_per_unit)
SELECT r, item.id, 1 FROM item CROSS JOIN unnest(ARRAY['beer-malti', 'drink-malti']) AS r
ON CONFLICT (menu_item_id, inventory_item_id) DO NOTHING;
