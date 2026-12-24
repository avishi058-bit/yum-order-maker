// A deal's drink choice - the same list as choosing a drink for a meal
// (ItemCustomizer "drink-select"): a grid of same-size picture tiles.
import { Check } from "lucide-react";
import { drinkToAvailabilityId } from "@/data/menu";
import { mealDrinkImages } from "@/lib/customizerImages";
import type { TapGuard } from "@/hooks/useTapGuard";

export type DealDrinkOption = { id: string; name: string; price: number; category: "soft" | "beer" };

const imageOf = (id: string): string | undefined => {
  const avail = drinkToAvailabilityId[id] || id;
  return mealDrinkImages[avail]
    || mealDrinkImages[avail.replace(/^drink-(watermelon|mojito)$/, "drink-blu-$1")];
};

type Props = {
  isKiosk: boolean;
  guard: TapGuard;
  title: string;
  options: DealDrinkOption[];
  selected: string;
  onSelect: (id: string) => void;
  isUnavailable: (id: string) => boolean;
  /** "extra": price shown as "+₪x" and hidden when 0 (included). "full": price as "₪x". */
  priceMode: "extra" | "full";
};

const DealDrinkPicker = ({ isKiosk, guard, title, options, selected, onSelect, isUnavailable, priceMode }: Props) => {
  const soft = options.filter((d) => d.category === "soft");
  const beer = options.filter((d) => d.category === "beer" && !isUnavailable(d.id));

  const Row = ({ drink }: { drink: DealDrinkOption }) => {
    const active = selected === drink.id;
    const out = isUnavailable(drink.id);
    const img = imageOf(drink.id);
    const showPrice = !out && (priceMode === "full" || drink.price > 0);
    // Same tile as the meal drink step and the menu's drink grid
    return (
      <button
        disabled={out}
        aria-pressed={active}
        onClick={guard(() => { if (!out) onSelect(drink.id); })}
        className={`relative flex flex-col items-center rounded-xl border-2 bg-white transition-colors ${isKiosk ? "p-3 pb-4" : "p-1.5 pb-2"} ${
          active && !out ? "border-primary bg-primary/5" : "border-gray-200"
        } ${out ? "opacity-50 cursor-not-allowed" : ""}`}
      >
        {active && !out && (
          <span className={`absolute top-1 left-1 rounded-full bg-primary text-white flex items-center justify-center ${isKiosk ? "w-8 h-8" : "w-5 h-5"}`}>
            <Check size={isKiosk ? 18 : 12} strokeWidth={3} />
          </span>
        )}
        <span className={`relative block w-full aspect-square overflow-hidden ${out ? "opacity-40 grayscale" : ""}`}>
          {img && <img src={img} alt={drink.name} width={80} height={80} loading="lazy" className="absolute inset-0 w-full h-full object-contain p-1" />}
        </span>
        <span className={`mt-1 h-[2.2em] flex items-center justify-center font-bold leading-[1.1] text-center line-clamp-2 ${isKiosk ? "text-[20px]" : "text-[13px]"} ${out ? "line-through text-gray-400" : ""}`}>{drink.name}</span>
        {out ? (
          <span className={`text-destructive ${isKiosk ? "text-[16px]" : "text-[11px]"}`}>אזל</span>
        ) : showPrice ? (
          <span className={`font-black text-primary ${isKiosk ? "text-[20px]" : "text-sm"}`}>{priceMode === "extra" ? `+₪${drink.price}` : `₪${drink.price}`}</span>
        ) : (
          <span className={`invisible ${isKiosk ? "text-[20px]" : "text-sm"}`}>·</span>
        )}
      </button>
    );
  };

  const grid = isKiosk ? "grid grid-cols-4 gap-3" : "grid grid-cols-3 gap-2";

  return (
    <div className={isKiosk ? "px-8 py-8" : "px-5 py-6"}>
      <h3 className={`font-black text-center ${isKiosk ? "text-[30px] mb-8" : "text-lg mb-4"}`}>{title}</h3>
      <div className={grid}>{soft.map((d) => <Row key={d.id} drink={d} />)}</div>
      {beer.length > 0 && (
        <>
          <h4 className={`font-black text-right mt-6 mb-3 ${isKiosk ? "text-[26px]" : "text-base"}`}>בירות:</h4>
          <div className={grid}>{beer.map((d) => <Row key={d.id} drink={d} />)}</div>
        </>
      )}
    </div>
  );
};

export default DealDrinkPicker;
