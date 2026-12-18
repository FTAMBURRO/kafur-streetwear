import { useEffect, useMemo, useRef } from "react";
import { messages, type Language } from "../../i18n";
import "./home.css";

/**
 * Manifiesto que se lee al ritmo del scroll: el bloque queda clavado en
 * pantalla y las palabras pasan de gris a papel (las clave, en ember) a
 * medida que avanzás. Una barra fina marca cuánto falta.
 */
export default function ManifestoReveal({ language }: { language: Language }) {
  const sectionRef = useRef<HTMLElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const copy = messages[language].home;
  const es = language === "es";
  const words = useMemo(() => copy.manifestoText.split(" "), [copy.manifestoText]);

  useEffect(() => {
    const section = sectionRef.current;
    const text = textRef.current;
    if (!section || !text) return;
    const spans = Array.from(text.querySelectorAll<HTMLElement>("span[data-word]"));
    if (!spans.length) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      spans.forEach((span) => {
        span.style.opacity = "1";
      });
      if (barRef.current) barRef.current.style.transform = "scaleX(1)";
      return;
    }

    let ticking = false;
    const update = () => {
      ticking = false;
      const rect = section.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      const progress = Math.min(Math.max(-rect.top / Math.max(total, 1), 0), 1);
      const count = spans.length;
      spans.forEach((span, index) => {
        const start = (index / count) * 0.74;
        const value = Math.min(Math.max((progress - start) / 0.14, 0), 1);
        span.style.opacity = String(0.13 + 0.87 * value);
      });
      if (barRef.current) barRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [language]);

  return (
    <section className="kaf-manifesto" ref={sectionRef} aria-label={es ? "Manifiesto" : "Manifesto"}>
      <div className="kaf-manifesto__stage">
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
              <span key={`${word}-${index}`} data-word className={emphasis ? "is-em" : undefined}>
                {clean}{" "}
              </span>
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
