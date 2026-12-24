import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
// supabase client no longer imported here - order fetch goes through the shared useOrderPoll hook
import { Bell, BellOff, X, ChefHat, CheckCircle, Package, Volume2, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { isPushSupported, iosNeedsInstall, isIos, isStandalonePwa, subscribeToPush, getExistingSubscription } from "@/lib/push";
import IosInstallModal from "@/components/IosInstallModal";
import OrderClock from "@/components/OrderClock";
import SmartPushPrompt from "@/components/SmartPushPrompt";
import GoogleReviewCard from "@/components/GoogleReviewCard";
import PlayWhileWaiting from "@/components/PlayWhileWaiting";
import OnWayButton from "@/components/OnWayButton";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useOrderPoll } from "@/hooks/useOrderPoll";

interface OrderLiveTrackerProps {
  orderNumber: number;
  /** Phone used at checkout - required to authorize order reads via the secure endpoint. */
  phone: string;
  onClose: () => void;
}

const NOTIFICATION_SOUND_URL = "https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3";

const OrderLiveTracker = ({ orderNumber, phone, onClose }: OrderLiveTrackerProps) => {
  const { settings } = useSiteSettings();
  // Shared polling hook - dedupes with OrderTopBar when both are mounted on /track.
  const order = useOrderPoll(orderNumber, phone);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [showPermissionPrompt, setShowPermissionPrompt] = useState(true);
  const [showIosInstallModal, setShowIosInstallModal] = useState(false);
  const [showSmartPrompt, setShowSmartPrompt] = useState(false);
  const [prevStatus, setPrevStatus] = useState<string | null>(null);

  // Play sound & send notification on status change
  useEffect(() => {
    if (!order) return;
    if (prevStatus === null) {
      setPrevStatus(order.status);
      return;
    }
    if (prevStatus === order.status) return;

    const statusLabels: Record<string, string> = {
      preparing: "ההזמנה שלך בהכנה! 👨‍🍳",
      ready: "ההזמנה מוכנה! 🎉 אפשר לאסוף",
      completed: "ההזמנה הושלמה! בתיאבון! ✅",
    };

    const message = statusLabels[order.status];
    setPrevStatus(order.status);
    if (!message) return;

    // Play sound
    if (soundEnabled) {
      try {
        const audio = new Audio(NOTIFICATION_SOUND_URL);
        audio.volume = 0.7;
        audio.play().catch(() => {});
      } catch {}
    }

    // Send browser notification
    if (notificationsEnabled && typeof Notification !== "undefined" && Notification.permission === "granted") {
      try {
        new Notification("עדכון מהבקתה", {
          body: message,
          icon: "🍔",
        });
      } catch {}
    }
  }, [order?.status, prevStatus, soundEnabled, notificationsEnabled, orderNumber]);

  // Auto-hide prompt if user already subscribed; otherwise trigger smart prompt once per order
  useEffect(() => {
    getExistingSubscription().then((sub) => {
      if (sub) {
        setNotificationsEnabled(true);
        setShowPermissionPrompt(false);
        return;
      }
      // Only show smart prompt if push is actually usable on this device
      if (!isPushSupported() && !iosNeedsInstall()) return;
      const key = `smart_push_prompt_seen_${orderNumber}`;
      if (localStorage.getItem(key)) return;
      // Small delay so the modal doesn't slam on top of the celebration
      const t = setTimeout(() => {
        setShowSmartPrompt(true);
        localStorage.setItem(key, "1");
      }, 1200);
      return () => clearTimeout(t);
    });
  }, [orderNumber]);

  const handleEnableNotifications = useCallback(async () => {
    setSoundEnabled(true);

    // iOS check FIRST - on iOS Safari without PWA, Notification API doesn't exist.
    // Show a proper in-app modal with Add-to-Home-Screen instructions instead of
    // a broken native permission popup.
    if (iosNeedsInstall()) {
      setShowPermissionPrompt(false);
      setShowIosInstallModal(true);
      return;
    }

    // Browser doesn't support Web Push at all (e.g. older browser, in-app webview).
    // Don't try to call requestPermission - just inform the user.
    if (!isPushSupported()) {
      if (isIos()) {
        // iOS in PWA but still missing APIs (very old iOS)
        setShowPermissionPrompt(false);
        setShowIosInstallModal(true);
        return;
      }
      toast.error("הדפדפן לא תומך בהתראות דחיפה. נשאיר התראת קול בתוך האתר.");
      setShowPermissionPrompt(false);
      return;
    }

    // STEP 1: Request browser permission (only when supported)
    let permission: NotificationPermission = Notification.permission;
    if (permission === "default") {
      try {
        permission = await Notification.requestPermission();
      } catch {
        permission = "denied";
      }
    }

    if (permission !== "granted") {
      toast.error("לא ניתן אישור להתראות");
      setShowPermissionPrompt(false);
      return;
    }

    setNotificationsEnabled(true);

    // STEP 2: Subscribe to push immediately (orderId optional - looked up by phone server-side).
    const res = await subscribeToPush({ orderId: order?.id ?? null, customerPhone: phone });
    if (res.ok) {
      toast.success("מעולה! נעדכן אותך כשההזמנה מוכנה 🔔");
    } else {
      console.warn("[push] subscribe failed:", res.reason);
      toast.success("התראות הופעלו! 🔔");
    }
    setShowPermissionPrompt(false);
  }, [order?.id, phone]);

  const handleSkipNotifications = useCallback(() => {
    setShowPermissionPrompt(false);
  }, []);

  const steps = [
    { key: "new", label: "התקבלה", icon: <Package size={20} /> },
    { key: "preparing", label: "בהכנה", icon: <ChefHat size={20} /> },
    { key: "ready", label: "מוכנה!", icon: <CheckCircle size={20} /> },
  ];

  const currentIndex = order ? Math.max(0, steps.findIndex((s) => s.key === order.status)) : 0;

  // Smooth overall progress (0-100) across the whole order lifecycle,
  // anchored to created_at → estimated_ready_at so it never jitters.
  const overallProgress = (() => {
    if (!order) return 0;
    if (order.status === "ready" || order.status === "completed") return 100;
    const start = new Date(order.created_at).getTime();
    const end = order.estimated_ready_at ? new Date(order.estimated_ready_at).getTime() : start + 15 * 60 * 1000;
    const now = Date.now();
    const pct = ((now - start) / (end - start)) * 100;
    // Never below the current step's minimum position, never past 95 until "ready"
    const stepFloor = (currentIndex / (steps.length - 1)) * 100;
    return Math.max(stepFloor, Math.min(95, pct));
  })();

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[55] flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm"
        dir="rtl"
      >
        <motion.div
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "100%", opacity: 0 }}
          transition={{ type: "spring", damping: 28, stiffness: 300 }}
          className="bg-card w-full sm:max-w-md sm:rounded-3xl rounded-t-3xl shadow-2xl border border-border overflow-hidden max-h-[85vh] flex flex-col"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-border">
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-muted flex items-center justify-center hover:bg-muted/80 transition-colors"
            >
              <X size={16} />
            </button>
             <h2 className="text-lg font-black text-foreground">מעקב אחרי ההזמנה</h2>
            <div className="flex gap-2">
              <button
                onClick={() => setSoundEnabled(!soundEnabled)}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  soundEnabled ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                }`}
              >
                <Volume2 size={14} />
              </button>
              <button
                onClick={() => {
                  if (iosNeedsInstall() || !isPushSupported()) {
                    setShowIosInstallModal(true);
                    return;
                  }
                  if (!notificationsEnabled && Notification.permission !== "granted") {
                    Notification.requestPermission().then((p) => {
                      if (p === "granted") setNotificationsEnabled(true);
                    });
                  } else {
                    setNotificationsEnabled(!notificationsEnabled);
                  }
                }}
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  notificationsEnabled ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
                }`}
              >
                {notificationsEnabled ? <Bell size={14} /> : <BellOff size={14} />}
              </button>
            </div>
          </div>


          {/* Content */}
          <div className="flex-1 overflow-y-auto px-5 py-5">
            {!order ? (
              <div className="flex items-center justify-center py-10">
                <div className="animate-pulse text-muted-foreground text-sm">טוען...</div>
              </div>
            ) : (
              <>
                {/* Push-notification prompt - at the top of the live tracker,
                    before the progress bar, so it sits above the timer in the
                    normal page flow instead of hiding it as a front layer. */}
                <SmartPushPrompt
                  inline
                  open={showSmartPrompt}
                  phone={phone}
                  orderId={order?.id ?? null}
                  onAccept={() => {
                    setShowSmartPrompt(false);
                    handleEnableNotifications();
                  }}
                  onDismiss={() => setShowSmartPrompt(false)}
                />

                {/* Progress Steps with continuous live-filling connector */}
                <div className="relative mb-6 px-2">
                  {/* Track behind the icons */}
                  <div className="absolute top-6 left-8 right-8 h-1 bg-muted rounded-full" />
                  <motion.div
                    className="absolute top-6 right-8 h-1 bg-gradient-to-l from-primary to-primary/60 rounded-full"
                    initial={{ width: 0 }}
                    animate={{ width: `calc((100% - 4rem) * ${overallProgress / 100})` }}
                    transition={{ duration: 1, ease: "easeOut" }}
                  />

                  <div className="relative flex items-start justify-between">
                    {steps.map((step, i) => {
                      const isActive = i <= currentIndex;
                      const isCurrent = i === currentIndex;
                      return (
                        <div key={step.key} className="flex flex-col items-center gap-1.5">
                          <motion.div
                            animate={isCurrent ? { scale: [1, 1.1, 1] } : {}}
                            transition={{ duration: 1.5, repeat: Infinity }}
                            className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-500 ring-4 ring-card ${
                              isCurrent
                                ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                                : isActive
                                ? "bg-primary/20 text-primary"
                                : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {step.icon}
                          </motion.div>
                          <span className={`text-xs font-medium ${isActive ? "text-foreground" : "text-muted-foreground"}`}>
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Round clock, running from the moment the order was received */}
                {(order.status === "preparing" || order.status === "new") && (
                  <div className="py-4 mb-4"><OrderClock order={order} /></div>
                )}

                {order.status === "ready" && (
                  <motion.div
                    initial={{ scale: 0.9 }}
                    animate={{ scale: 1 }}
                    className="bg-green-500/10 border border-green-500/30 rounded-2xl p-5 text-center"
                  >
                    <p className="text-xl font-bold text-green-400">ההזמנה מוכנה! 🎉</p>
                    <p className="text-xs text-muted-foreground mt-1">אפשר לאסוף</p>
                    <OnWayButton
                      orderNumber={orderNumber}
                      phone={phone}
                      alreadyOnWay={!!order.customer_on_way_at}
                      className="mt-4"
                    />
                  </motion.div>
                )}

                {(order.status === "new" || order.status === "preparing") && <PlayWhileWaiting />}

                {/* Waze navigation - visible while order is active */}
                {order.status !== "completed" && (
                  <a
                    href="https://waze.com/ul?q=דרך%20ערבי%20נחל%2021%20תושיה"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-4 w-full flex items-center justify-center gap-2 bg-[#33ccff] text-white font-bold py-3 rounded-xl hover:opacity-90 transition shadow-md"
                  >
                    <img src="/waze-icon.png" alt="Waze" className="w-5 h-5" />
                    ניווט אל הבקתה
                  </a>
                )}

                {order.status === "completed" && (
                  <>
                    <div className="bg-muted/50 rounded-2xl p-5 text-center">
                      <p className="text-base font-bold text-foreground">ההזמנה הושלמה ✅</p>
                      <p className="text-xs text-muted-foreground mt-1">בתיאבון!</p>
                    </div>
                    <GoogleReviewCard url={settings.google_review_url} completedAt={order.updated_at} className="mt-4" />
                  </>
                )}
              </>
            )}
          </div>

          {/* Footer */}
          <div className="px-5 py-4 border-t border-border">
            <button
              onClick={onClose}
              className="w-full bg-muted text-foreground font-bold py-3 rounded-xl text-sm hover:bg-muted/80 transition-colors"
            >
              סגור
            </button>
          </div>
        </motion.div>

        <IosInstallModal open={showIosInstallModal} onClose={() => setShowIosInstallModal(false)} />

      </motion.div>
    </AnimatePresence>
  );
};

export default OrderLiveTracker;
