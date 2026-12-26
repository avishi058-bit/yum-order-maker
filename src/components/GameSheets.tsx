// The two sheets over the tractor game: the friends' table, and the gift for reaching 400.
import { useState, type ReactNode } from "react";
import { GameTermsCheck } from "@/components/GameTermsCheck";
import { acceptTerms, termsAccepted } from "@/lib/gameTerms";
import { SignInSheet, SheetTitle, SheetSub, SheetButton, SheetFine } from "@/components/auth/SignInSheet";
import { useAvailability } from "@/hooks/useAvailability";
import { giftDeadline, giftToppings, groupInvite, showCode, type Gift, type Group } from "@/lib/gameFriends";

/** What he must know, in a size that is read. */
const Note = ({ children }: { children: ReactNode }) => <p className="mt-4 text-center text-[14.5px] leading-snug text-[#57534e]">{children}</p>;

const NameField = ({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter: () => void }) => (
  <label className="mt-6 flex items-center rounded-2xl border border-[#e7e2dc] bg-white px-4 py-3.5 focus-within:border-[#f59e0b]">
    <span className="w-14 text-[14px] text-[#78716c]">שם</span>
    <input type="text" autoComplete="name" maxLength={20} value={value} onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => e.key === "Enter" && onEnter()} placeholder="שם ושם משפחה"
      className="min-w-0 flex-1 bg-transparent text-[18px] outline-none placeholder:text-[#c2bcb5]" />
  </label>
);

/** group: null before there is a table; "in: false" when he came through a friend's link and has not joined yet. */
export const FriendsSheet = ({ group, needName, onStart, onClose }: {
  group: Group | null; needName: boolean; onStart: (name: string) => Promise<string | null>; onClose: () => void;
}) => {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState(false);
  const ready = !needName || (terms && name.trim().length >= 2);
  const start = async () => {
    if (busy || !ready) return;
    setBusy(true); setError("");
    const problem = await onStart(name);
    setBusy(false);
    if (problem) setError(problem); else if (needName) acceptTerms();
  };

  if (group?.in) return (
    <SignInSheet labelledBy="friends-title" onClose={onClose}>
      <SheetTitle id="friends-title">להתחרות עם חברים</SheetTitle>
      <ol className="mt-4 max-h-[38vh] overflow-y-auto rounded-2xl bg-white border border-[#e7e2dc] divide-y divide-[#f1ede8]">
        {group.players.map((p, i) => (
          <li key={i} className={`flex items-center gap-3 px-4 py-2.5 text-[17px] ${p.me ? "bg-[#fff3dc] font-bold" : ""}`}>
            <span className="w-6 font-black text-[#b45309]">{i + 1}</span>
            <span className="min-w-0 flex-1 truncate">{p.name}</span>
            <span className="font-black tabular-nums">{p.score}</span>
          </li>
        ))}
      </ol>
      <a href={`https://wa.me/?text=${encodeURIComponent(groupInvite(group.code))}`} target="_blank" rel="noopener"
        className="mt-5 block w-full rounded-full bg-[#25d366] py-4 text-center text-[17px] font-bold text-[#06260f] active:scale-[0.98] transition">לשלוח קישור לחברים</a>
      <Note>מי שנכנס דרך הקישור מצטרף לטבלה שלכם.<br />כל שיא נספר גם בתחרות הכללית על הפרסים.</Note>
    </SignInSheet>
  );

  return (
    <SignInSheet labelledBy="friends-title" onClose={onClose}>
      <SheetTitle id="friends-title">{group ? `מתחרים מול ${group.owner}` : "להתחרות עם חברים"}</SheetTitle>
      <SheetSub>
        {group ? "רושמים שם, משחקים ורואים מי מוביל בטבלה שלכם." : "פותחים טבלה, שולחים קישור לחברים ורואים מי מוביל."}
        <br />כל שיא נספר גם בתחרות הכללית על הפרסים.
      </SheetSub>
      {needName && <NameField value={name} onChange={setName} onEnter={start} />}
      {needName && <GameTermsCheck checked={terms} onChange={setTerms} />}
      {error && <p role="alert" className="mt-4 text-center text-[15px] font-semibold text-[#b91c1c]">{error}</p>}
      <SheetButton onClick={start} disabled={busy || !ready}>{busy ? "רגע..." : group ? "להצטרף" : "לפתוח טבלה"}</SheetButton>
      {needName && <SheetFine>השם והשיא יוצגו לכולם, גם בטבלה הכללית.</SheetFine>}
    </SignInSheet>
  );
};

export const GiftSheet = ({ gift, onEnter, onOrder, onClose }: {
  gift: Gift | "full" | null; onEnter: (name: string) => Promise<string | null>; onOrder: () => void; onClose: () => void;
}) => {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [terms, setTerms] = useState(false);
  const enter = async () => {
    if (busy || !terms || name.trim().length < 2) return;
    setBusy(true); setError("");
    const problem = await onEnter(name);
    setBusy(false);
    if (problem) setError(problem); else { acceptTerms(); setAgreed(true); }
  };
  const { isAvailable } = useAvailability();             // only what can be chosen at the checkout too
  const [agreed, setAgreed] = useState(termsAccepted);   // joined before there were rules: accepted here, once
  if (gift === "full") return (
    <SignInSheet labelledBy="gift-title" onClose={onClose}>
      <SheetTitle id="gift-title">הגעת ל-400! 👏</SheetTitle>
      <SheetSub>המתנות להיום נגמרו. מי שמגיע ל-400 מחר יכול לקבל קוד לתוספת במתנה.</SheetSub>
      <SheetButton onClick={onClose}>הבנתי</SheetButton>
    </SignInSheet>
  );
  if (gift && !agreed) return (
    <SignInSheet labelledBy="gift-title" onClose={onClose}>
      <SheetTitle id="gift-title">זכית בתוספת במתנה! 🎁</SheetTitle>
      <SheetSub>הגעת ל-400! מאשרים את התקנון ורואים את הקוד לתוספת לבחירה על ההמבורגר.</SheetSub>
      <GameTermsCheck checked={terms} onChange={setTerms} />
      <SheetButton onClick={() => { acceptTerms(); setAgreed(true); }} disabled={!terms}>להציג את הקוד</SheetButton>
    </SignInSheet>
  );
  return (
    <SignInSheet labelledBy="gift-title" onClose={onClose}>
      <SheetTitle id="gift-title">זכית בתוספת במתנה! 🎁</SheetTitle>
      {gift ? <div className="max-h-[calc(100dvh-90px)] overflow-y-auto">
        <SheetSub>הגעת ל-400! יש לך תוספת לבחירה על ההמבורגר בהזמנה הבאה.</SheetSub>
        <p className="mt-4 rounded-2xl border-2 border-dashed border-[#f59e0b] bg-white py-3 text-center">
          <span className="block text-[13px] text-[#78716c]">הקוד שלך</span>
          <span dir="ltr" className="text-[32px] font-black tracking-[0.08em] tabular-nums select-all">{showCode(gift.code)}</span>
        </p>
        <p className="mt-3 rounded-2xl bg-[#1c1917] px-3 py-3 text-center text-[19px] font-black leading-snug text-[#fde68a]">{giftDeadline(gift.until)}</p>
        <p className="mt-3 text-center text-[16px] font-bold leading-snug [text-wrap:balance]">מזמינים המבורגר באתר, ובסוף, במסך התשלום, מכניסים את הקוד ובוחרים תוספת.</p>
        <p className="mt-1 text-center text-[14.5px] text-[#57534e]">כדאי לצלם את המסך, כדי שהקוד יישמר.</p>
        <SheetButton onClick={onOrder}>להזמנה 🍔</SheetButton>
        <p className="mt-5 text-center text-[14px] font-bold">התוספות לבחירה</p>
        <ul className="mt-2 flex flex-wrap justify-center gap-1.5">
          {giftToppings().filter((t) => isAvailable(t.id)).map((t) => <li key={t.id} className="rounded-full bg-[#fff3dc] px-3 py-1 text-[14px]">{t.name}</li>)}
        </ul>
        <Note>מתנה אחת ללקוח, הקוד חד פעמי.</Note>
      </div> : <>
        <SheetSub>הגעת ל-400! רושמים שם ומקבלים קוד לתוספת לבחירה על ההמבורגר.</SheetSub>
        <NameField value={name} onChange={setName} onEnter={enter} />
        <GameTermsCheck checked={terms} onChange={setTerms} />
        {error && <p role="alert" className="mt-4 text-center text-[15px] font-semibold text-[#b91c1c]">{error}</p>}
        <SheetButton onClick={enter} disabled={busy || !terms || name.trim().length < 2}>{busy ? "רגע..." : "לקבל את הקוד"}</SheetButton>
        <SheetFine>השם והשיא נכנסים גם לתחרות ומוצגים לכולם.</SheetFine>
      </>}
    </SignInSheet>
  );
};
