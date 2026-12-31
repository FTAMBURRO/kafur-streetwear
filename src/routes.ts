import { products } from "./catalogue";

export type Page = "home" | "shop" | "product" | "collections" | "about" | "lookbook" | "checkout" | "thanks";

const BASE = new URL(import.meta.env.BASE_URL, window.location.origin).pathname.replace(/\/$/, "");
const PATHS: Record<Exclude<Page, "product">, string> = {
  home: "/",
  shop: "/tienda",
  lookbook: "/lookbook",
  collections: "/colecciones",
  about: "/la-marca",
  checkout: "/pagar",
  thanks: "/gracias",
};

export const pathFor = (page: Page, id: number) =>
  BASE + (page === "product" ? `/remera/${products.find((p) => p.id === id)?.slug ?? products[0].slug}` : PATHS[page]);

export function readRoute(): { page: Page; id: number } {
  const path = window.location.pathname.slice(BASE.length).replace(/\/$/, "") || "/";
  const slug = /^\/remera\/([^/]+)$/.exec(path)?.[1]?.toLowerCase();
  if (slug) {
    const product = products.find((p) => p.slug === slug);
    return product ? { page: "product", id: product.id } : { page: "shop", id: products[0].id };
  }
  const found = (Object.keys(PATHS) as (keyof typeof PATHS)[]).find((page) => PATHS[page] === path);
  return { page: found ?? "home", id: products[0].id };
}
