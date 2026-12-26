// The gift from the game, at checkout: the code, checked as soon as it is whole, and then which topping.
import { useEffect, useRef, useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { GIFT_UNCHECKED, giftDeadline, giftPick, giftToppings, holdGift, plainName, savedGift, showCode } from "@/lib/gameFriends";

/** ok: the code is right, or could not be asked about yet. */
export interface GiftChoice { code: string; topping: string; ok?: boolean }
const DIGITS = 8;

export const GiftCode = ({ value, by, onChange }: { value: GiftChoice | null; by: string; onChange: (v: GiftChoice | null) => void }) => {
  const [saved] = useState(savedGift);
  const [open, setOpen] = useState(!!saved || !!value);
  const { isAvailable } = useAvailability();
  const v = value ?? { code: saved ? showCode(saved.code) : "", topping: "" };
  const digits = v.code.replace(/\D/g, "");
  const [answer, setAnswer] = useState<{ code: string; problem: string | null } | null>(null);
  const now = useRef({ v, value, onChange });
  now.current = { v, value, onChange };
  useEffect(() => {
    if (!open || digits.length !== DIGITS) return;
    let gone = false;
    void holdGift(digits, now.current.v.topping, by).then((problem) => {
      if (gone) return;
      setAnswer({ code: digits, problem });
      const good = !problem || problem === GIFT_UNCHECKED, c = now.current;
      // picked ahead, in the game or on the home page: it goes in by itself
      const ahead = saved?.code === digits && !c.value && giftToppings().find((t) => isAvailable(t.id) && plainName(t) === giftPick());
      if (good && ahead) c.onChange({ code: c.v.code, ok: true, topping: plainName(ahead) });
      else if (c.value) c.onChange({ ...c.value, ok: good, topping: good ? c.value.topping : "" });
    });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once for a code
  }, [open, digits, by]);
  const checked = answer?.code === digits ? answer : null;
  const ok = !!checked && (!checked.problem || checked.problem === GIFT_UNCHECKED);
  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="min-h-[48px] w-full rounded-xl border-2 border-dashed border-primary/60 px-3 text-base font-bold text-primary">🎁 יש לי קוד מתנה מהמשחק</button>
  );
  return (
    <fieldset className="rounded-xl border border-primary/50 bg-primary/5 p-3">
      <legend className="px-1 text-sm font-bold text-foreground">🎁 תוספת במתנה מהמשחק</legend>
      <input type="text" inputMode="numeric" dir="ltr" maxLength={9} aria-label="קוד המתנה" placeholder="קוד המתנה" value={v.code}
        onChange={(e) => onChange({ code: e.target.value.replace(/[^\d ]/g, ""), topping: "" })}
        aria-invalid={!!checked && !ok} className={`w-full rounded-lg border ${checked ? ok ? "border-green-500" : "border-destructive" : "border-border"} bg-secondary px-4 py-3 text-center text-lg font-bold tracking-widest text-foreground placeholder:text-base placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-primary/50`} />
      <p role="status" className={`mt-2 text-center text-base font-bold ${checked && !ok ? "text-destructive" : "text-foreground"}`}>
        {checked ? checked.problem ?? "✓ הקוד נכון" : digits.length === DIGITS ? "בודקים את הקוד..." : digits ? "בקוד יש 8 ספרות" : ""}
      </p>
      {saved && ok && digits === saved.code && <p className="mt-1 text-center text-base font-black text-primary">{giftDeadline(saved.until)}</p>}
      {ok && <><p className="mt-3 text-sm text-foreground">בוחרים תוספת אחת להמבורגר:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {giftToppings().filter((t) => isAvailable(t.id)).map((t) => {
          const on = v.topping === plainName(t);
          return <button key={t.id} type="button" aria-pressed={on} onClick={() => onChange({ ...v, ok: true, topping: on ? "" : plainName(t) })}
            className={`min-h-[44px] rounded-full border px-3 text-sm ${on ? "border-primary bg-primary font-bold text-primary-foreground" : "border-border text-foreground"}`}>{t.name}</button>;
        })}
      </div></>}
    </fieldset>
  );
};
