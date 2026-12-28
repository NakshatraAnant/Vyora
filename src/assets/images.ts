import heroVilla from "./img/hero-villa.jpg";
import living from "./img/living.jpg";
import atelier from "./img/atelier.jpg";
import workplace from "./img/workplace.jpg";
import bedroom from "./img/bedroom.jpg";
import kitchen from "./img/kitchen.jpg";
import bathroom from "./img/bathroom.jpg";
import lobby from "./img/lobby.jpg";
import restaurant from "./img/restaurant.jpg";
import courtyard from "./img/courtyard.jpg";
import marble from "./img/marble.jpg";
import wood from "./img/wood.jpg";
import lighting from "./img/lighting.jpg";
import wardrobe from "./img/wardrobe.jpg";
import facade from "./img/facade.jpg";
import boardroom from "./img/boardroom.jpg";
import materials from "./img/materials.jpg";
import furniture from "./img/furniture.jpg";
import travertine from "./img/travertine.jpg";
import limestone from "./img/limestone.jpg";
import slate from "./img/slate.jpg";
import leather from "./img/leather.jpg";
import boucle from "./img/boucle.jpg";
import alabaster from "./img/alabaster.jpg";
import walnut from "./img/walnut.jpg";
import linen from "./img/linen.jpg";
import jaali from "./img/jaali.jpg";
import lineLiving from "./img/line-living.jpg";
import lineKitchen from "./img/line-kitchen.jpg";
import lineHeroVilla from "./img/line-hero-villa.jpg";
import lineWorkplace from "./img/line-workplace.jpg";

/** Central image registry. Swap files here to replace imagery site-wide. */
export const img = {
  heroVilla,
  living,
  atelier,
  workplace,
  bedroom,
  kitchen,
  bathroom,
  lobby,
  restaurant,
  courtyard,
  marble,
  wood,
  lighting,
  wardrobe,
  facade,
  boardroom,
  materials,
  furniture,
  travertine,
  limestone,
  slate,
  leather,
  boucle,
  alabaster,
  walnut,
  linen,
  jaali,
  lineLiving,
  lineKitchen,
  lineHeroVilla,
  lineWorkplace,
} as const;

export type ImgKey = keyof typeof img;
