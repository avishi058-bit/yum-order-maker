// How many packs of each fried side an event needs, exact (not rounded up).
// Chips and waffle chips come in 2.5 kg packs, onion rings in 700 g bags.
export const CHIPS_PACK_KG = 2.5;
export const WAFFLE_PACK_KG = 2.5;
export const ONION_RINGS_BAG_KG = 0.7;

/** Exact pack count, kept to two decimals (2.1, 1.48, 4). */
const packsOf = (kg: number, packKg: number) =>
  kg > 0 ? Math.round((kg / packKg) * 100) / 100 : 0;

export interface FriedPacks {
  chips: number;
  waffle: number;
  onionRings: number;
}

export function friedPacks(r: { chipsKg: number; waffleKg: number; onionRingsKg: number }): FriedPacks {
  return {
    chips: packsOf(r.chipsKg, CHIPS_PACK_KG),
    waffle: packsOf(r.waffleKg, WAFFLE_PACK_KG),
    onionRings: packsOf(r.onionRingsKg, ONION_RINGS_BAG_KG),
  };
}

/** Lines for the bottom of the prep bon, e.g. "צ'יפס: 1.87 חבילות (2.5 ק"ג)". */
export function friedPackLines(r: { chipsKg: number; waffleKg: number; onionRingsKg: number }): string[] {
  const p = friedPacks(r);
  const out: string[] = [];
  if (p.chips) out.push(`צ'יפס: ${p.chips} חבילות (2.5 ק"ג)`);
  if (p.waffle) out.push(`וופל צ'יפס: ${p.waffle} חבילות (2.5 ק"ג)`);
  if (p.onionRings) out.push(`טבעות בצל: ${p.onionRings} שקיות (700 גרם)`);
  return out;
}

/** Beef patties fit 18 to a round on the plancha. Veg patties are cooked apart. */
export const PATTIES_PER_ROUND = 18;

/** Exact number of plancha rounds for the regular patties (52 -> 2.89). */
export function pattyRounds(regularPatties: number): number {
  return regularPatties > 0 ? Math.round((regularPatties / PATTIES_PER_ROUND) * 100) / 100 : 0;
}

export function pattyRoundsLine(regularPatties: number): string | null {
  const n = pattyRounds(regularPatties);
  return n ? `נגלות קציצות: ${n} (18 בנגלה)` : null;
}
