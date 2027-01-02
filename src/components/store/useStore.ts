import { useCallback, useEffect, useRef, useState } from "react";
import { products, SIZES } from "../../catalogue";
import { TEE_MAX, TEE_MIN } from "../../fit";

export type Wash = "original" | "vintage" | "sunFaded";
export type CartItem = { id: number; size: string; quantity: number; wash?: Wash };
export type Stock = Record<number, Record<string, number>>;

const read = <T,>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(window.localStorage.getItem(key) ?? "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* navegación privada: la sesión sigue en memoria */
  }
};

const readCart = (): CartItem[] => {
  const saved = read<unknown>("kafur-cart", []);
  if (!Array.isArray(saved)) return [];
  return (saved as CartItem[]).filter(
    (item) =>
      products.some((product) => product.id === item?.id) &&
      SIZES.includes(item.size) &&
      Number.isInteger(item.quantity) &&
      item.quantity > 0,
  );
};

/** Bolsa y talle: sobreviven a recargar la página o cerrar el navegador. */
export function useStore() {
  const [cart, setCart] = useState<CartItem[]>(readCart);
  const [mySize, setSize] = useState<string | null>(() => {
    const saved = read<string | null>("kafur-size", null);
    return saved && SIZES.includes(saved) ? saved : null;
  });
  /** Ancho en cm de una remera propia, medida una vez en la guía de talles. */
  const [myTee, setMyTee] = useState<number | null>(() => {
    const saved = read<unknown>("kafur-tee", null);
    return Number.isInteger(saved) && (saved as number) >= TEE_MIN && (saved as number) <= TEE_MAX ? (saved as number) : null;
  });
  const [stock, setStock] = useState<Stock>(() => Object.fromEntries(products.map((p) => [p.id, p.stock])));

  useEffect(() => write("kafur-cart", cart), [cart]);
  useEffect(() => write("kafur-size", mySize), [mySize]);
  useEffect(() => write("kafur-tee", myTee), [myTee]);

  const refreshStock = useCallback(async () => {
    try {
      const response = await fetch("/api/stock");
      const data = (await response.json()) as { ok?: boolean; stock?: Stock };
      if (response.ok && data.ok && data.stock) setStock(data.stock);
    } catch {
      /* sin servidor: queda el stock de products.json */
    }
  }, []);
  useEffect(() => void refreshStock(), [refreshStock]);

  const inCart = (id: number, size: string) =>
    cart.filter((item) => item.id === id && item.size === size).reduce((sum, item) => sum + item.quantity, 0);
  const remaining = (id: number, size: string) => Math.max(0, (stock[id]?.[size] ?? 0) - inCart(id, size));
  const available = (id: number, size: string) => stock[id]?.[size] ?? 0;

  /** Devuelve false si ya no queda ese talle. */
  const add = (id: number, size: string, wash: Wash = "original") => {
    if (remaining(id, size) <= 0) return false;
    setCart((prev) => {
      const index = prev.findIndex((item) => item.id === id && item.size === size && (item.wash ?? "original") === wash);
      if (index < 0) return [...prev, { id, size, quantity: 1, wash }];
      return prev.map((item, i) => (i === index ? { ...item, quantity: item.quantity + 1 } : item));
    });
    return true;
  };

  const update = (target: CartItem, quantity: number) => {
    if (quantity > target.quantity && remaining(target.id, target.size) <= 0) return;
    const same = (item: CartItem) => item.id === target.id && item.size === target.size && item.wash === target.wash;
    setCart((prev) => (quantity > 0 ? prev.map((item) => (same(item) ? { ...item, quantity } : item)) : prev.filter((item) => !same(item))));
  };

  const count = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = cart.reduce((sum, item) => sum + item.quantity * (products.find((p) => p.id === item.id)?.price ?? 0), 0);

  return { cart, count, subtotal, add, update, clear: () => setCart([]), mySize, setSize, myTee, setMyTee, remaining, available, refreshStock };
}
export type Store = ReturnType<typeof useStore>;

/** Índice de la foto centrada en una tira con scroll horizontal. */
export function useStrip(total: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useEffect(() => {
    const strip = ref.current;
    if (!strip) return;
    const onScroll = () => {
      const width = strip.clientWidth || 1;
      setActive(Math.max(0, Math.min(total - 1, Math.round(strip.scrollLeft / width))));
    };
    strip.addEventListener("scroll", onScroll, { passive: true });
    return () => strip.removeEventListener("scroll", onScroll);
  }, [total]);
  const go = (index: number) => {
    const strip = ref.current;
    strip?.scrollTo({ left: strip.clientWidth * index, behavior: "smooth" });
  };
  return { ref, active, go };
}

/** La persiana del local se levanta con el dedo: su altura sigue al scroll y
 *  una vez abierta no vuelve a bajar. Escribe --open (0 a 1) en el elemento. */
export function useOpenOnScroll<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.style.setProperty("--open", "1");
      return;
    }
    let raf = 0;
    let best = 0;
    const measure = () => {
      raf = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Empieza a abrir al asomar un cuarto y termina cuando ocupa la pantalla.
      const travel = Math.min(rect.height, vh) * 0.62;
      const progress = Math.max(0, Math.min(1, (vh - rect.top - rect.height * 0.22) / travel));
      if (progress <= best) return;
      best = progress > 0.96 ? 1 : progress;
      el.style.setProperty("--open", best.toFixed(3));
      if (best === 1) stop();
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    const stop = () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
    // Un respiro para que la persiana se vea baja antes de abrir la primera.
    const first = window.setTimeout(measure, 450);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.clearTimeout(first);
      if (raf) cancelAnimationFrame(raf);
      stop();
    };
  }, []);
  return ref;
}
