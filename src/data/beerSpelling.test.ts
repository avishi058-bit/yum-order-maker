import { describe, expect, it } from "vitest";
import { dealDrinkOptions, drinkSubOptions, mealDrinkOptions, orderedName } from "@/data/menu";

describe("קרלסברג", () => {
  it("is spelled right wherever a customer sees it", () => {
    const names = [...mealDrinkOptions, ...dealDrinkOptions, ...Object.values(drinkSubOptions).flat()].filter((d) => d.id.endsWith("carlsberg")).map((d) => d.name);
    expect(names.length).toBeGreaterThanOrEqual(3);
    expect(new Set(names)).toEqual(new Set(["קרלסברג"]));
  });
  it("reaches the kitchen and the stock by the name they know", () => {
    expect(orderedName("בירה - קרלסברג")).toBe("בירה - קלסטברג");
    expect(orderedName("פחית - קולה")).toBe("פחית - קולה");
  });
});
