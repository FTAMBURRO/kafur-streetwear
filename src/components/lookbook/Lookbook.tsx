import { useEffect, useState } from "react";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
import { money, productColor, productName, products, type Product } from "../../catalogue";
import "./lookbook.css";

type Hotspot = { x: number; y: number };

/** Cada look: una foto full-bleed con puntos sobre la prenda (coords en % del contenedor). */
const looks: { product: Product; image: string; hotspots: Hotspot[] }[] = [
  {
    product: products[0],
    image: products[0].alternate,
    hotspots: [{ x: 52, y: 58 }],
  },
  {
    product: products[1],
    image: products[1].image,
    hotspots: [{ x: 50, y: 46 }],
  },
  {
    product: products[2],
    image: products[2].image,
    hotspots: [{ x: 48, y: 55 }],
  },
  {
    product: products[3],
    image: products[3].image,
    hotspots: [{ x: 55, y: 50 }],
  },
];

function Lookbook({
  addToBag,
  openProduct,
}: {
  addToBag: (id: number, size: string) => void;
  openProduct: (id: number) => void;
}) {
  const { language, t } = useLanguage();
  const [activeLook, setActiveLook] = useState<number | null>(null);
  const [size, setSize] = useState("M");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveLook(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const sheetProduct = activeLook === null ? null : looks[activeLook].product;

  return (
    <main className="lookbook">
      <header className="lookbook__intro">
        <span>{t.lookbook.eyebrow}</span>
        <h1>{t.lookbook.headline.split("\n").map((line, index) => <span key={line}>{index > 0 && <br />}{line}</span>)}</h1>
        <p>{t.lookbook.sub}</p>
        <span className="lookbook__hint">{t.lookbook.hint}</span>
      </header>

      <div className="lookbook__marquee" aria-hidden="true">
        <div className="lookbook__marquee-track">
          {[0, 1].map((copy) => (
            <span key={copy}>
              DROP 001 — DISPONIBLE AHORA — ENVÍOS A TODO EL PAÍS — KAFUR® — HECHO EN BUENOS AIRES —{" "}
            </span>
          ))}
        </div>
      </div>

      {looks.map((look, index) => (
        <section className="look" key={look.product.id} aria-label={`${t.lookbook.look} ${String(index + 1).padStart(2, "0")}`}>
          <img className="look__image" src={look.image} alt={t.product.alt.replace("{name}", productName(look.product.id, t))} />
          <div className="look__meta">
            <span>{t.lookbook.look} {String(index + 1).padStart(2, "0")} / {String(looks.length).padStart(2, "0")}</span>
            <span>{t.lookbook.captionByCode[look.product.code]}</span>
          </div>
          {look.hotspots.map((hotspot, spot) => (
            <button
              key={`${look.product.id}-${spot}`}
              type="button"
              className="look__hotspot"
              style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
              aria-label={`${t.product.view.replace("{name}", productName(look.product.id, t))}`}
              onClick={() => {
                feedback.tap();
                setSize("M");
                setActiveLook(index);
              }}
            >
              <i />
            </button>
          ))}
          <div className="look__price">
            <span>{productName(look.product.id, t)}</span>
            <span>{money(look.product.price, language)}</span>
          </div>
        </section>
      ))}

      {sheetProduct && activeLook !== null && (
        <>
          <button className="look-sheet__backdrop" aria-label={t.nav.close} onClick={() => setActiveLook(null)} />
          <aside className="look-sheet" role="dialog" aria-modal="true" aria-label={productName(sheetProduct.id, t)}>
            <div className="look-sheet__head">
              <span>{sheetProduct.code} / {productColor(sheetProduct.id, t)}</span>
              <button type="button" onClick={() => setActiveLook(null)} aria-label={t.nav.close}>×</button>
            </div>
            <img className="look-sheet__image" src={sheetProduct.image} alt={t.product.alt.replace("{name}", productName(sheetProduct.id, t))} />
            <div className="look-sheet__body">
              <h2>{productName(sheetProduct.id, t)}</h2>
              <p className="look-sheet__price">{money(sheetProduct.price, language)} · {t.product.cotton}</p>
              <span className="look-sheet__label">{t.lookbook.size}</span>
              <div className="look-sheet__sizes">
                {["S", "M", "L", "XL"].map((item) => (
                  <button
                    key={item}
                    type="button"
                    className={size === item ? "is-active" : ""}
                    onClick={() => {
                      feedback.tap();
                      setSize(item);
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="look-sheet__add"
                onClick={() => {
                  addToBag(sheetProduct.id, size);
                  setActiveLook(null);
                }}
              >
                {t.lookbook.addToBag} — {money(sheetProduct.price, language)}
              </button>
              <button
                type="button"
                className="look-sheet__link"
                onClick={() => {
                  openProduct(sheetProduct.id);
                  setActiveLook(null);
                }}
              >
                {t.lookbook.viewPiece}
              </button>
            </div>
          </aside>
        </>
      )}
    </main>
  );
}

export default Lookbook;
