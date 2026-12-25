import { useEffect, useRef, useSyncExternalStore } from "react";

/**
 * An empty spot in a header where the accessibility button sits, so it never floats
 * over the content. The button moves into the top-most spot on the screen: an open
 * window (priority 1) wins over the page under it. With no spot at all, the button
 * stays at the top-left corner of the page (see AccessibilityWidget).
 */
type Spot = { el: HTMLElement; priority: number };

let spots: Spot[] = [];
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

const topSpot = () =>
  spots.reduce<Spot | null>((best, s) => (!best || s.priority >= best.priority ? s : best), null)?.el ?? null;

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => { listeners.delete(l); };
};

export const useAccessibilitySpot = () => useSyncExternalStore(subscribe, topSpot, () => null);

const AccessibilitySlot = ({ className = "h-10 w-10", page = false }: { className?: string; page?: boolean }) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    const spot: Spot = { el: ref.current, priority: page ? 0 : 1 };
    spots = [...spots, spot];
    changed();
    return () => {
      spots = spots.filter((s) => s !== spot);
      changed();
    };
  }, [page]);
  return <div ref={ref} className={`shrink-0 ${className}`} />;
};

export default AccessibilitySlot;
