import Seo from "@/components/Seo";
import { SEO_PAGES } from "@/seo/pages";

const CookiePolicy = () => (
  <div className="min-h-screen bg-background py-12 px-4" dir="rtl">
    <Seo page={SEO_PAGES.cookiePolicy} />
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-foreground mb-4">מדיניות עוגיות (Cookies) - המבורגר הבקתה</h1>
      <p className="text-muted-foreground text-sm mb-8">עדכון אחרון: אפריל 2026</p>

      <section className="space-y-5 text-foreground/90 leading-relaxed">
        <p>
          אתר "המבורגר הבקתה" (להלן: "האתר") עושה שימוש בעוגיות (Cookies) ובטכנולוגיות דומות
          לצורך תפעולו התקין, שיפור חוויית המשתמש, ניתוח נתונים ושירותים נוספים.
        </p>
        <p>השימוש באתר מהווה הסכמה למדיניות זו, בכפוף לאפשרויות הבחירה של המשתמש.</p>

        <h2 className="text-xl font-bold text-foreground pt-2">1. מהן עוגיות (Cookies)</h2>
        <p>
          עוגיות הן קבצי טקסט קטנים הנשמרים במכשיר של המשתמש (מחשב, טלפון נייד או טאבלט) בעת גלישה באתר.
          הן מאפשרות לאתר לזהות את המשתמש, לזכור העדפות ולשפר את חוויית השימוש.
        </p>

        <h2 className="text-xl font-bold text-foreground pt-2">2. סוגי העוגיות באתר</h2>

        <h3 className="text-lg font-bold text-foreground">עוגיות חיוניות</h3>
        <p>עוגיות אלו נדרשות לפעילות התקינה של האתר ואינן ניתנות לביטול. הן כוללות, בין היתר:</p>
        <ul className="list-disc pr-6 space-y-1">
          <li>שמירת פרטי הזמנה במהלך התהליך</li>
          <li>זיהוי משתמש במהלך שימוש באתר</li>
          <li>אבטחת מידע בסיסית</li>
        </ul>

        <h3 className="text-lg font-bold text-foreground">עוגיות תפעוליות</h3>
        <p>עוגיות אלו מאפשרות לאתר לזכור העדפות משתמש כגון:</p>
        <ul className="list-disc pr-6 space-y-1">
          <li>שפה</li>
          <li>העדפות תצוגה</li>
          <li>שמירת עגלה</li>
        </ul>

        <h3 className="text-lg font-bold text-foreground">עוגיות אנליטיקה ושיפור ביצועים</h3>
        <p>עוגיות אלו משמשות לניתוח השימוש באתר, כגון:</p>
        <ul className="list-disc pr-6 space-y-1">
          <li>מספר מבקרים</li>
          <li>דפים נצפים</li>
          <li>זמן שימוש באתר</li>
        </ul>
        <p>המידע נאסף באופן כללי ואינו מזהה את המשתמש באופן אישי.</p>

        <h3 className="text-lg font-bold text-foreground">עוגיות פרסום (Google Ads)</h3>
        <p>
          אם אישרת עוגיות בבאנר, האתר טוען את התג של Google Ads, שמודד אם הגעת לאתר ממודעה שלנו
          ואם יצרת איתנו קשר. בלי אישורך התג לא נטען. אפשר לשנות את הבחירה בכל עת במחיקת נתוני האתר בדפדפן.
        </p>

        <h3 className="text-lg font-bold text-foreground">עוגיות צד שלישי</h3>
        <p>
          ייתכן והאתר ישתמש בשירותים של צדדים שלישיים (כגון מערכות סליקה או שירותי ניתוח נתונים),
          אשר עשויים להציב עוגיות משלהם.
        </p>

        <h2 className="text-xl font-bold text-foreground pt-2">3. מטרות השימוש בעוגיות</h2>
        <p>העוגיות משמשות לצורך:</p>
        <ul className="list-disc pr-6 space-y-1">
          <li>תפעול תקין של האתר</li>
          <li>שיפור חוויית המשתמש</li>
          <li>שמירת נתונים במהלך הזמנה</li>
          <li>אבטחת האתר</li>
          <li>ניתוח ושיפור ביצועים</li>
        </ul>

        <h2 className="text-xl font-bold text-foreground pt-2">4. הסכמה לשימוש בעוגיות</h2>
        <p>
          בעת כניסה לאתר, המשתמש יתבקש לאשר שימוש בעוגיות, למעט עוגיות חיוניות הנדרשות לפעילות האתר.
          המשך שימוש באתר מהווה הסכמה לשימוש בעוגיות בהתאם למדיניות זו.
        </p>

        <h2 className="text-xl font-bold text-foreground pt-2">5. ניהול והגבלת עוגיות</h2>
        <p>המשתמש יכול לשלוט בהגדרות העוגיות דרך הגדרות הדפדפן שלו, לרבות:</p>
        <ul className="list-disc pr-6 space-y-1">
          <li>מחיקת עוגיות</li>
          <li>חסימת עוגיות</li>
          <li>קבלת התראה בעת יצירת עוגיה</li>
        </ul>
        <p>ייתכן שחסימת עוגיות תפגע בחלק מהפונקציות באתר.</p>

        <h2 className="text-xl font-bold text-foreground pt-2">6. אבטחת מידע</h2>
        <p>
          העסק נוקט באמצעים סבירים לשמירה על המידע הנאסף באמצעות העוגיות,
          אך אינו מתחייב להגנה מוחלטת מפני גישה בלתי מורשית.
        </p>

        <h2 className="text-xl font-bold text-foreground pt-2">7. עדכון מדיניות</h2>
        <p>העסק רשאי לעדכן מדיניות זו מעת לעת. הגרסה המחייבת היא זו המפורסמת באתר במועד השימוש.</p>

        <h2 className="text-xl font-bold text-foreground pt-2">8. יצירת קשר</h2>
        <p>
          📧 <a href="mailto:habiktaburger@gmail.com" className="text-primary hover:underline">habiktaburger@gmail.com</a>
          <br />
          📞 <a href="tel:058-4633555" className="text-primary hover:underline">058-4633555</a>
        </p>
      </section>

      <div className="mt-10">
        <a href="/" className="text-primary hover:underline font-bold">← חזרה לדף הראשי</a>
      </div>
    </div>
  </div>
);

export default CookiePolicy;
