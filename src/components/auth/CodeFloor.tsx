import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, EyeOff } from "lucide-react";
import { stillMotion } from "@/lib/dropDish";
import { ballSound, digitSound, doneSound, readySound, snapSound, solidSound } from "@/lib/codeSound";

const N = 6, H = 46, STEP = 15, PAD = 20, R = 4.2;
const INK = { idle: "rgba(255,255,255,.28)", typing: "#f87171", wrong: "#ef3b3b", ok: "#22d07a", ball: "#ffffff" };
/** In the black-and-yellow and high-contrast modes of the accessibility menu: only strong colors. */
const STRONG = { idle: "#ffff00", typing: "#ffff00", wrong: "#ffffff", ok: "#00ff66", ball: "#ffff00" };
const DROP = 0.165; // how low the broken floor hangs, of its length

let held: HTMLInputElement | null = null;
/**
 * An iPhone opens the keyboard - and shows the code from the SMS above it - only for a field focused inside a tap.
 * The code field appears after the tap, so a field that nobody sees takes the keyboard meanwhile and hands it over.
 */
export const holdKeyboard = () => {
  dropKeyboard();
  held = document.createElement("input");
  held.inputMode = "numeric"; held.tabIndex = -1;
  held.setAttribute("aria-hidden", "true");
  held.style.cssText = "position:fixed;left:0;top:40%;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0";
  document.body.append(held);
  held.focus({ preventScroll: true });
};
/** No code field came. */
export const dropKeyboard = () => { held?.remove(); held = null; };

interface Ball { x: number; y: number; vx: number; vy: number; a: number; off: boolean; born: number; r: number; quiet: boolean }

/**
 * The SMS code, as in the reel the owner sent: every digit becomes a ball on the field's floor, and the floor bends under them.
 * A wrong code breaks it, and the balls roll off and fall. The right one makes it solid and green, and the balls run together into a check mark.
 * One real input lies over it, so the phone's "code from Messages" and paste work. The eye shows the digits.
 */
export const CodeFloor = ({ value, onChange, onComplete, busy, result, error, onBroke }: {
  value: string; onChange: (v: string) => void; onComplete: (v: string) => void; busy?: boolean;
  result?: "ok" | "wrong" | null; error?: string; /** the floor broke: empty the code */ onBroke: () => void;
}) => {
  const input = useRef<HTMLInputElement>(null), field = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const [show, setShow] = useState(false), [focus, setFocus] = useState(false);
  const now = useRef({ value, result, show, focus, onBroke });
  now.current = { value, result, show, focus, onBroke };
  const wake = useRef<() => void>(() => {});
  useEffect(() => { input.current?.focus({ preventScroll: true }); dropKeyboard(); }, []);

  // Android reads the code by itself from the SMS (its last line: "@habikta-burger.com #code"; works only on that domain).
  const fill = useRef<(v: string) => void>(() => {});
  fill.current = (v) => { onChange(v); onComplete(v); };
  useEffect(() => {
    if (!("OTPCredential" in window)) return;
    const stop = new AbortController();
    (navigator.credentials as unknown as { get: (o: object) => Promise<{ code?: string } | null> })
      .get({ otp: { transport: ["sms"] }, signal: stop.signal })
      .then((sms) => { const v = (sms?.code ?? "").replace(/\D/g, "").slice(0, N); if (v.length === N) fill.current(v); })
      .catch(() => { /* not now: the code is typed */ });
    return () => stop.abort();
  }, []);

  useEffect(() => {
    const still = stillMotion(), g = canvas.current?.getContext("2d");
    if (!g || !canvas.current) return;
    const c = canvas.current;
    const strong = document.body.matches(".accessibility-black-yellow,.accessibility-high-contrast"), ink = strong ? STRONG : INK;
    let raf = 0, last = 0, sag = 0, v = 0, hang = 0, hv = 0, broke = -1e9, okAt = 0, rang = false, told = false, had = "", seen: number[] = [], balls: Ball[] = [];

    const frame = (t: number) => {
      const dt = Math.min(0.025, last ? (t - last) / 1000 : 0.016);
      last = t;
      const { value, result, show, focus, onBroke } = now.current;
      const box = field.current?.getBoundingClientRect();
      if (!box) return;
      // bigger text or page zoom from the accessibility menu: everything here grows with the field
      const zoom = parseFloat(document.body.style.zoom) || 1;
      if (zoom !== 1) c.style.setProperty("zoom", String(1 / zoom));
      const u = box.height / H, W = box.width / u, vw = window.innerWidth, vh = window.innerHeight, k = Math.min(3, window.devicePixelRatio || 1);
      if (c.width !== Math.round(vw * k) || c.height !== Math.round(vh * k)) { c.width = Math.round(vw * k); c.height = Math.round(vh * k); }
      g.setTransform(k, 0, 0, k, 0, 0);
      g.clearRect(0, 0, vw, vh);
      g.translate(box.left, box.top); g.scale(u, u);
      const seenBottom = ((window.visualViewport ? window.visualViewport.offsetTop + window.visualViewport.height : vh) - box.top) / u - R - 2;

      if (value.length > had.length) {
        for (let i = had.length; i < value.length; i++) seen[i] = t + (i - had.length) * 70; // a whole code from the SMS comes in one after another
        digitSound(value.length);
        if (!still) v += 95 * (value.length - had.length > 1 ? 2 : 1);
        if (t - broke > 250) broke = Math.min(broke, t - 1100); // typing again: the floor comes back
      }
      seen = seen.slice(0, value.length); had = value;

      const bend = (x: number) => { const p = Math.min(1, Math.max(0, x / W)); return 4 * sag * p * (1 - p) + hang * p; };
      const spot = (i: number) => PAD + i * STEP;

      if (result !== "wrong") told = false;
      if (result === "wrong" && value && !told) {
        told = true;
        if (!still) balls = value.split("").map((_, i) => ({ x: spot(i), y: H / 2 + bend(spot(i)), vx: 0, vy: 0, a: 0.8 + Math.random() * 0.4, off: false, born: t, r: R, quiet: false }));
        broke = t; had = "";
        snapSound();
        onBroke();
      }
      if (result === "ok" && !okAt) { okAt = t; solidSound(); }
      if (result !== "ok") { okAt = 0; rang = false; }

      const goal = okAt || result === "wrong" ? 0 : value.length * 2, open = !still && t - broke < 1100 ? W * DROP : 0;
      if (still) { sag = 0; hang = 0; } else {
        v += (300 * (goal - sag) - 15 * v) * dt; sag += v * dt;
        hv += ((open ? 420 : 260) * (open - hang) - (open ? 24 : 30) * hv) * dt; hang += hv * dt;
      }

      // what rolled off
      const slope = hang / W;
      balls = balls.filter((b) => t - b.born < 4200);
      for (const b of balls) {
        if (!b.off) {
          b.vx += 3100 * slope * b.a * dt; b.x += b.vx * dt;
          b.vy += 1500 * dt; b.y += b.vy * dt;
          const top = H + bend(b.x) - R - 1.5;
          if (b.y > top) { b.y = top; b.vy = 0; }
          if (b.x > W) { b.off = true; b.vx *= 0.35 + Math.random() * 0.4; b.vx *= Math.random() < 0.35 ? -0.4 : 1; b.vy = 30; ballSound(0.2); }
        } else {
          b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
          if (b.y > seenBottom) {
            if (b.vy > 90) ballSound(b.vy / 1600);
            b.y = seenBottom; b.vy = b.vy > 60 ? -b.vy * 0.42 : 0; b.vx *= 0.86;
          }
          if (b.x + box.left / u > vw / u - R || b.x + box.left / u < R) { b.vx *= -0.6; b.x = Math.min((vw - box.left) / u - R, Math.max(R - box.left / u, b.x)); }
        }
      }
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) { // they do not stand inside one another
        const a = balls[i], b = balls[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
        if (a.off === b.off && d < 2 * R && d > 0) { const s = (2 * R - d) / d / 2; a.x -= dx * s; b.x += dx * s; }
      }

      // the floor
      const line = okAt ? ink.ok : value ? ink.typing : t - broke < 1400 ? ink.wrong : ink.idle;
      g.lineCap = "round"; g.strokeStyle = line; g.lineWidth = okAt ? 4 : value || t - broke < 1400 ? 2.5 : 1.5;
      g.beginPath(); g.moveTo(0, H); g.quadraticCurveTo(W / 2, H + 2 * sag + hang / 2, W, H + hang); g.stroke();

      // the digits, on it
      const run = okAt ? Math.min(1, Math.max(0, (t - okAt - 260) / 300)) : 0, mid = W / 2, close = still ? (okAt ? 1 : 0) : run * run * (3 - 2 * run);
      g.fillStyle = ink.ball; g.textAlign = "center"; g.textBaseline = "middle";
      if (close < 1) value.split("").forEach((d, i) => {
        if (t < seen[i]) return;
        const x = spot(i) + (mid - spot(i)) * close, y = H / 2 + bend(x);
        const last = i === value.length - 1, age = t - seen[i], word = !okAt && (show || (last && age < 700)), small = word ? 0 : Math.min(1, last ? (age - 700) / 120 : (t - (seen[i + 1] ?? 0)) / 120);
        if (word) { g.font = "600 21px Heebo, sans-serif"; g.fillText(d, x, y + 1); }
        else { g.beginPath(); g.arc(x, y, R * (0.55 + 0.45 * Math.max(0, small)), 0, 7); g.fill(); }
      });
      if (!okAt && focus && result !== "wrong" && Math.floor(t / 530) % 2 === 0) {
        const x = value.length ? spot(value.length - 1) + 11 : PAD - 6;
        g.fillRect(x, H / 2 - 10 + bend(x), 1.5, 20);
      }
      if (close >= 1) {
        if (!rang) { rang = true; doneSound(); }
        const p = still ? 1 : Math.min(1, (t - okAt - 560) / 260), pop = still ? 1 : 1 + 2.2 * (p - 1) ** 3 + 1.2 * (p - 1) ** 2;
        g.save(); g.translate(mid, H / 2 - 1); g.scale(Math.max(0.35, pop), Math.max(0.35, pop));
        g.fillStyle = ink.ok; g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fill();
        g.strokeStyle = "#0d0d0d"; g.lineWidth = 2.6; g.lineJoin = "round"; g.setLineDash([20]); g.lineDashOffset = 20 * (1 - Math.min(1, Math.max(0, p * 1.6 - 0.6)));
        g.beginPath(); g.moveTo(-5, 0.5); g.lineTo(-1.5, 4); g.lineTo(5.5, -4); g.stroke();
        g.restore();
      }
      for (const b of balls) { g.globalAlpha = Math.min(1, (4200 - (t - b.born)) / 500); g.fillStyle = ink.ball; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); }
      g.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    wake.current = () => { if (!raf) raf = requestAnimationFrame(frame); };
    wake.current();
    return () => cancelAnimationFrame(raf);
  }, []);

  const left = N - value.length, locked = busy || result === "ok";
  const say = result === "ok" ? "מעולה, הקוד נכון" : error ? error : !value ? "6 ספרות מה-SMS" : left > 1 ? `עוד ${left} ספרות` : left === 1 ? "עוד ספרה אחת" : "בודקים...";
  return (
    <div className="mt-7">
      <div ref={field} dir="ltr" className={`relative h-[2.875rem] rounded-t-[10px] border-x-[1.5px] border-t-[1.5px] bg-black/25 transition-[border-color,box-shadow] ${focus && result !== "ok" ? "border-[#e9a13b] shadow-[0_-1px_0_3px_rgba(233,161,59,.22)]" : "border-white/25"}`} style={{ clipPath: "inset(-6px -6px 0 -6px)" }}>
        <input
          ref={input}
          value={value}
          readOnly={locked}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onPointerDown={readySound}
          onKeyDown={readySound}
          onChange={(e) => {
            readySound();
            const v = e.target.value.replace(/\D/g, "").slice(0, N);
            onChange(v);
            if (v.length === N) onComplete(v);
          }}
          type="text"
          name="one-time-code"
          id="one-time-code"
          maxLength={N}
          pattern="[0-9]*"
          inputMode="numeric"
          autoComplete="one-time-code"
          aria-label="קוד אימות בן 6 ספרות"
          aria-invalid={!!error}
          aria-describedby="code-says"
          className="code-input absolute inset-0 h-full w-full opacity-0 caret-transparent"
        />
        <button type="button" onClick={() => { setShow((s) => !s); input.current?.focus(); }} aria-label={show ? "הסתרת הספרות" : "הצגת הספרות"} aria-pressed={show}
          className="absolute right-0 top-0 flex h-full w-[2.75rem] items-center justify-center text-white/65">{show ? <Eye size={18} /> : <EyeOff size={18} />}</button>
      </div>
      {/* room for the broken floor */}
      <p id="code-says" key={error ? "error" : "say"} className={`${error ? "say-after-fall " : ""}mt-4 min-h-[2.75rem] text-right text-[0.9375rem] ${result === "ok" ? "text-[#22d07a]" : error ? "text-[#ff6b6b]" : "text-white/70"}`}>{say}</p>
      {/* said aloud only when there is news, not at every digit */}
      <p role="status" className="sr-only">{result === "ok" ? "הקוד נכון" : error ? `${error}. השדה ריק, אפשר להקליד שוב` : value.length === N ? "בודקים את הקוד" : ""}</p>
      {createPortal(<canvas ref={canvas} aria-hidden className="code-canvas pointer-events-none fixed left-0 top-0 z-[10060] h-full w-full" />, document.body)}
    </div>
  );
};

/** Long enough to see the check mark before the next screen. */
export const seenOk = () => new Promise<void>((r) => setTimeout(r, stillMotion() ? 500 : 1350));
