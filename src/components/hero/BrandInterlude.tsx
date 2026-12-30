import { useEffect, useRef } from "react";
import { useLanguage } from "../../i18n";
import InterludeField from "./InterludeField";
import "./brand-interlude.css";

/**
 * KAFUR — interludio de marca "Para los que miran".
 * Reemplaza al logo cromado: un póster amarillo full-bleed que sube como
 * cortina sobre el hero y queda clavado mientras el scroll mueve las dos
 * líneas en direcciones opuestas y gira la estrella. Cero texto de más.
 */
export default function BrandInterlude() {
  const { t } = useLanguage();
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      section.style.setProperty("--p", "0.5");
      return;
    }

    let frame = 0;
    const paint = () => {
      frame = 0;
      const rect = section.getBoundingClientRect();
      const scrollable = Math.max(rect.height - window.innerHeight, 1);
      // 0 cuando el panel queda clavado arriba, 1 cuando se suelta.
      const p = Math.min(Math.max(-rect.top / scrollable, 0), 1);
      section.style.setProperty("--p", p.toFixed(4));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    paint();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <section className="brand-interlude" ref={sectionRef} aria-labelledby="brand-interlude-title">
      <div className="brand-interlude__stage">
        <InterludeField />
        <div className="brand-interlude__top" aria-hidden="true">
          <span>{t.interlude.eyebrow}</span>
          <span>{t.interlude.topRight}</span>
        </div>

        <h2 className="brand-interlude__sr" id="brand-interlude-title">
          {t.interlude.sr}
        </h2>

        <div className="brand-interlude__type" aria-hidden="true">
          <span className="brand-interlude__line brand-interlude__line--a">{t.interlude.line1}</span>
          <span className="brand-interlude__line brand-interlude__line--b">
            {t.interlude.line2}
            <svg className="brand-interlude__star" viewBox="0 0 100 100" focusable="false">
              <path d="M50 0c3.6 29.5 20.5 46.4 50 50-29.5 3.6-46.4 20.5-50 50C46.4 70.5 29.5 53.6 0 50 29.5 46.4 46.4 29.5 50 0Z" />
            </svg>
          </span>
        </div>

        <div className="brand-interlude__bottom">
          <p>{t.interlude.note}</p>
          <span className="brand-interlude__scroll" aria-hidden="true">
            {t.interlude.scroll} <i>↓</i>
          </span>
        </div>
      </div>
    </section>
  );
}
