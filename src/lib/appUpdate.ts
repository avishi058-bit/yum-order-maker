// Installed apps (courier, kitchen, staff) on a phone often resume from memory
// instead of loading again, so they keep showing an old version after a
// publish. When an installed app comes back after a while, compare the build
// file the server's page points to with the one running, and reload if it
// changed. Short trips away (picking a photo) never reload, so a half-filled
// form is not lost.

const AWAY_MS = 5 * 60 * 1000;

/** The hashed main script of a page, e.g. /assets/index-AbC123.js. */
export const mainScript = (html: string): string | null => {
  const m = html.match(/<script[^>]*type="module"[^>]*src="([^"]*\/assets\/[^"]+\.js)"/);
  return m ? m[1] : null;
};

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (window.navigator as unknown as { standalone?: boolean }).standalone === true;

export function watchForNewVersion(): void {
  if (!isStandalone()) return;
  const running = mainScript(document.documentElement.outerHTML);
  if (!running) return;
  let hiddenAt = 0;
  let checking = false;
  document.addEventListener("visibilitychange", async () => {
    if (document.visibilityState === "hidden") { hiddenAt = Date.now(); return; }
    if (!hiddenAt || Date.now() - hiddenAt < AWAY_MS || checking) return;
    checking = true;
    try {
      const res = await fetch(`/?v=${Date.now()}`, { cache: "no-store" });
      const latest = res.ok ? mainScript(await res.text()) : null;
      if (latest && new URL(latest, location.href).pathname !== new URL(running, location.href).pathname) {
        location.reload();
      }
    } catch {
      // Offline or the check failed: keep the running version.
    } finally {
      checking = false;
    }
  });
}
