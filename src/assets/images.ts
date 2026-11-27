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
} as const;

export type ImgKey = keyof typeof img;
