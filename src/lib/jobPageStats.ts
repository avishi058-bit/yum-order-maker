import { supabase } from "@/integrations/supabase/client";

export type JobPageEvent = "view" | "start" | "submit";

const VISITOR_KEY = "habikta_jobs_visitor";
const sent = new Set<JobPageEvent>();

const newId = () => typeof crypto !== "undefined" && "randomUUID" in crypto
  ? crypto.randomUUID()
  : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16));

/** A random id kept only in this browser, so each visitor is counted once. Holds no personal details. */
export const jobVisitorId = () => {
  try {
    const saved = localStorage.getItem(VISITOR_KEY);
    if (saved && /^[0-9a-f-]{36}$/i.test(saved)) return saved;
    const id = newId();
    localStorage.setItem(VISITOR_KEY, id);
    return id;
  } catch {
    return newId();
  }
};

/** Anonymous funnel count for /jobs. Never blocks or breaks the page. */
export const recordJobPageEvent = (event: JobPageEvent) => {
  if (sent.has(event)) return;
  sent.add(event);
  const rpc = supabase.rpc.bind(supabase) as unknown as (fn: string, args: Record<string, string>) => PromiseLike<unknown>;
  void rpc("record_job_page_event", { p_visitor: jobVisitorId(), p_event: event }).then(() => undefined, () => undefined);
};
