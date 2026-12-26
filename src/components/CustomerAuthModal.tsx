// Header sign-in: phone -> SMS code -> (name, only when we don't know it) -> welcome.
// Once signed in the customer stays signed in on this device until logout.
import { useEffect, useState } from "react";
import { useCustomerAuth } from "@/contexts/CustomerAuthContext";
import { toast } from "@/hooks/use-toast";
import { validateIsraeliPhone } from "@/lib/utils";
import { sendPhoneCode, verifyPhoneCode } from "@/lib/sms";
import { SignInSheet, SheetTitle, SheetSub, SheetButton, SheetFine, ResendLine } from "@/components/auth/SignInSheet";
import { CodeFloor, dropKeyboard, holdKeyboard, seenOk } from "@/components/auth/CodeFloor";
import { readySound } from "@/lib/codeSound";

interface CustomerAuthModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

type Step = "phone" | "code" | "name" | "done";

const CustomerAuthModal = ({ open, onClose, onSuccess }: CustomerAuthModalProps) => {
  const { register, signInVerified } = useCustomerAuth();
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [codeResult, setCodeResult] = useState<"ok" | "wrong" | null>(null);
  const [codeError, setCodeError] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const [verified, setVerified] = useState(false);
  const [returning, setReturning] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) { setStep("phone"); setPhone(""); setName(""); setCode(""); setCodeResult(null); setCodeError(""); setVerified(false); setReturning(false); setLoading(false); }
  }, [open]);

  if (!open) return null;

  const close = () => { onClose(); };
  const done = (finalName: string) => {
    if (verified) signInVerified(phone, finalName);
    else void register(phone, finalName, true, false);
    setName(finalName);
    setStep("done");
  };

  const send = async () => {
    readySound();
    const check = validateIsraeliPhone(phone);
    if (!check.valid) { toast({ title: check.error, variant: "destructive" }); return; }
    holdKeyboard();
    setLoading(true);
    try {
      const r = await sendPhoneCode(phone);
      if (r.result !== "sent") dropKeyboard();
      if (r.result === "error") toast({ title: r.error, variant: "destructive" });
      else if (r.result === "sent") { if (!r.cooldown || !sentAt) setSentAt(Date.now()); setCode(""); setCodeResult(null); setCodeError(""); setStep("code"); }
      else setStep("name"); // SMS unavailable right now: sign in on this device without the check
    } finally { setLoading(false); }
  };

  const verify = async (value: string) => {
    if (loading) return;
    setLoading(true);
    try {
      const r = await verifyPhoneCode(phone, value);
      if (!r.ok) { setCodeError(r.error || "קוד שגוי"); setCodeResult("wrong"); return; }
      setCodeResult("ok");
      await seenOk();
      setVerified(true);
      const known = (r.name ?? "").trim();
      if (known) { signInVerified(phone, known); setName(known); setReturning(true); setStep("done"); }
      else setStep("name");
    } finally { setLoading(false); }
  };

  return (
    <SignInSheet dark labelledBy="signin-title" onClose={step === "done" ? undefined : close}>
      {step === "phone" && (
        <>
          <div className="w-14 h-14 rounded-2xl bg-[#f59e0b] mx-auto mb-4 flex items-center justify-center text-3xl" aria-hidden>🍔</div>
          <SheetTitle id="signin-title">מה המספר שלך?</SheetTitle>
          <SheetSub>נשלח קוד קצר ב-SMS, פעם אחת בלבד.<br />מאז נזכור אותך בכל הזמנה.</SheetSub>
          <label className="signin-field flex items-center mt-6 bg-white border border-[#e7e2dc] rounded-2xl px-4 py-3.5 transition-colors focus-within:border-[#f59e0b] focus-within:shadow-[0_0_0_4px_rgba(245,158,11,0.15)]">
            <span className="text-[0.875rem] text-[#a8a29e] w-14">נייד</span>
            <input type="tel" inputMode="tel" autoComplete="tel" autoFocus value={phone}
              onChange={(e) => setPhone(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder="050-000-0000" dir="ltr"
              className="flex-1 bg-transparent text-[1.125rem] text-right tracking-wide outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:shadow-none placeholder:text-[#c2bcb5]" />
          </label>
          <SheetButton onClick={send} disabled={loading || phone.replace(/\D/g, "").length < 10}>
            {loading ? "שולחים..." : "שליחת קוד"}
          </SheetButton>
          <SheetFine>
            בהמשך את/ה מאשר/ת את <a href="/terms" target="_blank" rel="noopener noreferrer" className="underline text-[#78716c]">תנאי השימוש</a> ו<a href="/privacy" target="_blank" rel="noopener noreferrer" className="underline text-[#78716c]">מדיניות הפרטיות</a>
          </SheetFine>
        </>
      )}

      {step === "code" && (
        <>
          <SheetTitle id="signin-title">הזן את הקוד</SheetTitle>
          <SheetSub>שלחנו 6 ספרות ל-<b dir="ltr" className="text-[#1c1917]">{phone}</b></SheetSub>
          <CodeFloor value={code} onChange={(v) => { setCode(v); setCodeError(""); }} onComplete={verify} busy={loading} result={codeResult} error={codeError} onBroke={() => { setCode(""); setCodeResult(null); }} />
          <button type="button" onClick={() => setStep("phone")} className="block mx-auto text-[0.9375rem] font-semibold text-[#b45309] mt-5">שינוי מספר</button>
          <ResendLine sentAt={sentAt} onResend={() => { setSentAt(Date.now()); void send(); }} busy={loading} />
          <SheetFine>בהזנת הקוד את/ה מאשר/ת שנשמור את השם והטלפון שלך כדי לזכור אותך ולשלוח לך SMS כשההזמנה מוכנה. אפשר להתנתק בכל רגע ולבקש מחיקה.</SheetFine>
        </>
      )}

      {step === "name" && (
        <>
          <SheetTitle id="signin-title">נעים להכיר! איך קוראים לך?</SheetTitle>
          <SheetSub>השם יופיע על ההזמנות שלך.</SheetSub>
          <label className="signin-field flex items-center mt-6 bg-white border border-[#e7e2dc] rounded-2xl px-4 py-3.5 transition-colors focus-within:border-[#f59e0b] focus-within:shadow-[0_0_0_4px_rgba(245,158,11,0.15)]">
            <span className="text-[0.875rem] text-[#a8a29e] w-14">שם</span>
            <input type="text" autoComplete="name" autoFocus value={name}
              onChange={(e) => setName(e.target.value.slice(0, 40))} onKeyDown={(e) => e.key === "Enter" && name.trim() && done(name.trim())}
              placeholder="שם מלא"
              className="flex-1 bg-transparent text-[1.125rem] outline-none focus:outline-none focus-visible:outline-none focus-visible:ring-0 focus-visible:shadow-none placeholder:text-[#c2bcb5]" />
          </label>
          <SheetButton onClick={() => done(name.trim())} disabled={!name.trim()}>המשך</SheetButton>
        </>
      )}

      {step === "done" && (
        <>
          <div className="w-16 h-16 rounded-full bg-[#16a34a] text-white text-4xl mx-auto mb-4 flex items-center justify-center" aria-hidden>✓</div>
          <SheetTitle id="signin-title">{returning ? "ברוך שובך" : "ברוך הבא"}, {name.split(" ")[0]}</SheetTitle>
          <SheetSub>נשארת מחובר/ת במכשיר הזה.</SheetSub>
          <div className="flex items-center gap-3 mt-6 bg-white border border-[#e7e2dc] rounded-2xl px-4 py-3.5">
            <div className="w-10 h-10 rounded-full bg-[#fde7c4] text-[#b45309] font-black flex items-center justify-center">{name.trim()[0]}</div>
            <div>
              <div className="font-bold text-[1rem]">{name}</div>
              <div className="text-[0.8125rem] text-[#a8a29e]" dir="ltr">{phone}</div>
            </div>
          </div>
          <SheetButton onClick={() => { close(); onSuccess?.(); }}>המשך להזמנה</SheetButton>
        </>
      )}
    </SignInSheet>
  );
};

export default CustomerAuthModal;
