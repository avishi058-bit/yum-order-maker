import { z } from "zod";

export const JOB_CITIES = ["כפר מימון", "תושייה", "אחר"] as const;
export const JOB_TRAVEL_MODES = ["אופניים", "רכב", "קורקינט חשמלי", "אחר"] as const;
export const JOB_OCCUPATIONS = ["לימודים / סטודנט", "עבודה במשרה מלאה", "חצי משרה", "עבודה נוספת", "אין עיסוק נוסף", "אחר"] as const;
export const jobApplicationSchema = z.object({
  full_name: z.string().trim().min(2, "נא להזין שם מלא").max(100, "השם ארוך מדי"),
  phone: z.string().max(20, "מספר הטלפון ארוך מדי").transform(value => value.replace(/[-\s]/g, ""))
    .pipe(z.string().regex(/^05\d{8}$/, "מספר הטלפון חייב להתחיל ב-05 ולהכיל 10 ספרות")),
  age: z.number({ invalid_type_error: "נא לבחור גיל" }).int("נא לבחור גיל שלם").min(16, "הגיל חייב להיות בין 16 ל-70").max(70, "הגיל חייב להיות בין 16 ל-70"),
  city: z.string().trim().min(2, "נא לבחור מקום מגורים").max(60, "אפשר לכתוב עד 60 תווים").refine(value => value !== "אחר", "נא להזין איפה"),
  travel_mode: z.string().trim().max(60, "אפשר לכתוב עד 60 תווים").nullable().optional(),
  evening_available: z.boolean({ required_error: "נא לבחור כן או לא", invalid_type_error: "נא לבחור כן או לא" }),
  noon_available: z.boolean({ required_error: "נא לבחור כן או לא", invalid_type_error: "נא לבחור כן או לא" }),
  occupation: z.enum(JOB_OCCUPATIONS, { errorMap: () => ({ message: "נא לבחור עיסוק נוסף" }) }),
  occupation_other: z.string().trim().max(80, "אפשר לכתוב עד 80 תווים").nullable().optional(),
  about: z.string().trim().max(500, "אפשר לכתוב עד 500 תווים").optional(),
  website: z.string().max(200).optional().default(""),
}).superRefine((value, ctx) => {
  if (!["כפר מימון", "תושייה"].includes(value.city) && (!value.travel_mode || value.travel_mode === "אחר")) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["travel_mode"], message: "נא לבחור דרך התניידות ולפרט במידת הצורך" });
  if (value.occupation === "אחר" && !value.occupation_other) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["occupation_other"], message: "נא לפרט את העיסוק הנוסף" });
}).transform(value => ({ ...value, travel_mode: ["כפר מימון", "תושייה"].includes(value.city) ? null : value.travel_mode, occupation_other: value.occupation === "אחר" ? value.occupation_other : null }));
export type JobApplicationInput = z.input<typeof jobApplicationSchema>;
