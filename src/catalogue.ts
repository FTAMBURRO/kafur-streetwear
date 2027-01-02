import { messages, type Language } from "./i18n";
import store from "./data/products.json";

/**
 * Catálogo KAFUR. Todo lo que cambia (precio, stock, textos, cuántas remeras hay)
 * vive en data/products.json. Las fotos se toman solas de src/fotos/<CÓDIGO>/:
 * si la carpeta está vacía se usan las de muestra.
 */
export const photos = {
  campaign: "https://images.unsplash.com/photo-1635650804060-bb009bcb2ea5?auto=format&fit=crop&w=1600&q=88",
  about: "https://images.unsplash.com/photo-1705944910791-887c4ed535c8?auto=format&fit=crop&w=1400&q=88",
};

export type Photo = { src: string; at?: string; zoom?: number };
type Copy = { name: string; color: string; tagline: string; description: string };

export type Product = {
  id: number;
  code: string;
  slug: string;
  /** Nombre en inglés: lo usa la estampa del visor 3D. */
  name: string;
  price: number;
  swatch: string;
  stock: Record<string, number>;
  photos: Photo[];
  image: string;
  alternate: string;
  copy: Record<Language, Copy>;
};

const ownPhotos = import.meta.glob("./fotos/*/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}", {
  eager: true,
  query: "?url",
  import: "default",
}) as Record<string, string>;

const photosOf = (code: string, sample: Photo[]): Photo[] => {
  const own = Object.keys(ownPhotos)
    .filter((path) => path.startsWith(`./fotos/${code}/`))
    .sort((a, b) => a.localeCompare(b, "es", { numeric: true }))
    .map((path) => ({ src: ownPhotos[path] }));
  return own.length ? own : sample;
};

export const SIZES: string[] = store.sizes;
/** Ancho de cada talle, de axila a axila, en centímetros. */
export const MEASURES: Record<string, number> = store.chestCm;

export const products: Product[] = store.products.map((item) => {
  const gallery = photosOf(item.code, item.samplePhotos);
  return {
    id: item.id,
    code: item.code,
    slug: item.code.toLowerCase(),
    name: item.en.name,
    price: item.price,
    swatch: item.swatch,
    stock: item.stock,
    photos: gallery,
    image: gallery[0]?.src ?? "/assets/kafur-logo.webp",
    alternate: (gallery[1] ?? gallery[0])?.src ?? "/assets/kafur-logo.webp",
    copy: { es: item.es, en: item.en },
  };
});

export const money = (value: number, language: Language) =>
  new Intl.NumberFormat(language === "es" ? "es-AR" : "en-US", {
    style: "currency",
    currency: "ARS",
    maximumFractionDigits: 0,
  }).format(value);

export const productCopy = (id: number, language: Language): Copy =>
  (products.find((product) => product.id === id) ?? products[0]).copy[language];

type T = (typeof messages)[Language];
const languageOf = (t: T): Language => (t === messages.en ? "en" : "es");
export const productName = (id: number, t: T) => productCopy(id, languageOf(t)).name;
export const productColor = (id: number, t: T) => productCopy(id, languageOf(t)).color;
