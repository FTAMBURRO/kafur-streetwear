import { useEffect, useRef, useState } from "react";
import { money, productCopy, products, SIZES, type Photo, type Product } from "../../catalogue";
import { feedback } from "../../feedback";
import { compareText } from "../../fit";
import { useLanguage, withCount } from "../../i18n";
import Shutter from "../shutter/Shutter";
import SizeRow from "./SizeRow";
import TeePlan from "./TeePlan";
import { useOpenOnScroll, useStrip, type Store } from "./useStore";

export const photoStyle = (photo: Photo): React.CSSProperties => ({
  objectPosition: photo.at,
  transform: photo.zoom ? `scale(${photo.zoom})` : undefined,
  transformOrigin: photo.at,
});

function StoreFront({ product, index, store, onOpen }: { product: Product; index: number; store: Store; onOpen: () => void }) {
  const { language, t } = useLanguage();
  const es = language === "es";
  const copy = productCopy(product.id, language);
  const ref = useOpenOnScroll<HTMLElement>();
  const strip = useStrip(product.photos.length);
  const [added, setAdded] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const { mySize } = store;
  const soldOut = SIZES.every((size) => store.available(product.id, size) <= 0);
  const noneInMySize = !soldOut && mySize !== null && store.available(product.id, mySize) <= 0;
  const canAdd = mySize !== null && store.remaining(product.id, mySize) > 0;

  const add = () => {
    if (!mySize || !store.add(product.id, mySize)) return feedback.deny();
    feedback.shutter();
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 1500);
  };

  return (
    <article className={`st-front ${soldOut ? "is-closed" : ""} ${noneInMySize ? "is-half" : ""}`} ref={ref}>
      <div className="st-front__media">
        <div className="st-strip" ref={strip.ref}>
          {product.photos.map((photo, i) => (
            <button key={`${photo.src}-${i}`} type="button" className="st-strip__item" onClick={onOpen} tabIndex={i ? -1 : 0} aria-label={t.product.view.replace("{name}", copy.name)}>
              <img src={photo.src} alt="" style={photoStyle(photo)} loading={index ? "lazy" : "eager"} draggable={false} />
            </button>
          ))}
        </div>
        <span className="st-front__number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
        {product.photos.length > 1 && (
          <span className="st-bars" aria-hidden="true">
            {product.photos.map((photo, i) => <i key={`${photo.src}-${i}`} className={i === strip.active ? "is-active" : ""} />)}
          </span>
        )}
        <Shutter className="shutter--front" mark={!soldOut && !noneInMySize}>
          {(soldOut || noneInMySize) && (
            <span className="shutter__sign">{soldOut ? (es ? "SIN STOCK" : "SOLD OUT") : es ? `NO QUEDA ${mySize}` : `NO ${mySize} LEFT`}</span>
          )}
        </Shutter>
      </div>
      <div className="st-front__info">
        <button type="button" className="st-front__name" onClick={onOpen}>
          <h2>{copy.name}</h2>
          <strong>{money(product.price, language)}</strong>
          <span><i style={{ background: product.swatch }} />{copy.color}</span>
        </button>
        <div className="st-front__buy">
          {mySize ? (
            <button type="button" className={`st-add ${added ? "is-added" : ""}`} disabled={!canAdd} onClick={add}>
              <span>
                {canAdd || added
                  ? es ? `AGREGAR ${mySize}` : `ADD ${mySize}`
                  : store.available(product.id, mySize) > 0
                    ? es ? `YA TENÉS LAS ${mySize} QUE QUEDAN` : `YOU HAVE EVERY ${mySize} LEFT`
                    : es ? `SIN ${mySize}` : `NO ${mySize}`}
              </span>
              <b aria-live="polite">{added ? (es ? "EN TU BOLSA ✓" : "IN YOUR BAG ✓") : ""}</b>
            </button>
          ) : (
            <SizeRow value={null} onPick={store.setSize} left={(size) => store.available(product.id, size)} label={t.product.size} soldOut={es ? "sin stock" : "sold out"} />
          )}
          <button type="button" className="st-see" onClick={onOpen}>{es ? "VER" : "VIEW"} ↗</button>
        </div>
      </div>
    </article>
  );
}

export default function Shop({ store, openProduct }: { store: Store; openProduct: (id: number) => void }) {
  const { language, t } = useLanguage();
  const es = language === "es";
  const [measuring, setMeasuring] = useState(false);
  const { mySize, myTee } = store;

  return (
    <main className="st-shop">
      <header className="st-intro">
        <span>DROP 001</span>
        <h1>{withCount(es ? "{COUNT} LOCALES," : "{COUNT} STORES,", language)} <em>{es ? "uno por remera." : "one tee each."}</em></h1>
        <p>{es ? "Bajá y se van levantando las persianas." : "Scroll and the shutters go up."}</p>
      </header>
      <div className="st-mysize">
        <span>{es ? "¿QUÉ TALLE USÁS?" : "YOUR SIZE?"}</span>
        <SizeRow value={store.mySize} onPick={(size) => store.setSize(store.mySize === size ? null : size)} label={es ? "Tu talle" : "Your size"} soldOut="" />
      </div>
      <p className="st-fit">
        {mySize && myTee !== null && !measuring ? <>{compareText(mySize, myTee, es)} </> : null}
        <button type="button" aria-expanded={measuring} aria-controls="st-measure" onClick={() => setMeasuring(!measuring)}>
          {measuring ? (es ? "Listo, cerrar" : "Done, close") : myTee !== null ? (es ? `Cambiar mi medida (${myTee} cm)` : `Change my width (${myTee} cm)`) : es ? "No sé: medir una remera mía" : "Not sure: measure a tee of mine"}
        </button>
      </p>
      {measuring && (
        <div className="st-measure pd__guide" id="st-measure">
          <TeePlan size={mySize} mine={myTee} onMine={store.setMyTee} available={() => 1} onPick={store.setSize} />
        </div>
      )}
      <div className="st-street" data-count={products.length}>
        {products.map((product, index) => (
          <StoreFront key={product.id} product={product} index={index} store={store} onOpen={() => openProduct(product.id)} />
        ))}
      </div>
      <section className="st-story">
        <span>{t.shop.storyLabel}</span>
        <p>{t.shop.story}</p>
      </section>
    </main>
  );
}
