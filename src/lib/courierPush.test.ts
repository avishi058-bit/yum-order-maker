import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ upsert: vi.fn(), getSubscription: vi.fn(), subscribe: vi.fn(), worker: vi.fn(), supported: vi.fn(), ios: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ upsert: mocks.upsert }) } }));
vi.mock("./push", () => ({ VAPID_PUBLIC_KEY: "AQID", ensureServiceWorker: mocks.worker, isPushSupported: mocks.supported, iosNeedsInstall: mocks.ios }));
import { subscribeCourierPush } from "./courierPush";
const subscription = { endpoint: "https://push.example.test/device", toJSON: () => ({ keys: { p256dh: "key", auth: "auth" } }) };
beforeEach(() => {
  vi.resetAllMocks();
  mocks.supported.mockReturnValue(true);
  mocks.ios.mockReturnValue(false);
  mocks.worker.mockResolvedValue({ pushManager: { getSubscription: mocks.getSubscription, subscribe: mocks.subscribe } });
  mocks.getSubscription.mockResolvedValue(subscription);
  mocks.subscribe.mockResolvedValue(subscription);
  mocks.upsert.mockResolvedValue({ error: null });
  vi.stubGlobal("Notification", { permission: "granted", requestPermission: vi.fn().mockResolvedValue("granted") });
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: { ready: Promise.resolve() } });
});
describe("courier device push registration", () => {
  it("saves an existing device subscription for the logged-in courier without prompting", async () => {
    expect(await subscribeCourierPush("courier-1", false)).toEqual({ ok: true });
    expect(mocks.subscribe).not.toHaveBeenCalled();
    expect(Notification.requestPermission).not.toHaveBeenCalled();
    expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ courier_id: "courier-1", endpoint: subscription.endpoint, p256dh: "key", auth: "auth" }), { onConflict: "endpoint" });
  });
  it("creates a missing device subscription with the VAPID key and saves it", async () => {
    mocks.getSubscription.mockResolvedValue(null);
    expect(await subscribeCourierPush("courier-1", false)).toEqual({ ok: true });
    expect(mocks.subscribe).toHaveBeenCalledWith({ userVisibleOnly: true, applicationServerKey: new Uint8Array([1, 2, 3]) });
    expect(mocks.upsert).toHaveBeenCalledOnce();
  });
  it("does not report active before the save finishes", async () => {
    let finish: (value: { error: null }) => void;
    mocks.upsert.mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    let finished = false;
    const result = subscribeCourierPush("courier-1").then((r) => { finished = true; return r; });
    await vi.waitFor(() => expect(mocks.upsert).toHaveBeenCalled());
    expect(finished).toBe(false);
    finish!({ error: null });
    expect(await result).toEqual({ ok: true });
  });
  it("treats any save error, including a duplicate, as a retryable failure", async () => {
    mocks.upsert.mockResolvedValue({ error: { code: "23505" } });
    expect(await subscribeCourierPush("courier-1")).toEqual({ ok: false, reason: "save_failed" });
  });
  it.each(["getSubscription", "subscribe", "upsert"] as const)("catches %s exceptions", async (step) => {
    if (step === "subscribe") mocks.getSubscription.mockResolvedValue(null);
    mocks[step].mockRejectedValue(new Error("failed"));
    expect(await subscribeCourierPush("courier-1")).toEqual({ ok: false, reason: "subscription_failed" });
  });
  it("does not prompt or save without permission during automatic sync", async () => {
    vi.stubGlobal("Notification", { permission: "default", requestPermission: vi.fn() });
    expect(await subscribeCourierPush("courier-1", false)).toEqual({ ok: false, reason: "denied" });
    expect(Notification.requestPermission).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("requires the iPhone home-screen app", async () => {
    mocks.ios.mockReturnValue(true);
    expect(await subscribeCourierPush("courier-1")).toEqual({ ok: false, reason: "ios_needs_install" });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
  it("rejects incomplete subscription keys", async () => {
    mocks.getSubscription.mockResolvedValue({ ...subscription, toJSON: () => ({}) });
    expect(await subscribeCourierPush("courier-1")).toEqual({ ok: false, reason: "invalid_subscription" });
    expect(mocks.upsert).not.toHaveBeenCalled();
  });
});
