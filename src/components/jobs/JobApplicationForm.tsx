import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CheckCircle2, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { recordJobPageEvent } from "@/lib/jobPageStats";
import { JOB_CITIES, JOB_TRAVEL_MODES, jobApplicationSchema, type JobApplicationInput } from "@/lib/jobApplication";

// The short form no longer asks about availability, other occupation or a free-text intro.
// These fixed values satisfy the server contract (and match the table defaults).
// evening_available now means: the applicant ticked that the work is 19:00-00:00.
const NOT_ASKED = { noon_available: false, occupation: "אין עיסוק נוסף", occupation_other: "", about: "" } as const;

type Errors = Partial<Record<keyof JobApplicationInput | "form" | "evening_ack", string>>;
type FormValues = Pick<JobApplicationInput, "full_name" | "phone" | "age" | "city" | "travel_mode" | "website">;
const initial: FormValues = { full_name: "", phone: "", age: 0, city: "", travel_mode: null, website: "" };

export default function JobApplicationForm() {
  const [values, setValues] = useState(initial);
  const [cityChoice, setCityChoice] = useState("");
  const [travelChoice, setTravelChoice] = useState("");
  const [eveningAck, setEveningAck] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [sent, setSent] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const mutation = useMutation({
    mutationFn: async (body: JobApplicationInput) => {
      const { data, error } = await supabase.functions.invoke("submit-job-application", { body });
      if (error) {
        const response = (error as { context?: Response }).context;
        if (response?.status === 429) throw new Error("נשלחו יותר מדי פניות. נסו שוב בעוד שעה.");
        throw new Error("לא הצלחנו לשלוח את הפרטים. נסו שוב.");
      }
      if (!data?.ok) throw new Error("לא הצלחנו לשלוח את הפרטים. נסו שוב.");
    },
    onSuccess: () => { recordJobPageEvent("submit"); setSent(true); requestAnimationFrame(() => successRef.current?.focus()); },
    onError: (error: Error) => setErrors({ form: error.message }),
  });
  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    if (key !== "website") recordJobPageEvent("start");
    setValues(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined, form: undefined }));
  };
  const fieldError = (key: keyof JobApplicationInput) => errors[key] && <p id={`${key}-error`} role="alert" className="text-sm text-destructive">{errors[key]}</p>;
  const accessibility = (key: keyof JobApplicationInput) => ({ "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? `${key}-error` : undefined });

  if (sent) return <div ref={successRef} tabIndex={-1} role="status" className="rounded-[28px] border border-[#ffe0cc] bg-[#fff7f0] p-8 text-center space-y-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <CheckCircle2 className="w-12 h-12 mx-auto text-primary" />
    <p className="text-xl font-bold">תודה! קיבלנו את הפרטים, נחזור אליך בהקדם.</p>
  </div>;

  return <form ref={formRef} noValidate className="rounded-[28px] border border-[#f0e6df] bg-card p-5 sm:p-8 space-y-5" onSubmit={event => {
    event.preventDefault();
    if (mutation.isPending) return;
    const parsed = jobApplicationSchema.safeParse({ ...values, ...NOT_ASKED, evening_available: eveningAck });
    if (!parsed.success || !eveningAck) {
      const next = (parsed.success ? {} : Object.fromEntries(Object.entries(parsed.error.flatten().fieldErrors).map(([key, messages]) => [key, messages?.[0]]))) as Errors;
      if (!eveningAck) next.evening_ack = "נא לסמן שהעבודה בשעות הערב";
      setErrors(next);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setErrors({}); mutation.mutate(parsed.data);
  }}>
    <div className="space-y-1"><h2 className="text-2xl font-black">בואו לעבוד איתנו</h2><p className="text-sm text-muted-foreground">כמה פרטים קצרים ואנחנו חוזרים אליכם.</p></div>
    <div className="space-y-4">
      <div className="space-y-2"><Label htmlFor="full_name">שם מלא</Label><Input id="full_name" autoComplete="name" required maxLength={100} value={values.full_name} onChange={e => update("full_name", e.target.value)} {...accessibility("full_name")} />{fieldError("full_name")}</div>
      <div className="space-y-2"><Label htmlFor="phone">טלפון</Label><Input id="phone" type="tel" dir="ltr" autoComplete="tel" required maxLength={20} value={values.phone} onChange={e => update("phone", e.target.value)} {...accessibility("phone")} />{fieldError("phone")}</div>
      <div className="space-y-2"><Label htmlFor="age">גיל</Label><select id="age" required className="w-full h-11 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={values.age || ""} onChange={e => update("age", Number(e.target.value))} {...accessibility("age")}><option value="">בחרו גיל</option>{Array.from({ length: 55 }, (_, index) => index + 16).map(age => <option key={age} value={age}>{age}</option>)}</select>{fieldError("age")}</div>
    </div>
    <div className="space-y-2"><Label htmlFor="city-choice">מקום מגורים</Label><select id="city-choice" required className="w-full h-11 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={cityChoice} onChange={e => { setCityChoice(e.target.value); update("city", e.target.value === "אחר" ? "" : e.target.value); setTravelChoice(""); update("travel_mode", null); }} {...accessibility("city")}><option value="">בחרו מקום מגורים</option>{JOB_CITIES.map(city => <option key={city}>{city}</option>)}</select>{cityChoice !== "אחר" && fieldError("city")}</div>
    {cityChoice === "אחר" && <>
      <div className="space-y-2"><Label htmlFor="city">שם היישוב</Label><Input id="city" required maxLength={60} value={values.city} onChange={e => update("city", e.target.value)} {...accessibility("city")} />{fieldError("city")}</div>
      <div className="space-y-2"><Label htmlFor="travel-mode">דרך התניידות</Label><p className="text-xs text-muted-foreground">שימו לב: אין תחבורה ציבורית בשעת סיום המשמרת</p><select id="travel-mode" required className="w-full h-11 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={travelChoice} onChange={e => { setTravelChoice(e.target.value); update("travel_mode", e.target.value === "אחר" ? "" : e.target.value); }} {...accessibility("travel_mode")}><option value="">בחרו דרך התניידות</option>{JOB_TRAVEL_MODES.map(mode => <option key={mode}>{mode}</option>)}</select>{travelChoice !== "אחר" && fieldError("travel_mode")}</div>
      {travelChoice === "אחר" && <div className="space-y-2"><Label htmlFor="travel-other">פירוט דרך ההתניידות</Label><Input id="travel-other" required maxLength={60} value={values.travel_mode || ""} onChange={e => update("travel_mode", e.target.value)} {...accessibility("travel_mode")} />{fieldError("travel_mode")}</div>}
    </>}
    <div className="space-y-2"><label htmlFor="evening_ack" className="flex items-start gap-3 rounded-2xl border border-[#f0e6df] bg-[#fff7f0] p-4 cursor-pointer"><input id="evening_ack" type="checkbox" required className="mt-1 h-5 w-5 accent-[hsl(var(--primary))]" checked={eveningAck} aria-invalid={!!errors.evening_ack} aria-describedby={errors.evening_ack ? "evening_ack-error" : undefined} onChange={e => { recordJobPageEvent("start"); setEveningAck(e.target.checked); setErrors(current => ({ ...current, evening_ack: undefined, form: undefined })); }} /><span className="text-sm font-medium">ידוע לי שהעבודה היא בשעות הערב, 19:00-00:00</span></label>{errors.evening_ack && <p id="evening_ack-error" role="alert" className="text-sm text-destructive">{errors.evening_ack}</p>}</div>
    <div hidden aria-hidden="true"><label htmlFor="website">Website</label><input id="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={e => update("website", e.target.value)} /></div>
    <p className="text-xs leading-relaxed text-muted-foreground">הפרטים משמשים רק לגיוס לבקתה ונמחקים בסיום התהליך. <Link to="/privacy" className="underline text-primary focus-visible:outline focus-visible:outline-2">מדיניות פרטיות</Link></p>
    {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
    <Button type="submit" className="w-full min-h-12 rounded-full text-base font-black gap-2" disabled={mutation.isPending}>{mutation.isPending ? "שולח..." : "שליחה"}<Send size={18} /></Button>
  </form>;
}
