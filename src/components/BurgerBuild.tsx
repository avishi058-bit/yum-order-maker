import { useEffect, useRef } from "react";
import ChiliMark from "@/components/ChiliMark";
import { isHot, LAYERS, type Layer } from "@/lib/burgerStack";
import { burgerScale, fallFrom, fallStep, squashScale, squashStep } from "@/lib/burgerFall";
import { stillMotion } from "@/lib/stillMotion";
import { allLayerPictures, layerPicture } from "@/lib/burgerPictures";

interface Piece { id: string; add: number; el: HTMLImageElement; x: number; y: number; to: number; v: number; out: number; turn: number }

interface Props {
  layers: Layer[];
  /** Height of the strip, in px. */
  height: number;
  /** Height the burger itself fits in, when the strip is higher than that. */
  fit?: number;
  /** The burger is never drawn bigger than this. */
  maxScale: number;
  /** A picture of the burger itself did not load: the screen goes back to how it was. */
  onBroken: () => void;
}

/**
 * The burger being ordered, piece by piece. It drops into place when the dish opens. It only watches the choices: it never takes a tap,
 * never holds one back, and draws nothing once everything has settled.
 */
const BurgerBuild = ({ layers, height, fit = height, maxScale, onBroken }: Props) => {
  const root = useRef<HTMLDivElement>(null);
  const engine = useRef({ pieces: [] as Piece[], gone: [] as Piece[], k: 0, squash: 0, squashV: 0, side: 1, raf: 0, last: 0 });
  const broken = useRef(onBroken);
  broken.current = onBroken;
  const tall = layers.reduce((a, l) => a + LAYERS[l.picture][0], 0), size = burgerScale(fit, tall, maxScale);
  const key = layers.map((l) => `${l.id}:${l.picture}`).join();

  useEffect(() => {
    const e = engine.current, box = root.current;
    if (!box) return;
    const still = stillMotion();
    const first = e.pieces.length === 0;
    const old = e.pieces;
    e.pieces = layers.map((l, i) => {
      const kept = old.find((p) => p.id === l.id);
      if (kept) return kept;
      const [add, x, y, w, h] = LAYERS[l.picture];
      const el = document.createElement("img");
      el.alt = ""; el.draggable = false; el.decoding = "async";
      el.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;max-width:none`;
      el.onerror = () => { if (/^(bot|top|gbot|gtop|in-)/.test(l.id)) broken.current(); else el.style.visibility = "hidden"; };
      el.src = layerPicture(l.picture);
      return { id: l.id, add, el, x: 0, y: NaN, to: 0, v: 0, out: 0, turn: i };
    });
    let y = 0;
    for (const p of e.pieces) { p.to = y; y -= p.add; }
    const firstNew = e.pieces.findIndex((p) => Number.isNaN(p.y));
    e.pieces.forEach((p, i) => {
      if (Number.isNaN(p.y)) { p.y = still ? p.to : first ? p.to - fallFrom(i) : p.to - (i === e.pieces.length - 1 ? 120 : 40); p.x = first || still || i === e.pieces.length - 1 ? 0 : 210; }
      else if (firstNew >= 0 && i > firstNew && !still) p.v = -640; // what is above jumps to let it in
      box.append(p.el);
    });
    if (still) { // everything is simply in its place
      for (const p of e.pieces) { p.x = 0; p.y = p.to; p.v = 0; }
      for (const p of e.gone) p.el.remove();
      e.gone = []; e.squash = e.squashV = 0;
    }
    for (const p of old) if (!e.pieces.includes(p)) {
      if (still) p.el.remove();
      else { e.side = -e.side; p.out = 0.0001; p.turn = e.side; p.v = -150; e.gone.push(p); box.append(p.el); }
    }

    const frame = (now: number) => {
      const dt = Math.min(0.03, Math.max(0.001, (now - e.last) / 1000)); e.last = now;
      let busy = false;
      const want = burgerScale(fit, e.pieces.reduce((a, p) => a + p.add, 0), maxScale);
      if (!e.k || still) e.k = want;
      e.k += (want - e.k) * Math.min(1, 8 * dt);
      if (Math.abs(want - e.k) > 0.002) busy = true; else e.k = want;
      for (const p of e.pieces) {
        if (p.x > 0) { p.x = Math.max(0, p.x - 900 * dt); busy = true; }
        if (p.x < 70 && (p.y < p.to - 0.4 || p.v < 0)) {
          e.squashV += fallStep(p, dt); busy = true;
        } else if (p.x < 70 && p.y !== p.to) { p.y += (p.to - p.y) * Math.min(1, 20 * dt); p.v = 0; if (Math.abs(p.to - p.y) < 0.3) p.y = p.to; else busy = true; }
        p.el.style.transform = `translate3d(${p.x}px,${p.y}px,0)`;
      }
      e.gone = e.gone.filter((p) => {
        p.out += dt; p.v += 900 * dt; p.y += p.v * dt;
        p.el.style.transform = `translate3d(${p.turn * 520 * p.out}px,${p.y}px,0) rotate(${p.turn * 220 * p.out}deg)`;
        p.el.style.opacity = String(Math.max(0, 1 - (p.out / 0.6) ** 3));
        if (p.out < 0.6) { busy = true; return true; }
        p.el.remove(); return false;
      });
      if (squashStep(e, dt)) busy = true;
      box.style.transform = squashScale(e.k, e.squash);
      // At rest the browser draws the pieces again at full sharpness; a moving layer is a scaled copy.
      for (const p of e.pieces) p.el.style.willChange = busy ? "transform" : "auto";
      e.raf = busy ? requestAnimationFrame(frame) : 0;
    };
    e.last = performance.now();
    cancelAnimationFrame(e.raf);
    frame(e.last);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fit, maxScale]);

  useEffect(() => {
    const e = engine.current, box = root.current;
    // The other pictures wait until the phone is free, so the first tap on a topping already has its picture.
    const slow = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const t = slow ? 0 : window.setTimeout(() => allLayerPictures().forEach((f) => { new Image().src = f; }), 900);
    return () => { clearTimeout(t); cancelAnimationFrame(e.raf); e.raf = 0; e.pieces = []; e.gone = []; e.k = 0; box?.replaceChildren(); };
  }, []);

  return (
    <div aria-hidden="true" dir="ltr" className="absolute inset-x-0 bottom-0 overflow-hidden pointer-events-none" style={{ height }}>
      <div className="absolute left-1/2 bottom-1 h-3 -translate-x-1/2 rounded-[50%] bg-black/20 blur-[5px]" style={{ width: 176 * Math.min(maxScale, height / 184) }} />
      <div ref={root} className="absolute left-1/2 bottom-[9px] h-0 w-0" />
      {isHot(layers) && (
        <ChiliMark className="chili-pop absolute" style={{ width: 34 * maxScale, left: `calc(50% + ${74 * size}px)`, bottom: 9 + (tall - 26) * size }} />
      )}
    </div>
  );
};

export default BurgerBuild;
