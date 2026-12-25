import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { stillMotion } from "@/lib/dropDish";

interface Props {
  name?: string;
  /** Next opening: whole days from now, and "HH:MM". Without it the phone just shows the message. */
  daysAhead?: number | null;
  opensAt?: string | null;
}

const RUN = 1500, WAIT = 500; // ms: the clock runs ahead, after the phone has come up
const two = (n: number) => String(n).padStart(2, "0");

/**
 * What is going to happen, shown on a small phone: its clock runs ahead to the opening hour,
 * the phone buzzes and our message comes in. The wording is the start of the real SMS (reopen_sms).
 */
const ReopenSmsScene = ({ name, daysAhead, opensAt }: Props) => {
  const [still] = useState(stillMotion);
  const [start] = useState(() => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); });
  const [h, m] = (opensAt ?? "").split(":").map(Number);
  const known = Number.isFinite(h) && Number.isFinite(m);
  const end = known ? (daysAhead ?? 0) * 1440 + h * 60 + m : start;
  const [minute, setMinute] = useState(still || !known ? end : start);
  const [arrived, setArrived] = useState(still);

  useEffect(() => {
    if (still) return;
    let raf = 0;
    const from = performance.now() + WAIT;
    const run = known && end > start ? RUN : 200;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - from) / run));
      const eased = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      setMinute(Math.round(start + (end - start) * eased));
      if (t < 1) raf = requestAnimationFrame(step); else setArrived(true);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [still, known, start, end]);

  const day = ((minute % 1440) + 1440) % 1440;
  const date = new Date(Date.now() + Math.floor(minute / 1440) * 86400000).toLocaleDateString("he-IL", { weekday: "long", day: "numeric", month: "long" });
  const light = Math.max(0, Math.sin(((day - 360) / 780) * Math.PI)); // daylight 06:00-19:00
  return (
    <div aria-hidden="true" className="relative mx-auto h-[256px] w-full max-w-[300px] overflow-hidden">
      {arrived && !still && [0, 0.18].map((delay) => (
        <motion.span key={delay} className="absolute left-1/2 top-[108px] h-44 w-44 rounded-full border-2 border-primary/60"
          initial={{ x: "-50%", y: "-50%", scale: 0.7, opacity: 0.8 }} animate={{ x: "-50%", y: "-50%", scale: 1.9, opacity: 0 }} transition={{ duration: 0.9, delay, ease: "easeOut" }} />
      ))}
      <motion.div
        className="absolute left-1/2 top-2 h-[300px] [mask-image:linear-gradient(#000_64%,transparent_80%)] w-[226px] -ml-[113px] rounded-[34px] border-[5px] border-[#3b332c] bg-[#120f0d] shadow-2xl"
        initial={still ? false : { y: 200 }}
        animate={arrived && !still ? { y: 0, x: [0, -5, 5, -4, 4, -2, 2, 0], rotate: [0, -1.2, 1.2, -1, 1, 0] } : { y: 0 }}
        transition={arrived ? { duration: 0.5 } : { type: "spring", damping: 20, stiffness: 180 }}
      >
        <div className="relative h-full overflow-hidden rounded-[28px]" style={{ background: "linear-gradient(#17233f,#2b1a12 75%)" }}>
          <div className="absolute inset-0" style={{ opacity: light, background: "linear-gradient(#5fa8dc,#f6c98a 80%)" }} />
          <span className="absolute left-1/2 top-2.5 h-3.5 w-16 -translate-x-1/2 rounded-full bg-black" />
          <p dir="rtl" className="absolute inset-x-0 top-8 text-center text-[11px] font-medium text-white/90">{date}</p>
          <p dir="ltr" className="absolute inset-x-0 top-[46px] text-center text-[50px] font-medium leading-none tracking-tight tabular-nums text-white" style={{ fontFamily: "-apple-system, 'SF Pro Display', Arial, sans-serif" }}>
            {two(Math.floor(day / 60))}:{two(day % 60)}
          </p>
          {arrived && (
            <motion.div dir="rtl" className="absolute inset-x-1.5 top-[112px] flex items-center gap-2 rounded-[18px] bg-[#f4f4f6]/90 p-2 text-right text-black shadow-[0_6px_18px_rgba(0,0,0,0.3)] backdrop-blur-md"
              initial={still ? false : { y: -60, scale: 0.85, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 17, stiffness: 260 }}>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-gradient-to-b from-[#67e86f] to-[#0bbd2c]">
                <svg viewBox="0 0 24 24" className="h-[25px] w-[25px]" fill="#fff"><path d="M12 3.4c-5.3 0-9.5 3.5-9.5 7.8 0 2.7 1.7 5.1 4.3 6.5-.2 1.1-.8 2.1-1.7 2.9 1.7-.1 3.3-.8 4.5-1.8.8.1 1.6.2 2.4.2 5.3 0 9.5-3.5 9.5-7.8S17.3 3.4 12 3.4z" /></svg>
              </span>
              <span className="min-w-0 flex-1 text-[11px] leading-[1.25]">
                <span className="flex items-baseline justify-between gap-1">
                  <b className="font-semibold">HaBikta</b>
                  <span className="text-[9px] text-black/50">עכשיו</span>
                </span>
                <span className="block">{name ? `${name}, ` : ""}מעדכנים שפתחנו את הבקתה. עכשיו אפשר להיכנס ולהזמין 🙂</span>
              </span>
            </motion.div>
          )}
        </div>
      </motion.div>
      {arrived && (
        <motion.span className="absolute left-1/2 top-[208px] -ml-5 flex h-10 w-10 items-center justify-center rounded-full bg-green-600 text-white shadow-lg"
          initial={still ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 11, stiffness: 260, delay: 0.45 }}>
          <Check size={24} strokeWidth={3} />
        </motion.span>
      )}
    </div>
  );
};

export default ReopenSmsScene;
