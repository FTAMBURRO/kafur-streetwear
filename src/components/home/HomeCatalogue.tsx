import { useEffect, useRef, useState } from "react";
import { SIZES } from "../../catalogue";
import { messages, type Language } from "../../i18n";
import { useMagnetic } from "../motion/useMagnetic";
import { useRevealRef } from "../motion/useReveal";
import Shutter from "../shutter/Shutter";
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

function CataloguePiece({
  piece,
  index,
  language,
  onSelect,
  onQuickAdd,
  remaining,
  mySize,
}: {
  piece: CatalogueItem;
  index: number;
  language: Language;
  onSelect: () => void;
  onQuickAdd: (id: number, size: string) => void;
  remaining: (id: number, size: string) => number;
  mySize: string | null;
}) {
  const es = language === "es";
  const t = messages[language];
  const articleRef = useRevealRef<HTMLElement>(index * 90);
  const soldOut = SIZES.every((size) => remaining(piece.id, size) <= 0);
  const [added, setAdded] = useState<string | null>(null);
  const addedTimer = useRef(0);

  useEffect(() => () => window.clearTimeout(addedTimer.current), []);

  const quickAdd = (size: string) => {
    onQuickAdd(piece.id, size);
    setAdded(size);
    window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAdded(null), 950);
  };

  // Tilt 3D + spotlight que sigue al puntero sobre la foto. Solo puntero fino,
  // sin reduced-motion; en touch la ficha queda quieta y táctil.
  useEffect(() => {
    const el = articleRef.current;
    if (!el) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const media = el.querySelector<HTMLElement>(".kaf-piece__media");
    if (!media) return;

    let raf = 0;
    let active = false;
    let rx = 0;
    let ry = 0;
    let px = 50;
    let py = 45;
    let trx = 0;
    let try_ = 0;
    let tpx = 50;
    let tpy = 45;

    const paint = () => {
      rx += (trx - rx) * 0.13;
      ry += (try_ - ry) * 0.13;
      px += (tpx - px) * 0.2;
      py += (tpy - py) * 0.2;
      media.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
      media.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
      media.style.setProperty("--px", `${px.toFixed(1)}%`);
      media.style.setProperty("--py", `${py.toFixed(1)}%`);
      const settled =
        Math.abs(trx - rx) < 0.04 &&
        Math.abs(try_ - ry) < 0.04 &&
        Math.abs(tpx - px) < 0.15 &&
        Math.abs(tpy - py) < 0.15;
      raf = settled && !active ? 0 : requestAnimationFrame(paint);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = media.getBoundingClientRect();
      const nx = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
      const ny = Math.min(Math.max((event.clientY - rect.top) / rect.height, 0), 1);
      trx = (0.5 - ny) * 7;
      try_ = (nx - 0.5) * 8;
      tpx = nx * 100;
      tpy = ny * 100;
      active = true;
      el.classList.add("is-tilting");
      schedule();
    };
    const onLeave = () => {
      active = false;
      trx = 0;
      try_ = 0;
      el.classList.remove("is-tilting");
      schedule();
    };

    media.addEventListener("pointermove", onMove);
    media.addEventListener("pointerleave", onLeave);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      media.removeEventListener("pointermove", onMove);
      media.removeEventListener("pointerleave", onLeave);
      el.classList.remove("is-tilting");
      media.style.removeProperty("--rx");
      media.style.removeProperty("--ry");
      media.style.removeProperty("--px");
      media.style.removeProperty("--py");
    };
  }, [articleRef]);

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
        <Shutter className={`shutter--piece ${soldOut ? "is-closed" : ""}`} mark={!soldOut}>
          {soldOut ? <span className="shutter__sign">{es ? "SIN STOCK" : "SOLD OUT"}</span> : null}
        </Shutter>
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
        <span>{t.product.quickAddLabel}{mySize && <em> / {es ? "TU TALLE" : "YOUR SIZE"}: {mySize}{remaining(piece.id, mySize) <= 0 ? (es ? ", NO QUEDA" : ", NONE LEFT") : ""}</em>}</span>
        <div className="kaf-piece__sizes">
          {SIZES.map((size) => {
            const left = remaining(piece.id, size);
            return (
              <button
                key={size}
                type="button"
                disabled={left <= 0}
                className={`${left <= 0 ? "is-soldout" : added === size ? "is-added" : ""} ${mySize === size ? "is-mine" : ""}`.trim()}
                onClick={() => quickAdd(size)}
                data-cursor={es ? "SUMAR" : "ADD"}
                aria-label={`${es ? "Agregar" : "Add"} ${piece.name} — ${t.cart.size} ${size}${mySize === size ? (es ? ", tu talle" : ", your size") : ""}`}
              >
                {added === size ? "✓" : size}
                {left > 0 && left <= 3 && added !== size ? <small>×{left}</small> : null}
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
  mySize,
}: {
  language: Language;
  items: CatalogueItem[];
  onSelect: (index: number) => void;
  onAll: () => void;
  onQuickAdd: (id: number, size: string) => void;
  remaining: (id: number, size: string) => number;
  mySize: string | null;
}) {
  const es = language === "es";
  const copy = messages[language].home;
  const headRef = useRevealRef<HTMLElement>();
  const allRef = useMagnetic<HTMLButtonElement>(0.07);
  const gridRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  // En mobile el catálogo es una barra horizontal con snap: sincronizamos el
  // contador y los puntos con la pieza que queda centrada.
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    let raf = 0;
    const measure = () => {
      raf = 0;
      const children = grid.children;
      if (children.length < 2) return;
      const step =
        (children[1] as HTMLElement).offsetLeft - (children[0] as HTMLElement).offsetLeft;
      if (step <= 0) return;
      const index = Math.max(0, Math.min(items.length - 1, Math.round(grid.scrollLeft / step)));
      setActive((current) => (current === index ? current : index));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    grid.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      grid.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [items.length]);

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

      <div className="kaf-catalogue__swipe" aria-hidden="true">
        <span>{copy.catalogueSwipe}</span>
        <span className="kaf-catalogue__dots">
          {items.map((piece, index) => (
            <i key={piece.id} className={index === active ? "is-active" : ""} />
          ))}
        </span>
        <b>
          {String(active + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
        </b>
      </div>

      <div className="kaf-catalogue__grid" ref={gridRef}>
        {items.map((piece, index) => (
          <CataloguePiece
            key={piece.id}
            piece={piece}
            index={index}
            language={language}
            onSelect={() => onSelect(index)}
            onQuickAdd={onQuickAdd}
            remaining={remaining}
            mySize={mySize}
          />
        ))}
      </div>

      <button ref={allRef} type="button" className="kaf-catalogue__all" onClick={onAll}>
        <span>{copy.catalogueAll}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </section>
  );
}
