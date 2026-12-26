import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { MenuItem } from "@/data/menu";
import { sidePicture } from "@/lib/besideBurger";
import { readySalt } from "@/lib/saltHand";
import { stillMotion } from "@/lib/dropDish";

/** The fried sides that open in their own place in the menu. Arayes has its own window. */
export const opensInPlace = (item: MenuItem) => item.category === "side" && !item.id.startsWith("arayes") && !!sidePicture(item.id);

/**
 * A fried side, open in its place in the menu (the site): people look, think, and only then add it or not.
 * Nothing goes into the basket before "הוספה להזמנה".
 * @param from where the row's top was on the screen when it was tapped: it stays there
 */
const OpenSide = ({ item, name, desc, from, onAdd, onClose }: { item: MenuItem; name: string; desc?: string; from: number; onAdd: (quantity: number) => void; onClose: () => void }) => {
  const [n, setN] = useState(1);
  const card = useRef<HTMLDivElement>(null);

  // Another side may have closed above it
  useLayoutEffect(() => {
    const top = card.current?.getBoundingClientRect().top;
    if (top !== undefined && Math.abs(top - from) > 1) window.scrollBy({ top: top - from, behavior: "instant" as ScrollBehavior });
  }, [from]);
  useEffect(readySalt, []);
  // A screen reader starts from its name; Tab goes on to the buttons
  useEffect(() => { card.current?.focus({ preventScroll: true }); }, []);
  // The whole of it in sight, between the category bar and the finish button
  useEffect(() => {
    const r = card.current?.getBoundingClientRect();
    if (!r) return;
    const over = r.bottom - (window.innerHeight - 110), under = r.top - 130;
    const by = over > 0 ? Math.min(over, under) : under < 0 ? under : 0;
    if (by) window.scrollBy({ top: by, behavior: stillMotion() ? ("instant" as ScrollBehavior) : "smooth" });
  }, []);

  return (
    <div ref={card} dir="rtl" role="group" tabIndex={-1} aria-label={`${name}, ₪${item.price}. בוחרים כמות ומוסיפים`} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }} className="!outline-none my-2 animate-in fade-in duration-200 rounded-2xl border-2 border-primary bg-card p-3 text-foreground">
      <button type="button" onClick={onClose} tabIndex={-1} aria-hidden="true" className="block w-full rounded-xl bg-white p-2">
        <img src={sidePicture(item.id)} alt="" className="mx-auto h-36 max-w-full object-contain" />
      </button>
      <div className="mx-0.5 my-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-[6rem] flex-1">
          <h3 className="text-xl font-black leading-tight">{name}</h3>
          {desc && <p className="mt-0.5 text-sm text-muted-foreground">{desc}</p>}
          <p className="mt-0.5 text-lg font-black text-primary">₪{item.price}</p>
        </div>
        <div className="side-count flex flex-shrink-0 items-center gap-3">
          <button type="button" onClick={() => setN((q) => q + 1)} aria-label={`עוד ${name}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-primary text-primary-foreground active:scale-95"><Plus size={20} strokeWidth={3} /></button>
          <span className="w-6 text-center text-xl font-black" aria-live="polite"><span className="sr-only">כמות: </span>{n}</span>
          <button type="button" onClick={() => setN((q) => Math.max(1, q - 1))} disabled={n === 1} aria-label={`פחות ${name}`} className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary disabled:opacity-50 active:scale-95"><Minus size={20} strokeWidth={3} /></button>
        </div>
      </div>
      <div className="large-wrap flex gap-2.5">
        <button type="button" onClick={() => onAdd(n)} className="finish-order flex-[1.7] rounded-2xl bg-primary px-2 py-3 font-black text-primary-foreground active:scale-[0.98]">הוספה להזמנה · ₪{item.price * n}</button>
        <button type="button" onClick={onClose} className="flex-1 rounded-2xl border-2 border-border px-2 py-3 font-bold active:scale-[0.98]">לא תודה</button>
      </div>
    </div>
  );
};

export default OpenSide;
