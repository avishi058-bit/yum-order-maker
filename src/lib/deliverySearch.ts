import { supabase } from "@/integrations/supabase/client";
import type { DeliveryApprovedData } from "@/components/DeliveryFlow";

// A courier search that keeps running while the customer browses the menu.
// Kept in localStorage so it survives a reload or coming back from the SMS.
export interface DeliverySearch extends DeliveryApprovedData {
  startedAt: number;
}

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
