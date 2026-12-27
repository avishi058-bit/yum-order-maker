import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { adsChoice, setAdsChoice } from "./adsConsent";
const run = () => new Function(readFileSync("public/ads-consent.js", "utf8"))();
const tags = () => document.querySelectorAll('script[src*="googletagmanager"]').length;
describe("ads consent", () => {
  beforeEach(() => { localStorage.clear(); document.head.innerHTML = ""; });
  it("loads nothing before a choice, or for a choice made under the old wording", () => { localStorage.setItem("habakta_cookie_consent", "accepted"); run(); expect(adsChoice()).toBeNull(); expect(tags()).toBe(0); });
  it("loads nothing after a refusal", () => { run(); setAdsChoice(false); expect(tags()).toBe(0); run(); expect(tags()).toBe(0); });
  it("loads once after agreement, and on the next visit", () => { run(); setAdsChoice(true); setAdsChoice(true); expect(tags()).toBe(1); document.head.innerHTML = ""; run(); expect(tags()).toBe(1); });
  it("no page brings the Google tag by itself", () => { for (const f of ["index.html", "src/seo/prerender.ts", "public/groups-page/index.html", "public/groups-page/en.html"]) expect(readFileSync(f, "utf8")).not.toContain("googletagmanager.com/gtag"); });
});
