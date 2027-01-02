export type Drop001Language = "es" | "en";

type LocalizedCopy = Record<Drop001Language, string>;

export type Drop001Look = {
  id: string;
  eyebrow: LocalizedCopy;
  title: LocalizedCopy;
  description: LocalizedCopy;
  image: string;
  alt: LocalizedCopy;
  productId: number | null;
  focalPoint: [number, number];
};

export const drop001Looks: Drop001Look[] = [
  {
    id: "look-black",
    eyebrow: { es: "BUENOS AIRES / 2025", en: "BUENOS AIRES / 2025" },
    title: { es: "KAFUR®", en: "KAFUR®" },
    description: { es: "UNA MIRADA PROPIA.", en: "A POINT OF VIEW." },
    image: "/assets/drop001/look-black.webp",
    alt: {
      es: "Modelo con remera oversized negra en arquitectura brutalista",
      en: "Model wearing an oversized black T-shirt in brutalist architecture",
    },
    productId: null,
    focalPoint: [0.5, 0.42],
  },
  {
    id: "look-white",
    eyebrow: { es: "DROP 001 — PRIMERA TANDA", en: "DROP 001 — FIRST RUN" },
    title: { es: "DROP 001", en: "DROP 001" },
    description: { es: "{COUNT} REMERAS. CERO RELLENO.", en: "{COUNT} TEES. ZERO FILLER." },
    image: "/assets/drop001/look-white.webp",
    alt: {
      es: "Modelo con remera oversized blanca en una calle de Buenos Aires",
      en: "Model wearing an oversized white T-shirt on a Buenos Aires street",
    },
    productId: null,
    focalPoint: [0.5, 0.4],
  },
  {
    id: "look-charcoal",
    eyebrow: { es: "PESO / FORMA / ACTITUD", en: "WEIGHT / SHAPE / ATTITUDE" },
    title: { es: "NO ES SOLO UNA REMERA.", en: "NOT JUST A T-SHIRT." },
    description: { es: "OVERSIZED. HECHA PARA OCUPAR LUGAR.", en: "OVERSIZED. MADE TO TAKE UP SPACE." },
    image: "/assets/drop001/look-charcoal.webp",
    alt: {
      es: "Modelo con remera oversized washed charcoal",
      en: "Model wearing a washed charcoal oversized T-shirt",
    },
    productId: null,
    focalPoint: [0.47, 0.38],
  },
  {
    id: "look-detail",
    eyebrow: { es: "DETALLE / ESTAMPA", en: "DETAIL / PRINT" },
    title: { es: "ARTE PARA LLEVAR PUESTO.", en: "ART YOU CAN WEAR." },
    description: { es: "240 GRAMOS. GRÁFICA ORIGINAL.", en: "240 GRAMS. ORIGINAL GRAPHIC." },
    image: "/assets/drop001/look-detail.webp",
    alt: {
      es: "Detalle de tela negra y estampa abstracta en marfil y rojo oscuro",
      en: "Detail of black fabric with an abstract ivory and dark-red print",
    },
    productId: null,
    focalPoint: [0.62, 0.5],
  },
];

export const drop001Closing = {
  eyebrow: { es: "DROP 001 / A LA VENTA", en: "DROP 001 / AVAILABLE NOW" },
  title: { es: "NO LO PIENSES TANTO.", en: "DON'T OVERTHINK IT." },
  description: { es: "{n} PIEZAS — HECHO EN BUENOS AIRES", en: "{n} PIECES — MADE IN BUENOS AIRES" },
} satisfies Record<string, LocalizedCopy>;
