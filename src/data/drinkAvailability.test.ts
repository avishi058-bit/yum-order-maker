import { expect, it } from "vitest";
import { drinkSubOptions, drinkToAvailabilityId, menuItems } from "./menu";

// "beer-shapira" was sold out as "drink-shapira" and the basket went on recommending it.
it("every single beer in the menu is looked up by its stock id", () => {
  const beers = menuItems.filter((m) => m.id.startsWith("beer-") && !drinkSubOptions[m.id]);
  expect(beers.length).toBeGreaterThan(0);
  for (const b of beers) expect(drinkToAvailabilityId[b.id], b.id).toMatch(/^drink-/);
});
