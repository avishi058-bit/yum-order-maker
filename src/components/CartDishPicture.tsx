import type { CartItem } from "@/components/CartDrawer";
import { menuItems } from "@/data/menu";
import { canDrawBurger, layersOfCartItem, LAYERS, type Layer } from "@/lib/burgerStack";
import { layerPicture } from "@/lib/burgerPictures";
import { trayPicture } from "@/lib/carry";
import { mealDrinkImages, mealSideImages } from "@/lib/customizerImages";
import { RUNTIME_FLAGS } from "@/config/runtimeFlags";

const baseOf = (id: string) => menuItems.find((m) => m.id === id)?.baseBurgerId || id;

/** Whether this basket line can be drawn as it was ordered; otherwise its menu photo stays. */
export const canDrawDish = (item: CartItem) =>
  RUNTIME_FLAGS.BURGER_BUILD && (!!item.dealBurgers?.length || canDrawBurger(baseOf(item.menuItemId)));

/** Where the burgers of a deal stand, in a 100 wide picture: [middle, bottom, widest]. */
const DEAL_SPOTS: [number, number, number][] = [[50, 5, 48], [25, 9, 44], [75, 9, 44]];

/** One burger, whole and still, standing with its bottom at the given place. */
const Burger = ({ layers, x, bottom, wide, high }: { layers: Layer[]; x: number; bottom: number; wide: number; high: number }) => {
  const tall = layers.reduce((a, l) => a + LAYERS[l.picture][0], 0) + 16;
  const k = Math.min(wide / 214, high / tall);
  let up = 0;
  return (
    <div className="absolute h-0 w-0" style={{ left: x, bottom, transform: `scale(${k})` }}>
      {layers.map((l) => {
        const [add, left, top, width, height] = LAYERS[l.picture];
        const y = top - up;
        up += add;
        return (
          <img key={l.id} src={layerPicture(l.picture)} alt="" draggable={false} decoding="async"
            onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
            style={{ position: "absolute", left, top: y, width, height, maxWidth: "none" }} />
        );
      })}
    </div>
  );
};

/** The basket picture of a dish: the burger exactly as it was put together, with the side and the drink that were picked. */
const CartDishPicture = ({ item, size, isAvailable }: { item: CartItem; size: number; isAvailable: (id: string) => boolean }) => {
  const deal = item.dealBurgers?.length ? item.dealBurgers : null;
  const sideId = deal ? "side-fries" : item.withMeal ? item.mealSideId : undefined;
  const drinkId = deal ? item.dealDrinks?.[0]?.id : item.withMeal ? item.mealDrinkId : undefined;
  const side = sideId && (trayPicture(sideId) || mealSideImages[sideId]);
  const drink = drinkId && mealDrinkImages[drinkId];
  const beside = !!(side || drink);
  const height = beside ? 124 : 100;
  return (
    <div role="img" aria-label={item.name} dir="ltr"
      className="relative flex-none self-start overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6efe6]"
      style={{ width: size, height: (size * height) / 100 }}>
      <div className="absolute left-0 bottom-0" style={{ width: 100, height, transform: `scale(${size / 100})`, transformOrigin: "0 100%" }}>
        {side && <img src={side} alt="" draggable={false} className="absolute object-contain object-bottom" style={{ left: 2, bottom: 56, width: 58, height: 50 }} />}
        {drink && <img src={drink} alt="" draggable={false} className="absolute object-contain object-bottom" style={{ left: 44, bottom: 50, width: 68, height: 68 }} />}
        <div className="absolute left-1/2 h-1.5 w-[70px] -translate-x-1/2 rounded-[50%] bg-black/20 blur-[3px]" style={{ bottom: 4 }} />
        {deal
          ? deal.slice(0, 3).map((b, i) => [b, i] as const).reverse().map(([b, i]) => (
              <Burger key={i} layers={layersOfCartItem("classic", b.toppings ?? [], b.removals, isAvailable)} x={DEAL_SPOTS[i][0]} bottom={DEAL_SPOTS[i][1]} wide={DEAL_SPOTS[i][2]} high={48} />
            ))
          : <Burger layers={layersOfCartItem(baseOf(item.menuItemId), item.toppings, item.removals, isAvailable)} x={50} bottom={7} wide={beside ? 82 : 90} high={beside ? 66 : 86} />}
      </div>
    </div>
  );
};

export default CartDishPicture;
