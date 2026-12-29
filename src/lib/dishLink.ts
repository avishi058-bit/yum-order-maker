import { menuItems, type MenuItem } from "@/data/menu";

/**
 * /?dish=avishai opens that burger on the ordering page (the end of the order slips game links there).
 * Only a burger from the menu that is in stock; anything else, and the page opens as usual.
 */
export const dishFromLink = (search: string, isAvailable: (id: string) => boolean): MenuItem | null => {
  const id = new URLSearchParams(search).get("dish");
  const item = id ? menuItems.find((m) => m.id === id && m.category === "burger") : undefined;
  return item && isAvailable(item.id) ? item : null;
};
