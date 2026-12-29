// How to put a game (the tractor, "סרוויס בבקתה") on the phone's home screen (src/pages/Games.tsx).
import { useEffect, useState, type ReactNode } from "react";
import { Copy } from "lucide-react";
import { SignInSheet, SheetTitle, SheetSub, SheetButton } from "@/components/auth/SignInSheet";
import { contestEntry } from "@/lib/gameContest";
import { carryInAddress, GAME_APPS, packCarry, type GameId, type Os } from "@/lib/tractorInstall";
import { ConfirmWindow, DownloadBadge, MenuRow, SafariBar, TopBar } from "@/components/TractorInstallPictures";

/** One step: its number, what to do, and a big drawing of what to look for. */
const Step = ({ n, title, hint, picture }: { n: number; title: string; hint?: string; picture: ReactNode }) => (
  <li className="rounded-2xl border border-[#e7e2dc] bg-white px-2.5 py-2 [@media(max-height:700px)]:py-1.5">
    <span className="flex items-center gap-2.5">
      <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-[#1c1917] text-[0.875rem] font-bold text-white">{n}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[1rem] font-bold leading-snug">{title}</span>
        {hint && <span className="block text-[0.8125rem] leading-snug text-[#57534e]">{hint}</span>}
      </span>
    </span>
    {picture}
  </li>
);
const Steps = ({ children }: { children: ReactNode }) => <ol className="mt-3 space-y-2">{children}</ol>;
const Note = ({ children }: { children: ReactNode }) => <p className="mt-3 text-center text-[0.875rem] leading-snug text-[#57534e]">{children}</p>;

const TractorInstallSheet = ({ game, os, inApp, canPrompt, onInstall, onClose }: {
  game: GameId; os: Os; inApp: boolean; canPrompt: boolean; onInstall: () => void; onClose: () => void;
}) => {
  const [copied, setCopied] = useState(false);
  const [carries, setCarries] = useState(false);
  const iphone = os === "ios" && !inApp;
  const app = GAME_APPS[game];
  const link = `https://habikta-burger.com${app.path}`;
  const contest = game === "field" && !!contestEntry();
  // only while this explanation is open: the player's secret (or the stars) rides in the address, into the home-screen icon
  useEffect(() => {
    const hash = iphone ? packCarry(localStorage, Date.now(), game) : null;
    if (!hash) return;
    setCarries(true);
    return carryInAddress(hash);
  }, [iphone, game]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); } catch { /* the link is on the screen */ }
  };
  const chrome = /CriOS/.test(navigator.userAgent);
  const icon = `${app.icons}/${os === "ios" ? "icon-180.png" : "android-192.png"}`;

  return (
    <SignInSheet labelledBy="install-title" onClose={onClose}>
      {/* the icon beside the title, so that all the steps fit on one screen; the left side is the X's */}
      <div className="flex items-center justify-center gap-4 px-6 [&_h2]:text-[1.3rem]">
        <span className="relative flex-none">
          <img src={icon} alt="" width={48} height={48} className={os === "ios" ? "rounded-xl" : ""} />
          <DownloadBadge className="absolute -bottom-2 -left-3 ring-2 ring-[#faf8f5]" />
        </span>
        <SheetTitle id="install-title">{inApp ? "קודם פותחים בדפדפן" : `${app.title} על מסך הבית`}</SheetTitle>
      </div>
      {inApp ? (
        <>
          <SheetSub>מתוך האפליקציה הזאת אי אפשר להוסיף למסך הבית.</SheetSub>
          <Steps>
            <Step n={1} title="לוחצים על שלוש הנקודות" hint="בפינה של המסך" picture={<TopBar mark="app" />} />
            <Step n={2} title={'בוחרים "פתיחה בדפדפן"'} hint={`ושם לוחצים שוב על הכפתור ${app.button}`} picture={<MenuRow icon="open" label="פתיחה בדפדפן" />} />
          </Steps>
          <SheetButton onClick={copy}><Copy size={18} className="ml-2 inline" />{copied ? "הקישור הועתק" : "להעתיק את הקישור"}</SheetButton>
          <p role="status" className="mt-2 select-all text-center text-[0.8125rem] text-[#78716c]" dir="ltr">{link}</p>
          {contest && <Note><b>כבר נרשמתם לתחרות כאן?</b> ההרשמה והשיא נשארים כאן ולא עוברים לדפדפן. כדי לשפר את השיא ממשיכים לשחק כאן.</Note>}
        </>
      ) : os === "ios" ? (
        <>
          <Steps>
            {chrome
              ? <Step n={1} title="לוחצים על שיתוף" hint="למעלה, ליד הכתובת" picture={<TopBar mark="share" />} />
              : <>
                <Step n={1} title="לוחצים על שלושת הפסים" hint="למטה, ליד הכתובת. אצל חלק זה שלוש נקודות" picture={<SafariBar />} />
                <Step n={2} title="לוחצים על שיתוף" hint="רואים את הסימן הזה כבר למטה? לוחצים עליו ישר" picture={<MenuRow icon="share" label="שיתוף" />} />
              </>}
            <Step n={chrome ? 2 : 3} title={'בוחרים "הוספה למסך הבית"'} hint="גוללים קצת למטה" picture={<MenuRow icon="add" label="הוספה למסך הבית" />} />
            <Step n={chrome ? 3 : 4} title={'לוחצים "הוספה"'} hint="למעלה, ומסיימים" picture={<ConfirmWindow icon={icon} label="הוספה" />} />
          </Steps>
          {carries && <Note>{game === "bon" ? "הכוכבים והשיא עוברים" : contest ? "ההרשמה והשיא עוברים" : "השיא עובר"} לאייקון - פותחים אותו פעם אחת מיד אחרי ההוספה.{game === "field" && <><br /><b>לא לשלוח את הדף הזה לאף אחד, הקישור שלו אישי.</b></>}</Note>}
        </>
      ) : canPrompt ? (
        <>
          <SheetSub>לוחצים, מאשרים, והמשחק מחכה לכם על מסך הבית.</SheetSub>
          <button type="button" onClick={onInstall} className="mt-6 flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-br from-[#ffd23c] to-[#ff8a1f] py-3 text-[1.0625rem] font-bold text-[#1a0d02] transition active:scale-[0.98]">
            להוסיף<DownloadBadge />
          </button>
        </>
      ) : (
        <Steps>
          <Step n={1} title="פותחים את תפריט הדפדפן" hint="שלוש נקודות או שלושה פסים" picture={<TopBar mark="menu" />} />
          <Step n={2} title={'בוחרים "הוספה למסך הבית"'} hint={'או "התקנת האפליקציה"'} picture={<MenuRow icon="add" label="הוספה למסך הבית" />} />
          <Step n={3} title="מאשרים" picture={<ConfirmWindow icon={icon} label="התקנה" />} />
        </Steps>
      )}
      {/* the browser's own bar lies over the bottom of the page: the last line scrolls above it */}
      <div aria-hidden className="h-[calc(env(safe-area-inset-bottom)+3.5rem)]" />
    </SignInSheet>
  );
};

export default TractorInstallSheet;
