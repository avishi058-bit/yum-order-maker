# קופה הבקתה - Sunmi T2 Mini

אפליקציית אנדרואיד שמציגה את דף הקופה של האתר (`/pos`) על מסך מלא, ונותנת לו גישה למגירה ולמדפסת המובנית של ה-Sunmi.

- `window.SunmiPOS.openDrawer()` - פותח את המגירה (שירות המדפסת של Sunmi, ואם צריך פקודת ESC p).
- `window.SunmiPOS.printImage(base64Png)` - מדפיס קבלה (תמונה ברוחב 576) וחותך.
- הקוד בצד האתר: `src/lib/posDevice.ts`, הדף: `src/pages/Pos.tsx`.

בנייה: GitHub Actions (`.github/workflows/android-pos.yml`) בונה APK בכל שינוי בתיקייה הזאת ומעלה אותו ל-release:
- מ-main: `pos-latest` (פותח את habikta-burger.com/pos)
- מענף: `pos-<branch>` (פותח את התצוגה המקדימה של הענף)

שינוי כתובת הדף במכשיר: 5 נגיעות מהירות בפינה השמאלית העליונה.
