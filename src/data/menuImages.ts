import classicImg from "@/assets/menu/classic.webp";
import smashMoshavnikim from "@/assets/smash-moshavnikim.webp";
import smashDoubleCheeseImg from "@/assets/menu/smash-double-cheese.webp";
import doubleImg from "@/assets/menu/double.webp";
import avishaiImg from "@/assets/menu/avishai.webp";
import crazySmashAsset from "@/assets/menu/crazy-smash-opt.webp";
import specialHadegelImg from "@/assets/menu/special-hadegel.webp";
import fries from "@/assets/menu/fries.webp";
import waffleFriesAsset from "@/assets/menu/waffle-fries-opt.webp";
import tempuraOnionAsset from "@/assets/menu-originals/tempura-onion-original.jpeg.asset.json";
import friendsDealImg from "@/assets/menu/friends-deal.webp";
import familyDealImg from "@/assets/menu/family-deal.webp";
import friendsMixAsset from "@/assets/menu/friends-mix-opt.webp";
import canDrink from "@/assets/menu/coca-cola-can.webp";
import beerImg from "@/assets/menu/beer-goldstar.webp";
import bottleImg from "@/assets/menu/bottle-prigat.webp";
import beerPremiumImg from "@/assets/menu/beer-leffe.webp";
import beerWeissImg from "@/assets/menu/beer-weihenstephaner.webp";
import beerShapiraImg from "@/assets/menu/beer-shapira.webp";
import beerMaccabiImg from "@/assets/menu/beer-maccabi.webp";
import beerMaltiImg from "@/assets/drink-malti.webp";
import drinkHoegaardenImg from "@/assets/drink-hoegaarden.webp";
import hafMifsha from "@/assets/menu/haf-mifsha.webp";
import crispyChickenAsset from "@/assets/menu-originals/crispy-chicken-original.jpeg.asset.json";
import waterAsset from "@/assets/menu/water-bottle-opt.webp";
import sodaTempoAsset from "@/assets/menu/soda-tempo-opt.webp";
import flavoredWaterAsset from "@/assets/menu/flavored-water-grape-opt.webp";
import arayesSpecialAsset from "@/assets/menu/arayes-special-opt.webp";
import arayesSpecial4Asset from "@/assets/menu/arayes-special-4-opt.webp";
import fuzeTeaAsset from "@/assets/menu/fuze-tea.webp";
import drinkGoldstarImg from "@/assets/drink-goldstar.webp";
import drinkUnfilteredImg from "@/assets/drink-unfiltered.webp";
import drinkStellaImg from "@/assets/drink-stella.webp";
import drinkHeinekenImg from "@/assets/drink-heineken.webp";
import drinkCoronaImg from "@/assets/drink-corona.webp";
import drinkCarlsbergImg from "@/assets/drink-carlsberg.webp";
import drinkPaulanerImg from "@/assets/drink-paulaner.webp";

import mealAvishai from "@/assets/meals/meal-avishai.webp";
import mealClassic from "@/assets/meals/meal-classic.webp";
import mealCrazySmash from "@/assets/meals/meal-crazy-smash.webp";
import mealSmashDoubleCheese from "@/assets/meals/meal-smash-double-cheese.webp";
import mealDouble from "@/assets/meals/meal-double.webp";

/** Meals with their own picture (burger, fries and drink, made by the owner): shown a little wider, so the sides are not cut.
 *  The value says which part of the picture the frame shows, from left (0%) to right (100%). */
export const wideMealPhotos: Record<string, string> = { "meal-classic": "50%", "meal-double": "50%", "meal-crazy-smash": "50%", "meal-smash-double-cheese": "50%", "meal-avishai": "50%" };

export const menuImages: Record<string, string> = {
  classic: classicImg,
  "smash-moshavnikim": smashMoshavnikim,
  "smash-double-cheese": smashDoubleCheeseImg,
  avishai: avishaiImg,
  "crazy-smash": crazySmashAsset,

  "special-hadegel": specialHadegelImg,
  fries: fries,
  "sweet-potato-fries": waffleFriesAsset,
  "tempura-onion": tempuraOnionAsset.url,
  "friends-mix": friendsMixAsset,
  // drawn from the same pictures as the burger on the dish sheet
  "friends-deal": friendsDealImg,
  "family-deal": familyDealImg,
  "arayes-special": arayesSpecialAsset,
  "arayes-special-4": arayesSpecial4Asset,
  can: canDrink,
  bottle: bottleImg,
  water: waterAsset,
  "flavored-water": flavoredWaterAsset,
  soda: sodaTempoAsset,


  "beer-regular": beerImg,
  "beer-premium": beerPremiumImg,
  "beer-weiss": beerWeissImg,
  "beer-shapira": beerShapiraImg,
  "beer-maccabi": beerMaccabiImg,
  "beer-malti": beerMaltiImg,
  "beer-hoegaarden": drinkHoegaardenImg,
  "fuze-tea": fuzeTeaAsset,
  // One card per beer (see expandBeerVariants in data/menu.ts)
  "beer-carlsberg": drinkCarlsbergImg,
  "beer-goldstar": drinkGoldstarImg,
  "beer-heineken": drinkHeinekenImg,
  "beer-corona": drinkCoronaImg,
  "beer-stella": drinkStellaImg,
  "beer-unfiltered": drinkUnfilteredImg,
  "beer-paulaner": drinkPaulanerImg,
  double: doubleImg,
  "haf-mifsha": hafMifsha,
  "crispy-chicken": crispyChickenAsset.url,
  // Meals: the burger photo, until the owner sends the meal's own picture
  "meal-classic": mealClassic,
  "meal-smash-moshavnikim": smashMoshavnikim,
  "meal-smash-double-cheese": mealSmashDoubleCheese,
  "meal-avishai": mealAvishai,
  "meal-crazy-smash": mealCrazySmash,

  "meal-special-hadegel": specialHadegelImg,
  "meal-double": mealDouble,
  "meal-haf-mifsha": hafMifsha,
  "meal-crispy-chicken": crispyChickenAsset.url,
};
