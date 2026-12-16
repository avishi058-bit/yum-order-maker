// Paying the 15% deposit of an event booking, and the screen the customer comes
// back to after the payment page (/events?booking=<id>). The deposit is a
// payment-request order (event_deposit_start) paid through the usual Z-Credit
// checkout; the server marks the booking and tells the owner when it is paid.
import { useCallback, useEffect, useState } from "react";
import { format } from "date-fns";
import { CheckCircle2, CreditCard, Download, Loader2, MessageCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { zcreditSafeText } from "@/lib/zcreditText";
import { downloadBlob } from "@/lib/eventContract";
import { EVENT_DEPOSIT_KEY, depositErrorMessage, splitDeposit } from "@/lib/eventDeposit";

// The deposit RPCs are newer than the generated types (src/integrations/supabase/types.ts).
type Rpc = (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
const db = supabase as unknown as { rpc: Rpc };
const nis = (n: number | null | undefined) => `${Number(n ?? 0).toLocaleString("he-IL")} ₪`;

interface SavedDeposit {
  orderId?: string;
  bookingId?: string;
  phone?: string;
  email?: string;
}

function readSaved(): SavedDeposit {
  try {
    return JSON.parse(sessionStorage.getItem(EVENT_DEPOSIT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

/** Starts (or retries) the deposit payment and sends the browser to the payment page. */
export async function startEventDeposit(bookingId: string, phone: string, email = ""): Promise<void> {
  const { data: raw, error } = await db.rpc("event_deposit_start", { p_booking: bookingId, p_phone: phone });
  const data = raw as { order_id?: string; total?: number; name?: string; phone?: string } | null;
  if (error || !data?.order_id) throw new Error(depositErrorMessage(error?.message));
  try {
    sessionStorage.setItem(EVENT_DEPOSIT_KEY, JSON.stringify({ orderId: data.order_id, bookingId, phone, email }));
  } catch { /* private mode: the return screen asks for the phone again */ }
  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-payment`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify({
      total: Number(data.total),
      items: [{ name: "מקדמה 15% להזמנת אירוע - המבורגר הבקתה", price: Number(data.total), quantity: 1 }],
      customerName: zcreditSafeText(data.name ?? ""),
      customerPhone: data.phone ?? phone,
      customerEmail: email,
      orderId: data.order_id,
    }),
  });
  const result = await res.json().catch(() => ({}));
  if (!res.ok || !result.sessionUrl) throw new Error("לא הצלחנו לפתוח את דף התשלום, נסו שוב");
  // From the frame on the groups page, the payment page opens in the whole window.
  let target: Window = window;
  try { if (window.top && window.top !== window) target = window.top; } catch { /* other origin: stay in the frame */ }
  target.location.href = result.sessionUrl;
}

function Summary({ total, deposit, balance, paid }: { total: number; deposit: number; balance: number; paid: boolean }) {
  return (
    <div className="g-sum p-5 space-y-2 text-right">
      <div className="flex justify-between"><span className="g-muted">סה״כ להזמנה</span><span>{nis(total)}</span></div>
      <div className="flex justify-between">
        <span className="g-muted">{paid ? "מקדמה ששולמה (15%)" : "מקדמה לתשלום עכשיו (15%)"}</span>
        <span>{nis(deposit)}</span>
      </div>
      <div className="flex justify-between items-end border-t border-white/20 pt-2">
        <span>נשאר לתשלום ביום האירוע</span><span className="g-big">{nis(balance)}</span>
      </div>
    </div>
  );
}

/** Step after signing: download the contract and pay the deposit. */
export function EventDepositPayStep({
  bookingId, phone, email = "", total, pdfBlob,
}: { bookingId: string; phone: string; email?: string; total: number; pdfBlob: Blob | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { deposit, balance } = splitDeposit(total);

  const pay = async () => {
    setError("");
    setBusy(true);
    try {
      await startEventDeposit(bookingId, phone, email);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5 text-center">
      <CheckCircle2 className="w-14 h-14 mx-auto" style={{ color: "var(--g-leaf)" }} />
      <h2 className="g-display text-4xl">החוזה נחתם!</h2>
      <p>כדי לסגור את התאריך, נשאר רק לשלם מקדמה של 15% בכרטיס אשראי. את היתרה משלמים ביום האירוע.</p>
      <Summary total={total} deposit={deposit} balance={balance} paid={false} />
      {error && <p className="text-sm font-bold" style={{ color: "var(--g-flame-deep)" }} role="alert">{error}</p>}
      <Button onClick={pay} disabled={busy} className="g-pill w-full" size="lg">
        {busy ? <Loader2 className="ml-2 w-5 h-5 animate-spin" /> : <CreditCard className="ml-2 w-5 h-5" />}
        {busy ? "פותחים את דף התשלום..." : `לתשלום מקדמה ${nis(deposit)}`}
      </Button>
      <p className="text-xs text-muted-foreground">התשלום מאובטח ומתבצע בדף הסליקה של Z-Credit. אנחנו לא שומרים פרטי כרטיס.</p>
      {pdfBlob && (
        <Button variant="outline" className="g-pill g-line" onClick={() => downloadBlob(pdfBlob, `contract-${bookingId}.pdf`)}>
          <Download className="ml-2 w-4 h-4" /> הורדת החוזה החתום
        </Button>
      )}
    </div>
  );
}

interface DepositStatus {
  event_date: string | null;
  start_time: string | null;
  event_type: string | null;
  guests: number | null;
  package_name: string | null;
  source: string | null;
  status: string;
  total: number;
  deposit: number | null;
  balance: number | null;
  order_id: string | null;
  paid: boolean;
  failed: boolean;
}

/** The page the customer comes back to from the payment page. */
export function EventDepositReturn({ bookingId, cancelled }: { bookingId: string; cancelled: boolean }) {
  const [status, setStatus] = useState<DepositStatus | null | undefined>(undefined);
  const [timedOut, setTimedOut] = useState(false);
  const [phone, setPhone] = useState(() => readSaved().phone ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data } = await db.rpc("event_deposit_status", { p_booking: bookingId });
    setStatus((data as DepositStatus) ?? null);
    return data as DepositStatus | null;
  }, [bookingId]);

  useEffect(() => {
    let stopped = false;
    let tries = 0;
    const tick = async () => {
      const s = await load();
      if (stopped || !s || s.paid || s.failed || cancelled) return;
      if (tries++ > 40) { setTimedOut(true); return; }
      // Ask the payment service directly too, in case its confirmation is late.
      const orderId = readSaved().orderId ?? s.order_id;
      if (orderId) {
        try { await supabase.functions.invoke("get-payment-status", { body: { orderId } }); } catch { /* keep waiting */ }
      }
      window.setTimeout(tick, 3000);
    };
    tick();
    return () => { stopped = true; };
  }, [load, cancelled]);

  const retry = async () => {
    setError("");
    setBusy(true);
    try {
      await startEventDeposit(bookingId, phone, readSaved().email ?? "");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  if (status === undefined) {
    return <div className="py-16 text-center"><Loader2 className="w-10 h-10 mx-auto animate-spin" /></div>;
  }
  if (status === null) {
    return <p className="py-10 text-center">לא מצאנו את ההזמנה. לפרטים: 053-9311200</p>;
  }

  const total = Number(status.total);
  const split = splitDeposit(total);
  const deposit = status.deposit ?? split.deposit;
  const balance = status.balance ?? split.balance;
  const when = status.event_date ? format(new Date(status.event_date + "T00:00:00"), "dd/MM/yyyy") : "";

  if (status.paid) {
    const text = [
      "הזמנת אירוע - המבורגר הבקתה",
      `תאריך: ${when}${status.start_time ? ` בשעה ${String(status.start_time).slice(0, 5)}` : ""}`,
      status.guests ? `מספר משתתפים: ${status.guests}` : "",
      status.package_name ? `מסלול: ${status.package_name}` : "",
      `סה״כ להזמנה: ${nis(total)}`,
      `מקדמה ששולמה: ${nis(deposit)}`,
      `נשאר לתשלום ביום האירוע: ${nis(balance)}`,
      `מספר הזמנה: ${bookingId.slice(0, 8)}`,
    ].filter(Boolean).join("\n");
    return (
      <div className="space-y-5 text-center">
        <CheckCircle2 className="w-14 h-14 mx-auto" style={{ color: "var(--g-leaf)" }} />
        <h2 className="g-display text-5xl">המקדמה התקבלה, ההזמנה סגורה!</h2>
        <p>{when && <>נתראה ב-<b>{when}</b>. </>}קבלה על המקדמה נשלחה מחברת הסליקה.</p>
        <Summary total={total} deposit={deposit} balance={balance} paid />
        <Button asChild className="g-pill w-full" size="lg">
          <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
            <MessageCircle className="ml-2 w-5 h-5" /> לשמור את הפרטים בוואטסאפ
          </a>
        </Button>
        <p className="text-sm text-muted-foreground">שאלות? 053-9311200</p>
      </div>
    );
  }

  if (status.failed || cancelled || timedOut) {
    return (
      <div className="space-y-4 text-center">
        <XCircle className="w-14 h-14 mx-auto" style={{ color: "var(--g-flame)" }} />
        <h2 className="g-display text-4xl">{timedOut ? "עוד לא קיבלנו אישור על התשלום" : "המקדמה לא שולמה"}</h2>
        <p>
          {timedOut
            ? "אם כבר שילמתם, אין צורך לשלם שוב. התקשרו אלינו ונבדוק: 053-9311200"
            : "החוזה נשמר. כדי לסגור את התאריך אפשר לנסות לשלם שוב."}
        </p>
        <Summary total={total} deposit={deposit} balance={balance} paid={false} />
        {!timedOut && (
          <>
            {!readSaved().phone && (
              <div className="text-right max-w-xs mx-auto">
                <Label htmlFor="dep-phone">הטלפון שמסרתם בהזמנה</Label>
                <Input id="dep-phone" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="05XXXXXXXX" />
              </div>
            )}
            {error && <p className="text-sm font-bold" style={{ color: "var(--g-flame-deep)" }} role="alert">{error}</p>}
            <Button onClick={retry} disabled={busy || !phone.trim()} className="g-pill w-full" size="lg">
              {busy ? <Loader2 className="ml-2 w-5 h-5 animate-spin" /> : <CreditCard className="ml-2 w-5 h-5" />}
              {`לתשלום מקדמה ${nis(deposit)}`}
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="py-12 text-center space-y-3">
      <Loader2 className="w-10 h-10 mx-auto animate-spin" />
      <p>בודקים את התשלום...</p>
    </div>
  );
}
