/** Map a Supabase auth error to a clear Hebrew message; never shows the raw text. */
export const authErrorHe = (err: unknown): string => {
  const e = err as { message?: string; code?: string; status?: number; name?: string } | null;
  const msg = String(e?.message ?? "").toLowerCase();
  const code = String(e?.code ?? "").toLowerCase();
  if (e?.name === "TypeError" || /load failed|failed to fetch|networkerror|network request failed/.test(msg)) {
    return "אין חיבור לשרת. בדוק את האינטרנט ונסה שוב.";
  }
  if (code === "invalid_credentials" || msg.includes("invalid login credentials")) {
    return "לא מצאנו חשבון עם המייל והסיסמה האלה. חדש כאן? עבור ללשונית הרשמה.";
  }
  if (code === "email_not_confirmed" || msg.includes("email not confirmed")) {
    return "צריך לאשר את המייל. בדוק את תיבת הדואר שלך ולחץ על הקישור.";
  }
  if (code === "user_already_exists" || code === "email_exists" || msg.includes("already registered")) {
    return "המייל הזה כבר רשום. עבור ללשונית כניסה.";
  }
  if (code === "weak_password" || msg.includes("password should be") || msg.includes("weak password")) {
    return "הסיסמה קצרה מדי. צריך לפחות 6 תווים.";
  }
  if (e?.status === 429 || code.includes("rate_limit") || msg.includes("rate limit") || msg.includes("too many")) {
    return "יותר מדי ניסיונות. נסה שוב בעוד כמה דקות.";
  }
  if (code === "signup_disabled" || msg.includes("signups not allowed")) {
    return "ההרשמה סגורה כרגע. פנה למנהל.";
  }
  return "משהו השתבש. נסה שוב.";
};
