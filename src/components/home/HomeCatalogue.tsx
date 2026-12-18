import { messages, type Language } from "../../i18n";
import { useRevealRef } from "../motion/useReveal";
import "./home.css";

export type CatalogueItem = {
  id: number;
  code: string;
  name: string;
  tagline: string;
  price: string;
  installment: string;
  color: string;
  image: string;
  alternate: string;
};

const SIZES = ["S", "M", "L", "XL"];

function CataloguePiece({
  piece,
  index,
  language,
  onSelect,
  onQuickAdd,
  remaining,
}: {
  piece: CatalogueItem;
  index: number;
  language: Language;
  onSelect: () => void;
  onQuickAdd: (id: number, size: string) => void;
  remaining: (id: number, size: string) => number;
}) {
  const es = language === "es";
  const t = messages[language];
  const articleRef = useRevealRef<HTMLElement>(index * 90);

  return (
    <article className="kaf-piece" ref={articleRef}>
      <button
        type="button"
        className="kaf-piece__media"
        onClick={onSelect}
        aria-label={`${es ? "Ver" : "View"} ${piece.name} — ${piece.tagline}`}
        data-cursor={es ? "VER" : "VIEW"}
      >
        <img className="kaf-piece__img" src={piece.image} alt={piece.name} loading="lazy" />
        <img className="kaf-piece__alt" src={piece.alternate} alt="" aria-hidden="true" loading="lazy" />
        <span className="kaf-piece__tag">
          {String(index + 1).padStart(2, "0")} / {piece.code}
        </span>
        <span className="kaf-piece__drop">{es ? "EDICIÓN LIMITADA" : "LIMITED RUN"}</span>
        <span className="kaf-piece__quick">
          {es ? "VER PIEZA" : "VIEW PIECE"} <span aria-hidden="true">↗</span>
        </span>
      </button>
      <div className="kaf-piece__row">
        <h3>{piece.name}</h3>
        <span className="kaf-piece__price">{piece.price}</span>
      </div>
      <p className="kaf-piece__tagline">{piece.tagline}</p>
      <p className="kaf-piece__sub">
        <span>
          {piece.color} / {es ? "240 G DE ALGODÓN" : "240G COTTON"}
        </span>
        <b>{piece.installment}</b>
      </p>
      <div className="kaf-piece__buy" role="group" aria-label={`${t.product.quickAdd} ${piece.name}`}>
        <span>{t.product.quickAddLabel}</span>
        <div className="kaf-piece__sizes">
          {SIZES.map((size) => {
            const left = remaining(piece.id, size);
            return (
              <button
                key={size}
                type="button"
                disabled={left <= 0}
                className={left <= 0 ? "is-soldout" : ""}
                onClick={() => onQuickAdd(piece.id, size)}
                data-cursor={es ? "SUMAR" : "ADD"}
                aria-label={`${es ? "Agregar" : "Add"} ${piece.name} — ${t.cart.size} ${size}`}
              >
                {size}
                {left > 0 && left <= 3 ? <small>×{left}</small> : null}
              </button>
            );
          })}
        </div>
      </div>
    </article>
  );
}

/**
 * Catálogo editorial del home: las cuatro piezas como cuatro formas de mirar.
 * Cada ficha se revela al scrollear, alterna la imagen al hover y permite
 * sumar directo a la bolsa eligiendo el talle sin salir del home.
 */
export default function HomeCatalogue({
  language,
  items,
  onSelect,
  onAll,
  onQuickAdd,
  remaining,
}: {
  language: Language;
  items: CatalogueItem[];
  onSelect: (index: number) => void;
  onAll: () => void;
  onQuickAdd: (id: number, size: string) => void;
  remaining: (id: number, size: string) => number;
}) {
  const es = language === "es";
  const copy = messages[language].home;
  const headRef = useRevealRef<HTMLElement>();

  return (
    <section className="kaf-catalogue" aria-labelledby="kaf-catalogue-title">
      <header className="kaf-catalogue__head" ref={headRef}>
        <div className="kaf-catalogue__eyebrow">
          <span className="kaf-eyebrow">{copy.catalogueLabel}</span>
          <span className="kaf-eyebrow">{copy.catalogueLimit}</span>
        </div>
        <div className="kaf-catalogue__title-row">
          <h2 id="kaf-catalogue-title">
            {copy.catalogueTitle}
            <br />
            <em>{copy.catalogueEmphasis}</em>
          </h2>
          <p className="kaf-catalogue__note">{copy.catalogueNote}</p>
        </div>
      </header>

      <div className="kaf-catalogue__grid">
        {items.map((piece, index) => (
          <CataloguePiece
            key={piece.id}
            piece={piece}
            index={index}
            language={language}
            onSelect={() => onSelect(index)}
            onQuickAdd={onQuickAdd}
            remaining={remaining}
          />
        ))}
      </div>

      <button type="button" className="kaf-catalogue__all" onClick={onAll}>
        <span>{copy.catalogueAll}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </section>
  );
}
