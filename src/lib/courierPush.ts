import { supabase } from "@/integrations/supabase/client";
import { VAPID_PUBLIC_KEY, ensureServiceWorker, isPushSupported, iosNeedsInstall } from "./push";

const urlBase64ToUint8Array = (base64: string): Uint8Array => {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const base = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
};

export const subscribeCourierPush = async (
  courierId: string,
  requestPermission = true,
): Promise<{ ok: boolean; reason?: string }> => {
  try {
    if (iosNeedsInstall()) return { ok: false, reason: "ios_needs_install" };
    if (!isPushSupported()) return { ok: false, reason: "unsupported" };
    const perm = Notification.permission === "granted"
      ? "granted"
      : requestPermission ? await Notification.requestPermission() : Notification.permission;
    if (perm !== "granted") return { ok: false, reason: "denied" };

    const reg = await ensureServiceWorker();
    if (!reg) return { ok: false, reason: "sw_failed" };
    await navigator.serviceWorker.ready;

    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
      });
    }
    const { keys } = sub.toJSON();
    if (!sub.endpoint || !keys?.p256dh || !keys?.auth) {
      return { ok: false, reason: "invalid_subscription" };
    }
    const { error } = await supabase.from("courier_push_subscriptions").upsert({
      courier_id: courierId,
      endpoint: sub.endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
      user_agent: navigator.userAgent,
    }, { onConflict: "endpoint" });
    if (error) return { ok: false, reason: "save_failed" };
    return { ok: true };
  } catch {
    return { ok: false, reason: "subscription_failed" };
  }
};
