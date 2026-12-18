import { useEffect, useRef } from "react";
import { useLanguage } from "../../i18n";
import "./wall-hero.css";

/**
 * KAFUR — hero principal "El muro".
 * La imagen del muro con el símbolo pintado y el póster amarillo se muestra
 * tal cual, a pantalla completa, sin filtros ni capas encima. Debajo, una
 * base negra con el mensaje del drop y el botón directo a los productos.
 * El interludio amarillo sube por encima como una cortina (ver
 * brand-interlude.css) mientras el hero queda clavado.
 */
export default function WallHero({ onShop }: { onShop: () => void }) {
  const { t } = useLanguage();
  const ctaRef = useRef<HTMLButtonElement>(null);

  // Botón magnético: sigue apenas al puntero y vuelve solo. Solo puntero fino.
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    let hovering = false;

    const paint = () => {
      x += (targetX - x) * 0.16;
      y += (targetY - y) * 0.16;
      cta.style.setProperty("--mx", `${x.toFixed(2)}px`);
      cta.style.setProperty("--my", `${y.toFixed(2)}px`);
      const settled = Math.abs(targetX - x) < 0.15 && Math.abs(targetY - y) < 0.15;
      frame = settled && !hovering ? 0 : requestAnimationFrame(paint);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onMove = (event: PointerEvent) => {
      const rect = cta.getBoundingClientRect();
      targetX = (event.clientX - (rect.left + rect.width / 2)) * 0.14;
      targetY = (event.clientY - (rect.top + rect.height / 2)) * 0.26;
      hovering = true;
      schedule();
    };
    const onLeave = () => {
      hovering = false;
      targetX = 0;
      targetY = 0;
      schedule();
    };

    cta.addEventListener("pointermove", onMove);
    cta.addEventListener("pointerleave", onLeave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      cta.removeEventListener("pointermove", onMove);
      cta.removeEventListener("pointerleave", onLeave);
      cta.style.removeProperty("--mx");
      cta.style.removeProperty("--my");
    };
  }, []);

  return (
    <div className="wall-hero-pin">
      <section className="wall-hero" aria-labelledby="wall-hero-title">
        <div className="wall-hero__stage">
          <img
            className="wall-hero__img"
            src="/assets/kafur-wall.png"
            alt={t.hero.alt}
            fetchPriority="high"
            decoding="async"
          />
          <div className="wall-hero__veil" aria-hidden="true" />
          <div className="wall-hero__tags">
            <span className="wall-hero__tag wall-hero__tag--accent">
              <i aria-hidden="true" />
              {t.hero.tag}
            </span>
            <span className="wall-hero__tag wall-hero__tag--ink">{t.hero.city}</span>
          </div>
          <span className="wall-hero__scroll" aria-hidden="true">
            {t.hero.scroll}
            <i />
          </span>
        </div>

        <div className="wall-hero__dock">
          <div className="wall-hero__copy">
            <span className="wall-hero__eyebrow">{t.hero.eyebrow}</span>
            <h1 className="wall-hero__title" id="wall-hero-title">
              {t.hero.title} <em>{t.hero.emphasis}</em>
            </h1>
          </div>
          <div className="wall-hero__action">
            <span className="wall-hero__meta">{t.hero.meta}</span>
            <button
              ref={ctaRef}
              type="button"
              className="wall-hero__cta"
              onClick={onShop}
              data-cursor={t.hero.cursor}
            >
              <span className="wall-hero__cta-label">{t.hero.cta}</span>
              <span className="wall-hero__cta-arrow" aria-hidden="true">
                ↗
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
