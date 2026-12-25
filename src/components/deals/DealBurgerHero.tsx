// The burger of a deal builds itself on top of the screen, exactly like a
// single burger (ItemCustomizer): it drops in when its step opens, and every
// change is seen on it. It stays on top while the choices scroll.
import { useState } from "react";
import BurgerBuild from "@/components/BurgerBuild";
import { ingredients } from "@/data/menu";
import { menuImages } from "@/data/menuImages";
import { burgerLayers } from "@/lib/burgerStack";
import { buildSize } from "@/lib/dropDish";
import { RUNTIME_FLAGS } from "@/config/runtimeFlags";
import type { IngredientState } from "@/components/BurgerIngredientChecklist";

type Props = {
  isKiosk: boolean;
  isAvailable?: (id: string) => boolean;
  ingredientState: IngredientState;
  selectedToppings: string[];
};

const DealBurgerHero = ({ isKiosk, isAvailable, ingredientState, selectedToppings }: Props) => {
  const [broken, setBroken] = useState(false);
  const { height, maxScale } = buildSize(isKiosk);
  if (!RUNTIME_FLAGS.BURGER_BUILD || broken) {
    return <img src={menuImages.classic} alt="קלאסי" className="w-full object-cover" style={{ height }} draggable={false} />;
  }
  return (
    <div className="relative w-full overflow-hidden border-b border-gray-200 bg-gradient-to-b from-white to-[#f6efe6]" style={{ height }}>
      <BurgerBuild
        height={height}
        maxScale={maxScale}
        onBroken={() => setBroken(true)}
        layers={burgerLayers(
          "classic",
          (id) => (!isAvailable || isAvailable(id)) && (ingredientState[id] ?? !!ingredients.find((x) => x.id === id)?.defaultRegular),
          selectedToppings,
        )}
      />
    </div>
  );
};

export default DealBurgerHero;
