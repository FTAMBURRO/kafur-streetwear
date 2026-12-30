import { Fragment, useEffect, useMemo, useRef } from "react";
import { messages, type Language } from "../../i18n";
import "./home.css";

/**
 * Manifiesto que se lee al ritmo del scroll: el bloque queda clavado en
 * pantalla y las palabras pasan de gris a papel (las clave, en acento) con
 * un leve desenfoque que se disuelve. El progreso se interpola para que la
 * lectura tenga inercia 60fps. La palabra fantasma del fondo acompaña el
 * scroll y la barra fina marca cuánto falta.
 */
export default function ManifestoReveal({ language }: { language: Language }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const copy = messages[language].home;
  const es = language === "es";
  const words = useMemo(() => copy.manifestoText.split(" "), [copy.manifestoText]);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const text = textRef.current;
    if (!section || !text) return;
    const spans = Array.from(text.querySelectorAll<HTMLElement>("span[data-word]"));
    if (!spans.length) return;
    const bar = barRef.current;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      spans.forEach((span) => {
        span.style.opacity = "1";
        span.style.filter = "none";
        span.style.transform = "none";
      });
      if (stage) stage.style.setProperty("--p", "0.5");
      if (bar) bar.style.transform = "scaleX(1)";
      return;
    }

    let raf = 0;
    let current = 0;
    let target = 0;

    const apply = (progress: number) => {
      const count = spans.length;
      spans.forEach((span, index) => {
        const start = (index / count) * 0.72;
        const value = Math.min(Math.max((progress - start) / 0.16, 0), 1);
        const eased = value * value * (3 - 2 * value);
        span.style.opacity = (0.12 + 0.88 * eased).toFixed(3);
        if (eased > 0.985) {
          span.style.filter = "none";
          span.style.transform = "none";
        } else {
          span.style.filter = `blur(${((1 - eased) * 5.5).toFixed(2)}px)`;
          span.style.transform = `translate3d(0, ${((1 - eased) * 0.22).toFixed(3)}em, 0)`;
        }
      });
      if (stage) stage.style.setProperty("--p", progress.toFixed(4));
      if (bar) bar.style.transform = `scaleX(${progress.toFixed(4)})`;
    };

    const tick = () => {
      raf = 0;
      current += (target - current) * 0.16;
      if (Math.abs(target - current) < 0.0008) current = target;
      apply(current);
      if (current !== target) raf = requestAnimationFrame(tick);
    };

    const measure = () => {
      const rect = section.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      target = Math.min(Math.max(-rect.top / Math.max(total, 1), 0), 1);
      if (!raf) raf = requestAnimationFrame(tick);
    };

    // Primer cálculo sin animación desde 0 para no revelar de golpe al cargar.
    const initialRect = section.getBoundingClientRect();
    const initialTotal = initialRect.height - window.innerHeight;
    current = Math.min(Math.max(-initialRect.top / Math.max(initialTotal, 1), 0), 1);
    target = current;
    apply(current);

    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
    };
  }, [language]);

  return (
    <section className="kaf-manifesto" ref={sectionRef} aria-label={es ? "Manifiesto" : "Manifesto"}>
      <div className="kaf-manifesto__stage" ref={stageRef}>
        <span className="kaf-manifesto__ghost" aria-hidden="true">
          {es ? "MIRADA" : "GAZE"}
        </span>
        <div className="kaf-manifesto__top">
          <span className="kaf-eyebrow">03 — {es ? "MANIFIESTO" : "MANIFESTO"}</span>
          <span className="kaf-eyebrow">{copy.manifestoTopRight}</span>
        </div>
        <p className="kaf-manifesto__text" ref={textRef}>
          {words.map((word, index) => {
            const emphasis = word.startsWith("*");
            const clean = word.replace(/\*/g, "");
            return (
              <Fragment key={`${word}-${index}`}>
                <span data-word className={emphasis ? "is-em" : undefined}>
                  {clean}
                </span>{" "}
              </Fragment>
            );
          })}
        </p>
        <div className="kaf-manifesto__bottom">
          <span className="kaf-eyebrow">{copy.manifestoBottomLeft}</span>
          <span className="kaf-eyebrow">{copy.manifestoBottomRight}</span>
        </div>
        <div className="kaf-manifesto__progress" aria-hidden="true">
          <span ref={barRef} />
        </div>
      </div>
    </section>
  );
}
