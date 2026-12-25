import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { stillMotion } from "@/lib/dropDish";

/** Time the tractor takes to bring the card and leave. */
export const TOW_MS = 3000;

/**
 * A card that the tractor brings in. It waits a moment for its content (the clock), so that
 * the card doesn't grow on the way, and without the tractor it is simply there.
 */
const TowedCard = ({ ready, children, className = "" }: { ready: boolean; children: ReactNode; className?: string }) => {
  const card = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  const stop = useRef<() => void>();
  const alive = useRef(true);

  useLayoutEffect(() => {
    if (card.current && !started.current && !stillMotion()) card.current.style.visibility = "hidden";
  }, []);

  useEffect(() => {
    const go = () => {
      if (started.current) return;
      started.current = true;
      const show = () => { if (card.current) card.current.style.visibility = ""; };
      if (stillMotion()) { show(); return; }
      // the card is never kept waiting for the drawing
      let tooLate = false;
      const late = window.setTimeout(() => { tooLate = true; show(); }, 1500);
      import("@/lib/towIn").then(({ towIn }) => {
        clearTimeout(late);
        if (!tooLate && alive.current && card.current) stop.current = towIn(card.current);
        show();
      }).catch(() => { clearTimeout(late); show(); });
    };
    if (ready) { go(); return; }
    const t = window.setTimeout(go, 1500);
    return () => clearTimeout(t);
  }, [ready]);

  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stop.current?.(); };
  }, []);

  return <div ref={card} className={`relative ${className}`}>{children}</div>;
};

export default TowedCard;
