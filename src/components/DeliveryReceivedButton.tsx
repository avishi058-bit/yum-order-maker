import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  orderNumber: number;
  phone?: string | null;
  deliveredAt?: string | null;
  className?: string;
}

/** Customer confirms a delivery order arrived (delivery orders only). */
const DeliveryReceivedButton = ({ orderNumber, phone, deliveredAt, className = "" }: Props) => {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<boolean>(!!deliveredAt);
  const [err, setErr] = useState(false);

  if (done || deliveredAt) {
    return <p className={`text-center font-bold text-green-500 ${className}`}>המשלוח נמסר ✅ בתיאבון!</p>;
  }
  if (!phone) return null;

  const confirm = async () => {
    setBusy(true); setErr(false);
    const { data, error } = await supabase.functions.invoke("confirm-delivery-received", {
      body: { order_number: orderNumber, phone },
    });
    setBusy(false);
    if (error || !data?.delivered_at) { setErr(true); return; }
    setDone(true);
  };

  return (
    <div className={className}>
      {!confirming ? (
        <button onClick={() => setConfirming(true)} className="w-full rounded-xl bg-green-600 hover:bg-green-700 text-white font-bold py-3">
          קיבלתי את המשלוח
        </button>
      ) : (
        <div className="rounded-xl border border-border p-3 space-y-2 text-center">
          <p className="text-sm text-foreground">לאשר שהמשלוח הגיע אליך?</p>
          <div className="flex gap-2">
            <button disabled={busy} onClick={confirm} className="flex-1 rounded-lg bg-green-600 text-white font-bold py-2 disabled:opacity-60">
              {busy ? "שולח..." : "כן, קיבלתי"}
            </button>
            <button disabled={busy} onClick={() => setConfirming(false)} className="flex-1 rounded-lg bg-secondary text-foreground font-bold py-2">ביטול</button>
          </div>
          {err && <p className="text-xs text-destructive">לא הצלחנו לעדכן, נסו שוב</p>}
        </div>
      )}
    </div>
  );
};

export default DeliveryReceivedButton;
