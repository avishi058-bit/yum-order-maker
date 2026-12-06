// Website cash / pay-at-counter orders whose phone was never verified by SMS
// (and has no earlier paid order) are flagged by the database trigger
// trg_orders_fake_guard. The staff call the customer before cooking.
// Only shown while the order is still unpaid (queue_number is set on payment).

export const PHONE_UNVERIFIED_TEXT = "טלפון לא אומת - להתקשר לפני הכנה";

type Flaggable = {
  payment_method?: string | null;
  queue_number?: number | null;
  phone_unverified?: boolean | null;
};

export const isPhoneUnverified = (order: Flaggable): boolean =>
  order.phone_unverified === true &&
  (order.payment_method === "cash" || order.payment_method === "counter") &&
  order.queue_number == null;
