import { stillMotion } from "@/lib/dropDish";

/** The sounds of the SMS code field, made on the spot (no files). A phone on silent stays silent. */
let ctx: AudioContext | null = null, out: GainNode | null = null;

/** Phones let a page make a sound only after a tap: call this inside one. */
export const readySound = () => {
  try {
    if (!ctx) {
      const A = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!A) return;
      ctx = new A();
      out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
    }
    if (ctx.state !== "running") void ctx.resume().catch(() => {});
  } catch { ctx = null; }
};

const on = () => !!ctx && ctx.state === "running" && !stillMotion();

const tone = (from: number, to: number, long: number, loud: number, at = 0, type: OscillatorType = "sine") => {
  if (!on()) return;
  const t = ctx!.currentTime + at, o = ctx!.createOscillator(), g = ctx!.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(loud, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(out!);
  o.start(t); o.stop(t + long + 0.02);
};
const noise = (hz: number, q: number, long: number, loud: number, at = 0) => {
  if (!on()) return;
  const t = ctx!.currentTime + at, n = Math.ceil(ctx!.sampleRate * long), b = ctx!.createBuffer(1, n, ctx!.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const s = ctx!.createBufferSource(), f = ctx!.createBiquadFilter(), g = ctx!.createGain();
  s.buffer = b; f.type = "bandpass"; f.frequency.value = hz; f.Q.value = q; g.gain.value = loud;
  s.connect(f).connect(g).connect(out!);
  s.start(t);
};

/** A digit lands on the floor: lower as more of them stand on it. */
export const digitSound = (n: number) => { noise(2600, 1.2, 0.03, 0.5); tone(300 - n * 18, 120, 0.09, 0.4); };
/** The floor breaks. */
export const snapSound = () => { noise(1500, 0.7, 0.12, 1.4); noise(4200, 1, 0.05, 0.9); tone(210, 55, 0.32, 0.7, 0, "triangle"); tone(520, 150, 0.2, 0.18, 0.02, "square"); };
/** A ball hits the end of the floor or the ground. */
export const ballSound = (hard: number) => tone(900 + Math.random() * 500, 420, 0.05, Math.min(0.28, 0.05 + hard * 0.25));
/** The right code: the floor goes solid, the balls run together, and the check mark. */
export const solidSound = () => tone(180, 330, 0.16, 0.35, 0, "triangle");
export const doneSound = () => { tone(784, 784, 0.35, 0.3); tone(1175, 1175, 0.5, 0.3, 0.09); tone(1568, 1568, 0.6, 0.14, 0.09); };
