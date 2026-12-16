// Courier sign-up: details -> the agreement page by page -> section 14 shown
// above one signature, with a tick each on clauses 7 and 9 -> the documents
// of appendix A. Saved to courier_agreements /
// courier_documents; the owner approves in AdminCouriers.
import { useRef, useState } from "react";
import SignatureCanvas from "react-signature-canvas";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "@/hooks/use-toast";
import {
  COURIER_AGREEMENT_PAGES, COURIER_AGREEMENT_VERSION, COURIER_CONFIRMATIONS, COURIER_DOCUMENTS, COURIER_S7_CONFIRM, COURIER_S9_CONFIRM,
  type CourierDocumentKind,
  COURIER_INTRO, COURIER_INTRO_CONFIRM,
} from "@/data/courierAgreement";
import { compressImage } from "@/lib/compressImage";

// The new tables are newer than the generated types.
type Db = { from: (t: string) => { insert: (v: unknown) => { select: (c: string) => { single: () => Promise<{ data: { id: string } | null; error: { message: string } | null }> } } & Promise<{ error: { message: string } | null }> } };
const db = supabase as unknown as Db;

type Details = {
  fullName: string; idNumber: string; address: string; phone: string;
  vehiclePlate: string; vehiclePlate2: string; businessNumber: string;
};

/** An Israeli licence plate: only its digits count (dashes, dots, spaces and
 * the Hebrew maqaf are ignored), 5 to 8 of them. */
const plateDigits = (v: string) =>
  v.normalize("NFKC")
    .replace(/[\u0660-\u0669]/g, (c) => String(c.charCodeAt(0) - 0x660))
    .replace(/[\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) - 0x6f0))
    .replace(/[^0-9]/g, "");
const plateOk = (v: string) => /^[0-9]{5,8}$/.test(plateDigits(v));

const STEPS = ["פרטים", "עמוד 1", "עמוד 2", "עמוד 3", "אישורים וחתימה", "מסמכים"] as const;

/** Everything the courier filled and signed, kept until the account exists. */
export type CourierRegistration = {
  d: Details;
  confirms: boolean[];
  sigs: { main: string; s7: string; s9: string };
  docs: Partial<Record<CourierDocumentKind, string>>;
};

/** Writes the courier row (if needed), agreement and documents - same tables/columns as always. */
export const saveCourierRegistration = async (userId: string, reg: CourierRegistration, existingCourierId?: string) => {
  const { d, confirms, sigs, docs } = reg;
  const phone = d.phone.replace(/\D/g, "");
  let courierId = existingCourierId;
  if (!courierId) {
    const { data, error: e1 } = await db.from("couriers")
      .insert({ user_id: userId, name: d.fullName.trim(), phone, status: "pending" }).select("id").single();
    if (e1 || !data) throw new Error(e1?.message || "courier");
    courierId = data.id;
  }
  const { error: e2 } = await db.from("courier_agreements").insert({
    courier_id: courierId, user_id: userId, agreement_version: COURIER_AGREEMENT_VERSION,
    full_name: d.fullName.trim(), id_number: d.idNumber.trim(), address: d.address.trim(), phone,
    vehicle_plate: [d.vehiclePlate, d.vehiclePlate2].map(plateDigits).filter(Boolean).join(", ") || null, business_number: d.businessNumber.trim() || null,
    initials: "", pages_initialed: 3,
    confirmations: {
      ...Object.fromEntries(COURIER_CONFIRMATIONS.map((c, i) => [String(i + 1), confirms[i] ? c : false])),
      s7: COURIER_S7_CONFIRM, s9: COURIER_S9_CONFIRM, intro: COURIER_INTRO_CONFIRM,
    },
    signature: sigs.main, signature_s7: sigs.s7, signature_s9: sigs.s9,
    user_agent: navigator.userAgent.slice(0, 300),
  });
  if (e2) throw new Error(e2.message);
  for (const [kind, image] of Object.entries(docs)) {
    const { error: e3 } = await db.from("courier_documents").insert({ courier_id: courierId, user_id: userId, kind, image });
    if (e3) throw new Error(e3.message);
  }
};

type Props = {
  /** Missing = before the account exists: the last step hands the data to onSigned instead of saving. */
  userId?: string;
  onSigned?: (reg: CourierRegistration) => void;
  /** Hide the page wrapper/title (used inside the sign-up tab). */
  embedded?: boolean;
  /** A courier row that already exists (registered before the agreement). */
  existingCourierId?: string;
  onDone?: () => void;
};

const SigPad = ({ label, padRef }: { label: string; padRef: React.MutableRefObject<SignatureCanvas | null> }) => (
  <div className="space-y-1">
    <p className="font-bold">{label}</p>
    <div className="rounded-xl border-2 border-dashed border-gray-300 bg-white">
      <SignatureCanvas ref={padRef} penColor="#111" canvasProps={{ className: "w-full h-40 touch-none" }} />
    </div>
    <button type="button" onClick={() => padRef.current?.clear()} className="text-sm font-bold text-primary">
      ניקוי
    </button>
  </div>
);

const CourierSignup = ({ userId, existingCourierId, onDone, onSigned, embedded }: Props) => {
  const [step, setStep] = useState(0);
  const [d, setD] = useState<Details>({ fullName: "", idNumber: "", address: "", phone: "", vehiclePlate: "", vehiclePlate2: "", businessNumber: "" });
  const [okIntro, setOkIntro] = useState(false);
  const [ok7, setOk7] = useState(false);
  const [ok9, setOk9] = useState(false);
  const [sigs, setSigs] = useState<{ main: string; s7: string; s9: string } | null>(null);
  const [docs, setDocs] = useState<Partial<Record<CourierDocumentKind, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const sigMain = useRef<SignatureCanvas | null>(null);

  const set = (k: keyof Details) => (e: React.ChangeEvent<HTMLInputElement>) => setD((p) => ({ ...p, [k]: e.target.value }));

  const detailsError = (): string => {
    if (d.fullName.trim().length < 2) return "מה השם המלא?";
    if (!/^\d{5,9}$/.test(d.idNumber.trim())) return "מספר תעודת זהות לא תקין";
    if (d.address.trim().length < 3) return "מה הכתובת?";
    if (!/^05\d{8}$/.test(d.phone.replace(/\D/g, ""))) return "טלפון נייד לא תקין (05XXXXXXXX)";
    if (!plateOk(d.vehiclePlate)) return "מספר רישוי של כלי רכב צריך להיות 7 או 8 ספרות";
    if (plateDigits(d.vehiclePlate2) && !plateOk(d.vehiclePlate2)) return "מספר הרישוי של הרכב הנוסף צריך להיות 7 או 8 ספרות";
    if (d.businessNumber && !/^\d{5,9}$/.test(d.businessNumber.trim())) return "מספר עוסק לא תקין";
    return "";
  };

  const next = () => {
    setError("");
    if (step === 0) {
      if (!okIntro) { setError("צריך לסמן שקראת את ההסבר"); return; }
      const e = detailsError(); if (e) { setError(e); return; }
    }
    if (step === 4) {
      if (!ok7 || !ok9) { setError("צריך לסמן את האישור על סעיף 7 ועל סעיף 9"); return; }
      if (!sigMain.current || sigMain.current.isEmpty()) { setError("צריך לחתום"); return; }
      // Clauses 7 and 9 are confirmed with a tick; the text goes in their columns.
      setSigs({ main: sigMain.current.toDataURL("image/png"), s7: COURIER_S7_CONFIRM, s9: COURIER_S9_CONFIRM });
    }
    setStep((s) => s + 1);
    window.scrollTo({ top: 0 });
  };

  const pickDoc = (kind: CourierDocumentKind) => async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const url = await compressImage(file, 1600, 0.75);
      setDocs((p) => ({ ...p, [kind]: url }));
    } catch {
      toast({ title: "לא הצלחנו לקרוא את התמונה", variant: "destructive" });
    }
  };

  const submit = async () => {
    setError("");
    const missing = COURIER_DOCUMENTS.filter((x) => x.required && !docs[x.kind]);
    if (missing.length) { setError(`חסר: ${missing.map((m) => m.label).join(", ")}`); return; }
    if (!sigs) { setStep(4); return; }
    const reg: CourierRegistration = { d, confirms: COURIER_CONFIRMATIONS.map(() => true), sigs, docs };
    if (!userId) { onSigned?.(reg); return; }
    setBusy(true);
    try {
      await saveCourierRegistration(userId, reg, existingCourierId);
      toast({ title: "ההרשמה נשלחה! המנהל יאשר בקרוב" });
      onDone?.();
    } catch {
      setError("משהו השתבש בשליחה. בדקו את החיבור ונסו שוב.");
    } finally {
      setBusy(false);
    }
  };

  const page = step >= 1 && step <= 3 ? COURIER_AGREEMENT_PAGES[step - 1] : null;

  return (
    <div dir="rtl" className={embedded ? "" : "min-h-screen bg-background p-4"}>
      <div className="mx-auto max-w-lg space-y-4">
        <div>
          {!embedded && <h1 className="text-2xl font-black">הרשמה כשליח - המבורגר הבקתה</h1>}
          <p className="text-sm text-muted-foreground">שלב {step + 1} מתוך {STEPS.length}: {STEPS[step]}</p>
          <div className="mt-2 flex gap-1">
            {STEPS.map((s, i) => <div key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`} />)}
          </div>
        </div>

        {step === 0 && (
          <div className="space-y-3 rounded-2xl border-2 border-primary/50 bg-primary/5 p-4">
            <p className="leading-relaxed">{COURIER_INTRO}</p>
            <label className="flex items-start gap-3 font-bold">
              <Checkbox checked={okIntro} onCheckedChange={(v) => setOkIntro(!!v)} className="mt-1" />
              <span>{COURIER_INTRO_CONFIRM}</span>
            </label>
          </div>
        )}

        {step === 0 && (
          <div className="space-y-3 rounded-2xl border bg-card p-4">
            <Input placeholder="שם מלא" value={d.fullName} onChange={set("fullName")} autoComplete="name" />
            <Input placeholder="מספר תעודת זהות" value={d.idNumber} onChange={set("idNumber")} inputMode="numeric" dir="ltr" />
            <Input placeholder="כתובת" value={d.address} onChange={set("address")} autoComplete="street-address" />
            <Input placeholder="טלפון נייד (05XXXXXXXX)" value={d.phone} onChange={set("phone")} inputMode="tel" dir="ltr" />
            <Input placeholder="מספר רישוי של כלי רכב" value={d.vehiclePlate} onChange={set("vehiclePlate")} inputMode="numeric" dir="ltr" />
            <Input placeholder="מספר רישוי של כלי רכב נוסף (לא חובה)" value={d.vehiclePlate2} onChange={set("vehiclePlate2")} inputMode="numeric" dir="ltr" />
            <Input placeholder="מספר עוסק (אם יש)" value={d.businessNumber} onChange={set("businessNumber")} inputMode="numeric" dir="ltr" />
          </div>
        )}

        {page && (
          <div className="space-y-3 rounded-2xl border bg-card p-4">
            {page.map((block, i) => (
              <p key={i} className={`whitespace-pre-line leading-relaxed ${/^\d+\. /.test(block) && block.length < 40 ? "font-black text-lg" : ""}`}>{block}</p>
            ))}
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4 rounded-2xl border bg-card p-4">
            <p className="font-black text-lg">14. אישור והבנה</p>
            <p className="font-bold">בחתימתי אני מאשר:</p>
            <ul className="list-disc space-y-1 pr-5 text-sm">
              {COURIER_CONFIRMATIONS.map((c) => <li key={c}>{c}</li>)}
            </ul>
            <label className="flex items-start gap-3 rounded-xl border-2 border-primary/50 bg-primary/5 p-3 font-bold">
              <Checkbox checked={ok7} onCheckedChange={(v) => setOk7(!!v)} className="mt-1" />
              <span>{COURIER_S7_CONFIRM}</span>
            </label>
            <label className="flex items-start gap-3 rounded-xl border-2 border-primary/50 bg-primary/5 p-3 font-bold">
              <Checkbox checked={ok9} onCheckedChange={(v) => setOk9(!!v)} className="mt-1" />
              <span>{COURIER_S9_CONFIRM}</span>
            </label>
            <p className="font-black text-lg">15. חתימה</p>
            <p className="text-sm text-muted-foreground">חותמים עם האצבע בתוך המסגרת.</p>
            <SigPad label={`קראתי והבנתי את החוזה - ${d.fullName}`} padRef={sigMain} />
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 rounded-2xl border bg-card p-4">
            <p className="font-black text-lg">נספח א' - מסמכים</p>
            {COURIER_DOCUMENTS.filter((doc) => doc.asked).map((doc) => (
              <div key={doc.kind} className="rounded-xl border p-3">
                <span className="font-bold">{doc.label}{doc.required ? " *" : ""}</span>
                <div className="mt-2 flex gap-2">
                  <label className="flex-1 cursor-pointer rounded-lg border bg-background px-3 py-2 text-center text-sm font-bold">
                    צילום במצלמה
                    <input type="file" accept="image/*" capture="environment" onChange={pickDoc(doc.kind)} className="sr-only" />
                  </label>
                  <label className="flex-1 cursor-pointer rounded-lg border bg-background px-3 py-2 text-center text-sm font-bold">
                    בחירה מהגלריה
                    <input type="file" accept="image/*" onChange={pickDoc(doc.kind)} className="sr-only" />
                  </label>
                </div>
                {docs[doc.kind] && <img src={docs[doc.kind]} alt={doc.label} className="mt-2 max-h-40 rounded" />}
              </div>
            ))}
          </div>
        )}

        {error && <p className="font-bold text-destructive">{error}</p>}

        <div className="flex gap-2">
          {step > 0 && (
            <Button variant="outline" className="flex-1" onClick={() => { setError(""); setStep((s) => s - 1); }} disabled={busy}>חזרה</Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button className="flex-1" onClick={next}>המשך</Button>
          ) : (
            <Button className="flex-1" onClick={submit} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : userId ? "לחתום ולשלוח" : "המשך ליצירת חשבון"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default CourierSignup;
