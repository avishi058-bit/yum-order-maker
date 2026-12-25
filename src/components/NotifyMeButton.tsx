import { useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import SmsIcon from "@/components/SmsIcon";
import { armMessageSound } from "@/lib/messageSound";
import { stillMotion } from "@/lib/dropDish";

/**
 * "Text me when you open". It drops in like a message that just arrived, once it is on the screen,
 * and the green strip inside says it is a button: now and then it hops and a light runs over it.
 */
const NotifyMeButton = ({ onClick, notified }: { onClick: () => void; notified: boolean }) => {
  const [still] = useState(stillMotion);
  const [landed, setLanded] = useState(still);
  const calling = landed && !still && !notified;
  return (
    <motion.div
      initial={still ? false : { y: -70, scale: 0.86, opacity: 0 }}
      whileInView={{ y: 0, scale: 1, opacity: 1 }}
      viewport={{ once: true, amount: 0.9 }}
      transition={{ type: "spring", damping: 13, stiffness: 240, delay: 0.45, opacity: { duration: 0.15, delay: 0.45 } }}
      onAnimationComplete={() => setLanded(true)}
    >
      <button
        type="button"
        onClick={() => { armMessageSound(); onClick(); }}
        disabled={notified}
        className={`block w-full rounded-[22px] bg-[#f4f4f6] p-3 text-right text-black shadow-[0_10px_26px_rgba(0,0,0,0.35)] transition-transform enabled:active:scale-[0.97] ${calling ? "sms-call" : ""}`}
      >
        <span className="flex items-center gap-3">
          <SmsIcon className="h-11 w-11 rounded-[11px]" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-base font-bold leading-tight">{notified ? "נרשמת לעדכון" : "לעדכן אותך כשנפתח?"}</span>
              <span className="text-xs text-black/50">עכשיו</span>
            </span>
            <span className="block text-sm leading-snug text-black/75">הודעת SMS אחת, ברגע שפותחים</span>
          </span>
        </span>
        <span className={`relative mt-2.5 flex h-11 items-center justify-center gap-1.5 overflow-hidden rounded-[14px] text-base font-black ${notified ? "bg-black/5 text-[#0b7a22]" : "sms-call-strip bg-[#0f8a2b] text-white"}`}>
          {notified ? <><Check size={19} strokeWidth={3} aria-hidden /> נעדכן אותך ב-SMS כשנפתח</> : "עדכנו אותי"}
        </span>
      </button>
    </motion.div>
  );
};

export default NotifyMeButton;
