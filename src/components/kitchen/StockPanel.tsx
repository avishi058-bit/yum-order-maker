import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Clock, Search, X } from "lucide-react";
import { groupStock, searchStock, type StockItem } from "@/lib/stockGroups";

interface Props {
  items: StockItem[];
  onToggle: (itemId: string, currentValue: boolean) => void;
  activeOrders: number;
  /** Back to the orders from anywhere down the list. */
  onBack: () => void;
  children?: ReactNode;
}

/** Stock switches, by category, with buttons that jump straight to one. */
const StockPanel = ({ items, onToggle, activeOrders, onBack, children }: Props) => {
  const [text, setText] = useState("");
  const [soldOutOnly, setSoldOutOnly] = useState(false);
  const [current, setCurrent] = useState("");
  const bar = useRef<HTMLDivElement>(null);
  const holdUntil = useRef(0); // while a jump is scrolling, the tapped button stays the marked one

  const all = useMemo(() => groupStock(items), [items]);
  const groups = useMemo(() => searchStock(all, text, soldOutOnly), [all, text, soldOutOnly]);
  const soldOut = all.reduce((n, g) => n + g.items.filter((i) => !i.available).length, 0);

  useEffect(() => {
    const spy = () => {
      if (Date.now() < holdUntil.current) return;
      const line = (bar.current?.offsetHeight ?? 0) + 24;
      let id = "";
      for (const el of document.querySelectorAll<HTMLElement>("[data-stock-group]")) {
        if (!id || el.getBoundingClientRect().top <= line) id = el.dataset.stockGroup || "";
      }
      setCurrent(id);
    };
    spy();
    window.addEventListener("scroll", spy, { passive: true });
    return () => window.removeEventListener("scroll", spy);
  }, [groups]);

  useEffect(() => {
    const box = bar.current?.querySelector<HTMLElement>("[data-chips]");
    const chip = box?.querySelector<HTMLElement>(`[data-chip="${current}"]`);
    if (box && chip) box.scrollBy({ left: chip.getBoundingClientRect().left + chip.offsetWidth / 2 - box.getBoundingClientRect().left - box.clientWidth / 2, behavior: "smooth" });
  }, [current]);

  const jump = (id: string) => {
    setText("");
    setSoldOutOnly(false);
    setCurrent(id);
    holdUntil.current = Date.now() + 900;
    // after the full list is back on the screen
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(`[data-stock-group="${id}"]`);
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - (bar.current?.offsetHeight ?? 0) - 12, behavior: "smooth" });
    }));
  };

  return (
    <div>
      <div ref={bar} className="sticky top-0 z-[9] bg-background/95 backdrop-blur border-b border-border px-4 py-3 space-y-2.5">
        <div className="max-w-6xl mx-auto flex gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={18} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="חיפוש פריט"
              aria-label="חיפוש פריט במלאי"
              className="w-full h-11 pr-10 pl-11 rounded-xl border border-border bg-card text-foreground text-base"
            />
            {text && (
              <button type="button" onClick={() => setText("")} aria-label="ניקוי החיפוש" className="absolute left-0 top-0 h-11 w-11 grid place-items-center text-muted-foreground">
                <X size={18} />
              </button>
            )}
          </div>
          <button
            type="button"
            aria-pressed={soldOutOnly}
            onClick={() => { setSoldOutOnly((v) => !v); window.scrollTo({ top: 0 }); }}
            className={`h-11 px-4 rounded-xl font-bold text-sm whitespace-nowrap border ${soldOutOnly ? "bg-destructive text-destructive-foreground border-destructive" : "bg-card text-foreground border-border"}`}
          >
            מה אזל ({soldOut})
          </button>
          <button type="button" onClick={onBack} aria-label={`חזרה להזמנות, ${activeOrders} פעילות`} className="h-11 px-3 sm:px-4 rounded-xl font-bold text-sm whitespace-nowrap bg-card text-foreground border border-border flex items-center gap-1.5">
            <Clock size={16} /><span className="hidden sm:inline">להזמנות</span> ({activeOrders})
          </button>
        </div>
        <div data-chips className="max-w-6xl mx-auto flex gap-1.5 overflow-x-auto md:flex-wrap [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {all.map((g) => {
            const on = current === g.id && !soldOutOnly && !text;
            return (
              <button
                key={g.id}
                type="button"
                data-chip={g.id}
                onClick={() => jump(g.id)}
                className={`shrink-0 h-11 px-3 rounded-xl font-bold text-[15px] flex items-center gap-1.5 transition-colors ${on ? "bg-primary text-primary-foreground" : "bg-muted text-foreground hover:bg-secondary"}`}
              >
                <span aria-hidden="true">{g.icon}</span>{g.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 pt-5 pb-10">
        {groups.length === 0 && (
          <p className="text-center py-16 text-lg text-muted-foreground">{text ? "אין פריט כזה" : "הכול במלאי"}</p>
        )}
        {groups.map((g) => {
          const off = g.items.filter((i) => !i.available).length;
          return (
            <section key={g.id} data-stock-group={g.id} className="mb-7">
              <h2 className="text-lg font-black text-foreground mb-2.5 flex items-baseline gap-2">
                <span aria-hidden="true">{g.icon}</span>{g.label}
                {off > 0 && <span className="text-sm font-bold text-destructive">{off === 1 ? "אחד אזל" : `${off} אזלו`}</span>}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {g.items.map((i) => (
                  <div key={i.item_id} className={`flex items-center justify-between gap-3 rounded-xl border pr-4 pl-2 min-h-[56px] ${i.available ? "bg-card border-border" : "bg-destructive/10 border-destructive/40"}`}>
                    <div className="min-w-0 py-2">
                      <p className="font-bold text-foreground leading-tight">{i.item_name}</p>
                      {!i.available && <p className="text-xs font-bold text-destructive mt-0.5">אזל</p>}
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={i.available}
                      aria-label={i.item_name}
                      onClick={() => onToggle(i.item_id, i.available)}
                      className="shrink-0 h-12 w-16 grid place-items-center"
                    >
                      <span className={`relative block w-12 h-7 rounded-full transition-colors ${i.available ? "bg-green-500" : "bg-muted-foreground/40"}`}>
                        <span className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow-md transition-all ${i.available ? "left-[1.375rem]" : "left-0.5"}`} />
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
        {!text && !soldOutOnly && children}
      </div>
    </div>
  );
};

export default StockPanel;
