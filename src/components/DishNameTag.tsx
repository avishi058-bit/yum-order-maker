import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Pencil } from "lucide-react";
import { containsSixtySeven, useSkibidiGuard } from "@/components/SkibidiGuard";

/** Whose dish it is, on its basket line, under the price (owner's choice; the line around it is `relative`). A tap adds the name, changes it, or (left empty) takes it off. */
const DishNameTag = ({ name, onChange }: { name?: string; onChange: (name: string) => void }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const { trigger } = useSkibidiGuard();
  const input = useRef<HTMLInputElement>(null);
  // The iPhone opens the keyboard only for a focus inside the tap itself
  const edit = () => { flushSync(() => setDraft(name ?? "")); input.current?.focus(); };
  const tag = useRef<HTMLButtonElement>(null);
  const save = () => { if (draft !== null) onChange(draft.trim()); setDraft(null); };
  const back = () => requestAnimationFrame(() => tag.current?.focus({ preventScroll: true }));
  if (draft !== null) {
    return (
      <span className="mb-3 flex items-center gap-2">
        <input
          ref={input}
          type="text"
          value={draft}
          onChange={(e) => { const raw = e.target.value.slice(0, 30); if (containsSixtySeven(raw)) { trigger(); setDraft(""); } else setDraft(raw); }}
          onKeyDown={(e) => { if (e.key === "Enter") { e.currentTarget.blur(); back(); } if (e.key === "Escape") { e.stopPropagation(); setDraft(null); back(); } }}
          onBlur={save}
          aria-label="שם על המנה"
          placeholder="של מי המנה?"
          maxLength={30} enterKeyHint="done" autoComplete="off" autoCorrect="off" spellCheck={false} name="dish-owner-name" dir="rtl"
          style={{ fontSize: 16 }}
          className="h-10 min-w-0 flex-1 rounded-xl border-2 border-primary bg-background px-3 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
        <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => { save(); back(); }} className="h-10 flex-none rounded-xl bg-primary px-4 text-sm font-black text-primary-foreground">שמירה</button>
      </span>
    );
  }
  return (
    <button ref={tag} type="button" onClick={edit} aria-label={name ? `השם על המנה: ${name}. לשינוי` : "הוספת שם על המנה"}
      className={`dish-name-tag absolute left-0 top-7 inline-flex max-w-[6.5rem] items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold text-primary before:absolute before:-inset-x-1 before:-inset-y-2.5 active:scale-95 ${name ? "border-2 border-primary" : "border-2 border-dashed border-primary/60"}`}>
      {name ? <><span className="truncate">{name}</span><Pencil size={11} className="flex-none opacity-70" aria-hidden="true" /></> : "+ שם על המנה"}
    </button>
  );
};

export default DishNameTag;
