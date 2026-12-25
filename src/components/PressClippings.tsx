import { useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { ChevronLeft, ChevronRight, ExternalLink } from "lucide-react";
import type { PressItem } from "@/components/PressSection";

/** Every clipping lies a little crooked, as if it was cut out and thrown on the table. */
const TILT = [-2.2, 1.8, -1, 2.6, -1.7, 1.2, -2.8, 2];

/**
 * What was written about us, as a pile of newspaper clippings. They fall on the table when the section
 * comes into view; a swipe (or the arrows, or a paper's name) sends the top one flying and shows the next.
 */
const PressClippings = ({ items }: { items: PressItem[] }) => {
  const n = items.length;
  const [top, setTop] = useState(0);
  const [way, setWay] = useState(-1);
  const [settled, setSettled] = useState(false);
  const still = useReducedMotion() || (typeof document !== "undefined" && !!document.querySelector(".accessibility-stop-animations"));
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.35 });
  const go = (i: number, side = -1) => { setSettled(true); setWay(side); setTop((i + n) % n); };
  const papers = [...new Set(items.map((i) => i.outlet.split(" · ")[0]))];

  return (
    <div ref={box} className="min-w-0" role="group" aria-roledescription="קרוסלה" aria-label="כתבות על הבקתה">
      <div className="relative mx-auto h-[330px] w-full max-w-[380px]">
        {items.map((item, i) => {
          const depth = (i - top + n) % n, gone = depth === n - 1 && settled, shown = depth < 4;
          return (
            <motion.article
              key={item.url}
              aria-hidden={depth !== 0}
              drag={depth === 0 ? "x" : false}
              dragSnapToOrigin
              dragElastic={0.9}
              dragConstraints={{ left: 0, right: 0 }}
              whileDrag={{ cursor: "grabbing" }}
              onDragEnd={(_, info) => { if (Math.abs(info.offset.x) > 70 || Math.abs(info.velocity.x) > 450) go(top + 1, Math.sign(info.offset.x) || -1); }}
              initial={still ? false : { y: -420, rotate: TILT[i % 8] * 9, opacity: 0 }}
              animate={
                !seen && !still ? undefined
                  : gone ? { x: way * 460, y: -30, rotate: way * 24, scale: 1, opacity: 0 }
                    : { x: 0, y: depth ? Math.min(depth, 3) * 9 : 0, rotate: depth ? TILT[i % 8] * 1.5 : TILT[i % 8] * 0.5, scale: 1 - Math.min(depth, 3) * 0.025, opacity: shown ? 1 : 0 }
              }
              transition={still ? { duration: 0 } : settled
                ? { type: "spring", stiffness: 260, damping: 26, opacity: { duration: gone ? 0.35 : 0.15 } }
                : { type: "spring", stiffness: 210, damping: 19, delay: (3 - Math.min(depth, 3)) * 0.14, opacity: { duration: 0.12, delay: (3 - Math.min(depth, 3)) * 0.14 } }}
              style={{ zIndex: gone ? n + 1 : n - depth, touchAction: "pan-y", pointerEvents: depth === 0 ? "auto" : "none" }}
              className="press-clipping absolute inset-x-1 top-3 flex h-[290px] cursor-grab select-none flex-col px-5 pb-4 pt-5"
            >
              <span aria-hidden="true" className="press-tape" />
              <p className="border-b-[3px] border-double border-[#2b2119]/70 pb-1.5 text-center text-xl font-black leading-tight">{item.outlet}</p>
              <h3 className="mt-3 line-clamp-3 text-[21px] font-black leading-[1.2]">{item.title}</h3>
              <p className="mt-2 line-clamp-4 flex-1 text-[14px] leading-relaxed text-[#4a3b2d]">{item.description}</p>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                draggable={false}
                tabIndex={depth === 0 ? undefined : -1}
                aria-label={`${item.title} - ${item.outlet} (נפתח בחלון חדש)`}
                className="mt-2 inline-flex items-center gap-1.5 self-start rounded-full bg-[#2b2119] px-4 py-2 text-sm font-bold text-[#f6ecd9]"
              >
                {item.cta || "לכתבה המלאה"} <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            </motion.article>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-center gap-5">
        <button type="button" onClick={() => go(top - 1, 1)} aria-label="הכתבה הקודמת" className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card active:scale-95">
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
        <span aria-live="polite" className="min-w-14 text-center text-sm font-bold tabular-nums text-muted-foreground" dir="ltr">{top + 1} / {n}</span>
        <button type="button" onClick={() => go(top + 1, -1)} aria-label="הכתבה הבאה" className="flex h-11 w-11 items-center justify-center rounded-full border border-border bg-card active:scale-95">
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <ul className="mx-auto mt-4 flex max-w-md flex-wrap justify-center gap-x-1 gap-y-0.5" aria-label="כלי תקשורת שסיקרו את הבקתה">
        {papers.map((name) => {
          const on = items[top].outlet.startsWith(name);
          return (
            <li key={name}>
              <button type="button" aria-pressed={on} onClick={() => go(items.findIndex((i) => i.outlet.startsWith(name)))}
                className={`min-h-9 rounded-full px-3 py-1 text-[13px] font-bold transition-colors ${on ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {name}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default PressClippings;
