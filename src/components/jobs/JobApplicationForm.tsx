import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { CheckCircle2, Send } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { JOB_DAYS, JOB_ROLES, jobApplicationSchema, type JobApplicationInput } from "@/lib/jobApplication";

type Errors = Partial<Record<keyof JobApplicationInput | "form", string>>;
const initial: JobApplicationInput = { full_name: "", phone: "", age: 0, city: "", available_days: [], preferred_role: "לא משנה לי", about: "", website: "" };

export default function JobApplicationForm() {
  const [values, setValues] = useState(initial);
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
    onSuccess: () => { setSent(true); requestAnimationFrame(() => successRef.current?.focus()); },
    onError: (error: Error) => setErrors({ form: error.message }),
  });
  const update = <K extends keyof JobApplicationInput>(key: K, value: JobApplicationInput[K]) => {
    setValues(current => ({ ...current, [key]: value }));
    setErrors(current => ({ ...current, [key]: undefined, form: undefined }));
  };
  const fieldError = (key: keyof JobApplicationInput) => errors[key] && <p id={`${key}-error`} role="alert" className="text-sm text-destructive">{errors[key]}</p>;
  const accessibility = (key: keyof JobApplicationInput) => ({ "aria-invalid": !!errors[key], "aria-describedby": errors[key] ? `${key}-error` : undefined });

  if (sent) return <div ref={successRef} tabIndex={-1} role="status" className="rounded-2xl border border-primary/30 bg-card p-8 text-center space-y-4 outline-none focus-visible:ring-2 focus-visible:ring-ring">
    <CheckCircle2 className="w-12 h-12 mx-auto text-primary" />
    <p className="text-xl font-bold">תודה! קיבלנו את הפרטים, אבישי יחזור אליך בהקדם.</p>
  </div>;

  return <form ref={formRef} noValidate className="rounded-2xl border border-border bg-card p-5 sm:p-8 space-y-5" onSubmit={event => {
    event.preventDefault();
    if (mutation.isPending) return;
    const parsed = jobApplicationSchema.safeParse(values);
    if (!parsed.success) {
      const next = Object.fromEntries(Object.entries(parsed.error.flatten().fieldErrors).map(([key, messages]) => [key, messages?.[0]])) as Errors;
      setErrors(next);
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setErrors({}); mutation.mutate(parsed.data);
  }}>
    <div className="space-y-1"><h2 className="text-2xl font-black">בואו לעבוד איתנו</h2><p className="text-sm text-muted-foreground">כמה פרטים קצרים ואנחנו חוזרים אליכם.</p></div>
    <div className="grid sm:grid-cols-2 gap-4">
      <div className="space-y-2"><Label htmlFor="full_name">שם מלא</Label><Input id="full_name" autoComplete="name" required maxLength={100} value={values.full_name} onChange={e => update("full_name", e.target.value)} {...accessibility("full_name")} />{fieldError("full_name")}</div>
      <div className="space-y-2"><Label htmlFor="phone">טלפון</Label><Input id="phone" type="tel" dir="ltr" autoComplete="tel" required maxLength={20} value={values.phone} onChange={e => update("phone", e.target.value)} {...accessibility("phone")} />{fieldError("phone")}</div>
      <div className="space-y-2"><Label htmlFor="age">גיל</Label><Input id="age" type="number" inputMode="numeric" required min={15} max={80} step={1} value={values.age || ""} onChange={e => update("age", e.target.value === "" ? 0 : Number(e.target.value))} {...accessibility("age")} />{fieldError("age")}</div>
      <div className="space-y-2"><Label htmlFor="city">יישוב מגורים</Label><Input id="city" autoComplete="address-level2" required maxLength={80} value={values.city} onChange={e => update("city", e.target.value)} {...accessibility("city")} />{fieldError("city")}</div>
    </div>
    <fieldset className="space-y-3"><legend className="text-sm font-medium mb-2">באילו ערבים אפשר לעבוד</legend><div className="flex flex-wrap gap-2">
      {JOB_DAYS.map(day => <Button key={day} type="button" variant={values.available_days.includes(day) ? "default" : "outline"} className="rounded-full min-h-11" aria-pressed={values.available_days.includes(day)} {...accessibility("available_days")} onClick={() => update("available_days", values.available_days.includes(day) ? values.available_days.filter(value => value !== day) : [...values.available_days, day])}>{day}</Button>)}
    </div>{fieldError("available_days")}</fieldset>
    <div className="space-y-2"><Label htmlFor="preferred_role">תפקיד מועדף</Label><select id="preferred_role" className="w-full h-11 rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={values.preferred_role} onChange={e => update("preferred_role", e.target.value as JobApplicationInput["preferred_role"])} {...accessibility("preferred_role")}>{JOB_ROLES.map(role => <option key={role}>{role}</option>)}</select>{fieldError("preferred_role")}</div>
    <div className="space-y-2"><Label htmlFor="about">ספר/י לנו קצת על עצמך <span className="text-muted-foreground font-normal">(לא חובה)</span></Label><Textarea id="about" rows={3} maxLength={500} value={values.about} onChange={e => update("about", e.target.value)} {...accessibility("about")} />{fieldError("about")}<p className="text-xs text-muted-foreground text-left">{values.about?.length || 0}/500</p></div>
    <div hidden aria-hidden="true"><label htmlFor="website">Website</label><input id="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={e => update("website", e.target.value)} /></div>
    <p className="text-xs leading-relaxed text-muted-foreground">הפרטים משמשים רק לגיוס לבקתה ונמחקים בסיום התהליך. <Link to="/privacy" className="underline text-primary focus-visible:outline focus-visible:outline-2">מדיניות פרטיות</Link></p>
    {errors.form && <p role="alert" className="text-sm text-destructive">{errors.form}</p>}
    <Button type="submit" className="w-full min-h-12 text-base font-bold gap-2" disabled={mutation.isPending}>{mutation.isPending ? "שולח..." : "שליחה"}<Send size={18} /></Button>
  </form>;
}
