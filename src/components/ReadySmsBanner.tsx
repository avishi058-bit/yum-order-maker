import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import SmsIcon from "@/components/SmsIcon";
import { TOW_MS } from "@/components/TowedCard";
import { playMessageSound } from "@/lib/messageSound";
import { stillMotion } from "@/lib/dropDish";

const STAY_MS = 8000;

/** After the order was received and the tractor has left: a message drops from the top of the screen, like on a phone. A tap sends it away. */
const ReadySmsBanner = () => {
  const [still] = useState(stillMotion);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const wait = still ? 300 : TOW_MS + 200;
    const on = window.setTimeout(() => { setShown(true); playMessageSound(); }, wait);
    const off = window.setTimeout(() => setShown(false), wait + STAY_MS);
    return () => { clearTimeout(on); clearTimeout(off); };
  }, [still]);
  return createPortal(
    <div dir="rtl" role="status" className="pointer-events-none fixed inset-x-0 z-[10060] flex justify-center px-2" style={{ top: "calc(6px + env(safe-area-inset-top, 0px))" }}>
      <AnimatePresence>
        {shown && (
          <motion.div
            initial={still ? { opacity: 0 } : { y: -130, scale: 0.9 }}
            animate={still ? { opacity: 1 } : { y: 0, scale: 1 }}
            exit={still ? { opacity: 0 } : { y: -130, transition: { duration: 0.25, ease: "easeIn" } }}
            transition={{ type: "spring", damping: 14, stiffness: 230 }}
            onClick={() => setShown(false)}
            className="pointer-events-auto w-full max-w-md"
          >
            <div className={`flex items-center gap-3 rounded-[24px] bg-[#f4f4f6] p-3 text-right text-black shadow-[0_14px_36px_rgba(0,0,0,0.5)] ${still ? "" : "sms-buzz"}`}>
              <SmsIcon className="h-11 w-11 rounded-[11px]" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <b className="text-[15px] font-bold leading-tight">הבקתה</b>
                  <span className="text-xs text-black/50">עכשיו</span>
                </div>
                <p className="text-[15px] leading-snug">נעדכן אותך ב-SMS כשיהיה מוכן.<br />תהיה זמין אה ;)</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body,
  );
};

export default ReadySmsBanner;
