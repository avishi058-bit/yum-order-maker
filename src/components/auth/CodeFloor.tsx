import { useEffect, useRef } from "react";
import { stillMotion } from "@/lib/dropDish";

const N = 6, H = 60, GONE = 1000; // boxes, height, how long a wrong code takes to slide off (ms)
const INK = { idle: "#d6d1cb", typing: "#f59e0b", wrong: "#dc2626", ok: "#16a34a" };

/**
 * The SMS code (owner's idea, after a reel he sent): the digits stand on the field's floor and it bends under them.
 * A wrong code snaps it and they slide off; the right one makes it straight and green.
 * One real input lies over it, so the phone's "code from Messages" and paste work.
 */
export const CodeFloor = ({ value, onChange, onComplete, disabled, result, onFell }: {
  value: string; onChange: (v: string) => void; onComplete: (v: string) => void; disabled?: boolean;
  result?: "ok" | "wrong" | null; onFell?: () => void;
}) => {
  const input = useRef<HTMLInputElement>(null), field = useRef<HTMLDivElement>(null), floor = useRef<SVGPathElement>(null);
  const digits = useRef<(HTMLSpanElement | null)[]>([]);
  const now = useRef({ value, result, onFell });
  now.current = { value, result, onFell };
  const wake = useRef<() => void>(() => {});
  useEffect(() => { input.current?.focus(); }, []);

  useEffect(() => {
    const still = stillMotion();
    let raf = 0, last = 0, sag = 0, v = 0, tilt = 0, tv = 0, broke = 0, told = false;
    const ds = Array.from({ length: N }, () => ({ y: -34, v: 0, x: 0, vx: 0, on: false }));

    const frame = (t: number) => {
      const dt = Math.min(0.03, last ? (t - last) / 1000 : 0.016);
      last = t;
      const { value, result, onFell } = now.current, W = field.current?.clientWidth ?? 300;
      const wrong = result === "wrong";
      if (wrong && !broke) { broke = t; told = false; }
      if (!wrong) broke = 0;
      const goal = result === "ok" || wrong ? 0 : value.length * 2.3;
      const open = wrong && t - broke < GONE - 200 ? 1 : 0;
      if (still) { sag = goal; v = 0; } else {
        v += (260 * (goal - sag) - 13 * v) * dt; sag += v * dt;
        tv += (170 * (open - tilt) - (open ? 9 : 20) * tv) * dt; tilt += tv * dt;
      }
      const end = tilt * 44;
      floor.current?.setAttribute("d", `M0 ${H} Q${W / 2} ${H + 2 * sag + end / 2} ${W} ${H + end}`);
      floor.current?.setAttribute("fill", wrong || tilt > 0.02 ? "none" : "#fff"); // the bent floor is still part of the field
      floor.current?.setAttribute("stroke", wrong ? INK.wrong : result === "ok" ? INK.ok : value ? INK.typing : INK.idle);

      let moving = Math.abs(goal - sag) > 0.05 || Math.abs(v) > 0.5 || Math.abs(open - tilt) > 0.003 || Math.abs(tv) > 0.02 || wrong;
      ds.forEach((d, i) => {
        const el = digits.current[i];
        if (!el) return;
        const has = i < value.length;
        if (!has) { d.on = false; el.style.opacity = "0"; return; }
        if (!d.on) { d.on = true; d.y = still ? 0 : -34; d.v = 0; d.x = 0; d.vx = 0; }
        const slot = ((i + 0.5) / N) * W;
        if (wrong && !still) {
          d.vx += (900 + i * 60) * dt; d.x += d.vx * dt;
          if (slot + d.x > W) { d.v += 1700 * dt; d.y += d.v * dt; }
        } else if (d.y < 0 || d.v < 0) {
          d.v += 1500 * dt; d.y += d.v * dt;
          if (d.y >= 0) { d.y = 0; if (d.v > 120) { v += d.v * 0.16; d.v *= -0.22; } else d.v = 0; }
          moving = true;
        }
        const x = slot + d.x, p = Math.min(1, x / W);
        const ground = 4 * sag * p * (1 - p) + end * p;
        el.style.opacity = d.y > 60 ? String(Math.max(0, 1 - (d.y - 60) / 60)) : "1";
        el.style.transform = `translate(${x}px, ${ground + d.y}px) translateX(-50%) rotate(${((4 * sag * (1 - 2 * p) + end) / W) * 57 + (d.x > 0 ? d.vx * 0.05 : 0)}deg)`;
      });
      if (wrong && !told && t - broke > GONE) { told = true; onFell?.(); }
      raf = moving ? requestAnimationFrame(frame) : 0;
      if (!raf) last = 0;
    };
    wake.current = () => { if (!raf) raf = requestAnimationFrame(frame); };
    wake.current();
    window.addEventListener("resize", wake.current);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", wake.current); };
  }, []);
  useEffect(() => { wake.current(); }, [value, result]);

  const locked = disabled || !!result;
  const side = result === "wrong" ? "border-[#dc2626]" : result === "ok" ? "border-[#16a34a]" : "border-[#e7e2dc] focus-within:border-[#f59e0b]";
  return (
    <div className="mx-auto mt-7 mb-9 max-w-[312px]" dir="ltr">
      <div ref={field} className={`relative h-[60px] rounded-t-[14px] border-x-[1.5px] border-t-[1.5px] bg-white transition-colors ${side}`}>
        <div className="pointer-events-none absolute inset-0 z-10" aria-hidden>
          <svg className="absolute inset-0 h-full w-full overflow-visible"><path ref={floor} fill="none" strokeWidth="3" strokeLinecap="round" stroke={INK.idle} d={`M0 ${H}H312`} /></svg>
          {Array.from({ length: N }, (_, i) => (
            <span key={`dot${i}`} className={`absolute top-[27px] h-[6px] w-[6px] -translate-x-1/2 rounded-full bg-[#e7e2dc] ${i < value.length || result === "wrong" ? "opacity-0" : i === value.length && !locked ? "animate-pulse !bg-[#f59e0b]" : ""}`} style={{ left: `${((i + 0.5) / N) * 100}%` }} />
          ))}
          {Array.from({ length: N }, (_, i) => (
            <span key={i} ref={(el) => { digits.current[i] = el; }} style={{ opacity: 0 }}
              className={`absolute left-0 top-[14px] text-[32px] font-black leading-[46px] ${result === "ok" ? "text-[#16a34a]" : result === "wrong" ? "text-[#dc2626]" : "text-[#1c1917]"}`}>
              {value[i] ?? ""}
            </span>
          ))}
        </div>
        <input
          ref={input}
          value={value}
          readOnly={locked}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, N);
            onChange(v);
            if (v.length === N) onComplete(v);
          }}
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="קוד אימות בן 6 ספרות"
          aria-invalid={result === "wrong"}
          className="absolute inset-0 h-full w-full opacity-0 caret-transparent"
        />
        {/* in its own place, so the sheet does not jump */}
        {disabled && !result && <p dir="rtl" className="absolute inset-x-0 top-full mt-3.5 text-center text-[14px] text-[#a8a29e]">מאמתים...</p>}
      </div>
    </div>
  );
};

/** Long enough to see the floor go green before the next screen. */
export const seenOk = () => new Promise<void>((r) => setTimeout(r, stillMotion() ? 0 : 650));
