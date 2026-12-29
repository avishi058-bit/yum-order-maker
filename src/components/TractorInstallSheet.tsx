// How to put the tractor game on the phone's home screen (src/pages/Games.tsx).
import { useEffect, useState, type ReactNode } from "react";
import { Copy, Download, Ellipsis, EllipsisVertical, ExternalLink, Share, SquarePlus } from "lucide-react";
import { SignInSheet, SheetTitle, SheetSub, SheetButton } from "@/components/auth/SignInSheet";
import { contestEntry } from "@/lib/gameContest";
import { carryInAddress, packCarry, type Os } from "@/lib/tractorInstall";

const LINK = "https://habikta-burger.com/tractor";

/** One step: its number, what to do, and a picture of what to look for. */
const Step = ({ n, title, hint, picture }: { n: number; title: string; hint?: string; picture: ReactNode }) => (
  <li className="flex items-center gap-3 rounded-2xl border border-[#e7e2dc] bg-white px-3 py-2.5">
    <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[#1c1917] text-[0.875rem] font-bold text-white">{n}</span>
    <span className="min-w-0 flex-1">
      <span className="block text-[1rem] font-bold leading-snug">{title}</span>
      {hint && <span className="block text-[0.8125rem] leading-snug text-[#78716c]">{hint}</span>}
    </span>
    <span aria-hidden className="flex h-12 w-[4.5rem] flex-none items-center justify-center gap-1 rounded-xl bg-[#f1ede8] text-[#007aff]">{picture}</span>
  </li>
);
const Steps = ({ children }: { children: ReactNode }) => <ol className="mt-4 space-y-2">{children}</ol>;
const Note = ({ children }: { children: ReactNode }) => <p className="mt-3 text-center text-[0.875rem] leading-snug text-[#57534e]">{children}</p>;

const TractorInstallSheet = ({ os, inApp, canPrompt, onInstall, onClose }: {
  os: Os; inApp: boolean; canPrompt: boolean; onInstall: () => void; onClose: () => void;
}) => {
  const [copied, setCopied] = useState(false);
  const [carries, setCarries] = useState(false);
  const iphone = os === "ios" && !inApp;
  // only while this explanation is open: the player's secret rides in the address, into the home-screen icon
  useEffect(() => {
    const hash = iphone ? packCarry(localStorage) : null;
    if (!hash) return;
    setCarries(true);
    return carryInAddress(hash);
  }, [iphone]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(LINK); setCopied(true); } catch { /* the link is on the screen */ }
  };
  const chrome = /CriOS/.test(navigator.userAgent);

  return (
    <SignInSheet labelledBy="install-title" onClose={onClose}>
      {os === "ios"
        ? <img src="/icons/tractor/icon-180.png" alt="" width={56} height={56} className="mx-auto mb-3 rounded-2xl" />
        : <img src="/icons/tractor/android-192.png" alt="" width={56} height={56} className="mx-auto mb-3" />}
      <SheetTitle id="install-title">{inApp ? "קודם פותחים בדפדפן" : "הטרקטור על מסך הבית"}</SheetTitle>
      {inApp ? (
        <>
          <SheetSub>מתוך האפליקציה הזאת אי אפשר להוסיף למסך הבית.</SheetSub>
          <Steps>
            <Step n={1} title="לוחצים על שלוש הנקודות" hint="בפינה של המסך" picture={<><Ellipsis size={24} /><EllipsisVertical size={24} /></>} />
            <Step n={2} title={'בוחרים "פתיחה בדפדפן"'} hint="ושם לוחצים שוב על הכפתור של הטרקטור" picture={<ExternalLink size={26} />} />
          </Steps>
          <SheetButton onClick={copy}><Copy size={18} className="ml-2 inline" />{copied ? "הקישור הועתק" : "להעתיק את הקישור"}</SheetButton>
          <p role="status" className="mt-2 select-all text-center text-[0.8125rem] text-[#78716c]" dir="ltr">{LINK}</p>
          {contestEntry() && <Note><b>כבר נרשמתם לתחרות כאן?</b> ההרשמה והשיא נשארים כאן ולא עוברים לדפדפן. כדי לשפר את השיא ממשיכים לשחק כאן.</Note>}
        </>
      ) : os === "ios" ? (
        <>
          <Steps>
            <Step n={1} title="לוחצים על כפתור השיתוף" hint={chrome ? "למעלה, ליד הכתובת" : "בתחתית המסך. לא רואים? קודם על שלוש הנקודות"} picture={<Share size={26} />} />
            <Step n={2} title={'בוחרים "הוספה למסך הבית"'} hint="גוללים קצת למטה" picture={<SquarePlus size={26} />} />
            <Step n={3} title={'לוחצים "הוספה"'} hint="בפינה למעלה" picture={<span className="text-[1rem] font-bold">הוספה</span>} />
          </Steps>
          {carries && <Note>{contestEntry() ? "ההרשמה והשיא עוברים" : "השיא עובר"} לאייקון - פותחים אותו פעם אחת מיד אחרי ההוספה.<br /><b>לא לשלוח את הדף הזה לאף אחד, הקישור שלו אישי.</b></Note>}
        </>
      ) : canPrompt ? (
        <>
          <SheetSub>לוחצים, מאשרים, והמשחק מחכה לכם על מסך הבית.</SheetSub>
          <SheetButton onClick={onInstall}><Download size={18} className="ml-2 inline" />להוסיף</SheetButton>
        </>
      ) : (
        <Steps>
          <Step n={1} title="פותחים את תפריט הדפדפן" hint="שלוש נקודות או שלושה פסים" picture={<EllipsisVertical size={26} />} />
          <Step n={2} title={'בוחרים "הוספה למסך הבית"'} hint={'או "התקנת האפליקציה"'} picture={<SquarePlus size={26} />} />
          <Step n={3} title="מאשרים" picture={<span className="text-[1rem] font-bold">התקנה</span>} />
        </Steps>
      )}
    </SignInSheet>
  );
};

export default TractorInstallSheet;
