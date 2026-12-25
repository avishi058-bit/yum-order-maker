import type { CartItem } from "@/components/CartDrawer";
import { menuItems } from "@/data/menu";
import ChiliMark from "@/components/ChiliMark";
import { canDrawBurger, isHot, layersOfCartItem, LAYERS, type Layer } from "@/lib/burgerStack";
import { layerPicture } from "@/lib/burgerPictures";
import { besideInBasket, drinkPicture, drinkSize, sidePicture, sideSize } from "@/lib/besideBurger";
import { RUNTIME_FLAGS } from "@/config/runtimeFlags";

const baseOf = (id: string) => menuItems.find((m) => m.id === id)?.baseBurgerId || id;

/** Whether this basket line can be drawn as it was ordered; otherwise its menu photo stays. */
export const canDrawDish = (item: CartItem) =>
  RUNTIME_FLAGS.BURGER_BUILD && (!!item.dealBurgers?.length || canDrawBurger(baseOf(item.menuItemId)));

/** Where the burgers of a deal stand, in a 100 wide picture, the ones at the back first: [middle, bottom, widest, highest]. */
type DealSpot = [number, number, number, number];
const DEAL_OF_3: DealSpot[] = [[25, 26, 46, 48], [75, 26, 46, 48], [50, 5, 54, 58]];
const DEAL_OF_5: DealSpot[] = [[18, 38, 35, 38], [50, 38, 35, 38], [82, 38, 35, 38], [28, 6, 47, 48], [72, 6, 47, 48]];

/** One burger, whole and still, standing with its bottom at the given place. */
const Burger = ({ layers, x, bottom, wide, high, chili }: { layers: Layer[]; x: number; bottom: number; wide: number; high: number; chili?: boolean }) => {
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
      {chili && isHot(layers) && <ChiliMark className="absolute" style={{ width: 16 / k, maxWidth: "none", left: 62, top: -tall - 6 / k }} />}
    </div>
  );
};

/** The basket picture of a dish: the burger exactly as it was put together, with the side and the drink that were picked. */
const CartDishPicture = ({ item, basket = [], size, isAvailable }: { item: CartItem; basket?: CartItem[]; size: number; isAvailable: (id: string) => boolean }) => {
  const deal = item.dealBurgers?.length ? item.dealBurgers : null;
  const company = deal ? { side: "side-fries", drink: undefined } : besideInBasket(item, basket);
  const side = sidePicture(company?.side), drink = deal ? undefined : drinkPicture(company?.drink);
  const spots = deal && deal.length > 3 ? DEAL_OF_5 : DEAL_OF_3;
  const cans = (deal ? item.dealDrinks ?? [] : []).map((d) => ({ src: drinkPicture(d.id), ...drinkSize(d.id) })).filter((d) => d.src).slice(0, 3);
  // one of them alone stands next to the burger, on the same table; two stand behind it
  // the friends mix is wide: it always stands behind the burger, across the picture
  const wideSide = !!side && sideSize(company?.side).wide;
  const alone = !deal && !wideSide && !!(side || drink) && !(side && drink);
  const beside = !!(side || drink) && !alone;
  const height = beside ? 124 : 100;
  // the drink's box: [middle, table, size]; behind the burger a big bottle stands lower, so its top stays in the picture
  const big = drinkSize(company?.drink), drinkBox = (alone ? 78 : 68) * big.scale, up = drinkBox * big.sink;
  const drinkAt = { left: (alone ? 84 : 78) - drinkBox / 2, bottom: (alone ? 6 : Math.min(50, 122 - drinkBox)) - up, width: drinkBox, height: drinkBox };
  const dealFries = cans.length ? { left: 1, bottom: 60, width: 62, height: 44 } : { left: 12, bottom: 62, width: 76, height: 50 };
  const sideImg = side && (
    <img src={side} alt="" draggable={false} className="absolute object-contain object-bottom" style={deal ? dealFries : alone ? { left: 1, bottom: 4, width: 57, height: 40 } : wideSide ? { left: 2, bottom: drink ? 58 : 56, width: drink ? 76 : 96, height: 50 } : { left: 2, bottom: 54, width: 66, height: 50 }} />
  );
  const single = deal ? [] : layersOfCartItem(baseOf(item.menuItemId), item.toppings, item.removals, isAvailable);
  return (
    <div role="img" aria-label={item.name} dir="ltr"
      className="relative flex-none self-start overflow-hidden rounded-xl bg-gradient-to-b from-white to-[#f6efe6]"
      style={{ width: size, height: (size * height) / 100 }}>
      <div className="absolute left-0 bottom-0" style={{ width: 100, height, transform: `scale(${size / 100})`, transformOrigin: "0 100%" }}>
        {!alone && sideImg}
        {cans.map((c, i) => {
          const box = 56 * c.scale;
          return <img key={i} src={c.src} alt="" draggable={false} className="absolute object-contain object-bottom" style={{ left: 88 - (cans.length - 1 - i) * 13 - box / 2, bottom: Math.min(62 - i * 2, 122 - box) - box * c.sink, width: box, height: box }} />;
        })}
        {drink && <img src={drink} alt="" draggable={false} className="absolute object-contain object-bottom" style={drinkAt} />}
        <div className="absolute left-1/2 h-1.5 w-[70px] -translate-x-1/2 rounded-[50%] bg-black/20 blur-[3px]" style={{ bottom: 4 }} />
        {deal
          ? deal.slice(0, spots.length).map((b, i) => (
              <Burger key={i} chili layers={layersOfCartItem("classic", b.toppings ?? [], b.removals, isAvailable)} x={spots[i][0]} bottom={spots[i][1]} wide={spots[i][2]} high={spots[i][3]} />
            ))
          : <Burger layers={single} x={alone ? (side ? 65 : 35) : 50} bottom={7} wide={alone ? 70 : beside ? 82 : 90} high={beside ? 66 : 86} />}
        {alone && sideImg}
        {/* in the corner, where no red can hides it; in a deal, beside the burger it belongs to */}
        {isHot(single) && <ChiliMark className="absolute" style={{ left: 5, top: 5, width: 21 }} />}
      </div>
    </div>
  );
};

export default CartDishPicture;
