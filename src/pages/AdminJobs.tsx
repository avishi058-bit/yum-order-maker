import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Phone, MessageCircle, Check, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import type { Tables } from "@/integrations/supabase/types";
import { askedAgeAndTown, askedFullForm } from "@/lib/jobApplication";

const receivedTime = (date: string) => new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", dateStyle: "short", timeStyle: "short" }).format(new Date(date));

export default function AdminJobs() {
  const queryClient = useQueryClient();
  const [deleting, setDeleting] = useState<Tables<"job_applications"> | null>(null);
  const query = useQuery({ queryKey: ["job-applications"], queryFn: async () => {
    const { data, error } = await supabase.from("job_applications").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return data;
  } });
  const mutation = useMutation({ mutationFn: async ({ id, remove }: { id: string; remove?: boolean }) => {
    const request = remove ? supabase.from("job_applications").delete().eq("id", id) : supabase.from("job_applications").update({ status: "done" }).eq("id", id);
    const { data, error } = await request.select("id").single();
    if (error || !data) throw new Error("לא הצלחנו לעדכן את הפנייה. נסו שוב.");
  }, onSuccess: () => { setDeleting(null); queryClient.invalidateQueries({ queryKey: ["job-applications"] }); }, onError: (error: Error) => toast.error(error.message) });

  return <main dir="rtl" className="min-h-screen bg-background px-4 py-6 sm:p-6">
    <div className="max-w-4xl mx-auto space-y-4">
      <Link to="/admin/leads" className="text-sm text-primary underline">חזרה לפניות קבוצות ואירועים</Link>
      <h1 className="text-3xl font-bold">פניות לעבודה</h1>
      {query.isLoading && <p role="status" className="text-muted-foreground">טוען...</p>}
      {query.isError && <div role="alert"><p>לא הצלחנו לטעון את הפניות.</p><Button variant="outline" onClick={() => query.refetch()}>נסה שוב</Button></div>}
      {query.isSuccess && query.data.length === 0 && <p className="text-muted-foreground">אין פניות עדיין</p>}
      {query.data?.map(application => <Card key={application.id}><CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap justify-between gap-2"><h2 className="font-bold text-lg">{application.full_name}</h2><Badge variant={application.status === "done" ? "default" : "secondary"}>{application.status === "done" ? "טופל" : "חדש"}</Badge></div>
        <p className="text-sm">{askedAgeAndTown(application.city) ? `גיל: ${application.age}` : "מעל גיל 16"}</p>
        {askedFullForm(application.created_at) ? <p className="text-sm">ערבים: {application.evening_available ? "כן" : "לא"} | צהריים: {application.noon_available ? "כן" : "לא"}</p> : application.evening_available && <p className="text-sm">אישר/ה עבודה בערבים 19:00-00:00</p>}
      {askedAgeAndTown(application.city) && <p className="text-sm">מקום מגורים: {application.city}</p>}
      {application.travel_mode && <p className="text-sm">דרך התניידות: {application.travel_mode}</p>}
        {askedFullForm(application.created_at) && <p className="text-sm">עיסוק נוסף: {application.occupation === "אחר" ? application.occupation_other : application.occupation}</p>}
        {application.about && <p className="text-sm text-muted-foreground whitespace-pre-wrap break-words">{application.about}</p>}
        <p className="text-xs text-muted-foreground">התקבל: {receivedTime(application.created_at)}</p>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" asChild><a href={`tel:${application.phone}`}><Phone className="ml-1 w-4 h-4" /><span dir="ltr">{application.phone}</span></a></Button>
          <Button size="sm" variant="outline" asChild><a href={`https://wa.me/972${application.phone.slice(1)}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="ml-1 w-4 h-4" />וואטסאפ</a></Button>
          {application.status !== "done" && <Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ id: application.id })}><Check className="ml-1 w-4 h-4" />סמן כטופל</Button>}
          <Button size="sm" variant="destructive" disabled={mutation.isPending} onClick={() => setDeleting(application)}><Trash2 className="ml-1 w-4 h-4" />מחק</Button>
        </div>
      </CardContent></Card>)}
      <AlertDialog open={!!deleting} onOpenChange={open => !open && !mutation.isPending && setDeleting(null)}><AlertDialogContent dir="rtl">
        <AlertDialogHeader><AlertDialogTitle>למחוק את הפנייה?</AlertDialogTitle><AlertDialogDescription>הפרטים של {deleting?.full_name} יימחקו ולא ניתן יהיה לשחזר אותם.</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel disabled={mutation.isPending}>ביטול</AlertDialogCancel><AlertDialogAction disabled={mutation.isPending} onClick={event => { event.preventDefault(); if (deleting) mutation.mutate({ id: deleting.id, remove: true }); }}>מחק פנייה</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent></AlertDialog>
    </div>
  </main>;
}
