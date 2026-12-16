import { CANDLE_LIGHTING, HOLY_DAYS } from "@/data/jewishCalendar";

/** Hours before candle lighting by which an event on a Friday or a holiday eve must end. */
export const CUTOFF_MINUTES_BEFORE_CANDLES = 120;

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Why the kitchen is closed that day (Shabbat or a holy day), or null when it is open. */
export function closedReason(d: Date): string | null {
  if (d.getDay() === 6) return "שבת";
  return HOLY_DAYS[dayKey(d)] ?? null;
}

export const isClosedDay = (d: Date) => closedReason(d) !== null;

const toMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
const fromMinutes = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`;

/** On a Friday or a holiday eve: the latest time ("HH:MM") an event may end. Otherwise null. */
export function latestEndTime(d: Date): string | null {
  const candles = CANDLE_LIGHTING[dayKey(d)];
  return candles ? fromMinutes(toMinutes(candles) - CUTOFF_MINUTES_BEFORE_CANDLES) : null;
}

/** True when an event that ends at endTime on day d runs too close to Shabbat or a holiday. */
export function endsTooLate(d: Date, endTime: string): boolean {
  const latest = latestEndTime(d);
  return !!latest && !!endTime && toMinutes(endTime) > toMinutes(latest);
}
