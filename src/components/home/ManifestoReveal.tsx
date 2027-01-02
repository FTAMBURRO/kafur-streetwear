import { Fragment, useEffect, useMemo, useRef } from "react";
import { messages, type Language } from "../../i18n";
import { trackSection } from "../motion/trackSection";
import "./home.css";

/**
 * Manifiesto que se lee al ritmo del scroll: el bloque queda clavado en
 * pantalla y las palabras pasan de gris a papel (las clave, en acento) con
 * un leve ascenso. El progreso se interpola para que la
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
        span.style.transform = "none";
      });
      if (stage) stage.style.setProperty("--p", "0.5");
      if (bar) bar.style.transform = "scaleX(1)";
      return;
    }

    const shown: number[] = [];
    let raf = 0;
    let current = 0;
    let target = 0;

    const apply = (progress: number) => {
      const count = spans.length;
      spans.forEach((span, index) => {
        const start = (index / count) * 0.72;
        const value = Math.min(Math.max((progress - start) / 0.16, 0), 1);
        if (shown[index] === value) return;
        shown[index] = value;
        const eased = value * value * (3 - 2 * value);
        span.style.opacity = (0.12 + 0.88 * eased).toFixed(3);
        span.style.transform = eased > 0.985 ? "none" : `translateY(${((1 - eased) * 0.22).toFixed(3)}em)`;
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

    // La primera vez se pinta directo, para no revelar de golpe al cargar.
    let first = true;
    const untrack = trackSection(section, (progress) => {
      target = progress;
      if (first) {
        first = false;
        current = progress;
        apply(progress);
      } else if (!raf) raf = requestAnimationFrame(tick);
    });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      untrack();
    };
  }, [language]);

  return (
    <section className="kaf-manifesto" ref={sectionRef} aria-label={es ? "Manifiesto" : "Manifesto"}>
      <div className="kaf-manifesto__stage" ref={stageRef}>
        <span className="kaf-manifesto__ghost" aria-hidden="true">
          {es ? "MIRADA" : "GAZE"}
        </span>
        <div className="kaf-manifesto__top">
          <span className="kaf-eyebrow">{es ? "MANIFIESTO" : "MANIFESTO"}</span>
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
