import AccessibilitySlot from "@/components/AccessibilitySlot";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Check } from "lucide-react";
import { MenuItem, drinkSubOptions, drinkToAvailabilityId } from "@/data/menu";
import { useAlcoholConsent } from "@/hooks/useAlcoholConsent";
import AlcoholConsentModal from "@/components/AlcoholConsentModal";

import drinkColaImg from "@/assets/drink-cola.webp";
import drinkZeroImg from "@/assets/drink-zero.webp";
import drinkSpriteImg from "@/assets/drink-sprite.webp";
import drinkSpriteZeroImg from "@/assets/drink-sprite-zero.webp";
import drinkFantaImg from "@/assets/drink-fanta.webp";
import drinkFantaGrapeImg from "@/assets/drink-fanta-grape.webp";
import drinkFantaExoticImg from "@/assets/drink-fanta-exotic.webp";
import drinkFantaWildberryAsset from "@/assets/drink-fanta-wildberry.png.asset.json";
import drinkBluImg from "@/assets/drink-blu.webp";
import drinkBluWatermelonImg from "@/assets/drink-blu-watermelon.webp";
import drinkBluMojitoImg from "@/assets/drink-blu-mojito.webp";
import drinkBluDayImg from "@/assets/drink-blu-day.webp";
import drinkBluMelonAppleImg from "@/assets/drink-blu-melon-apple.webp";
import drinkGoldstarImg from "@/assets/drink-goldstar.webp";
import drinkUnfilteredImg from "@/assets/drink-unfiltered.webp";
import drinkStellaImg from "@/assets/drink-stella.webp";
import drinkHoegaardenImg from "@/assets/drink-hoegaarden.webp";
import drinkMaltiImg from "@/assets/drink-malti.webp";
import drinkHeinekenImg from "@/assets/drink-heineken.webp";
import drinkCoronaImg from "@/assets/drink-corona.webp";
import drinkCarlsbergImg from "@/assets/drink-carlsberg.webp";
import drinkPaulanerImg from "@/assets/drink-paulaner.webp";
import drinkWeissImg from "@/assets/drink-weiss.webp";
import drinkFlavoredWaterAppleImg from "@/assets/drink-flavored-water-apple.webp";
import drinkFlavoredWaterGrapeImg from "@/assets/drink-flavored-water-grape.webp";
import drinkGrapesImg from "@/assets/drink-grapes.webp";
import drinkOrangesImg from "@/assets/drink-apples.webp";

const drinkOptionImages: Record<string, string> = {
  "can-cola": drinkColaImg,
  "can-zero": drinkZeroImg,
  "can-fanta": drinkFantaImg,
  "can-fanta-grape": drinkFantaGrapeImg,
  "can-fanta-exotic": drinkFantaExoticImg,
  "can-fanta-wildberry": drinkFantaWildberryAsset.url,
  "can-sprite": drinkSpriteImg,
  "can-sprite-zero": drinkSpriteZeroImg,
  "can-blu": drinkBluImg,
  "can-mojito": drinkBluMojitoImg,
  "can-day": drinkBluDayImg,
  "can-watermelon": drinkBluWatermelonImg,
  "can-melon-apple": drinkBluMelonAppleImg,
  "bottle-grapes": drinkGrapesImg,
  "bottle-apples": drinkOrangesImg,
  "flavored-water-apple": drinkFlavoredWaterAppleImg,
  "flavored-water-grape": drinkFlavoredWaterGrapeImg,
  "beer-goldstar": drinkGoldstarImg,
  "beer-unfiltered": drinkUnfilteredImg,
  "beer-heineken": drinkHeinekenImg,
  "beer-corona": drinkCoronaImg,
  "beer-carlsberg": drinkCarlsbergImg,
  "beer-stella": drinkStellaImg,
  "beer-hoegaarden": drinkHoegaardenImg,
  "beer-malti": drinkMaltiImg,
  "beer-paulaner": drinkPaulanerImg,
  "beer-weiss": drinkWeissImg,
};

// Preload all drink icons at module load so they're cached before the selector opens
if (typeof window !== "undefined") {
  Object.values(drinkOptionImages).forEach((src) => {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
  });
}


interface DrinkSelectorProps {
  item: MenuItem | null;
  onClose: () => void;
  onConfirm: (item: MenuItem, selectedDrink: string) => void;
  isAvailable?: (id: string) => boolean;
  isKiosk?: boolean;
}

const DrinkSelector = ({ item, onClose, onConfirm, isAvailable, isKiosk = false }: DrinkSelectorProps) => {
  const [selected, setSelected] = useState<string | null>(null);
  const alcoholConsent = useAlcoholConsent();

  if (!item) return null;

  const options = drinkSubOptions[item.id];
  if (!options) return null;

  const isAlcoholSelector = item.id.startsWith("beer-");

  const isDrinkUnavailable = (optId: string) => {
    const availId = drinkToAvailabilityId[optId];
    if (!availId || !isAvailable) return false;
    return !isAvailable(availId);
  };

  const handleConfirm = () => {
    if (!selected) return;

    const option = options.find((o) => o.id === selected);
    const finishSelection = () => {
      onConfirm(item, option?.name || "");
      setSelected(null);
    };

    if (isAlcoholSelector) {
      alcoholConsent.guard(
        { id: `beer-${selected}`, name: "", description: "", price: 0, category: "drink" },
        finishSelection,
      );
      return;
    }

    finishSelection();
  };

  const handleClose = () => {
    setSelected(null);
    onClose();
  };

  return (
    <>
      <AnimatePresence>
        {item && (
          <motion.div
            className={`fixed inset-0 z-50 flex justify-center ${isKiosk ? "items-center p-6" : "items-end"}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div
              role="button"
              tabIndex={0}
              aria-label="סגור בחירת משקה"
              onClick={handleClose}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " " || e.key === "Escape") { e.preventDefault(); handleClose(); } }}
              className="absolute inset-0 bg-black/60"
            />
            <motion.div
              className={`relative w-full bg-card overflow-y-auto ${
                isKiosk
                  ? "max-w-3xl rounded-3xl p-10 pb-12 max-h-[85vh]"
                  : "max-w-lg rounded-t-2xl p-6 pb-8 max-h-[70vh]"
              }`}
              initial={isKiosk ? { scale: 0.9, opacity: 0 } : { y: "100%" }}
              animate={isKiosk ? { scale: 1, opacity: 1 } : { y: 0 }}
              exit={isKiosk ? { scale: 0.9, opacity: 0 } : { y: "100%" }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              dir="rtl"
            >
              <button
                onClick={handleClose}
                aria-label="סגור"
                className="absolute left-4 top-4 w-11 h-11 rounded-full bg-secondary flex items-center justify-center"
              >
                <X size={18} />
              </button>
              <AccessibilitySlot className="absolute left-[68px] top-4 h-11 w-11" />

              <h3 className={`font-bold mb-1 ${isKiosk ? "text-4xl" : "text-xl"}`}>{item.name}</h3>
              <p className={`text-muted-foreground ${isKiosk ? "text-xl mb-8" : "text-sm mb-4"}`}>
                בחר/י איזה {item.name} - ₪{item.price}
              </p>

              <div className={`tile-grid grid ${isKiosk ? "grid-cols-4 gap-3" : "grid-cols-3 gap-2"}`}>
                {options.map((opt) => {
                  const unavailable = isDrinkUnavailable(opt.id);
                  // Hide out-of-stock beer / BLU variants entirely instead of showing "אזל"
                  if (unavailable && (opt.id.startsWith("can-") || opt.id.startsWith("beer-"))) return null;
                  const active = selected === opt.id;

                  return (
                    <button
                      key={opt.id}
                      disabled={unavailable}
                      aria-pressed={active}
                      onClick={() => !unavailable && setSelected(opt.id)}
                      className={`relative flex flex-col items-center rounded-xl border-2 bg-white text-gray-900 transition-colors ${isKiosk ? "p-3 pb-4" : "p-1.5 pb-2"} ${
                        active && !unavailable ? "border-primary bg-primary/5" : "border-gray-200"
                      } ${unavailable ? "opacity-50 cursor-not-allowed" : ""}`}
                    >
                      {active && !unavailable && (
                        <span className={`absolute top-1 left-1 rounded-full bg-primary text-white flex items-center justify-center ${isKiosk ? "w-8 h-8" : "w-5 h-5"}`}>
                          <Check size={isKiosk ? 18 : 12} strokeWidth={3} />
                        </span>
                      )}
                      <span className={`relative block w-full aspect-square overflow-hidden ${unavailable ? "opacity-40 grayscale" : ""}`}>
                        {drinkOptionImages[opt.id] && (
                          <img
                            src={drinkOptionImages[opt.id]}
                            alt={opt.name}
                            width={80}
                            height={80}
                            loading="eager"
                            decoding="async"
                            className="absolute inset-0 w-full h-full object-contain p-1"
                          />
                        )}
                      </span>
                      <span className={`mt-1 h-[2.2em] flex items-center justify-center font-bold leading-[1.1] text-center line-clamp-2 ${isKiosk ? "text-[20px]" : "text-[13px]"} ${unavailable ? "line-through text-gray-400" : ""}`}>{opt.name}</span>
                      {unavailable && <span className={`text-destructive ${isKiosk ? "text-[16px]" : "text-[11px]"}`}>אזל</span>}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={handleConfirm}
                disabled={!selected}
                className={`w-full rounded-xl font-bold transition-all ${
                  isKiosk ? "mt-10 py-5 text-2xl" : "mt-6 py-3 text-lg"
                } ${
                  selected
                    ? "bg-primary text-primary-foreground shadow-lg shadow-primary/30"
                    : "bg-muted text-muted-foreground cursor-not-allowed"
                }`}
              >
                הוסף לסל
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AlcoholConsentModal
        open={alcoholConsent.consentOpen}
        onConfirm={alcoholConsent.confirm}
        onCancel={alcoholConsent.cancel}
      />
    </>
  );
};

export default DrinkSelector;
