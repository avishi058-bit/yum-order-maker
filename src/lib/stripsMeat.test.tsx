import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, render, screen } from "@testing-library/react";
import { menuItems, toppings } from "@/data/menu";
import { getPattyGrams, setPattyGrams } from "@/lib/pattyGrams";
import { getStripsMeat, setStripsMeat, stripsText, useStripsMeat } from "./stripsMeat";

const originalDescriptions = menuItems.map((item) => item.description);
const originalNames = menuItems.map((item) => item.name);
const originalPrices = menuItems.map((item) => item.price);
const originalTopping = { ...toppings.find((topping) => topping.id === "roastbeef")! };
const avishai = () => menuItems.find((item) => item.id === "avishai")!;

afterEach(() => {
  cleanup();
  setPattyGrams(220);
  setStripsMeat("roastbeef");
});

describe("customer-only strips meat wording", () => {
  it("changes roastbeef strips to entrecote without smoked wording", () => {
    setStripsMeat("entrecote");
    expect(avishai().description).toContain("רצועות אנטריקוט");
    expect(avishai().description).not.toContain("מעושן");
    expect(toppings.find((topping) => topping.id === "roastbeef")?.name).toBe("רצועות אנטריקוט 🥩");
  });

  it("rewrites descriptions including meal wording, not unrelated text", () => {
    expect(stripsText("רצועות רוסטביף מעושן + צ׳יפס + שתייה", "entrecote")).toBe("רצועות אנטריקוט + צ׳יפס + שתייה");
    expect(stripsText("אבישי + צ׳יפס + שתייה", "entrecote")).toBe("אבישי + צ׳יפס + שתייה");
    setStripsMeat("entrecote");
    expect(menuItems.find((item) => item.id === "meal-avishai")?.description).toBe("אבישי + צ׳יפס + שתייה");
  });

  it("restores exact original wording after repeated switches", () => {
    for (let i = 0; i < 3; i++) {
      setStripsMeat("entrecote");
      setStripsMeat("roastbeef");
    }
    expect(menuItems.map((item) => item.description)).toEqual(originalDescriptions);
    expect(toppings.find((topping) => topping.id === "roastbeef")).toEqual(originalTopping);
  });

  it("keeps item IDs, stored pricing names and prices unchanged", () => {
    setStripsMeat("entrecote");
    expect(menuItems.map((item) => item.name)).toEqual(originalNames);
    expect(menuItems.map((item) => item.price)).toEqual(originalPrices);
    expect(toppings.find((topping) => topping.id === "roastbeef")?.price).toBe(originalTopping.price);
  });

  it("preserves the patty setting when meat changes and reapplies meat after patty changes", () => {
    setPattyGrams(200);
    setStripsMeat("entrecote");
    expect(getPattyGrams()).toBe(200);
    expect(menuItems.find((item) => item.id === "double")?.description).toContain("200");
    setPattyGrams(220);
    setStripsMeat("entrecote");
    expect(avishai().description).toContain("רצועות אנטריקוט");
    expect(toppings.find((topping) => topping.id === "roastbeef")?.name).toBe("רצועות אנטריקוט 🥩");
    setPattyGrams(200);
    setStripsMeat("roastbeef");
    expect(avishai().description).toContain("רצועות רוסטביף מעושן");
    expect(menuItems.find((item) => item.id === "double")?.description).toContain("200");
  });

  it("rerenders subscribed customer views and defaults missing status to roastbeef", () => {
    const View = () => { useStripsMeat(); return <p>{avishai().description}</p>; };
    render(<View />);
    act(() => setStripsMeat("entrecote"));
    expect(screen.getByText(/רצועות אנטריקוט/)).toBeInTheDocument();
    act(() => setStripsMeat(undefined));
    expect(getStripsMeat()).toBe("roastbeef");
    expect(screen.getByText(/רצועות רוסטביף מעושן/)).toBeInTheDocument();
  });
});
