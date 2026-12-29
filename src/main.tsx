import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import ErrorBoundary from "./components/ErrorBoundary.tsx";
import "./index.css";
import { initIngredientAvailability } from "./lib/ingredientAvailability";
import { preloadSelectorIcons } from "./lib/preloadSelectorIcons";
import { prefetchCustomerFlow } from "./lib/prefetchCustomerFlow";
import { reloadForNewVersion } from "./lib/chunkReload";
import { watchForNewVersion } from "./lib/appUpdate";
import { applyLook } from "./lib/look";
import { adoptCarry } from "./lib/tractorInstall";
import { isStandalonePwa } from "./lib/push";

applyLook();

// The tractor's first opening from an iPhone home screen: the player comes along (lib/tractorInstall).
// Before React, so that the game never sees him as new.
(function adoptTractorPlayer() {
  const w = window as unknown as { __HABAKTA_TRACTOR_CARRY__?: string };
  if (!w.__HABAKTA_TRACTOR_CARRY__) return;
  try { adoptCarry(w.__HABAKTA_TRACTOR_CARRY__, localStorage, isStandalonePwa()); } catch { /* storage blocked */ }
  delete w.__HABAKTA_TRACTOR_CARRY__;
})();

// A file of the old version is gone after a deploy: reload to the new one
// instead of crashing (see lib/chunkReload).
window.addEventListener("vite:preloadError", (event) => {
  if (reloadForNewVersion()) event.preventDefault();
});

initIngredientAvailability().catch(() => {});
// Do not fetch dozens of selector images while the kiosk is trying to show its
// first screen. Kiosk loads each selector on demand; customer web keeps the
// existing idle preload behaviour.
if (!window.location.pathname.startsWith("/kiosk")) {
  preloadSelectorIcons();
}

// Warm the customer ordering flow (customizer/checkout chunks + their icons)
// on idle, so the first item tap feels instant. Skipped on kiosk (Kiosk.tsx
// triggers it during Welcome). Skipped on admin/kitchen routes to avoid
// stealing bandwidth from the operational UI. prefetchCustomerFlow is
// idempotent, so a duplicate trigger from Kiosk on the same session is a no-op.
(function warmCustomerFlowOnIdle() {
  if (typeof window === "undefined") return;
  const path = window.location.pathname;
  if (path.startsWith("/kitchen") || path.startsWith("/admin") ||
      path.startsWith("/inventory") || path.startsWith("/courier") ||
      path.startsWith("/station-setup") || path.startsWith("/kiosk")) return;
  const w = window as unknown as { requestIdleCallback?: (cb: () => void) => number };
  const kick = () => { void prefetchCustomerFlow(); };
  if (typeof w.requestIdleCallback === "function") w.requestIdleCallback(kick);
  else setTimeout(kick, 800);
})();

// Swap manifest + apple title when on the /kitchen route so installing from
// /kitchen creates a separate "Kitchen" PWA, while / stays the customer app.
(function applyKitchenManifest() {
  if (!window.location.pathname.startsWith("/kitchen")) return;
  const link = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
  if (link) link.href = "/kitchen.webmanifest";
  const appleTitle = document.querySelector<HTMLMetaElement>('meta[name="apple-mobile-web-app-title"]');
  if (appleTitle) appleTitle.content = "מטבח";
  const appName = document.querySelector<HTMLMetaElement>('meta[name="application-name"]');
  if (appName) appName.content = "מטבח - הבקתה";
  document.title = "מטבח - הבקתה";
})();

// Detect standalone (installed PWA) mode and tag <html> so CSS can target it.
(function tagStandaloneMode() {
  const apply = () => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    document.documentElement.classList.toggle("pwa-installed", isStandalone);
  };
  apply();
  try {
    window.matchMedia("(display-mode: standalone)").addEventListener("change", apply);
  } catch {}
})();

// Installed apps pick up a new publish when they come back after a while.
watchForNewVersion();

// Capture the Android install prompt as EARLY as possible - before React
// mounts - otherwise Chrome may fire it before our useEffect attaches and we
// lose it forever (resulting in the manual "3 steps" fallback on /install).
(function captureInstallPrompt() {
  const w = window as unknown as { __deferredInstallPrompt?: Event };
  const handler = (e: Event) => {
    e.preventDefault();
    w.__deferredInstallPrompt = e;
    window.dispatchEvent(new CustomEvent("deferred-install-prompt-ready"));
  };
  window.addEventListener("beforeinstallprompt", handler);
})();

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);

// Register the push-notifications service worker (production + preview).
// Skipped inside Lovable editor iframes to avoid caching issues.
if ("serviceWorker" in navigator) {
  const inIframe = (() => {
    try { return window.self !== window.top; } catch { return true; }
  })();
  if (!inIframe) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("/sw.js").catch((err) => {
        console.warn("[sw] registration failed", err);
      });
    });
  }
}
