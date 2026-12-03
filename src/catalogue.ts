import { useLanguage, type Language } from "./i18n";

export const photos = {
  campaign: "https://images.unsplash.com/photo-1635650804060-bb009bcb2ea5?auto=format&fit=crop&w=1600&q=88",
  about: "https://images.unsplash.com/photo-1705944910791-887c4ed535c8?auto=format&fit=crop&w=1400&q=88",
  editorial: "https://images.unsplash.com/photo-1635650804483-2a77a8c9e728?auto=format&fit=crop&w=1400&q=88",
};

export type Product = {
  id: number;
  code: string;
  name: string;
  price: number;
  color: string;
  swatch: string;
  cardColor: string;
  cardFocus: string;
  image: string;
  alternate: string;
};

export const products: Product[] = [
  {
    id: 1,
    code: "KFR-001",
    name: "OBSERVATION",
    price: 58000,
    color: "OFF WHITE",
    swatch: "#ece9dc",
    cardColor: "#2f7d57",
    cardFocus: "50% 32%",
    image: "https://images.unsplash.com/photo-1615525694019-4a674aca7783?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1559697242-a465f2578a95?auto=format&fit=crop&w=1000&q=88",
  },
  {
    id: 2,
    code: "KFR-002",
    name: "ALL EYES ON NOTHING",
    price: 62000,
    color: "WASHED BLACK",
    swatch: "#3a3835",
    cardColor: "#2b4cc0",
    cardFocus: "50% 28%",
    image: "https://images.unsplash.com/photo-1661110546797-d86cc72a2765?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1518590713842-629f89f09c9f?auto=format&fit=crop&w=1000&q=88",
  },
  {
    id: 3,
    code: "KFR-003",
    name: "AFTERIMAGE",
    price: 58000,
    color: "BONE",
    swatch: "#ded7c7",
    cardColor: "#c23f7c",
    cardFocus: "50% 30%",
    image: "https://images.unsplash.com/photo-1657779650831-2e2b6d5fa314?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1659522761084-79196b64abe4?auto=format&fit=crop&w=1000&q=88",
  },
  {
    id: 4,
    code: "KFR-004",
    name: "DIVINE ERROR",
    price: 64000,
    color: "BLACK",
    swatch: "#111110",
    cardColor: "#7a1f22",
    cardFocus: "50% 26%",
    image: "https://images.unsplash.com/photo-1778759335271-91d85dacaf96?auto=format&fit=crop&w=1000&q=88",
    alternate: "https://images.unsplash.com/photo-1618453292507-4959ece6429e?auto=format&fit=crop&w=1000&q=88",
  },
];

export const money = (value: number, language: Language) =>
  new Intl.NumberFormat(language === "es" ? "es-AR" : "en-US", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);

export const productName = (id: number, t: ReturnType<typeof useLanguage>["t"]) =>
  [t.productNames.observation, t.productNames.eyes, t.productNames.afterimage, t.productNames.divine][id - 1] ?? "";

export const productColor = (id: number, t: ReturnType<typeof useLanguage>["t"]) =>
  [t.colors.offWhite, t.colors.washedBlack, t.colors.bone, t.colors.black][id - 1] ?? "";
