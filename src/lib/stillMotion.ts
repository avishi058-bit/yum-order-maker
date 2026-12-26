import { useSyncExternalStore } from "react";

const PHONE = "(prefers-reduced-motion: reduce)";

/** The choice is read from the phone's storage too: on a fresh page the menu puts its class only after the first pieces are drawn. */
const chosen = () => {
  try { return !!JSON.parse(localStorage.getItem("accessibility") || "{}")?.stopAnimations; } catch { return false; }
};

/** The customer asked for less movement: on the phone, or in the accessibility menu. */
export const stillMotion = () =>
  window.matchMedia(PHONE).matches || !!document.querySelector(".accessibility-stop-animations") || chosen();

const listen = (tell: () => void) => {
  const phone = window.matchMedia(PHONE), seen = new MutationObserver(tell);
  phone.addEventListener?.("change", tell);
  seen.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => { phone.removeEventListener?.("change", tell); seen.disconnect(); };
};
/** The same, and the screen is drawn again when the choice changes. */
export const useStillMotion = () => useSyncExternalStore(listen, stillMotion, () => false);

/** How the page scrolls to a place: at once for whoever asked for less movement. "smooth" in code wins over the CSS, so ask here. */
export const scrollKind = (): ScrollBehavior => (stillMotion() ? "instant" : "smooth");
