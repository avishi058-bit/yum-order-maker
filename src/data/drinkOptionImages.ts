import { drinkSubOptions } from "@/data/menu";
// One picture per drink variant (can flavour, bottle, beer), for the website's
// drink and beer cards. Same files as the drink picker (DrinkSelector).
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
import drinkHoegaardenImg from "@/assets/drink-hoegaarden.webp";
import drinkMaltiImg from "@/assets/drink-malti.webp";
import drinkStellaImg from "@/assets/drink-stella.webp";
import drinkHeinekenImg from "@/assets/drink-heineken.webp";
import drinkCoronaImg from "@/assets/drink-corona.webp";
import drinkCarlsbergImg from "@/assets/drink-carlsberg.webp";
import drinkPaulanerImg from "@/assets/drink-paulaner.webp";
import drinkWeissImg from "@/assets/drink-weiss.webp";
import drinkFlavoredWaterAppleImg from "@/assets/drink-flavored-water-apple.webp";
import drinkFlavoredWaterGrapeImg from "@/assets/drink-flavored-water-grape.webp";
import drinkGrapesImg from "@/assets/drink-grapes.webp";
import drinkOrangesImg from "@/assets/drink-apples.webp";
import beerLeffeImg from "@/assets/menu/beer-leffe.webp";

export const drinkOptionImages: Record<string, string> = {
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
  "beer-hoegaarden": drinkHoegaardenImg,
  "beer-malti": drinkMaltiImg,
  "beer-heineken": drinkHeinekenImg,
  "beer-corona": drinkCoronaImg,
  "beer-carlsberg": drinkCarlsbergImg,
  "beer-stella": drinkStellaImg,
  "beer-paulaner": drinkPaulanerImg,
  "beer-weiss": drinkWeissImg,
  "beer-laffe": beerLeffeImg,
};

/** The picture of the very drink on a basket line ("פחית - קולה"); undefined when the line isn't one of several kinds. */
export const lineDrinkImage = (menuItemId: string, name: string): string | undefined => {
  const kind = name.slice(name.indexOf(" - ") + 3).replace("קלסטברג", "קרלסברג");
  const sub = name.includes(" - ") ? drinkSubOptions[menuItemId]?.find((s) => s.name === kind) : undefined;
  return sub && drinkOptionImages[sub.id];
};
