// The gift from the game, at checkout: the code and which topping.
import { useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { giftToppings, plainName, savedGift, showCode } from "@/lib/gameFriends";

export interface GiftChoice { code: string; topping: string }

export const GiftCode = ({ value, onChange }: { value: GiftChoice | null; onChange: (v: GiftChoice | null) => void }) => {
  const [saved] = useState(savedGift);
  const [open, setOpen] = useState(!!saved || !!value);
  const { isAvailable } = useAvailability();
  const v = value ?? { code: saved ? showCode(saved.code) : "", topping: "" };
  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="min-h-[44px] text-sm font-bold text-primary underline underline-offset-4">יש לי קוד מתנה מהמשחק</button>
  );
  return (
    <fieldset className="rounded-xl border border-primary/50 bg-primary/5 p-3">
      <legend className="px-1 text-sm font-bold text-foreground">🎁 תוספת במתנה מהמשחק</legend>
      <input type="text" inputMode="numeric" dir="ltr" maxLength={9} aria-label="קוד המתנה" placeholder="קוד המתנה" value={v.code}
        onChange={(e) => onChange({ ...v, code: e.target.value.replace(/[^\d ]/g, "") })}
        className="w-full rounded-lg border border-border bg-secondary px-4 py-3 text-center text-lg font-bold tracking-widest text-foreground placeholder:text-base placeholder:font-normal placeholder:tracking-normal focus:outline-none focus:ring-2 focus:ring-primary/50" />
      <p className="mt-3 text-sm text-foreground">בוחרים תוספת אחת להמבורגר:</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {giftToppings().filter((t) => isAvailable(t.id)).map((t) => {
          const on = v.topping === plainName(t);
          return <button key={t.id} type="button" aria-pressed={on} onClick={() => onChange({ ...v, topping: on ? "" : plainName(t) })}
            className={`min-h-[44px] rounded-full border px-3 text-sm ${on ? "border-primary bg-primary font-bold text-primary-foreground" : "border-border text-foreground"}`}>{t.name}</button>;
        })}
      </div>
    </fieldset>
  );
};
