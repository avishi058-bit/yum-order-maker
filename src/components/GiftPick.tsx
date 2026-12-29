// Picking the gift topping ahead: in the winner window and on the home page. The checkout takes it from here.
import { useState } from "react";
import { useAvailability } from "@/hooks/useAvailability";
import { drinkUntil, savedDrink } from "@/lib/drinkGift";
import { giftDeadline, giftPick, giftToppings, pickGift, plainName, savedGift } from "@/lib/gameFriends";

export const GiftPicker = ({ value, onChange, light }: { value: string; onChange: (topping: string) => void; light?: boolean }) => {
  const { isAvailable } = useAvailability();
  const off = light ? "border-[#f3dfb8] bg-[#fff3dc] text-[#1c1917]" : "border-border text-foreground";
  const picked = light ? "border-[#1c1917] bg-[#1c1917] font-bold text-white" : "border-primary bg-primary font-bold text-primary-foreground";
  return (
    <div role="group" aria-label="התוספות לבחירה" className="mt-2 flex flex-wrap justify-center gap-2">
      {giftToppings().filter((t) => isAvailable(t.id)).map((t) => {
        const name = plainName(t), on = value === name;
        return <button key={t.id} type="button" aria-pressed={on} onClick={() => { pickGift(name); onChange(name); }}
          className={`min-h-[44px] rounded-full border px-3 text-[15px] ${on ? picked : off}`}>{t.name}</button>;
      })}
    </div>
  );
};

/** Home page: a gift from the game that is still waiting on this phone. */
export const GiftWaiting = () => {
  const [gift] = useState(savedGift);
  const [pick, setPick] = useState(giftPick);
  const [open, setOpen] = useState(false);
  if (!gift) return null;
  return (
    <div dir="rtl" className="mx-auto mt-6 w-full max-w-md rounded-2xl border-2 border-primary bg-card px-4 py-3 text-center text-foreground">
      <p className="text-lg font-black">🎁 מחכה לך תוספת במתנה!</p>
      <p className="mt-0.5 text-base font-bold text-primary">{giftDeadline(gift.until)}</p>
      <p role="status" className="text-[15px] [text-wrap:balance]">{pick && !open ? <>בחרת <b>{pick}</b>. מזמינים המבורגר, והיא תיכנס לבד להזמנה.</> : ""}</p>
      {open
        ? <GiftPicker value={pick} onChange={(t) => { setPick(t); setOpen(false); }} />
        : <button type="button" onClick={() => setOpen(true)} className={pick ? "min-h-[44px] px-3 text-sm font-bold underline underline-offset-4" : "mt-2 min-h-[48px] w-full rounded-xl bg-primary px-3 text-base font-black text-primary-foreground"}>{pick ? "להחליף תוספת" : "לבחור את התוספת"}</button>}
    </div>
  );
};

/** Home page: a free can from the kitchen game that is still waiting on this phone. It is picked at the checkout. */
export const DrinkWaiting = () => {
  const [drink] = useState(savedDrink);
  if (!drink) return null;
  return (
    <div dir="rtl" className="mx-auto mt-6 w-full max-w-md rounded-2xl border-2 border-primary bg-card px-4 py-3 text-center text-foreground">
      <p className="text-lg font-black">🎁 מחכה לך שתייה חינם!</p>
      <p className="mt-0.5 text-base font-bold text-primary">בקניית המבורגר, בתוקף עד {drinkUntil(drink.until)}</p>
      <p className="text-[15px] [text-wrap:balance]">מזמינים המבורגר, והפחית מחכה במסך התשלום.</p>
    </div>
  );
};
