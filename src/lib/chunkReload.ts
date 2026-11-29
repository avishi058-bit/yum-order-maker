// After a deploy, a page that was already open (kiosk, kitchen app, a
// customer's tab) still runs the previous version. When it lazy-loads a part
// of the app, it asks for an old file name that no longer exists, the server
// answers with the HTML page, and the app crashed with "משהו השתבש".
// Fix: on such a load error, reload once to pick up the new version.
// A short guard stops a reload loop if something else is wrong.

const KEY = "habikta_chunk_reload_at";
const GUARD_MS = 30_000;

export const isChunkLoadError = (err: unknown): boolean => {
  const msg = String((err as { message?: string })?.message ?? err ?? "");
  return /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Expected a JavaScript.*module script|ChunkLoadError/i.test(msg);
};

/** Reloads once; returns false when a reload already happened moments ago. */
export const reloadForNewVersion = (): boolean => {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < GUARD_MS) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch { /* storage blocked: still try once */ }
  window.location.reload();
  return true;
};
