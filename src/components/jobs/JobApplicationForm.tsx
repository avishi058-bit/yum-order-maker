import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CheckCircle2, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { recordJobPageEvent } from "@/lib/jobPageStats";
import { JOB_CITIES, JOB_TRAVEL_MODES, JOB_OCCUPATIONS, jobApplicationSchema, type JobApplicationInput } from "@/lib/jobApplication";

type Errors = Partial<Record<keyof JobApplicationInput | "form", string>>;
type FormValues = Omit<JobApplicationInput, "evening_available" | "noon_available" | "occupation"> & { evening_available?: boolean; noon_available?: boolean; occupation: JobApplicationInput["occupation"] | "" };
const initial: FormValues = { full_name: "", phone: "", age: 0, city: "", travel_mode: null, evening_available: undefined, noon_available: undefined, occupation: "", occupation_other: "", about: "", website: "" };

export default function JobApplicationForm() {
  const [values, setValues] = useState(initial);
  const [cityChoice, setCityChoice] = useState("");
  const [travelChoice, setTravelChoice] = useState("");
  const [hasOccupation, setHasOccupation] = useState<boolean | undefined>(undefined);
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
    const parsed = jobApplicationSchema.safeParse(hasOccupation ? values : { ...values, occupation: "אין עיסוק נוסף", occupation_other: "" });
    if (!parsed.success) {
      const next = Object.fromEntries(Object.entries(parsed.error.flatten().fieldErrors).map(([key, messages]) => [key, messages?.[0]])) as Errors;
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
    {([{ key: "evening_available", label: "האם אתה פנוי לעבודה בערבים?", hint: "המשמרות בין 18:30 ל-00:00" }, { key: "noon_available", label: "האם אתה פנוי לעבודות מזדמנות בצהריים?", hint: null }] as const).map(({ key, label, hint }) => <fieldset key={key} className="space-y-2"><legend className="text-sm font-medium">{label}</legend>{hint && <p className="text-xs text-muted-foreground">{hint}</p>}<div className="flex gap-2">{[{ label: "כן", value: true }, { label: "לא", value: false }].map(choice => <Button key={choice.label} type="button" className="flex-1 min-h-11" variant={values[key] === choice.value ? "default" : "outline"} aria-pressed={values[key] === choice.value} {...accessibility(key)} onClick={() => update(key, choice.value)}>{choice.label}</Button>)}</div>{fieldError(key)}</fieldset>)}
    <fieldset className="space-y-2"><legend className="text-sm font-medium">יש לך עיסוק נוסף? <span className="text-muted-foreground font-normal">(לא חובה)</span></legend><div className="flex gap-2">{[{ label: "כן", value: true }, { label: "לא", value: false }].map(choice => <Button key={choice.label} type="button" className="flex-1 min-h-11" variant={hasOccupation === choice.value ? "default" : "outline"} aria-pressed={hasOccupation === choice.value} onClick={() => { setHasOccupation(choice.value); update("occupation", ""); update("occupation_other", ""); }}>{choice.label}</Button>)}</div></fieldset>
    {hasOccupation && <div className="space-y-2"><Label htmlFor="occupation">מה העיסוק?</Label><select id="occupation" required className="w-full h-11 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={values.occupation} onChange={e => { update("occupation", e.target.value as FormValues["occupation"]); update("occupation_other", ""); }} {...accessibility("occupation")}><option value="">בחרו עיסוק</option>{JOB_OCCUPATIONS.filter(occupation => occupation !== "אין עיסוק נוסף").map(occupation => <option key={occupation}>{occupation}</option>)}</select>{fieldError("occupation")}</div>}
    {hasOccupation && values.occupation === "אחר" && <div className="space-y-2"><Label htmlFor="occupation_other">פירוט העיסוק הנוסף</Label><Input id="occupation_other" required maxLength={80} value={values.occupation_other || ""} onChange={e => update("occupation_other", e.target.value)} {...accessibility("occupation_other")} />{fieldError("occupation_other")}</div>}
    <div className="space-y-2"><Label htmlFor="about">ספר/י לנו קצת על עצמך <span className="text-muted-foreground font-normal">(לא חובה)</span></Label><Textarea id="about" rows={3} maxLength={500} value={values.about} onChange={e => update("about", e.target.value)} {...accessibility("about")} />{fieldError("about")}<p className="text-xs text-muted-foreground text-left">{values.about?.length || 0}/500</p></div>
    <div hidden aria-hidden="true"><label htmlFor="website">Website</label><input id="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={e => update("website", e.target.value)} /></div>
    <p className="text-xs leading-relaxed text-muted-foreground">הפרטים משמשים רק לגיוס לבקתה ונמחקים בסיום התהליך. <Link to="/privacy" className="underline text-primary focus-visible:outline focus-visible:outline-2">מדיניות פרטיות</Link></p>
    {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
    <Button type="submit" className="w-full min-h-12 rounded-full text-base font-black gap-2" disabled={mutation.isPending}>{mutation.isPending ? "שולח..." : "שליחה"}<Send size={18} /></Button>
  </form>;
}
