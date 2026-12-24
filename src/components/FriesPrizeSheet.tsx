// "You beat the record": phone -> SMS code -> free fries, used once at the counter.
import { useEffect, useState } from "react";
import { SignInSheet, SheetTitle, SheetSub, SheetButton, SheetFine, CodeBoxes, ResendLine } from "@/components/auth/SignInSheet";
import { sendPhoneCode } from "@/lib/sms";
import { validateIsraeliPhone } from "@/lib/utils";
import { claimFries, pendingWin, redeemFries, savedPrize, type FriesPrize } from "@/lib/gameRecord";

type Step = "phone" | "code" | "prize" | "confirm" | "used" | "gone";

const Clock = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  return <span dir="ltr" className="tabular-nums">{now.toLocaleTimeString("he-IL")}</span>;
};

const Fries = ({ tone = "#f59e0b" }: { tone?: string }) => (
  <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-3xl text-5xl" style={{ background: tone }} aria-hidden>🍟</div>
);

const FriesPrizeSheet = ({ defaultPhone = "", onClose }: { defaultPhone?: string; onClose: () => void }) => {
  const [win] = useState(pendingWin);
  const [prize, setPrize] = useState<FriesPrize | null>(savedPrize);
  const [step, setStep] = useState<Step>(win ? "phone" : prize ? "prize" : "gone");
  const [phone, setPhone] = useState(defaultPhone);
  const [code, setCode] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [usedAt, setUsedAt] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const send = async () => {
    const check = validateIsraeliPhone(phone);
    if (!check.valid) { setError(check.error ?? "מספר טלפון לא תקין"); return; }
    setLoading(true); setError("");
    const r = await sendPhoneCode(phone);
    setLoading(false);
    if (r.result === "sent") { if (!r.cooldown || !sentAt) setSentAt(Date.now()); setCode(""); setStep("code"); }
    else setError(r.error ?? "אי אפשר לשלוח קוד כרגע. הזכייה שמורה לכם ל-24 שעות, נסו שוב עוד מעט");
  };

  const verify = async (value: string) => {
    if (loading || !win) return;
    setLoading(true); setError("");
    const r = await claimFries(win.run, phone, value);
    setLoading(false);
    if (r.prize) { setPrize(r.prize); setStep("prize"); return; }
    setCode(""); setError(r.error ?? "");
    if (r.gone) setStep("gone");
  };

  const redeem = async () => {
    if (!prize || loading) return;
    setLoading(true); setError("");
    const r = await redeemFries(prize.id);
    setLoading(false);
    if (r.at) { setUsedAt(r.at); setStep("used"); } else { setError(r.error ?? ""); if (r.error !== "אין חיבור, נסו שוב") setStep("gone"); }
  };

  const problem = error && <p role="alert" className="mt-4 text-center text-[15px] font-semibold text-[#b91c1c]">{error}</p>;

  return (
    <SignInSheet labelledBy="fries-title" onClose={onClose}>
      {step === "phone" && win && (
        <>
          <Fries />
          <SheetTitle id="fries-title">שברת את השיא! מגיע לך צ'יפס</SheetTitle>
          <SheetSub>השיא החדש של כל הלקוחות: {win.score}.<br />לאן לשלוח קוד לקבלת הפרס?</SheetSub>
          <label className="mt-6 flex items-center rounded-2xl border border-[#e7e2dc] bg-white px-4 py-3.5 focus-within:border-[#f59e0b]">
            <span className="w-14 text-[14px] text-[#78716c]">נייד</span>
            <input type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()} placeholder="050-000-0000" dir="ltr"
              className="flex-1 bg-transparent text-right text-[18px] tracking-wide outline-none placeholder:text-[#c2bcb5]" />
          </label>
          {problem}
          <SheetButton onClick={send} disabled={loading || phone.replace(/\D/g, "").length < 10}>{loading ? "שולחים..." : "שליחת קוד"}</SheetButton>
          <SheetFine>המספר נשמר כדי לוודא פרס אחד לטלפון בשבוע. צ'יפס רגיל אחד, בתוקף ל-30 יום.</SheetFine>
        </>
      )}

      {step === "code" && (
        <>
          <SheetTitle id="fries-title">הזינו את הקוד</SheetTitle>
          <SheetSub>שלחנו 6 ספרות ל-<b dir="ltr" className="text-[#1c1917]">{phone}</b></SheetSub>
          <CodeBoxes value={code} onChange={setCode} onComplete={verify} disabled={loading} />
          {loading && <p className="mt-4 text-center text-[14px] text-[#78716c]">מאמתים...</p>}
          {problem}
          <button type="button" onClick={() => { setError(""); setStep("phone"); }} className="mx-auto mt-5 block text-[15px] font-semibold text-[#b45309]">שינוי מספר</button>
          <ResendLine sentAt={sentAt} onResend={() => { setSentAt(Date.now()); void send(); }} busy={loading} />
        </>
      )}

      {step === "prize" && prize && (
        <>
          <Fries />
          <SheetTitle id="fries-title">צ'יפס חינם, עלינו</SheetTitle>
          <SheetSub>מגיעים להבקתה, פותחים את המסך הזה ליד הקופה ומראים לצוות.<br />בתוקף עד {new Date(prize.expires).toLocaleDateString("he-IL")}.</SheetSub>
          <SheetButton onClick={() => { setError(""); setStep("confirm"); }}>אני ליד הקופה, לממש</SheetButton>
          <SheetFine>הפרס שמור במכשיר הזה. נכנסים אליו מהמשחקים, בכפתור "הצ'יפס שלי".</SheetFine>
        </>
      )}

      {step === "confirm" && (
        <>
          <Fries />
          <SheetTitle id="fries-title">לממש עכשיו?</SheetTitle>
          <SheetSub>אפשר לממש פעם אחת בלבד. לוחצים רק כשהצוות רואה את המסך.</SheetSub>
          {problem}
          <SheetButton onClick={redeem} disabled={loading}>{loading ? "רגע..." : "כן, לממש"}</SheetButton>
          <button type="button" onClick={() => setStep("prize")} className="mx-auto mt-4 block py-2 text-[15px] font-semibold text-[#b45309]">עוד לא</button>
        </>
      )}

      {step === "used" && usedAt && (
        <>
          <Fries tone="#16a34a" />
          <SheetTitle id="fries-title">מאושר: צ'יפס אחד חינם</SheetTitle>
          <p className="mt-4 rounded-2xl bg-[#16a34a] py-4 text-center text-[34px] font-black text-white"><Clock /></p>
          <SheetSub>מומש ב-{new Date(usedAt).toLocaleString("he-IL", { dateStyle: "short", timeStyle: "medium" })}. בתיאבון!</SheetSub>
        </>
      )}

      {step === "gone" && (
        <>
          <SheetTitle id="fries-title">{error || "אין כרגע פרס במכשיר הזה"}</SheetTitle>
          <SheetButton onClick={onClose}>חזרה למשחק</SheetButton>
        </>
      )}
    </SignInSheet>
  );
};

export default FriesPrizeSheet;
