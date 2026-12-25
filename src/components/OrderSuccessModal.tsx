import { motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import OrderClock from "@/components/OrderClock";
import { useOrderPoll } from "@/hooks/useOrderPoll";
import TowedCard from "@/components/TowedCard";
import ReadySmsBanner from "@/components/ReadySmsBanner";
import PlayWhileWaiting from "@/components/PlayWhileWaiting";

interface OrderSuccessModalProps {
  /** Optional payment instruction shown under the confirmation. */
  note?: string;
  orderNumber?: number;
  phone?: string;
  onClose: () => void;
  /** This order gets our SMS when it is ready: say so. */
  readySms?: boolean;
  /** Offer the waiting games. Off on the restaurant's own stations. */
  offerGames?: boolean;
}

/**
 * Large, unmistakable order confirmation.
 *
 * Shown right after an order is created so customers immediately see that it
 * went through - the main cause of accidental double orders was a confirmation
 * that was too subtle (toast only).
 */
const OrderSuccessModal = ({ note, orderNumber, phone, onClose, readySms = false, offerGames = false }: OrderSuccessModalProps) => {
  const order = useOrderPoll(orderNumber, phone);
  return (
    <div className="fixed inset-0 z-[10040] overflow-x-clip flex items-center justify-center p-4" dir="rtl">
      <div className="absolute inset-0 bg-black/80" onClick={onClose} />
      {readySms && <ReadySmsBanner />}
      <TowedCard
        ready={!orderNumber || !phone || !!order}
        className="w-full max-w-md rounded-3xl border-2 border-green-500 bg-card p-8 text-center shadow-2xl"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", damping: 12, delay: 0.1 }}
          className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-green-500/15"
        >
          <CheckCircle2 className="h-11 w-11 text-green-500" strokeWidth={2.5} />
        </motion.div>

        <h2 className="text-3xl font-black text-green-500">ההזמנה התקבלה!</h2>
        {order && <div className="my-5"><OrderClock order={order} /></div>}

        {note && <p className="mb-4 text-base font-bold text-foreground">{note}</p>}

        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-full bg-green-600 py-4 text-lg font-black text-white transition-transform active:scale-95"
        >
          הבנתי, תודה!
        </button>
        {offerGames && <PlayWhileWaiting className="mt-3" />}
      </TowedCard>
    </div>
  );
};

export default OrderSuccessModal;
