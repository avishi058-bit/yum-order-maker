import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ update: vi.fn(), fetch: vi.fn(), realtime: null as null | ((payload: unknown) => void) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({
    select: () => ({ limit: () => ({ single: mocks.fetch }) }),
    update: (value: unknown) => { mocks.update(value); return { neq: async () => mocks.update.mock.results.at(-1)?.value }; },
  }),
  channel: () => { const channel = { on: (_event: string, _filter: unknown, callback: (payload: unknown) => void) => { mocks.realtime = callback; return channel; }, subscribe: () => channel }; return channel; },
  removeChannel: vi.fn(),
} }));
import { useRestaurantStatus } from "./useRestaurantStatus";
import { getStripsMeat, setStripsMeat } from "@/lib/stripsMeat";
import { setPattyGrams } from "@/lib/pattyGrams";
import { menuItems, toppings } from "@/data/menu";
beforeEach(() => {
  localStorage.clear();
  mocks.update.mockReset().mockReturnValue({ error: null });
  mocks.fetch.mockReset().mockResolvedValue({ data: { patty_grams: 220, strips_meat: "roastbeef" } });
});
afterEach(() => { cleanup(); setPattyGrams(220); setStripsMeat("roastbeef"); });

it("reads strips meat and merges realtime without losing it on patty-only updates", async () => {
  mocks.fetch.mockResolvedValue({ data: { patty_grams: 200, strips_meat: "entrecote" } });
  const { result } = renderHook(useRestaurantStatus);
  await waitFor(() => expect(result.current.loading).toBe(false));
  expect(getStripsMeat()).toBe("entrecote");
  act(() => mocks.realtime!({ new: { patty_grams: 220 } }));
  expect(result.current.status.strips_meat).toBe("entrecote");
  expect(toppings.find((t) => t.id === "roastbeef")?.name).toBe("רצועות אנטריקוט 🥩");
  act(() => mocks.realtime!({ new: { strips_meat: "roastbeef" } }));
  expect(getStripsMeat()).toBe("roastbeef");
  expect(JSON.parse(localStorage.getItem("habakta_restaurant_status")!).strips_meat).toBe("roastbeef");
});

it("saves only strips_meat and preserves entrecote when changing patty weight", async () => {
  const { result } = renderHook(useRestaurantStatus);
  await waitFor(() => expect(result.current.loading).toBe(false));
  await act(async () => { await result.current.setStripsMeatType("entrecote"); });
  expect(mocks.update).toHaveBeenCalledWith({ strips_meat: "entrecote" });
  expect(result.current.status.strips_meat).toBe("entrecote");
  await act(async () => { await result.current.setPattyWeight(200); });
  expect(menuItems.find((item) => item.id === "avishai")?.description).toContain("רצועות אנטריקוט");
});

it("leaves the current meat unchanged when saving fails", async () => {
  const { result } = renderHook(useRestaurantStatus);
  await waitFor(() => expect(result.current.loading).toBe(false));
  const error = new Error("save failed");
  mocks.update.mockReturnValue({ error });
  await act(async () => { await expect(result.current.setStripsMeatType("entrecote")).rejects.toThrow("save failed"); });
  expect(result.current.status.strips_meat).toBe("roastbeef");
  expect(getStripsMeat()).toBe("roastbeef");
});
