/**
 * The short "message arrived" sound (our own two notes, drawn in the browser - no file to load).
 * Phones allow sound only after a tap on this page, so armMessageSound() runs inside a tap
 * (paying, "text me") and playMessageSound() later. With no tap, or on a muted phone, it is simply silent.
 */
let ctx: AudioContext | null = null;

export const armMessageSound = () => {
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    ctx ??= new Ctx();
    if (ctx.state !== "running") void ctx.resume().catch(() => undefined);
  } catch { /* no sound on this device */ }
};

const NOTES: [number, number][] = [[1174.7, 0], [1760, 0.13]]; // [Hz, start]

/** A phone that slept, or a page opened again after paying: try once more, but never play late. */
export const playMessageSound = () => {
  armMessageSound();
  if (!ctx || ctx.state === "running") { ring(); return; }
  const asked = Date.now();
  void ctx.resume().then(() => { if (Date.now() - asked < 400) ring(); }).catch(() => undefined);
};

const ring = () => {
  try {
    if (!ctx || ctx.state !== "running") return;
    for (const [hz, start] of NOTES) for (const [times, loud, long] of [[1, 0.2, 0.55], [2.01, 0.05, 0.25], [3.9, 0.02, 0.08]]) {
      const t = ctx.currentTime + 0.02 + start, osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.frequency.value = hz * times;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(loud, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + long);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t); osc.stop(t + long + 0.02);
    }
  } catch { /* the message is still on the screen */ }
};
