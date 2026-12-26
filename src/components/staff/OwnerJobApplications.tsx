import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { staffDb } from "@/lib/staff";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import type { Tables } from "@/integrations/supabase/types";
import { askedAgeAndTown, askedFullForm } from "@/lib/jobApplication";

type Application = Pick<Tables<"job_applications">, "city" | "travel_mode" | "id" | "full_name" | "phone" | "age" | "evening_available" | "noon_available" | "occupation" | "occupation_other" | "about" | "status" | "created_at">;
export default function OwnerJobApplications({ token }: { token: string }) {
  const client = useQueryClient();
  const [deleting, setDeleting] = useState<Application | null>(null);
  const key = ["staff-owner-job-applications", token];
  const query = useQuery({ queryKey: key, queryFn: async () => {
    const { data, error } = await staffDb.rpc("staff_owner_job_applications", { p_token: token });
    if (error) throw new Error("לא הצלחנו לטעון את הפניות");
    return (data ?? []) as Application[];
  }, refetchOnWindowFocus: true });
  const mutation = useMutation({ mutationFn: async ({ id, action }: { id: string; action: "done" | "delete" }) => {
    const { error } = await staffDb.rpc("staff_owner_job_application_update", { p_token: token, p_application_id: id, p_action: action });
    if (error) throw new Error("לא הצלחנו לעדכן את הפנייה. נסו שוב.");
  }, onSuccess: () => { setDeleting(null); client.invalidateQueries({ queryKey: key }); client.invalidateQueries({ queryKey: ["job-applications"] }); }, onError: (error: Error) => toast.error(error.message) });
  const stats = useQuery({ queryKey: ["staff-owner-job-page-stats", token], queryFn: async () => {
    const { data, error } = await staffDb.rpc("staff_owner_job_page_stats", { p_token: token });
    if (error) throw new Error("stats");
    return data as { views: number; started: number; submitted: number };
  }, refetchOnWindowFocus: true });
  const count = query.data?.filter(application => application.status === "new").length ?? 0;
  return <section aria-labelledby="staff-jobs-heading" className="rounded-[28px] p-4 border border-[#f0e6df] bg-white space-y-3">
    <div className="flex justify-between items-center"><h2 id="staff-jobs-heading" className="text-lg font-black">פניות לעבודה</h2><span aria-label={`${count} פניות חדשות`} className="rounded-full px-3 py-1 bg-[#fff0e6] text-[#e8502f] font-bold">{count}</span></div>
    {stats.data && <dl aria-label="כניסות לדף הדרושים" className="grid grid-cols-4 gap-2 text-center">
      {[["נכנסו לדף", stats.data.views], ["התחילו למלא", stats.data.started], ["שלחו", stats.data.submitted], ["התחילו ולא שלחו", Math.max(0, stats.data.started - stats.data.submitted)]].map(([label, value]) => <div key={label} className="rounded-2xl bg-[#fff7f0] px-1 py-2"><dt className="text-[11px] leading-tight text-[#7a5e50]">{label}</dt><dd className="text-lg font-black">{value}</dd></div>)}
    </dl>}
    {query.isLoading && <p role="status">טוען...</p>}
    {query.isError && <div role="alert"><p>לא הצלחנו לטעון את הפניות</p><Button variant="outline" onClick={() => query.refetch()}>נסה שוב</Button></div>}
    {query.isSuccess && !query.data.length && <p className="text-sm text-[#7a5e50]">אין פניות עדיין</p>}
    {query.data?.map(application => <article key={application.id} className="rounded-2xl bg-[#fff7f0] p-4 space-y-2">
      <div className="flex justify-between gap-2"><h3 className="font-black">{application.full_name}</h3><span className="text-xs font-bold">{application.status === "new" ? "חדש" : "טופל"}</span></div>
      <p className="text-sm">{askedAgeAndTown(application.city) ? `גיל: ${application.age}` : "מעל גיל 16"}{askedFullForm(application.created_at) ? <> | ערבים: {application.evening_available ? "כן" : "לא"} | צהריים: {application.noon_available ? "כן" : "לא"}</> : application.evening_available && <> | אישר/ה עבודה בערבים 19:00-00:00</>}</p>
      {askedAgeAndTown(application.city) && <p className="text-sm">מקום מגורים: {application.city}</p>}
      {application.travel_mode && <p className="text-sm">דרך התניידות: {application.travel_mode}</p>}
      {askedFullForm(application.created_at) && <p className="text-sm">עיסוק נוסף: {application.occupation === "אחר" ? application.occupation_other : application.occupation}</p>}
      {application.about && <p className="text-sm whitespace-pre-wrap break-words">{application.about}</p>}
      <p className="text-xs text-[#7a5e50]">התקבל: {new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" }).format(new Date(application.created_at))}</p>
      <div className="flex flex-wrap gap-2 text-sm">
        <a href={`tel:${application.phone}`} className="rounded-full border border-[#f0e6df] bg-white px-3 py-2 font-bold focus-visible:outline focus-visible:outline-2" dir="ltr">{application.phone}</a>
        <a href={`https://wa.me/972${application.phone.slice(1)}`} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#f0e6df] bg-white px-3 py-2 font-bold focus-visible:outline focus-visible:outline-2">וואטסאפ</a>
        {application.status === "new" && <button disabled={mutation.isPending} onClick={() => mutation.mutate({ id: application.id, action: "done" })} className="rounded-full bg-[#e8502f] text-white px-3 py-2 font-bold disabled:opacity-50 focus-visible:outline focus-visible:outline-2">סמן כטופל</button>}
        <button disabled={mutation.isPending} onClick={() => setDeleting(application)} className="rounded-full border border-red-300 text-red-700 px-3 py-2 font-bold disabled:opacity-50 focus-visible:outline focus-visible:outline-2">מחק</button>
      </div>
    </article>)}
    <AlertDialog open={!!deleting} onOpenChange={open => !open && !mutation.isPending && setDeleting(null)}><AlertDialogContent dir="rtl"><AlertDialogHeader><AlertDialogTitle>למחוק את הפנייה?</AlertDialogTitle><AlertDialogDescription>הפרטים של {deleting?.full_name} יימחקו ולא ניתן יהיה לשחזר אותם.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={mutation.isPending}>ביטול</AlertDialogCancel><AlertDialogAction disabled={mutation.isPending} onClick={event => { event.preventDefault(); if (deleting) mutation.mutate({ id: deleting.id, action: "delete" }); }}>מחק פנייה</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
  </section>;
}
