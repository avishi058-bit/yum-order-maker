import { useState } from "react";
import { adsChoice, setAdsChoice } from "@/lib/adsConsent";
import Seo from "@/components/Seo";
import { SEO_PAGES } from "@/seo/pages";

const AdsChoice = () => {
  const [choice, setChoice] = useState(adsChoice);
  const pick = (ok: boolean) => { setAdsChoice(ok); setChoice(ok ? "accepted" : "declined"); };
  const button = "min-h-11 px-5 rounded-full border-2 border-foreground font-bold text-foreground";
  return (
    <div className="space-y-3">
      <p role="status" className="font-bold">עוגיות הפרסום של Google {choice === "accepted" ? "מופעלות" : "כבויות"} כרגע.</p>
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => pick(true)}>אישור</button>
        <button type="button" className={button} onClick={() => pick(false)}>דחייה</button>
      </div>
    </div>
  );
};

const CookiePolicy = () => (
  <div className="min-h-screen bg-background py-12 px-4" dir="rtl">
    <Seo page={SEO_PAGES.cookiePolicy} />
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-foreground mb-4">מדיניות עוגיות (Cookies) - המבורגר הבקתה</h1>
      <p className="text-muted-foreground text-sm mb-8">עדכון אחרון: דצמבר 2026</p>

      <section className="space-y-5 text-foreground/90 leading-relaxed">
    <p>עוגיות (Cookies) הן קבצים קטנים שנשמרים במכשיר בזמן גלישה. האתר משתמש גם באחסון מקומי של הדפדפן, שפועל באופן דומה.</p>
    <h2 className="text-xl font-bold text-foreground pt-2">1. עוגיות ואחסון הכרחיים</h2>
    <p>פועלים תמיד, כי בלעדיהם האתר לא עובד כראוי:</p>
    <ul className="list-disc pr-6 space-y-1">
      <li>שמירת הסל והזמנה בתהליך</li>
      <li>זיהוי שלכם אחרי אימות הטלפון, עד להתנתקות</li>
      <li>אבטחה ומניעת שימוש לרעה</li>
      <li>העדפות, למשל הגדרות נגישות ובחירת העוגיות</li>
      <li>תוצאות ומתנות במשחקים</li>
    </ul>
    <h2 className="text-xl font-bold text-foreground pt-2">2. עוגיות פרסום של Google</h2>
    <p>עוזרות לנו לדעת אם מי שלחץ על פרסומת שלנו פנה אלינו. הן נטענות רק אחרי לחיצה על "אישור". אם דחיתם או לא בחרתם, הן לא נטענות.</p>
    <h2 className="text-xl font-bold text-foreground pt-2">3. שירותים חיצוניים</h2>
    <p>בדף התשלום, במפת המשלוח ובבדיקת האבטחה פועלים שירותים של חברות אחרות, שעשויים לשמור עוגיות משלהם לפי המדיניות שלהן.</p>
    <h2 className="text-xl font-bold text-foreground pt-2">4. שינוי הבחירה</h2>
    <p>אפשר לשנות את הבחירה כאן בכל רגע:</p>
    <AdsChoice />
    <p>אפשר גם למחוק או לחסום עוגיות בהגדרות הדפדפן. חסימת עוגיות הכרחיות עלולה לפגוע בפעולת האתר.</p>
    <h2 className="text-xl font-bold text-foreground pt-2">5. יצירת קשר</h2>
    <p><a href="mailto:habiktaburger@gmail.com" className="text-primary hover:underline">habiktaburger@gmail.com</a> | <a href="tel:058-4633555" className="text-primary hover:underline">058-4633555</a></p>
      </section>

      <div className="mt-10">
        <a href="/" className="text-primary hover:underline font-bold">← חזרה לדף הראשי</a>
      </div>
    </div>
  </div>
);

export default CookiePolicy;
