import { z } from "zod";

export const JOB_DAYS = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "מוצאי שבת"] as const;
export const JOB_ROLES = ["מטבח", "קופה והגשה", "שליחויות", "לא משנה לי"] as const;
export const jobApplicationSchema = z.object({
  full_name: z.string().trim().min(2, "נא להזין שם מלא").max(100, "השם ארוך מדי"),
  phone: z.string().max(20, "מספר הטלפון ארוך מדי").transform(value => value.replace(/[-\s]/g, ""))
    .pipe(z.string().regex(/^05\d{8}$/, "מספר הטלפון חייב להתחיל ב-05 ולהכיל 10 ספרות")),
  age: z.number({ invalid_type_error: "נא להזין גיל" }).int("נא להזין גיל שלם").min(15, "הגיל חייב להיות בין 15 ל-80").max(80, "הגיל חייב להיות בין 15 ל-80"),
  city: z.string().trim().min(2, "נא להזין יישוב מגורים").max(80, "שם היישוב ארוך מדי"),
  available_days: z.array(z.enum(JOB_DAYS)).min(1, "נא לבחור לפחות ערב אחד").max(6).transform(days => [...new Set(days)]),
  preferred_role: z.enum(JOB_ROLES, { errorMap: () => ({ message: "נא לבחור תפקיד מועדף" }) }),
  about: z.string().trim().max(500, "אפשר לכתוב עד 500 תווים").optional(),
  website: z.string().max(200).optional().default(""),
});
export type JobApplicationInput = z.input<typeof jobApplicationSchema>;
