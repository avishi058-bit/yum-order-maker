import { isPreviewSite } from "@/lib/siteOpenState";

/**
 * Suggested new looks of the site, for the owner to compare on a branch preview:
 * ?look=clean (tidier, same colors), ?look=wood (walnut and honey), ?look=field (deep green and wheat).
 * ?look=now goes back. The live site never has one.
 */
export type Look = "clean" | "wood" | "field";
const KEY = "habikta_look";
const pick = (): Look | null => {
  if (typeof window === "undefined" || !(isPreviewSite() || window.location.hostname === "localhost")) return null;
  try {
    const asked = new URLSearchParams(window.location.search).get("look");
    if (asked) sessionStorage.setItem(KEY, asked);
    const v = asked ?? sessionStorage.getItem(KEY);
    return v === "clean" || v === "wood" || v === "field" ? v : null;
  } catch { return null; }
};
export const look = pick();
export const applyLook = () => { if (look) document.documentElement.classList.add("look-tidy", `look-${look}`); };
