// Single source of truth for the occasion-intent landing pages
// (/regalo-aniversario, etc.) — imported both by the Vite app
// (LandingPage.tsx) and by scripts/generate-city-pages.mjs (bun imports
// .ts directly). Mirrors src/data/cities.ts's reasoning.
export interface GiftIntent {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  pitch: string;
  // Which of the 3 real room-photo mockups (Madrid/Barcelona/Gijón)
  // illustrates this page — showing the poster in context matters more
  // here than the map detail itself, since the pitch is "as a gift".
  mockupSlug: "madrid" | "barcelona" | "gijon";
  teaser: string;
  /** false: kept out of the landing's grid (seasonal pages). */
  onLanding?: boolean;
}

export const GIFT_INTENTS: GiftIntent[] = [
  {
    slug: "regalo-aniversario",
    title: "El regalo de aniversario que no se repite",
    metaTitle: "Regalo de aniversario original: póster de mapa personalizado | Mapagrama",
    description:
      "Un póster de mapa del lugar donde os conocisteis, os casasteis o vivisteis juntos: un regalo de aniversario que de verdad significa algo. Desde 29 €.",
    pitch:
      "Dónde os disteis el primer beso, dónde os casasteis, la ciudad en la que empezasteis vuestra vida juntos. Elige el lugar, los colores y el texto, y conviértelo en un póster que cuenta vuestra historia — no un regalo genérico de aniversario.",
    mockupSlug: "barcelona",
    teaser: "El lugar donde empezó todo, convertido en póster.",
  },
  {
    slug: "regalo-pareja",
    title: "Un regalo original para tu pareja",
    metaTitle: "Regalo original para tu pareja: póster de mapa personalizado | Mapagrama",
    description:
      "Si ya tiene de todo, un póster de mapa de un lugar que significa algo para los dos es un regalo de pareja original, personal y hecho en Europa.",
    pitch:
      "No hace falta que sea una fecha señalada — un mapa de la ciudad donde os conocisteis, de vuestro barrio, o del viaje que nunca olvidaréis es un regalo de pareja que no se le va a ocurrir a nadie más porque lo diseñas tú, no lo eliges de un catálogo.",
    mockupSlug: "madrid",
    teaser: "Un regalo que nadie más va a tener.",
  },
  {
    slug: "regalo-mudanza",
    title: "El regalo perfecto para una mudanza o casa nueva",
    metaTitle: "Regalo de mudanza o casa nueva: póster de mapa personalizado | Mapagrama",
    description:
      "Da la bienvenida a su nueva casa con un póster del mapa de su nuevo barrio o ciudad — un regalo de mudanza personal, útil para decorar y hecho en Europa.",
    pitch:
      "Empezar en un barrio o ciudad nuevos da vértigo — un póster con el mapa de su nueva casa, personalizado con los colores que quieras, es un regalo de mudanza que además decora la pared que todavía tienen vacía.",
    mockupSlug: "gijon",
    teaser: "Para dar la bienvenida a su nueva casa.",
  },
  {
    slug: "regalo-navidad",
    title: "Un regalo de Navidad con historia",
    metaTitle: "Regalo de Navidad original: póster de mapa personalizado | Mapagrama",
    description:
      "Un póster con el mapa de la ciudad que más significa para quien lo recibe: un regalo de Navidad personal que diseñas en unos minutos. Envío a España incluido.",
    pitch:
      "La ciudad donde creció, la de su primer piso o el pueblo de los veranos. Diseñas el mapa en unos minutos, eliges tamaño y marco, y lo imprimimos bajo pedido. Antes de pagar ves la fecha estimada de entrega.",
    mockupSlug: "madrid",
    teaser: "La ciudad que más le importa, en su pared.",
  },
  {
    slug: "regalo-reyes",
    title: "Un regalo de Reyes que se queda en la pared",
    metaTitle: "Regalo de Reyes original: póster de mapa personalizado | Mapagrama",
    description:
      "El mapa de la ciudad que más significa para quien lo recibe: un regalo de Reyes que diseñas en minutos. Con envío exprés o archivo digital si vas justo.",
    pitch:
      "La ciudad donde creció, el pueblo de los veranos o el barrio de su primera casa. Diseñas el mapa en unos minutos y, antes de pagar, ves la fecha estimada de entrega con envío normal y con exprés. Si no llega a tiempo, el archivo digital te llega al momento.",
    mockupSlug: "barcelona",
    teaser: "Para el 6 de enero, aunque vayas justo.",
    onLanding: false,
  },
  {
    slug: "regalo-san-valentin",
    title: "El mapa del lugar donde empezó todo",
    metaTitle: "Regalo de San Valentín: mapa donde os conocisteis | Mapagrama",
    description:
      "El mapa del lugar donde os conocisteis, con vuestros nombres y la fecha: un regalo de San Valentín que diseñas en minutos. Desde 29 €, envío incluido.",
    pitch:
      "Para San Valentín, regala el mapa de donde os conocisteis: el bar de la primera cita, la facultad o el pueblo de aquel verano. Marca el punto exacto, escribe vuestros nombres y la fecha, y mira el póster terminado antes de pagar.",
    mockupSlug: "barcelona",
    teaser: "El lugar donde os conocisteis, para el 14 de febrero.",
    onLanding: false,
  },
  {
    slug: "regalo-boda",
    title: "Un regalo de boda que acaba colgado en casa",
    metaTitle: "Regalo de boda original: póster de mapa personalizado | Mapagrama",
    description:
      "El mapa del lugar donde se casan, con sus nombres y la fecha: un regalo de boda personal que los novios van a colgar en casa. Envío a España incluido.",
    pitch:
      "La iglesia, el juzgado o la finca donde se dan el sí, marcada en el mapa, con sus nombres y la fecha en el texto del póster. Un regalo que no va a estar repetido y que acaba en la pared de su casa, no en un armario.",
    mockupSlug: "barcelona",
    teaser: "El lugar del sí, con sus nombres y la fecha.",
  },
  {
    slug: "regalo-nacimiento",
    title: "Un regalo para dar la bienvenida a un bebé",
    metaTitle: "Regalo de nacimiento original: póster de mapa personalizado | Mapagrama",
    description:
      "El mapa de la ciudad donde ha nacido, con su nombre y la fecha: un regalo de nacimiento personal para su habitación. Envío a España incluido.",
    pitch:
      "La ciudad donde ha nacido, con su nombre y la fecha de nacimiento en el texto del póster. Un recuerdo para su habitación que, con los años, le contará de dónde viene.",
    mockupSlug: "gijon",
    teaser: "Su ciudad de nacimiento, con su nombre y la fecha.",
  },
];
