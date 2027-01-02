import { useEffect, useRef, useState } from "react";
import type { Language } from "../../i18n";
import "./home.css";

const ITEMS: Record<Language, string[]> = {
  es: ["QUE SE NOTE", "PESO REAL", "240 GRAMOS", "HECHO EN BUENOS AIRES", "DROP 001"],
  en: ["LET IT SHOW", "REAL WEIGHT", "240 GRAMS", "MADE IN BUENOS AIRES", "DROP 001"],
};

/**
 * Cinta de lemas con inercia: se mueve sola y acelera (o retrocede) con la
 * velocidad del scroll. En hover se detiene; respeta reduced-motion.
 */
export default function SloganTape({ language }: { language: Language }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const root = rootRef.current;
    const inner = innerRef.current;
    if (!root || !inner) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReduced(true);
      return;
    }
    setReduced(false);

    let raf = 0;
    let last = performance.now();
    let lastScroll = window.scrollY;
    let x = 0;
    let paused = false;
    let inView = false;
    let groupWidth = inner.scrollWidth / 2;

    const onEnter = () => {
      paused = true;
    };
    const onLeave = () => {
      paused = false;
    };
    const onVisibility = () => {
      sync();
    };

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        sync();
      },
      { rootMargin: "80px 0px" },
    );
    io.observe(root);

    root.addEventListener("pointerenter", onEnter);
    root.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);

    // El ancho se mide solo cuando cambia, no en cada cuadro.
    const ro = new ResizeObserver(() => {
      groupWidth = inner.scrollWidth / 2;
    });
    ro.observe(inner);

    const sync = () => {
      const run = inView && document.visibilityState === "visible";
      if (run && !raf) {
        last = performance.now();
        lastScroll = window.scrollY;
        raf = window.requestAnimationFrame(frame);
      }
      if (!run && raf) {
        window.cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const frame = (now: number) => {
      const dt = Math.min(48, now - last) || 16;
      last = now;
      const scrollY = window.scrollY;
      const delta = scrollY - lastScroll;
      lastScroll = scrollY;

      const boost = Math.max(-0.34, Math.min(0.62, delta * 0.018));
      const speed = paused ? 0 : 0.058 + boost;
      x -= speed * dt;

      if (groupWidth > 0) {
        if (x <= -groupWidth) x += groupWidth;
        if (x > 0) x -= groupWidth;
      }
      inner.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0)`;
      raf = window.requestAnimationFrame(frame);
    };
    return () => {
      window.cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      root.removeEventListener("pointerenter", onEnter);
      root.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [language]);

  return (
    <div className="kaf-tape" ref={rootRef} aria-hidden="true">
      <div className="kaf-tape__inner" ref={innerRef}>
        {(reduced ? [0] : [0, 1]).map((copy) => (
          <div className="kaf-tape__group" key={copy}>
            {ITEMS[language].map((item) => (
              <span key={item} className="kaf-tape__item">
                {item} <i>●</i>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
