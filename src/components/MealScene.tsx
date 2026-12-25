import { useEffect, useRef, useState } from "react";
import { carry, readyHand } from "@/lib/carry";
import { bringTo } from "@/lib/handOver";
import { drinkSize, sideSize } from "@/lib/besideBurger";
import { MEAL_SPOTS, stillMotion } from "@/lib/dropDish";

interface Thing { id: string; src?: string }
interface Props {
  /** Picked on its own there may be only one of them, or none yet. */
  side?: Thing;
  /** Only once the drink is being picked. */
  drink?: Thing;
  /** Height the burger fits in, in px. */
  height: number;
}

/** One place beside the burger. What is picked is carried to it from its row (the picture under data-pick). */
const Spot = ({ thing, place, unit }: { thing: Thing; place: keyof typeof MEAL_SPOTS; unit: number }) => {
  const { scale, sink } = place === "drink" ? drinkSize(thing.id) : sideSize(thing.id);
  const behind = place === "side"; // the burger stands in front of its side
  const { x } = MEAL_SPOTS[place], width = MEAL_SPOTS[place].w * scale, height = MEAL_SPOTS[place].h * scale;
  const box = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Thing | null>(null);
  const first = useRef(true);
  useEffect(() => {
    const row = () => document.querySelector<HTMLImageElement>(`[data-pick="${thing.id}"] img`);
    let stop: (() => void) | undefined;
    if (!thing.src) { setShown(null); return; }
    const go = () => {
      const from = row();
      if (!from || !box.current || stillMotion()) { setShown(thing); return; }
      setShown(null);
      stop = carry(from, box.current, thing.src!, place === "drink", unit, () => setShown(thing));
    };
    // the hands of the meal offer are already here with it
    const handed = first.current && box.current ? bringTo(place, box.current, thing.src, () => setShown(thing)) : null;
    if (handed) { first.current = false; return handed; }
    // on arrival the step fades in first
    const wait = window.setTimeout(go, first.current ? 420 : 0);
    first.current = false;
    return () => { clearTimeout(wait); stop?.(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thing.id]);
  return (
    <div ref={box} className="absolute" style={{ left: `calc(50% + ${(x - width / 2) * unit}px)`, width: width * unit, height: height * unit, bottom: 8 - height * unit * sink, ...(behind ? { zIndex: -1 } : { mixBlendMode: "multiply" }) }}>
      {shown?.src && <img key={shown.id} src={shown.src} alt="" draggable={false} className="meal-set-down w-full h-full object-contain object-bottom" />}
    </div>
  );
};

/** What the meal comes with, beside the burger it goes with. */
const MealScene = ({ side, drink, height }: Props) => {
  const unit = height / 150;
  useEffect(readyHand, []);
  return (
    <div aria-hidden="true" dir="ltr" className="absolute inset-0 pointer-events-none">
      {side && <Spot thing={side} place="side" unit={unit} />}
      {drink && <Spot thing={drink} place="drink" unit={unit} />}
    </div>
  );
};

export default MealScene;
