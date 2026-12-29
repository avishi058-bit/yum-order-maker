import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Seo from "@/components/Seo";
import { closingDate, getBonContest, type Contest } from "@/lib/gameContest";
import { RULES_PATH } from "@/lib/gameTerms";
import { SEO_PAGES } from "@/seo/pages";

// When the text changes, change TERMS_VERSION in src/lib/gameTerms.ts.
const RULES: [string, string[]][] = [
  ["מי עורך את התחרות", [
    "התחרות נערכת על ידי המבורגר הבקתה - שלזינגר אבישי-אברהם, עוסק מורשה 213877103 (להלן: העסק).",
    "ההשתתפות בחינם ואינה דורשת קנייה. מי שנרשם בשם או מקבל קוד מתנה מאשר את התקנון.",
  ]],
  ["איך זוכים", [
    "זו תחרות של מיומנות במשחק הטרקטור, ולא הגרלה. קובעת התוצאה הגבוהה ביותר שנשמרה אצל העסק לכל משתתף.",
    "התחרות מסתיימת ביום חמישי, 31.12.2026, בשעה 20:00. בתוצאה שווה זוכה מי שהגיע אליה קודם.",
    "מקום ראשון - עסקית. מקום שני - צ'יפס. מקום שלישי - שתייה.",
    "פרס אחד לכל אדם, גם אם נרשם בכמה שמות או מכמה מכשירים.",
  ]],
  ["תוספת במתנה", [
    "מי שמגיע ל-400 במשחק יכול לקבל קוד לתוספת אחת לבחירה, מתוך הרשימה שמוצגת עם הקוד ולפי המלאי.",
    "מתנה אחת ללקוח. הקוד חד פעמי, מיועד להזמנה באתר שיש בה המבורגר, ותקף עד סוף יום 31.12.2026.",
    "מספר הקודים מוגבל ל-20 ביום. אחרי שנגמרו, לא יינתנו קודים נוספים באותו יום.",
  ]],
  ["הפרסים", [
    "הפרסים והמתנות אינם ניתנים להמרה בכסף, להחלפה או להעברה. את הפרס מקבלים בתיאום עם העסק ובשעות הפעילות.",
    "העסק רשאי לבקש מזוכה להזדהות ולשחק סיבוב במקום לפני מסירת הפרס.",
  ]],
  ["פרסום השם", [
    "השם שנרשם והתוצאה מוצגים לכל מי שנכנס לאתר, וגם בפרסום הזוכים.",
    "אין לרשום שם של אדם אחר או שם פוגעני. אפשר לבקש להסיר את השם בפנייה לעסק, ואז התוצאה יוצאת מהתחרות.",
  ]],
  ["רמאות ופסילה", [
    "אסור להשתמש ב-AI, בתוכנה או בכל אמצעי שמשחק במקום המשתתף, ואסור לנצל תקלה.",
    "כדי לבדוק זאת נשמרים נתוני המשחק: זמני הלחיצות ומיקומן, גודל המסך וסוג המכשיר לצורך זיהוי תוכנה.",
    "העסק רשאי לפסול תוצאה, משתתף או קוד אם יש חשש סביר לרמאות או להפרה של התקנון.",
  ]],
  ["שינוי והפסקה", [
    "העסק רשאי לשנות, לקצר, להשהות או להפסיק את התחרות ואת המתנות בכל עת, גם בלי הודעה מראש. העדכון יפורסם בעמוד הזה.",
    "קוד שכבר נמסר כדין לפני ההפסקה יכובד עד סוף התוקף שלו.",
  ]],
  ["אחריות", [
    "המשחק ניתן כמו שהוא. העסק לא אחראי לתקלות, לניתוקים, לתוצאות שלא נשמרו או לבעיות במכשיר או ברשת, בכפוף לכל דין.",
    "מי שעוד לא מלאו לו 18 משתתף באישור הורה.",
    "אם יש סתירה בין פרסום כלשהו לתקנון, התקנון קובע. על התקנון חל הדין הישראלי.",
  ]],
];

// The kitchen contest. When the text changes, change BON_TERMS_VERSION in src/lib/gameTerms.ts. The prize and the closing time
// are the contest's own (its row in the database), so they are written in one place only.
const same = (title: string) => RULES.find(([t]) => t === title)!;
const bonRules = (contest: Contest | null): [string, string[]][] => [
  ["מי עורך את התחרות", [same("מי עורך את התחרות")[1][0], "ההשתתפות בחינם ואינה דורשת קנייה. מי שנרשם בשם מאשר את התקנון."]],
  ["איך זוכים", [
    "זו תחרות של מיומנות במשחק \"סרוויס בבקתה\", ולא הגרלה. כולם משחקים את אותה משמרת, \"משמרת אינסופית\", והיא פתוחה מההתחלה.",
    "קובע מספר הנקודות הגבוה ביותר במשחק אחד, מתוך המשחקים שנשמרו אצל העסק לכל משתתף מפתיחת התחרות. שיאים מלפני כן לא נספרים.",
    contest ? `התחרות מסתיימת ב${closingDate(contest.ends)}. בתוצאה שווה זוכה מי שהגיע אליה קודם.` : "מועד הסיום מופיע במשחק, ליד טבלת התחרות. בתוצאה שווה זוכה מי שהגיע אליה קודם.",
    contest ? `הפרס למקום הראשון: ${contest.prize}.` : "הפרס למקום הראשון מופיע במשחק, ליד טבלת התחרות.",
    "פרס אחד לכל אדם, גם אם נרשם בכמה שמות או מכמה מכשירים.",
  ]],
  ["הפרס", [
    "הפרס אינו ניתן להמרה בכסף, להחלפה או להעברה. מקבלים אותו בתיאום עם העסק ובשעות הפעילות.",
    "העסק בודק את התוצאה ומאשר את הזכייה לפני מסירת הפרס, ורשאי לבקש הזדהות וסיבוב משחק במקום.",
  ]],
  same("פרסום השם"),
  ["רמאות ופסילה", [
    ...same("רמאות ופסילה")[1].slice(0, 2),
    "תוצאה חריגה מחכה לבדיקה של העסק לפני שהיא נכנסת לטבלה.",
    "העסק רשאי לפסול תוצאה או משתתף אם יש חשש סביר לרמאות או להפרה של התקנון.",
  ]],
  ["שינוי והפסקה", ["העסק רשאי לשנות, לקצר, להאריך, להשהות או להפסיק את התחרות בכל עת, גם בלי הודעה מראש. העדכון יפורסם בעמוד הזה."]],
  same("אחריות"),
];

const GameRules = () => {
  const bon = new URLSearchParams(useLocation().search).get("game") === "service";
  const [contest, setContest] = useState<Contest | null>(null);
  useEffect(() => { void getBonContest().then((c) => setContest(c ?? null)); }, []);
  return (
  <div className="min-h-screen bg-background py-12 px-4" dir="rtl">
    <Seo page={SEO_PAGES.gameRules} />
    <div className="max-w-3xl mx-auto">
      <h1 className="text-3xl font-black text-foreground mb-4">{bon ? "תקנון התחרות במשחק סרוויס בבקתה" : "תקנון התחרות במשחק הטרקטור"}</h1>
      <p className="text-muted-foreground text-sm mb-8">עדכון אחרון: {bon ? "30.12.2026" : "25.12.2026"}</p>
      {(bon || contest) && <p className="mb-8"><a href={RULES_PATH[bon ? "field" : "bon"]} className="underline">{bon ? "לתקנון התחרות במשחק הטרקטור" : "לתקנון התחרות במשחק סרוויס בבקתה"}</a></p>}
      <section className="space-y-4 text-foreground/90 leading-relaxed">
        {(bon ? bonRules(contest) : RULES).map(([title, lines], i) => (
          <div key={title}>
            <h2 className="text-xl font-bold text-foreground pt-2">{i + 1}. {title}</h2>
            <ul className="mt-2 list-disc pr-6 space-y-1.5">{lines.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
        ))}
        <p className="pt-2">
          פניות: <a href="tel:+972584633555" className="underline">058-4633555</a> או <a href="mailto:habiktaburger@gmail.com" className="underline">habiktaburger@gmail.com</a>.
          {" "}על השימוש באתר חלים גם <a href="/terms" className="underline">תנאי השימוש</a> ו<a href="/privacy" className="underline">מדיניות הפרטיות</a>.
        </p>
      </section>
    </div>
  </div>
  );
};

export default GameRules;
