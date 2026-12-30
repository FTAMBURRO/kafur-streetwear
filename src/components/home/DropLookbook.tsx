import { useLanguage, type Language } from "../../i18n";
import { drop001Looks } from "../../data/drop001";
import { useMagnetic } from "../motion/useMagnetic";
import { useRevealRef } from "../motion/useReveal";
import "./drop-lookbook.css";

/**
 * KAFUR — DROP 001 / lookbook editorial.
 * Reemplaza al carrusel 360: sin giros ni scroll secuestrado. Cuatro spreads
 * alternados (foto + número gigante + título), con revelado por máscara,
 * zoom al hover y un único CTA claro a los productos. Mucho menos texto.
 */

type Look = (typeof drop001Looks)[number];

function LookRow({
  look,
  index,
  total,
  language,
  labels,
  onShop,
}: {
  look: Look;
  index: number;
  total: number;
  language: Language;
  labels: { look: string; pick: string; cursor: string };
  onShop: () => void;
}) {
  const rowRef = useRevealRef<HTMLElement>(0);
  const copyRef = useRevealRef<HTMLDivElement>(140);
  const number = String(index + 1).padStart(2, "0");
  const totalText = String(total).padStart(2, "0");

  return (
    <article
      className={`drop-lookbook__look drop-lookbook__look--${index % 2 === 0 ? "a" : "b"}`}
      ref={rowRef}
    >
      <button
        type="button"
        className="drop-lookbook__media"
        onClick={onShop}
        aria-label={`${labels.pick} — ${look.title[language]}`}
        data-cursor={labels.cursor}
      >
        <img src={look.image} alt={look.alt[language]} loading="lazy" decoding="async" />
        <span className="drop-lookbook__code">
          {labels.look} {number} / {totalText}
        </span>
        <span className="drop-lookbook__pick" aria-hidden="true">
          {labels.pick} ↗
        </span>
      </button>

      <div className="drop-lookbook__copy" ref={copyRef}>
        <span className="drop-lookbook__index" aria-hidden="true">
          {number}
        </span>
        <span className="drop-lookbook__kicker">{look.eyebrow[language]}</span>
        <h3>{look.title[language]}</h3>
      </div>
    </article>
  );
}

export default function DropLookbook({ onShop }: { onShop: () => void }) {
  const { language, t } = useLanguage();
  const headRef = useRevealRef<HTMLElement>(0);
  const footRef = useRevealRef<HTMLDivElement>(80);
  const ctaRef = useMagnetic<HTMLButtonElement>(0.1);
  const total = drop001Looks.length;
  const labels = { look: t.dropLookbook.look, pick: t.dropLookbook.pick, cursor: t.dropLookbook.cursor };

  return (
    <section className="drop-lookbook" aria-labelledby="drop-lookbook-title">
      <header className="drop-lookbook__head" ref={headRef}>
        <div className="drop-lookbook__top">
          <span className="drop-lookbook__eyebrow">{t.dropLookbook.eyebrow}</span>
          <span className="drop-lookbook__count" aria-hidden="true">
            ({String(total).padStart(2, "0")})
          </span>
        </div>
        <h2 className="drop-lookbook__title" id="drop-lookbook-title">
          <span>{t.dropLookbook.title}</span>
          <em>{t.dropLookbook.emphasis}</em>
        </h2>
        <div className="drop-lookbook__sub">
          <p>{t.dropLookbook.note}</p>
          <span>{t.dropLookbook.meta}</span>
        </div>
      </header>

      <div className="drop-lookbook__looks">
        {drop001Looks.map((look, index) => (
          <LookRow
            key={look.id}
            look={look}
            index={index}
            total={total}
            language={language}
            labels={labels}
            onShop={onShop}
          />
        ))}
      </div>

      <div className="drop-lookbook__foot" ref={footRef}>
        <span className="drop-lookbook__foot-note">{t.dropLookbook.ctaNote}</span>
        <button
          ref={ctaRef}
          type="button"
          className="drop-lookbook__cta"
          onClick={onShop}
          data-cursor={t.dropLookbook.cursor}
        >
          <span>{t.dropLookbook.cta}</span>
          <span aria-hidden="true">↗</span>
        </button>
      </div>
    </section>
  );
}
