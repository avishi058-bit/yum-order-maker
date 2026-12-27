import { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Cookie, X } from "lucide-react";
import { adsChoice, setAdsChoice } from "@/lib/adsConsent";
import { uiPositions, cookieBannerAnimation, timing } from "@/config/uiConfig";


// Routes where the cookie banner is allowed to appear.
// Kiosk, kitchen, admin, login, station-setup etc. should NEVER show it -
// those are internal/in-store surfaces with no public web visitors.
const WEBSITE_ROUTES = new Set<string>(["/", "/index"]);

const CookieBanner = () => {
  const location = useLocation();
  const [visible, setVisible] = useState(false);

  const isWebsiteRoute = WEBSITE_ROUTES.has(location.pathname);

  useEffect(() => {
    if (!isWebsiteRoute) {
      setVisible(false);
      return;
    }
    if (!adsChoice()) {
      const timer = setTimeout(() => setVisible(true), timing.cookieBannerDelay);
      return () => clearTimeout(timer);
    }
  }, [isWebsiteRoute]);

  const accept = () => {
    setAdsChoice(true);
    setVisible(false);
  };

  const decline = () => {
    setAdsChoice(false);
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          {...cookieBannerAnimation}
          className={uiPositions.cookieBanner.position}
          dir="rtl"
        >
          <div className="max-w-lg mx-auto bg-card border border-border rounded-2xl shadow-2xl p-5">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Cookie size={20} className="text-primary" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-foreground text-sm mb-1">האתר משתמש בעוגיות 🍪</h3>
                <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                  אנחנו משתמשים בעוגיות הכרחיות להפעלת האתר. באישור שלך נפעיל גם עוגיות של Google למדידת הפרסום שלנו.
                  <a href="/cookie-policy" className="text-primary hover:underline mr-1">מדיניות עוגיות</a>
                </p>
                <div className="flex gap-2">
                  <button
                    onClick={accept}
                    className="px-4 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:opacity-90 transition-opacity"
                  >
                    אישור
                  </button>
                  <button
                    onClick={decline}
                    className="px-4 py-2 bg-muted text-foreground border border-border rounded-xl text-xs font-bold hover:bg-secondary transition-colors"
                  >
                    דחייה
                  </button>
                </div>
              </div>
              <button onClick={decline} aria-label="סגירה ודחייה" className="text-muted-foreground hover:text-foreground transition-colors">
                <X size={16} />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieBanner;
