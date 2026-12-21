// One validation contract for the public form and its server handler.
export { JOB_CITIES, JOB_TRAVEL_MODES, JOB_OCCUPATIONS, jobApplicationSchema } from "../../supabase/functions/submit-job-application/schema";
export type { JobApplicationInput } from "../../supabase/functions/submit-job-application/schema";

// From this moment the public form is short: it no longer asks about evening/noon
// availability, other occupation or a free-text intro. Applications after it store
// fixed defaults for those, so the lists must not show them as answers.
export const JOB_SHORT_FORM_SINCE = "2026-12-21T11:30:00Z";
export const askedFullForm = (createdAt: string) => new Date(createdAt) < new Date(JOB_SHORT_FORM_SINCE);
