/**
 * The look of the customers' site: clean black and honey (the owner's choice, 26.12; the class keeps its old name).
 * Staff screens, the kiosk and the courier app keep their own colors.
 */
const STAFF = /^\/(kitchen|kiosk|pos|courier|admin|station-setup|staff|inventory|events\/(admin|kitchen))(\/|$)/;
const pick = () => {
  if (typeof window === "undefined" || STAFF.test(window.location.pathname)) return false;
  try { return localStorage.getItem("habakta_station") !== "true"; } catch { return true; }
};
export const look = pick();
export const applyLook = () => { if (look) document.documentElement.classList.add("look-wood"); };
