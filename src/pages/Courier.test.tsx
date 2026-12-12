import { StrictMode } from "react";
import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
const mocks = vi.hoisted(() => ({ subscribe: vi.fn(), toast: vi.fn() }));
vi.mock("@/lib/courierPush", () => ({ subscribeCourierPush: mocks.subscribe }));
vi.mock("@/hooks/use-toast", () => ({ toast: mocks.toast }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "user-1" } } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }) },
  from: (table: string) => {
    const query: any = { select: () => query, eq: () => query, order: () => query, limit: () => query, maybeSingle: async () => ({ data: table === "couriers" ? { id: "courier-1", user_id: "user-1", name: "Test courier", status: "approved" } : null }), then: (resolve: any) => Promise.resolve({ data: [] }).then(resolve) };
    return query;
  },
  rpc: async () => ({ data: [] }), channel: () => { const channel: any = { on: () => channel, subscribe: () => channel }; return channel; }, removeChannel: vi.fn(),
} }));
import Courier from "./Courier";
beforeEach(() => {
  vi.resetAllMocks();
  mocks.subscribe.mockResolvedValue({ ok: true });
  vi.stubGlobal("Notification", { permission: "granted" });
  vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ matches: query === "(display-mode: standalone)", addEventListener: vi.fn(), removeEventListener: vi.fn() } as any));
  Object.defineProperty(navigator, "permissions", { configurable: true, value: { query: async ({ name }: { name: string }) => ({ state: name === "geolocation" ? "granted" : "granted", addEventListener: vi.fn(), removeEventListener: vi.fn() }) } });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
it("automatically saves granted permission before showing active", async () => {
  let finish: (value: { ok: boolean }) => void;
  mocks.subscribe.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
  render(<StrictMode><Courier /></StrictMode>);
  await screen.findByRole("button", { name: "הפעל התראות" });
  expect(screen.queryByRole("button", { name: "התראות פעילות" })).not.toBeInTheDocument();
  await waitFor(() => expect(mocks.subscribe).toHaveBeenCalledWith("courier-1", false));
  finish!({ ok: true });
  expect(await screen.findByRole("button", { name: "התראות פעילות" })).toBeDisabled();
});
it("keeps activation enabled after save failure and allows successful retry", async () => {
  mocks.subscribe.mockResolvedValue({ ok: false, reason: "save_failed" });
  render(<StrictMode><Courier /></StrictMode>);
  await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: "לא ניתן להפעיל התראות" })));
  const button = await screen.findByRole("button", { name: "הפעל התראות" });
  expect(button).toBeEnabled();
  mocks.subscribe.mockResolvedValue({ ok: true });
  fireEvent.click(button);
  expect(await screen.findByRole("button", { name: "התראות פעילות" })).toBeDisabled();
});
it("checks again when permission becomes granted on focus", async () => {
  vi.stubGlobal("Notification", { permission: "default" });
  render(<StrictMode><Courier /></StrictMode>);
  await screen.findByRole("button", { name: "הפעל התראות" });
  expect(mocks.subscribe).not.toHaveBeenCalled();
  vi.stubGlobal("Notification", { permission: "granted" });
  fireEvent.focus(window);
  expect(await screen.findByRole("button", { name: "התראות פעילות" })).toBeDisabled();
});
