// Kitchen: how many customers wait for the "we're open" SMS, and a popup with
// how many got it when the site opens (reopen_sms_staff_stats - counts only).
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

interface ReopenSmsStats {
  waiting: number;
  last_opened_at: string | null;
  last_sent: number | null;
}

const POLL_MS = 60_000;
const AFTER_OPEN_MS = 2_000;
const FRESH_RUN_MS = 2 * 60_000;

const openedMessage = (sent: number) =>
  sent === 0
    ? "האתר נפתח - אף אחד לא חיכה ל-SMS"
    : sent === 1
      ? "האתר נפתח - נשלחה הודעת SMS אחת"
      : `האתר נפתח - נשלחו ${sent} הודעות SMS`;

export const useReopenSmsStats = (websiteOpen: boolean) => {
  const [stats, setStats] = useState<ReopenSmsStats | null>(null);
  const wasOpen = useRef<boolean | null>(null);

  const load = useCallback(async (): Promise<ReopenSmsStats | null> => {
    const { data, error } = await (supabase as any).rpc("reopen_sms_staff_stats");
    if (error || !data) return null;
    setStats(data as ReopenSmsStats);
    return data as ReopenSmsStats;
  }, []);

  useEffect(() => {
    void load();
    const poll = setInterval(() => void load(), POLL_MS);
    return () => clearInterval(poll);
  }, [load]);

  useEffect(() => {
    const before = wasOpen.current;
    wasOpen.current = websiteOpen;
    if (before !== false || !websiteOpen) {
      if (!websiteOpen) void load();
      return;
    }
    const t = setTimeout(async () => {
      const s = await load();
      if (!s?.last_opened_at) return;
      if (Date.now() - Date.parse(s.last_opened_at) > FRESH_RUN_MS) return;
      toast.success(openedMessage(s.last_sent ?? 0), { duration: 8000 });
    }, AFTER_OPEN_MS);
    return () => clearTimeout(t);
  }, [websiteOpen, load]);

  return { waiting: stats?.waiting ?? null };
};
