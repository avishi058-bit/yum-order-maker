/**
 * Whether this order gets our "it's ready" SMS, so the received screen promises it only when it is true:
 * pickup and delivery always do, eating here only when the customer asked for it (order_ready_sms in the database).
 */
const KEY = "habikta_ready_sms_order";

export const noteReadySms = (orderId: string, will: boolean) => {
  try {
    if (will) sessionStorage.setItem(KEY, orderId); else sessionStorage.removeItem(KEY);
  } catch { /* only the note on the screen is lost */ }
};

export const getsReadySms = (orderId?: string | null) => {
  try { return !!orderId && sessionStorage.getItem(KEY) === orderId; } catch { return false; }
};
