# המבורגר הבקתה - start here (any Claude account, any session)

1. Read `docs/HANDOFF-all.md` (state of everything, owner's rules) and `docs/HANDOFF-group-order.md`.
2. Read `AGENTS.md` (architecture rules).
3. The owner (Avishai) wants answers in Hebrew ONLY, short and practical, short hyphens (-) only.
4. Nothing goes live (push to `main`, SQL in production, SMS) without his explicit OK. Show the exact wording first. Work on a branch; every branch gets a preview at `<branch>.habikta-burger.pages.dev`.
5. The repo is public: no customer data, no keys.

## בחירת מודל

הכללים האלה מיועדים לשיחה הראשית. סוכן שקיבל משימה מבצע אותה בעצמו, בלי לסווג ובלי להעביר הלאה.

לפני כל משימה, סווג אותה וכתוב לי בשורה אחת לאיזה מודל היא הולכת ולמה. לדוגמה: `יומיומית → sonnet-worker: קומפוננטה חדשה לפי תבנית קיימת`.

| סוג | מתי | לאן |
|---|---|---|
| פשוטה | שינוי טקסט, תיקון קטן בקובץ אחד, שינוי שם, חיפוש בקוד, הרצת בדיקות | `haiku-worker` |
| יומיומית | פיצ'ר רגיל, באג מוכר, קומפוננטה, כתיבת בדיקות | `sonnet-worker` |
| מורכבת | הרבה קבצים, ארכיטקטורה, באג שכבר ניסינו לתקן ולא הצליח | `opus-worker` |
| הכי קשה | רק אחרי שגם `opus-worker` לא הצליח | המודל הכי חזק (`fable`), רק באישור שלי |

- משימה פשוטה או יומיומית עוברת לסוכן המתאים. אל תעשה אותה בעצמך על מודל חזק יותר.
- כשמשימה לא מוגדרת מספיק, אל תעלה למודל חזק יותר. קודם תשאל אותי מה חסר. אפיון מדויק הוא מה שמאפשר לעבוד על מודל זול.
- בהעברה לסוכן, כתוב לו את המטרה, הקבצים הרלוונטיים, מה לא לשנות ואיך בודקים שהצליח. הוא לא רואה את השיחה שלנו.
- אל תעביר פרמטר `model` בהפעלת סוכן, כי הוא גובר על המודל שמוגדר בקובץ שלו.
- אם סוכן נכשל פעמיים באותה משימה, תעלה דרגה אחת ותגיד לי. העבר לסוכן הבא מה נוסה ולמה נכשל. עצירה בגלל אפיון חסר היא לא כישלון.
- את המודל הכי חזק מציעים רק כשגם `opus-worker` לא הצליח. תשאל אותי לפני שעוברים אליו.
