import type { CartItem } from "@/components/CartDrawer";
import CartDishPicture, { canDrawDish } from "@/components/CartDishPicture";
import { lineDrinkImage } from "@/data/drinkOptionImages";
import { menuImages } from "@/data/menuImages";
import { drinkPicture, sidePicture } from "@/lib/besideBurger";

/** The small picture of a line in the order summary before paying: the same ones as in the basket. */
const LinePicture = ({ item, basket, size = 48 }: { item: CartItem; basket: CartItem[]; size?: number }) => {
  if (canDrawDish(item)) return <CartDishPicture item={item} basket={basket} size={size} isAvailable={() => true} />;
  const clean = lineDrinkImage(item.menuItemId, item.name) ?? sidePicture(item.menuItemId) ?? drinkPicture(item.menuItemId);
  const src = clean ?? menuImages[item.menuItemId];
  if (!src) return <span className="flex-none" style={{ width: size }} />;
  return (
    <img src={src} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
      className={`flex-none rounded-xl ${clean ? "bg-gradient-to-b from-white to-[#f6efe6] object-contain p-1" : "object-cover"}`} style={{ width: size, height: size }} />
  );
};

export default LinePicture;
