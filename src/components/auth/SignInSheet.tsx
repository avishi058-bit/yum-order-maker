// Apple-style pieces for the phone sign-in: a light bottom sheet (centered card
// on wide screens; the code field is in CodeFloor.tsx). Used by the checkout code step and
// the header sign-in (CustomerAuthModal).
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";

export const SignInSheet = ({ onClose, children, labelledBy, dark }: { onClose?: () => void; children: ReactNode; labelledBy: string; /** the phone sign-in: walnut and honey */ dark?: boolean }) => {
  const box = useRef<HTMLDivElement>(null);
  // read before the sheet's own field takes the focus
  const [before] = useState(() => document.activeElement as HTMLElement | null);
  // Focus comes in, and goes back to where it was when the sheet closes
  useEffect(() => {
    if (box.current && !box.current.contains(document.activeElement)) box.current.focus({ preventScroll: true });
    return () => { if (before?.isConnected) before.focus({ preventScroll: true }); };
  }, [before]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && onClose) { e.stopPropagation(); onClose(); return; }
    if (e.key !== "Tab" || !box.current) return;
    const all = [...box.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex='0']")].filter((el) => el.tabIndex >= 0 && el.offsetParent !== null);
    if (!all.length) return;
    const first = all[0], last = all[all.length - 1], at = document.activeElement;
    if (e.shiftKey && (at === first || at === box.current)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  };
  return createPortal(
    <div ref={box} tabIndex={-1} onKeyDown={onKeyDown} dir="rtl" role="dialog" aria-modal="true" aria-labelledby={labelledBy}
      className="outline-none fixed inset-0 z-[10050] flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[6px]">
      <div className="absolute inset-0" onClick={onClose} aria-hidden />
      <div className={`${dark ? "sheet-dark " : ""}relative w-full max-h-full overflow-y-auto sm:max-w-[400px] bg-[#faf8f5] text-[#1c1917] rounded-t-[28px] sm:rounded-[28px] px-6 pt-3 pb-[max(1.75rem,env(safe-area-inset-bottom))] shadow-2xl animate-in slide-in-from-bottom-8 fade-in duration-200`}>
        <div className="w-9 h-[5px] rounded-full bg-[#d6d1cb] mx-auto mb-5 sm:hidden" aria-hidden />
        {onClose && (
          <button type="button" onClick={onClose} aria-label="סגירה"
            className="absolute top-4 left-4 w-8 h-8 before:absolute before:-inset-1.5 rounded-full bg-[#eeeae5] text-[#8a827b] flex items-center justify-center">
            <X size={16} />
          </button>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
};

export const SheetTitle = ({ id, children }: { id: string; children: ReactNode }) => (
  <h2 id={id} className="text-[1.625rem] font-black text-center tracking-tight leading-tight">{children}</h2>
);
export const SheetSub = ({ children }: { children: ReactNode }) => (
  <p className="text-[0.9375rem] text-[#78716c] text-center leading-relaxed mt-2">{children}</p>
);
export const SheetButton = ({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) => (
  <button type="button" onClick={onClick} disabled={disabled}
    className="w-full mt-6 rounded-full bg-[#1c1917] text-white py-4 text-[1.0625rem] font-bold active:scale-[0.98] transition disabled:bg-[#d6d1cb] disabled:text-white">
    {children}
  </button>
);
export const SheetFine = ({ children }: { children: ReactNode }) => (
  <p className="text-[0.71875rem] text-[#a8a29e] text-center leading-normal mt-4">{children}</p>
);

/** "שליחה חוזרת בעוד 0:42", then a link. */
export const ResendLine = ({ sentAt, onResend, busy }: { sentAt: number; onResend: () => void; busy?: boolean }) => {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, 60 - Math.floor((Date.now() - sentAt) / 1000));
  return left > 0 ? (
    <p className="text-[0.875rem] text-[#a8a29e] text-center mt-5">שליחה חוזרת בעוד 0:{String(left).padStart(2, "0")}</p>
  ) : (
    <button type="button" onClick={onResend} disabled={busy} className="block mx-auto text-[0.9375rem] font-semibold text-[#b45309] mt-5">
      {busy ? "שולח..." : "לא הגיע? שליחה חוזרת"}
    </button>
  );
};
