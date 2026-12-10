// One stuck group order on the kitchen screen, the size of an order card.
// Shows the organizer's name and phone and a QR code that dials them.
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AlertTriangle } from "lucide-react";
import type { StuckGroup } from "@/hooks/useStuckGroups";

const formatPhone = (p: string) => (/^0\d{9}$/.test(p) ? `${p.slice(0, 3)}-${p.slice(3)}` : p);

type Props = {
  group: StuckGroup;
  /** "ממשיכים להזמין": stop ringing, the group stays open. */
  onAcknowledge: () => void;
  /** "לשלוח את ההזמנה עכשיו": send as it is (unpaid people left out). */
  onSendNow: () => Promise<boolean | "in_payment">;
  /** Stop the ringing only - you decide after talking to the organizer. */
  muted: boolean;
  onMute: () => void;
};

// After a call with the organizer the kitchen decides: send the group as it is,
// or let them keep ordering. Sending needs a second tap.
const StuckGroupCard = ({ group, onAcknowledge, onSendNow, muted, onMute }: Props) => {
  const [qr, setQr] = useState<string | null>(null);
  const [confirmSend, setConfirmSend] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const phone = group.phone ?? "";
  const minutes = Math.max(0, Math.round((Date.now() - new Date(group.created_at).getTime()) / 60000));

  useEffect(() => {
    if (!phone) return;
    let alive = true;
    QRCode.toDataURL(`tel:${phone}`, { width: 256, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => { if (alive) setQr(url); })
      .catch(() => { /* the phone number is shown anyway */ });
    return () => { alive = false; };
  }, [phone]);

  return (
    <div role="alert" className="rounded-xl border-4 border-amber-500 bg-amber-500/10 p-4 flex flex-col gap-3">
      <p className="flex items-center gap-2 text-xl font-black text-amber-500">
        <AlertTriangle size={24} /> הזמנה קבוצתית נתקעה - נא ליצור קשר
      </p>
      <p className="text-2xl font-black">
        {group.organizer}
        {phone && <> - <span dir="ltr">{formatPhone(phone)}</span></>}
      </p>
      <button
        onClick={onMute}
        disabled={muted}
        className="self-start rounded-full border-2 border-amber-500 px-4 py-1.5 font-black text-amber-600 disabled:opacity-60"
      >
        {muted ? "🔕 מושתק" : "🔕 להשתיק"}
      </button>
      <p className="font-bold text-muted-foreground">
        {group.paid} שילמו, {group.unpaid} עוד לא שילמו - פתוחה {minutes} דקות
      </p>
      {qr && (
        <div className="flex items-center gap-3">
          <img src={qr} alt={`ברקוד להתקשרות אל ${group.organizer}`} className="h-28 w-28 rounded bg-white p-1" />
          <span className="font-bold">סרקו להתקשרות</span>
        </div>
      )}
      {sendError && <p className="font-bold text-destructive">{sendError}</p>}
      <div className="mt-auto flex flex-col gap-2">
        <button
          disabled={sending || group.paid === 0}
          onClick={async () => {
            if (!confirmSend) { setConfirmSend(true); return; }
            setSending(true);
            setSendError("");
            const ok = await onSendNow();
            setSending(false);
            setConfirmSend(false);
            if (ok === "in_payment") setSendError("מישהו מהקבוצה באמצע תשלום עכשיו - חכו דקה ונסו שוב");
            else if (!ok) setSendError("לא הצלחנו לשלוח, נסו שוב");
          }}
          className={`h-14 rounded-xl text-xl font-black text-white active:scale-[0.98] disabled:opacity-50 ${confirmSend ? "bg-red-600" : "bg-green-600"}`}
        >
          {sending
            ? "שולחים..."
            : confirmSend
              ? group.unpaid > 0 ? `בטוח? ${group.unpaid} שלא שילמו לא ייכללו` : "בטוח? לחיצה נוספת שולחת"
              : "לשלוח את ההזמנה עכשיו"}
        </button>
        <button
          onClick={onAcknowledge}
          className="h-12 rounded-xl bg-amber-500 text-lg font-black text-black active:scale-[0.98]"
        >
          ממשיכים להזמין
        </button>
      </div>
    </div>
  );
};

export default StuckGroupCard;
