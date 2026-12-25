import { useEffect, useRef, useState } from "react";
import { HAND, shape } from "@/lib/carry";
import { stillMotion } from "@/lib/dropDish";

/** Which hand takes its thing away: the choice was the other one, or none of them. */
export type Leaving = "side" | "drink" | "both" | null;

const IN = 520, OUT = 420; // ms

interface HeldProps { src: string; fromRight: boolean; w: number; h: number; x: number; y: number; unit: number; away: boolean; onAway: () => void }

/** An arm from the edge of the screen, holding one thing. The palm and thumb are in front of it. */
const Held = ({ src, fromRight, w, h, x, y, unit, away, onAway }: HeldProps) => {
  const move = useRef<HTMLDivElement>(null);
  // once it is loaded: where the thing ends in its picture, and how high it really is
  const [edge, setEdge] = useState<number | null>(null);
  const [tall, setTall] = useState(h);
  const px = 0.34 * unit, dir = fromRight ? 1 : -1;
  const far = () => dir * (window.innerWidth / 2 + 160 * unit);
  const ready = edge !== null;

  useEffect(() => {
    const el = move.current;
    if (!el || !ready || stillMotion()) return;
    const a = el.animate(
      [{ transform: `translateX(${far()}px)` }, { transform: `translateX(${-dir * 7 * unit}px)`, offset: 0.78 }, { transform: "none" }],
      { duration: IN, delay: fromRight ? 90 : 0, easing: "cubic-bezier(0.2, 0.7, 0.3, 1)", fill: "backwards" },
    );
    return () => a.cancel();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  useEffect(() => {
    const el = move.current;
    if (!el || !away) return;
    if (stillMotion()) { onAway(); return; }
    // a small pull towards the middle, and off with it
    const a = el.animate(
      [{ transform: "none", easing: "ease-out" }, { transform: `translateX(${-dir * 9 * unit}px) rotate(${dir * 2}deg)`, offset: 0.25, easing: "cubic-bezier(0.6, 0, 0.9, 0.5)" }, { transform: `translateX(${far()}px)` }],
      { duration: OUT, fill: "forwards" },
    );
    const done = window.setTimeout(onAway, OUT);
    return () => { clearTimeout(done); a.cancel(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [away]);

  // The hand is drawn reaching to the right; from the right side of the screen all of it is mirrored, but not what it holds.
  // The tray (left) is served on an open hand from below: the same hand turned over, fingers under the tray and the
  // thumb on its rim. The can (right) is held by its middle from behind, so its logo stays in full view.
  const tray = !fromRight;
  const grip = w / 2 - (edge ?? 0) * w; // from the thing's middle to the side that is held
  const arm = (kind: "back" | "front") => {
    const from = kind === "back" ? HAND.x : HAND.x - HAND.frontX;
    const css = { left: -grip - from * px + (tray ? 16 : 0) * unit, top: (tray ? tall * 0.1 - h / 2 : 0) - HAND.y * px, height: HAND.h * px, maxWidth: "none" } as const;
    return (
      <div className="absolute" style={{ transform: fromRight ? "scaleX(-1)" : "scaleY(-1)" }}>
        {kind === "back" && (
          // on a wide screen one arm is too short to reach the edge: more sleeve behind it
          <div className="absolute overflow-hidden" style={{ ...css, left: css.left - 1500 * px + 1, width: 1500 * px }}>
            <img src={HAND.back} alt="" draggable={false} className="absolute left-0 top-0" style={{ width: HAND.w * px, height: HAND.h * px, maxWidth: "none" }} />
          </div>
        )}
        <img src={kind === "back" ? HAND.back : HAND.front} alt="" draggable={false} className="absolute" style={{ ...css, width: (kind === "back" ? HAND.w : HAND.frontW) * px }} />
      </div>
    );
  };
  return (
    <div className="absolute" style={{ left: `calc(50% + ${x * unit}px)`, top: y }}>
      <div ref={move} style={{ visibility: ready ? "visible" : "hidden", willChange: "transform" }}>
        <div className={`offer-hand ${fromRight ? "offer-hand-late" : ""}`}>
          {arm("back")}
          <img
            src={src} alt="" draggable={false} className="absolute object-contain object-bottom"
            style={{ left: -w / 2, top: -h / 2, width: w, height: h, maxWidth: "none" }}
            onLoad={(e) => { const i = e.currentTarget; setTall(Math.min(h, (w * i.naturalHeight) / i.naturalWidth)); const s = shape(e.currentTarget); setEdge(fromRight ? 1 - s.r : s.l); }}
            onError={() => setEdge(0)}
          />
          {tray && arm("front")}
        </div>
      </div>
    </div>
  );
};

/**
 * "Make it a meal?": a hand from each side of the screen already holds the fries and the drink out to the customer.
 * What wasn't chosen is taken back, and only then does the next step open (`onLeft`).
 */
const OfferHands = ({ side, drink, unit, leaving, onLeft }: { side?: string; drink?: string; unit: number; leaving: Leaving; onLeft: () => void }) => {
  const height = 142 * unit;
  return (
    <div aria-hidden="true" dir="ltr" className="relative w-full pointer-events-none" style={{ height }}>
      {side && <Held src={side} fromRight={false} w={116 * unit} h={86 * unit} x={-58} y={height * 0.56} unit={unit} away={leaving === "side" || leaving === "both"} onAway={onLeft} />}
      {drink && <Held src={drink} fromRight w={132 * unit} h={132 * unit} x={56} y={height / 2} unit={unit} away={leaving === "drink" || leaving === "both"} onAway={leaving === "both" && side ? () => {} : onLeft} />}
    </div>
  );
};

export default OfferHands;
