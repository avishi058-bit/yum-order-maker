import { useEffect, useRef, useState } from "react";
import { shape } from "@/lib/carry";
import canHand from "@/assets/meal/serve-can.webp";
import trayHand from "@/assets/meal/serve-tray.webp";
import { stillMotion } from "@/lib/dropDish";

/** Which hand takes its thing away: the choice was the other one, or none of them. */
export type Leaving = "side" | "drink" | "both" | null;

const IN = 520, OUT = 420; // ms

/** The owner's two hands (both pictures 1195 x 398): an open one that serves from below, and one that holds a can from behind. */
const PIC = { w: 1195, h: 398, size: 0.31 };
/** The middle of what lies on the open hand, and how high its palm is. */
const PALM = { x: 690, y: 163 };
/** What holds the can: the fingertips end here, the palm begins there; the middle of the grip; where the picture is cut in two. */
const GRIP = { fingers: 352, palm: 541, y: 201, cut: 430 };

interface HeldProps { src: string; fromRight: boolean; w: number; h: number; x: number; y: number; unit: number; away: boolean; onAway: () => void }

/** An arm from the edge of the screen, holding one thing out. */
const Held = ({ src, fromRight, w, h, x, y, unit, away, onAway }: HeldProps) => {
  const move = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false); // its picture is loaded
  const z = PIC.size * unit, dir = fromRight ? 1 : -1;
  const far = () => dir * (window.innerWidth / 2 + 160 * unit);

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

  const [ends, setEnds] = useState({ l: 0, r: 1 }); // the sides of the can in its picture
  const hand = (pic: string, left: number, top: number, from: number, to: number) => (
    <div className="absolute overflow-hidden" style={{ left: left + from * z, top, width: (to - from) * z, height: PIC.h * z }}>
      <img src={pic} alt="" draggable={false} className="absolute top-0" style={{ left: -from * z, width: PIC.w * z, height: PIC.h * z, maxWidth: "none" }} />
    </div>
  );
  return (
    <div className="absolute" style={{ left: `calc(50% + ${x * unit}px)`, top: y }}>
      <div ref={move} style={{ visibility: ready ? "visible" : "hidden", willChange: "transform" }}>
        <div data-held={fromRight ? "drink" : "side"} className={`offer-hand ${fromRight ? "offer-hand-late" : ""}`}>
          {!fromRight && hand(trayHand, -PALM.x * z, h / 2 - PALM.y * z, 0, PIC.w)}
          <img
            data-thing src={src} alt="" draggable={false} className="absolute object-contain object-bottom"
            style={{ left: -w / 2, top: -h / 2, width: w, height: h, maxWidth: "none" }}
            onLoad={(e) => { setEnds(shape(e.currentTarget)); setReady(true); }}
            onError={() => setReady(true)}
          />
          {fromRight && hand(canHand, (ends.l - 0.5) * w - GRIP.fingers * z, -GRIP.y * z, 0, GRIP.cut)}
          {fromRight && hand(canHand, (ends.r - 0.5) * w - GRIP.palm * z, -GRIP.y * z, GRIP.cut, PIC.w)}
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
    <div aria-hidden="true" dir="ltr" className="offer-hands relative w-full pointer-events-none" style={{ height, "--offer-pad": unit > 1 ? "48px" : "32px" } as React.CSSProperties}>
      {side && <Held src={side} fromRight={false} w={116 * unit} h={86 * unit} x={-58} y={height * 0.56} unit={unit} away={leaving === "side" || leaving === "both"} onAway={onLeft} />}
      {drink && <Held src={drink} fromRight w={132 * unit} h={132 * unit} x={56} y={height / 2} unit={unit} away={leaving === "drink" || leaving === "both"} onAway={leaving === "both" && side ? () => {} : onLeft} />}
    </div>
  );
};

export default OfferHands;
