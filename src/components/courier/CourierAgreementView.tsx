// Admin: a courier's signed agreement and documents, and a PDF of the
// agreement with both signatures (the business signature comes from the
// admin-only business_private_settings, like event contracts).
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SAFE_SIGNATURE, downloadBlob, generateContractPdf } from "@/lib/eventContract";
import { BUSINESS, COURIER_AGREEMENT_PAGES, COURIER_CONFIRMATIONS, COURIER_S7_CONFIRM, COURIER_S9_CONFIRM, COURIER_DOCUMENTS } from "@/data/courierAgreement";

type Agreement = {
  agreement_version: string; full_name: string; id_number: string; address: string; phone: string;
  vehicle_plate: string | null; business_number: string | null; initials: string;
  signature: string; signature_s7: string; signature_s9: string; signed_at: string;
};
type Doc = { id: string; kind: string; image: string; created_at: string };

// The tables are newer than the generated types.
const db = supabase as unknown as {
  from: (t: string) => {
    select: (c: string) => {
      eq: (k: string, v: string | number) => { maybeSingle: () => Promise<{ data: unknown }> } & Promise<{ data: unknown }>;
    };
  };
};

const Sig = ({ src, label }: { src: string; label: string }) => (
  <div className="text-center">
    <p className="text-sm font-bold">{label}</p>
    {SAFE_SIGNATURE.test(src) ? <img src={src} alt={label} className="mx-auto max-h-24 border-b" /> : <p>{src ? "✓ סומן" : "-"}</p>}
  </div>
);

const CourierAgreementView = ({ courierId, open, onClose }: { courierId: string; open: boolean; onClose: () => void }) => {
  const [agreement, setAgreement] = useState<Agreement | null | undefined>(undefined);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAgreement(undefined);
    void (async () => {
      const [a, d] = await Promise.all([
        db.from("courier_agreements").select("*").eq("courier_id", courierId).maybeSingle(),
        db.from("courier_documents").select("id, kind, image, created_at").eq("courier_id", courierId),
      ]);
      setAgreement((a.data as Agreement) ?? null);
      setDocs((d.data as Doc[]) ?? []);
    })();
  }, [open, courierId]);

  const downloadPdf = async () => {
    if (!agreement) return;
    setBusy(true);
    try {
      const { data: bs } = await db.from("business_private_settings").select("business_signature").eq("id", 1).maybeSingle();
      const businessSignature = String((bs as { business_signature?: string } | null)?.business_signature ?? "");
      const details = [
        `השליח: ${agreement.full_name}, ת"ז ${agreement.id_number}`,
        `כתובת: ${agreement.address}, טלפון: ${agreement.phone}`,
        agreement.vehicle_plate ? `מספר רישוי כלי הרכב: ${agreement.vehicle_plate}` : "",
        agreement.business_number ? `מספר עוסק: ${agreement.business_number}` : "",
        agreement.initials ? `ראשי תיבות השליח על כל עמוד: ${agreement.initials} · ראשי תיבות העסק: ${BUSINESS.ownerInitials}` : "",
      ].filter(Boolean).join("\n");
      const text = [
        details, "",
        ...COURIER_AGREEMENT_PAGES.flat(), "",
        "14. אישור והבנה - השליח סימן:", ...COURIER_CONFIRMATIONS.map((c) => `☑ ${c}`), "",
        `גרסת הסכם: ${agreement.agreement_version}`,
        SAFE_SIGNATURE.test(agreement.signature_s7)
          ? "חתימה נוספת - אישור סעיף 7 וסעיף 9: ראו קובץ החתימות במערכת."
          : `☑ ${COURIER_S7_CONFIRM}\n☑ ${COURIER_S9_CONFIRM}`,
      ].join("\n");
      const blob = await generateContractPdf({
        contractText: text,
        customerSignature: agreement.signature,
        businessSignature,
        signedAt: new Date(agreement.signed_at).toLocaleString("he-IL"),
        clientIp: "",
        bookingId: courierId,
        title: "הסכם שליח - המבורגר הבקתה",
        customerSignatureLabel: "חתימת השליח: קראתי והבנתי את החוזה",
      });
      downloadBlob(blob, `הסכם שליח - ${agreement.full_name}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const labelOf = (kind: string) => COURIER_DOCUMENTS.find((d) => d.kind === kind)?.label ?? kind;

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent className="max-h-[90vh] overflow-y-auto" dir="rtl">
        <DialogHeader><DialogTitle>הסכם ומסמכים</DialogTitle></DialogHeader>
        {agreement === undefined ? (
          <Loader2 className="mx-auto h-6 w-6 animate-spin" />
        ) : agreement === null ? (
          <p className="font-bold text-destructive">השליח עוד לא חתם על ההסכם.</p>
        ) : (
          <div className="space-y-3 text-sm">
            <p><b>{agreement.full_name}</b> · ת"ז {agreement.id_number} · {agreement.phone}</p>
            <p>{agreement.address}</p>
            {agreement.vehicle_plate && <p>רישוי: {agreement.vehicle_plate}</p>}
            {agreement.business_number && <p>עוסק: {agreement.business_number}</p>}
            <p>נחתם: {new Date(agreement.signed_at).toLocaleString("he-IL")} · גרסה {agreement.agreement_version}{agreement.initials ? ` · ראשי תיבות: ${agreement.initials}` : ""}</p>
            <div className="grid grid-cols-3 gap-2">
              <Sig src={agreement.signature} label="חתימה" />
              <Sig src={agreement.signature_s7} label="סעיף 7" />
              <Sig src={agreement.signature_s9} label="סעיף 9" />
            </div>
            <Button onClick={downloadPdf} disabled={busy} className="w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "להוריד את ההסכם החתום (PDF)"}
            </Button>
          </div>
        )}
        <div className="space-y-2">
          <p className="font-bold">מסמכים ({docs.length})</p>
          {COURIER_DOCUMENTS.filter((d) => d.required && !docs.some((x) => x.kind === d.kind)).map((d) => (
            <p key={d.kind} className="text-sm font-bold text-destructive">חסר: {d.label}</p>
          ))}
          {docs.map((doc) => (
            <div key={doc.id}>
              <p className="text-sm font-bold">{labelOf(doc.kind)}</p>
              {SAFE_SIGNATURE.test(doc.image) && (
                <a href={doc.image} download={`${labelOf(doc.kind)}.jpg`}>
                  <img src={doc.image} alt={labelOf(doc.kind)} className="max-h-60 rounded border" />
                </a>
              )}
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CourierAgreementView;
