import { useEffect, useState } from "react";

/** How long someone with food in the basket may look around before the finish button dances. */
export const STUCK_MS = 15000;

/**
 * True once `active` has held for a while with nothing new in the basket.
 * Scrolling does not start the wait again: scrolling up and down is exactly what someone who can't find the button does.
 */
export function useStuckNudge(active: boolean, basket: string, wait = STUCK_MS) {
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    setStuck(false);
    if (!active) return;
    const t = window.setTimeout(() => setStuck(true), wait);
    return () => window.clearTimeout(t);
  }, [active, basket, wait]);
  return stuck;
}
