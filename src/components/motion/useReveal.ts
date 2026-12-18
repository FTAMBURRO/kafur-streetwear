import { useEffect, useRef } from "react";

/**
 * Revela un elemento cuando entra en pantalla (IntersectionObserver).
 * Agrega `.reveal` + `.is-in`; el estilo vive en index.css.
 * Devuelve un ref para colgar en el elemento real (no envuelve ni rompe grids).
 */
export function useRevealRef<T extends HTMLElement>(delay = 0, variant?: string) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (delay) el.style.setProperty("--reveal-delay", `${delay}ms`);
    if (variant) el.classList.add(`reveal--${variant}`);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.classList.add("reveal", "is-in");
      return;
    }
    el.classList.add("reveal");
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting) {
          el.classList.add("is-in");
          observer.unobserve(el);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -6% 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [delay, variant]);

  return ref;
}
