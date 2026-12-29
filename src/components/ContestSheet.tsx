// Joining a contest (the tractor's or the kitchen's): a name, and the rules.
import { useState } from "react";
import { GameTermsCheck } from "@/components/GameTermsCheck";
import { acceptBonTerms, acceptTerms } from "@/lib/gameTerms";
import type { ContestGame } from "@/lib/gameContest";
import { SignInSheet, SheetTitle, SheetSub, SheetButton, SheetFine } from "@/components/auth/SignInSheet";

const ContestSheet = ({ game = "field", prize, prize2, prize3, until, onEnter, onClose }: {
  game?: ContestGame; prize: string; prize2?: string | null; prize3?: string | null; until: string; onEnter: (name: string) => Promise<string | null>; onClose: () => void;
}) => {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [terms, setTerms] = useState(false);

  const join = async () => {
    if (loading || !terms || name.trim().length < 2) return;
    setLoading(true); setError("");
    const problem = await onEnter(name);
    setLoading(false);
    if (problem) setError(problem); else { (game === "bon" ? acceptBonTerms : acceptTerms)(); onClose(); }
  };

  return (
    <SignInSheet labelledBy="contest-title" onClose={onClose}>
      <SheetTitle id="contest-title">נכנסים לתחרות</SheetTitle>
      <SheetSub>מי שיחזיק בשיאים עד {until} זוכה: מקום ראשון ב{prize}{prize2 ? `, שני ב${prize2}` : ""}{prize3 ? `, שלישי ב${prize3}` : ""}.<br />איזה שם לרשום בטבלה?</SheetSub>
      <label className="mt-6 flex items-center rounded-2xl border border-[#e7e2dc] bg-white px-4 py-3.5 focus-within:border-[#f59e0b]">
        <span className="w-14 text-[14px] text-[#78716c]">שם</span>
        <input type="text" autoComplete="name" maxLength={20} value={name} onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && join()} placeholder="שם ושם משפחה"
          className="min-w-0 flex-1 bg-transparent text-[18px] outline-none placeholder:text-[#c2bcb5]" />
      </label>
      <GameTermsCheck game={game} checked={terms} onChange={setTerms} />
      {error && <p role="alert" className="mt-4 text-center text-[15px] font-semibold text-[#b91c1c]">{error}</p>}
      <SheetButton onClick={join} disabled={loading || !terms || name.trim().length < 2}>{loading ? "רגע..." : "להיכנס לתחרות"}</SheetButton>
      <SheetFine>אסור להשתמש ב-AI או לרמות. פרס אחד לכל אדם, גם אם נרשם בכמה שמות. השם והשיא יוצגו לכולם, גם בטבלת הזוכים. משחקים מאותו טלפון ומאותו דפדפן, שם גם רואים אם זכיתם.</SheetFine>
    </SignInSheet>
  );
};

export default ContestSheet;
