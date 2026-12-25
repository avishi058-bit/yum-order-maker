import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import logo from "@/assets/logo.webp";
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
  const light = Math.max(0, Math.sin(((day - 360) / 780) * Math.PI)); // daylight 06:00-19:00
  return (
    <div aria-hidden="true" className="relative mx-auto h-[236px] w-full max-w-[300px] overflow-hidden">
      {arrived && !still && [0, 0.18].map((delay) => (
        <motion.span key={delay} className="absolute left-1/2 top-[108px] h-44 w-44 rounded-full border-2 border-primary/60"
          initial={{ x: "-50%", y: "-50%", scale: 0.7, opacity: 0.8 }} animate={{ x: "-50%", y: "-50%", scale: 1.9, opacity: 0 }} transition={{ duration: 0.9, delay, ease: "easeOut" }} />
      ))}
      <motion.div
        className="absolute left-1/2 top-2 h-[300px] [mask-image:linear-gradient(#000_58%,transparent_74%)] w-[210px] -ml-[105px] rounded-[34px] border-[5px] border-[#3b332c] bg-[#120f0d] shadow-2xl"
        initial={still ? false : { y: 200 }}
        animate={arrived && !still ? { y: 0, x: [0, -5, 5, -4, 4, -2, 2, 0], rotate: [0, -1.2, 1.2, -1, 1, 0] } : { y: 0 }}
        transition={arrived ? { duration: 0.5 } : { type: "spring", damping: 20, stiffness: 180 }}
      >
        <div className="relative h-full overflow-hidden rounded-[28px]" style={{ background: "linear-gradient(#17233f,#2b1a12 75%)" }}>
          <div className="absolute inset-0" style={{ opacity: light, background: "linear-gradient(#5fa8dc,#f6c98a 80%)" }} />
          <span className="absolute left-1/2 top-2.5 h-3.5 w-16 -translate-x-1/2 rounded-full bg-black" />
          <p dir="ltr" className="absolute inset-x-0 top-9 text-center text-[46px] font-black leading-none tabular-nums text-white drop-shadow-md">
            {two(Math.floor(day / 60))}:{two(day % 60)}
          </p>
          {arrived && (
            <motion.div dir="rtl" className="absolute inset-x-2 top-[104px] flex gap-2 rounded-2xl bg-white/95 p-2.5 text-right text-[#1e1915] shadow-lg"
              initial={still ? false : { y: -46, scale: 0.8, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} transition={{ type: "spring", damping: 15, stiffness: 300 }}>
              <img src={logo} alt="" className="h-8 w-8 shrink-0 rounded-full" />
              <span className="min-w-0">
                <b className="block text-[11px] leading-tight">המבורגר הבקתה</b>
                <span className="block text-[11px] leading-snug">{name ? `${name}, ` : ""}מעדכנים שפתחנו את הבקתה 🙂</span>
              </span>
            </motion.div>
          )}
        </div>
      </motion.div>
      {arrived && (
        <motion.span className="absolute left-1/2 top-[188px] -ml-5 flex h-10 w-10 items-center justify-center rounded-full bg-green-600 text-white shadow-lg"
          initial={still ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", damping: 11, stiffness: 260, delay: 0.45 }}>
          <Check size={24} strokeWidth={3} />
        </motion.span>
      )}
    </div>
  );
};

export default ReopenSmsScene;
