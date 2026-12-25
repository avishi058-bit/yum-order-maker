import { describe, expect, it } from "vitest";
import { drinkSubOptions, menuItems } from "@/data/menu";
import { fallingPicture } from "./dropDish";

describe("what falls into the basket", () => {
  it("has a picture for every fried side, drink and beer", () => {
    const missing: string[] = [];
    for (const m of menuItems.filter((i) => i.category === "side" || i.category === "drink")) {
      if (m.id.startsWith("arayes") || m.id === "terminal-test") continue;
      const kinds = drinkSubOptions[m.id];
      if (!kinds) { if (!fallingPicture(m.id)) missing.push(m.id); continue; }
      for (const k of kinds) if (!fallingPicture(m.id, k.name)) missing.push(`${m.id}/${k.name}`);
    }
    // no picture of a Guinness anywhere on the site: it gets the old effect
    expect(missing).toEqual(["beer-premium/גינס"]);
  });
});
