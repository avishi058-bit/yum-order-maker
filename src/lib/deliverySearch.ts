import { supabase } from "@/integrations/supabase/client";
import type { DeliveryApprovedData } from "@/components/DeliveryFlow";

// A courier search that keeps running while the customer browses the menu.
// Kept in localStorage so it survives a reload or coming back from the SMS.
export interface DeliverySearch extends DeliveryApprovedData {
  startedAt: number;
}

/** The smallest order that is delivered, in ₪. Said before a courier is looked for. */
export const DELIVERY_MINIMUM = 300;
/** Nobody took it: the customer is told and can choose to pick up. */
export const SEARCH_LIMIT_MS = 10 * 60 * 1000;
const KEY = "habikta_delivery_search";
const MAX_AGE_MS = 2 * 60 * 60 * 1000;

export const loadDeliverySearch = (): DeliverySearch | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as DeliverySearch;
    if (!s?.requestId || !s?.clientToken || Date.now() - (s.startedAt || 0) > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return s;
  } catch {
    return null;
  }
};

export const saveDeliverySearch = (s: DeliverySearch | null) => {
  try {
    if (s) localStorage.setItem(KEY, JSON.stringify(s));
    else localStorage.removeItem(KEY);
  } catch { /* private mode */ }
};

/** "pending" while searching, "approved" when a courier took it, anything else = ended. null = could not check. */
export const fetchDeliveryStatus = async (s: DeliverySearch): Promise<string | null> => {
  const { data, error } = await supabase.rpc("delivery_request_status" as never, {
    p_id: s.requestId,
    p_token: s.clientToken,
  } as never);
  if (error) return null;
  return (data as unknown as string | null) ?? "gone";
};

/** Ends a search nobody took. A courier who took it a moment before wins: only a waiting request is closed. */
export const endDeliverySearch = async (s: DeliverySearch) => {
  try { await supabase.functions.invoke("cancel-delivery-request", { body: { id: s.requestId, clientToken: s.clientToken } }); } catch { /* the next check tries again */ }
};

// A delivery a courier already took, kept across a reload while the customer orders.
const APPROVED_KEY = "habikta_delivery_approved";

export const loadApprovedDelivery = (): DeliveryApprovedData | null => {
  try {
    const raw = localStorage.getItem(APPROVED_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as { at: number; data: DeliveryApprovedData };
    if (!s?.data?.requestId || !s.data.clientToken || Date.now() - (s.at || 0) > MAX_AGE_MS) {
      localStorage.removeItem(APPROVED_KEY);
      return null;
    }
    return s.data;
  } catch {
    return null;
  }
};

export const saveApprovedDelivery = (d: DeliveryApprovedData | null) => {
  try {
    if (d) localStorage.setItem(APPROVED_KEY, JSON.stringify({ at: Date.now(), data: d }));
    else localStorage.removeItem(APPROVED_KEY);
  } catch { /* private mode */ }
};

/** Status of an approved delivery; null = could not check, "gone" = not found. */
export const fetchApprovedStatus = (d: DeliveryApprovedData) =>
  fetchDeliveryStatus({ ...d, startedAt: 0 });

/** First item in the cart: the delivery is no longer cancelled after 10 minutes. Returns its status. */
export const reportCartStarted = async (d: DeliveryApprovedData): Promise<string | null> => {
  const { data, error } = await supabase.rpc("delivery_cart_started" as never, {
    p_id: d.requestId,
    p_token: d.clientToken,
  } as never);
  if (error) return null;
  return (data as unknown as string | null) ?? "gone";
};
