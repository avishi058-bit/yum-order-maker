// The gift from the games, at checkout: the code, checked as soon as it is whole, and then which topping, or which can.
import { useEffect, useRef, useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { canName, drinkUntil, giftCans, holdAnyGift, isDrinkCode, savedDrink } from "@/lib/drinkGift";
import { GIFT_UNCHECKED, giftDeadline, giftPick, giftToppings, plainName, savedGift, showCode } from "@/lib/gameFriends";

/** topping: its name, or the can's. ok: the code is right, or could not be asked about yet. */
export interface GiftChoice { code: string; topping: string; ok?: boolean }
const DIGITS = 8;

export const GiftCode = ({ value, by, onChange, paidCan }: { value: GiftChoice | null; by: string; onChange: (v: GiftChoice | null) => void; paidCan?: boolean }) => {
  // one gift for an order: with two on this phone the topping comes first, and a tap changes to the other
  const [won] = useState(() => [savedGift(), savedDrink()].filter((g) => !!g));
  const [at, setAt] = useState(0);
  const saved = won[at] ?? null, other = won[1 - at];
  const [open, setOpen] = useState(!!saved || !!value);
  const { isAvailable } = useAvailability();
  const v = value ?? { code: saved ? showCode(saved.code) : "", topping: "" };
  const digits = v.code.replace(/\D/g, "");
  const [answer, setAnswer] = useState<{ code: string; problem: string | null } | null>(null);
  const cans = () => giftCans().filter((c) => isAvailable("can") && isAvailable(c.id)).map((c) => canName(c.name));
  const now = useRef({ v, value, onChange });
  now.current = { v, value, onChange };
  useEffect(() => {
    if (!open || digits.length !== DIGITS) return;
    let gone = false;
    void holdAnyGift(digits, now.current.v.topping, by).then((problem) => {
      if (gone) return;
      setAnswer({ code: digits, problem });
      const good = !problem || problem === GIFT_UNCHECKED, c = now.current;
      // picked ahead, in the game or on the home page: it goes in by itself
      const ahead = saved?.code === digits && !c.value && giftToppings().find((t) => isAvailable(t.id) && plainName(t) === giftPick());
      const can = saved?.code === digits && !c.value && isDrinkCode(digits) && cans()[0];
      if (good && can) c.onChange({ code: c.v.code, ok: true, topping: can });
      else if (good && ahead) c.onChange({ code: c.v.code, ok: true, topping: plainName(ahead) });
      else if (c.value) c.onChange({ ...c.value, ok: good, topping: good ? c.value.topping : "" });
    });
    return () => { gone = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- asked once for a code
  }, [open, digits, by]);
  const checked = answer?.code === digits ? answer : null;
  const ok = !!checked && (!checked.problem || checked.problem === GIFT_UNCHECKED), drink = isDrinkCode(digits);
  // the stock is read while the code is asked about: a can that turns out to be out is changed for one that is not
  const out = ok && drink && !!v.topping && !cans().includes(v.topping);
  useEffect(() => {
    if (out) now.current.onChange({ ...now.current.v, topping: cans()[0] ?? "" });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for a can that is out
  }, [out]);
  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="min-h-[48px] w-full rounded-xl border-2 border-dashed border-primary/60 px-3 text-base font-bold text-primary">🎁 יש לי קוד מתנה מהמשחק</button>
  );
  return (
    <fieldset className="rounded-xl border border-primary/50 bg-primary/5 p-3">
      <legend className="px-1 text-sm font-bold text-foreground">{drink ? "🎁 שתייה חינם מהמשחק" : "🎁 תוספת במתנה מהמשחק"}</legend>
      <input type="text" inputMode="numeric" dir="ltr" maxLength={9} aria-label="קוד המתנה" placeholder="קוד המתנה" value={v.code}
        onChange={(e) => onChange({ code: e.target.value.replace(/[^\d ]/g, ""), topping: "" })}
        aria-invalid={!!checked && !ok} className={`w-full rounded-lg border ${checked ? ok ? "border-green-500" : "border-destructive" : "border-border"} bg-secondary px-4 py-3 text-center text-lg font-bold tracking-widest text-foreground placeholder:text-base placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-primary/50`} />
      <p role="status" className={`mt-2 text-center text-base font-bold ${checked && !ok ? "text-destructive" : "text-foreground"}`}>
        {checked ? checked.problem ?? "✓ הקוד נכון" : digits.length === DIGITS ? "בודקים את הקוד..." : digits ? "בקוד יש 8 ספרות" : ""}
      </p>
      {saved && ok && digits === saved.code && <p className="mt-1 text-center text-base font-black text-primary">{drink ? `בקניית המבורגר, בתוקף עד ${drinkUntil(saved.until)}` : giftDeadline(saved.until)}</p>}
      {ok && drink && <><p className="mt-3 text-sm text-foreground">בוחרים פחית אחת, והיא מתווספת להזמנה בלי תשלום:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {cans().map((name) => {
          const on = v.topping === name;
          // the code saved on this phone does not hold the order back when the can is given up
          return <button key={name} type="button" aria-pressed={on} onClick={() => onChange(on && saved?.code === digits ? null : { ...v, ok: true, topping: on ? "" : name })}
            className={`min-h-[44px] rounded-full border px-3 text-sm ${on ? "border-primary bg-primary font-bold text-primary-foreground" : "border-border text-foreground"}`}>{name.replace("פחית ", "")}</button>;
        })}
      </div>
      {paidCan && v.topping && <p className="mt-2 text-sm text-foreground">כבר יש פחית בהזמנה? אפשר להוריד אותה מהסל ולשלם רק על ההמבורגר.</p>}</>}
      {ok && !drink && <><p className="mt-3 text-sm text-foreground">בוחרים תוספת אחת להמבורגר:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {giftToppings().filter((t) => isAvailable(t.id)).map((t) => {
          const on = v.topping === plainName(t);
          return <button key={t.id} type="button" aria-pressed={on} onClick={() => onChange({ ...v, ok: true, topping: on ? "" : plainName(t) })}
            className={`min-h-[44px] rounded-full border px-3 text-sm ${on ? "border-primary bg-primary font-bold text-primary-foreground" : "border-border text-foreground"}`}>{t.name}</button>;
        })}
      </div></>}
      {other && <button type="button" onClick={() => { setAt(1 - at); onChange(null); }} className="mt-2 min-h-[44px] w-full text-sm font-bold text-primary underline underline-offset-4">
        {at === 0 ? "יש לך גם שתייה חינם. להחליף? (מתנה אחת להזמנה)" : "יש לך גם תוספת במתנה. להחליף? (מתנה אחת להזמנה)"}</button>}
    </fieldset>
  );
};
