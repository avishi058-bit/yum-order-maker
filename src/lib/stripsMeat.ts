// Customer display wording only; the roastbeef ID and server pricing names stay unchanged.
import { useSyncExternalStore } from "react";
import { menuItems, toppings } from "@/data/menu";
import { getPattyGrams, pattyText } from "@/lib/pattyGrams";

export type StripsMeat = "roastbeef" | "entrecote";
let current: StripsMeat = "roastbeef";
const listeners = new Set<() => void>();

// Capture the original wording once, before restaurant status applies either switch.
const originals = {
  descriptions: menuItems.map((item) => item.description),
  roastbeefName: toppings.find((topping) => topping.id === "roastbeef")?.name,
};

export const stripsText = (text: string, meat: StripsMeat = current): string =>
  meat === "entrecote"
    ? text.replace(/רוסטביף\s+מעושן/g, "אנטריקוט").replace(/רוסטביף/g, "אנטריקוט")
    : text;

export const stripsReceiptSummaryName = (meat: StripsMeat = current): string =>
  meat === "entrecote" ? "רצועות אנטריקוט" : "רוסטביף";

export const setStripsMeat = (meat: string | null | undefined) => {
  const next: StripsMeat = meat === "entrecote" ? "entrecote" : "roastbeef";
  const changed = next !== current;
  current = next;
  // Reapply even when meat is unchanged: the patty setter restores original descriptions.
  menuItems.forEach((item, index) => {
    item.description = stripsText(pattyText(originals.descriptions[index], getPattyGrams()), next);
  });
  const roastbeef = toppings.find((topping) => topping.id === "roastbeef");
  if (roastbeef && originals.roastbeefName) {
    roastbeef.name = next === "entrecote" ? "רצועות אנטריקוט 🥩" : originals.roastbeefName;
  }
  if (changed) listeners.forEach((listener) => listener());
};

export const getStripsMeat = () => current;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};

export const useStripsMeat = (): StripsMeat =>
  useSyncExternalStore(subscribe, getStripsMeat, getStripsMeat);
