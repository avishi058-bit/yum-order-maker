// Online event booking: 15% of the total is paid by card when the contract is
// signed, the rest on the day of the event. The server works out the same
// numbers (event_deposit_split in drizzle/migrations/0007_event_deposit.sql).
export const EVENT_DEPOSIT_RATE = 0.15;
export const EVENT_DEPOSIT_KEY = "habikta_event_deposit";

export interface DepositSplit {
  deposit: number;
  balance: number;
}

/** 15% in whole shekels (rounded like Postgres round()), the rest on the day. */
export function splitDeposit(total: number): DepositSplit {
  const t = Number(total) || 0;
  const deposit = Math.round(t * EVENT_DEPOSIT_RATE);
  return { deposit, balance: t - deposit };
}

/** End time 90 minutes after the start ("13:00" -> "14:30"), for a tour group's stop. */
export function addMinutes(time: string, minutes: number): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!m) return "";
  const total = (Number(m[1]) * 60 + Number(m[2]) + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** Contract lines about paying, added under the contract text. */
export function depositContractLines(total: number): string {
  const { deposit, balance } = splitDeposit(total);
  const f = (n: number) => n.toLocaleString("he-IL");
  return [
    "תנאי תשלום:",
    `סה״כ להזמנה: ${f(total)} ₪ (כולל מע״מ).`,
    `מקדמה של 15% - ${f(deposit)} ₪ - תשולם בכרטיס אשראי מיד לאחר החתימה, וההזמנה נסגרת עם קבלתה.`,
    `היתרה - ${f(balance)} ₪ - תשולם ביום האירוע.`,
  ].join("\n");
}

/** Messages for the errors raised by the event_deposit_start RPC. */
export const DEPOSIT_ERRORS: Record<string, string> = {
  not_found: "לא מצאנו את ההזמנה עם מספר הטלפון הזה",
  cancelled: "ההזמנה הזו בוטלה. לפרטים: 058-4633555",
  already_paid: "המקדמה כבר שולמה",
  price_mismatch: "המחיר השתנה. נא לרענן ולהזמין מחדש, או להתקשר אלינו 058-4633555",
  date_taken: "התאריך נתפס בינתיים. נא להתקשר אלינו 058-4633555 לתאריך אחר",
};

export function depositErrorMessage(raw: string | undefined | null): string {
  const key = Object.keys(DEPOSIT_ERRORS).find((k) => String(raw ?? "").includes(k));
  return key ? DEPOSIT_ERRORS[key] : "משהו השתבש, נסו שוב";
}
