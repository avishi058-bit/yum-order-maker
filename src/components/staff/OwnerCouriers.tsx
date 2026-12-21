import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { staffDb } from "@/lib/staff";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

type Courier = {
  id: string; name: string; phone: string; status: "pending" | "approved" | "suspended";
  created_at: string; approved_at: string | null; signed: boolean; has_license: boolean;
  deliveries: number; earned: number; month_deliveries: number; month_earned: number;
  cancelled: number; last_delivery_at: string | null;
};
type Action = "approve" | "suspend";

const STATUS: Record<Courier["status"], { label: string; cls: string }> = {
  pending: { label: "ממתין לאישור", cls: "bg-amber-100 text-amber-800" },
  approved: { label: "מאושר", cls: "bg-green-100 text-green-800" },
  suspended: { label: "מושבת", cls: "bg-red-100 text-red-700" },
};
const day = (iso: string) => new Intl.DateTimeFormat("he-IL", { timeZone: "Asia/Jerusalem", dateStyle: "short" }).format(new Date(iso));
const shekel = (n: number) => `₪${Math.round(Number(n) || 0).toLocaleString("he-IL")}`;

/** Owner's courier dashboard in the staff app: stats, approve / suspend, licence photo. */
export default function OwnerCouriers({ token }: { token: string }) {
  const client = useQueryClient();
  const [confirming, setConfirming] = useState<{ courier: Courier; action: Action } | null>(null);
  const [license, setLicense] = useState<{ name: string; image: string | null } | null>(null);
  const key = ["staff-owner-couriers", token];
  const query = useQuery({ queryKey: key, queryFn: async () => {
    const { data, error } = await staffDb.rpc("staff_owner_couriers", { p_token: token });
    if (error) throw new Error("לא הצלחנו לטעון את השליחים");
    return (data ?? []) as Courier[];
  }, refetchOnWindowFocus: true });
  const mutation = useMutation({ mutationFn: async ({ courier, action }: { courier: Courier; action: Action }) => {
    const { error } = await staffDb.rpc("staff_owner_courier_update", { p_token: token, p_courier_id: courier.id, p_action: action });
    if (error) {
      if (error.message?.includes("agreement_missing")) throw new Error("השליח עוד לא חתם על ההסכם");
      if (error.message?.includes("documents_missing")) throw new Error("חסר צילום רישיון נהיגה");
      throw new Error("לא הצלחנו לעדכן. נסו שוב.");
    }
    return action;
  }, onSuccess: (action) => { setConfirming(null); toast.success(action === "approve" ? "השליח אושר" : "השליח הושבת"); client.invalidateQueries({ queryKey: key }); },
  onError: (error: Error) => { setConfirming(null); toast.error(error.message); } });
  const openLicense = async (courier: Courier) => {
    setLicense({ name: courier.name, image: null });
    const { data, error } = await staffDb.rpc("staff_owner_courier_license", { p_token: token, p_courier_id: courier.id });
    if (error || !data) { setLicense(null); toast.error("לא הצלחנו לטעון את הרישיון"); return; }
    setLicense({ name: courier.name, image: data as string });
  };

  const list = query.data ?? [];
  const pending = list.filter((c) => c.status === "pending").length;
  const approved = list.filter((c) => c.status === "approved").length;
  const monthDeliveries = list.reduce((s, c) => s + Number(c.month_deliveries || 0), 0);
  const monthEarned = list.reduce((s, c) => s + Number(c.month_earned || 0), 0);

  return <section aria-labelledby="staff-couriers-heading" className="rounded-[28px] p-4 border border-[#f0e6df] bg-white space-y-3">
    <div className="flex justify-between items-center">
      <h2 id="staff-couriers-heading" className="text-lg font-black">שליחים</h2>
      {pending > 0 && <span aria-label={`${pending} ממתינים לאישור`} className="rounded-full px-3 py-1 bg-[#fff0e6] text-[#e8502f] font-bold">{pending} ממתינים</span>}
    </div>
    {query.isSuccess && <dl aria-label="סיכום שליחים" className="grid grid-cols-3 gap-2 text-center">
      {([["שליחים מאושרים", String(approved)], ["משלוחים החודש", String(monthDeliveries)], ["השליחים הרוויחו החודש", shekel(monthEarned)]] as const).map(([label, value]) =>
        <div key={label} className="rounded-2xl bg-[#fff7f0] px-1 py-2"><dt className="text-[11px] leading-tight text-[#7a5e50]">{label}</dt><dd className="text-lg font-black">{value}</dd></div>)}
    </dl>}
    {query.isLoading && <p role="status">טוען...</p>}
    {query.isError && <div role="alert"><p>לא הצלחנו לטעון את השליחים</p><Button variant="outline" onClick={() => query.refetch()}>נסה שוב</Button></div>}
    {query.isSuccess && !list.length && <p className="text-sm text-[#7a5e50]">אין שליחים עדיין</p>}
    {list.map((c) => <article key={c.id} className="rounded-2xl bg-[#fff7f0] p-4 space-y-2">
      <div className="flex justify-between gap-2 items-center">
        <h3 className="font-black">{c.name}</h3>
        <span className={`text-xs font-bold rounded-full px-2 py-0.5 ${STATUS[c.status].cls}`}>{STATUS[c.status].label}</span>
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
        <div className="flex justify-between"><dt>משלוחים החודש</dt><dd className="font-bold">{c.month_deliveries}</dd></div>
        <div className="flex justify-between"><dt>הרוויח החודש</dt><dd className="font-bold">{shekel(c.month_earned)}</dd></div>
        <div className="flex justify-between"><dt>משלוחים בסך הכל</dt><dd className="font-bold">{c.deliveries}</dd></div>
        <div className="flex justify-between"><dt>הרוויח בסך הכל</dt><dd className="font-bold">{shekel(c.earned)}</dd></div>
        <div className="flex justify-between"><dt>משלוחים שבוטלו</dt><dd className="font-bold">{c.cancelled}</dd></div>
        <div className="flex justify-between"><dt>משלוח אחרון</dt><dd className="font-bold">{c.last_delivery_at ? day(c.last_delivery_at) : "-"}</dd></div>
      </dl>
      <p className="text-xs text-[#7a5e50]">נרשם: {day(c.created_at)}{c.approved_at ? ` · אושר: ${day(c.approved_at)}` : ""} · {c.signed ? "חתם על ההסכם" : "לא חתם על ההסכם"}</p>
      <div className="flex flex-wrap gap-2 text-sm">
        <a href={`tel:${c.phone}`} className="rounded-full border border-[#f0e6df] bg-white px-3 py-2 font-bold focus-visible:outline focus-visible:outline-2" dir="ltr">{c.phone}</a>
        <a href={`https://wa.me/972${c.phone.replace(/\D/g, "").replace(/^0/, "")}`} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#f0e6df] bg-white px-3 py-2 font-bold focus-visible:outline focus-visible:outline-2">וואטסאפ</a>
        {c.has_license && <button type="button" onClick={() => openLicense(c)} className="rounded-full border border-[#f0e6df] bg-white px-3 py-2 font-bold focus-visible:outline focus-visible:outline-2">רישיון נהיגה</button>}
        {c.status !== "approved" && <button type="button" disabled={mutation.isPending} onClick={() => setConfirming({ courier: c, action: "approve" })} className="rounded-full bg-[#e8502f] text-white px-3 py-2 font-bold disabled:opacity-50 focus-visible:outline focus-visible:outline-2">אשר</button>}
        {c.status === "approved" && <button type="button" disabled={mutation.isPending} onClick={() => setConfirming({ courier: c, action: "suspend" })} className="rounded-full border border-red-300 text-red-700 px-3 py-2 font-bold disabled:opacity-50 focus-visible:outline focus-visible:outline-2">בטל אישור</button>}
      </div>
    </article>)}
    <AlertDialog open={!!confirming} onOpenChange={(open) => !open && !mutation.isPending && setConfirming(null)}>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader>
          <AlertDialogTitle>{confirming?.action === "approve" ? `לאשר את ${confirming?.courier.name}?` : `לבטל את האישור של ${confirming?.courier.name}?`}</AlertDialogTitle>
          <AlertDialogDescription>{confirming?.action === "approve" ? "הוא יתחיל לקבל התראות על משלוחים חדשים." : "הוא יפסיק לקבל משלוחים. אפשר לאשר אותו שוב מתי שתרצה."}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={mutation.isPending}>ביטול</AlertDialogCancel>
          <AlertDialogAction disabled={mutation.isPending} onClick={(event) => { event.preventDefault(); if (confirming) mutation.mutate(confirming); }}>{confirming?.action === "approve" ? "אשר" : "בטל אישור"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
    <AlertDialog open={!!license} onOpenChange={(open) => !open && setLicense(null)}>
      <AlertDialogContent dir="rtl">
        <AlertDialogHeader><AlertDialogTitle>רישיון נהיגה - {license?.name}</AlertDialogTitle></AlertDialogHeader>
        {license?.image ? <img src={license.image} alt={`רישיון נהיגה של ${license.name}`} className="w-full rounded-xl" /> : <p role="status">טוען...</p>}
        <AlertDialogFooter><AlertDialogCancel>סגור</AlertDialogCancel></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  </section>;
}
