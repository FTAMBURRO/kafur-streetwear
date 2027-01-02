import { useEffect, useRef, useState } from "react";
import { money, productCopy, products, SIZES, type Product } from "../../catalogue";
import { feedback } from "../../feedback";
import { compareText } from "../../fit";
import { useLanguage } from "../../i18n";
import Shutter from "../shutter/Shutter";
import TeeViewer3D from "../tee3d/TeeViewer3D";
import { photoStyle } from "./Shop";
import SizeRow from "./SizeRow";
import TeePlan from "./TeePlan";
import { useStrip, type Store, type Wash } from "./useStore";

const WASH_FILTER: Record<Wash, string> = {
  original: "none",
  vintage: "sepia(.42) saturate(.78) contrast(.94) brightness(1.05)",
  sunFaded: "sepia(.24) saturate(.62) contrast(.88) brightness(1.14) hue-rotate(-8deg)",
};

export default function ProductDetail({
  product,
  store,
  openProduct,
  openBag,
}: {
  product: Product;
  store: Store;
  openProduct: (id: number) => void;
  openBag: () => void;
}) {
  const { language, t } = useLanguage();
  const es = language === "es";
  const copy = productCopy(product.id, language);
  const strip = useStrip(product.photos.length);
  const [view3d, setView3d] = useState(false);
  const [zoom, setZoom] = useState<number | null>(null);
  const [wash, setWash] = useState<Wash>("original");
  const [guideOpen, setGuideOpen] = useState(false);
  const [fitHeight, setFitHeight] = useState<number | null>(null);
  const [fitCut, setFitCut] = useState<"oversize" | "justo" | null>(null);
  const [added, setAdded] = useState(false);
  const [askSize, setAskSize] = useState(false);
  const [shared, setShared] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const timer = useRef(0);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const available = (item: string) => store.available(product.id, item);
  const soldOut = SIZES.every((item) => available(item) <= 0);
  // El talle guardado solo vale acá si queda stock de esta remera.
  const size = store.mySize && available(store.mySize) > 0 ? store.mySize : null;
  const left = size ? store.remaining(product.id, size) : 0;

  const fitIndex =
    fitHeight !== null && fitCut !== null
      ? Math.min(SIZES.length - 1, Math.max(0, fitHeight + (fitCut === "oversize" ? 1 : -1)))
      : null;
  const suggested = fitIndex === null ? null : SIZES[fitIndex];

  const pick = (next: string) => {
    store.setSize(next);
    setAskSize(false);
    setAdded(false);
  };

  const add = () => {
    if (added) return openBag();
    if (!size) {
      feedback.deny();
      setAskSize(true);
      return;
    }
    if (!store.add(product.id, size, wash)) return feedback.deny();
    feedback.shutter();
    setAdded(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setAdded(false), 4200);
  };

  const share = async () => {
    const data = { title: `KAFUR — ${copy.name}`, url: window.location.href };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(data.url);
      setShared(true);
    } catch {
      /* canceló el menú de compartir */
    }
  };

  const openZoom = (index: number) => {
    setZoom(index);
    dialogRef.current?.showModal();
  };

  const buyLabel = soldOut
    ? es ? "SIN STOCK" : "SOLD OUT"
    : !size
      ? es ? "ELEGÍ TU TALLE" : "PICK A SIZE"
      : left <= 0
        ? es ? "YA TENÉS LAS QUE QUEDAN" : "YOU HAVE ALL THAT'S LEFT"
        : es ? `AGREGAR ${size} A LA BOLSA` : `ADD ${size} TO BAG`;

  const buyButton = (
    <button type="button" className={`st-buy ${added ? "is-added" : ""}`} disabled={!added && (soldOut || (size !== null && left <= 0))} onClick={add}>
      <span>{buyLabel}</span>
      <b aria-live="polite">{added ? (es ? "ADENTRO ✓ VER BOLSA" : "IT'S IN ✓ VIEW BAG") : ""}</b>
    </button>
  );

  const others = products.filter((item) => item.id !== product.id);

  return (
    <main className="pd">
      <section className="pd__gallery" style={{ "--gallery-filter": WASH_FILTER[wash] } as React.CSSProperties}>
        {view3d ? (
          <div className="pd__stage3d"><TeeViewer3D key={product.id} product={product} wash={wash} /></div>
        ) : (
          <div className="st-strip pd__strip" ref={strip.ref} data-count={product.photos.length}>
            {product.photos.map((photo, index) => (
              <button key={`${photo.src}-${index}`} type="button" className="st-strip__item" onClick={() => openZoom(index)} aria-label={`${es ? "Ampliar foto" : "Zoom photo"} ${index + 1} — ${copy.name}`}>
                <img src={photo.src} alt="" style={photoStyle(photo)} draggable={false} />
              </button>
            ))}
          </div>
        )}
        {!view3d && product.photos.length > 1 && (
          <div className="st-bars pd__bars">
            {product.photos.map((photo, index) => (
              <button key={`${photo.src}-${index}`} type="button" className={index === strip.active ? "is-active" : ""} onClick={() => strip.go(index)} aria-label={`${es ? "Foto" : "Photo"} ${index + 1}`}><i /></button>
            ))}
          </div>
        )}
        <div className="pd__toggle" role="group" aria-label={t.product.view3d}>
          <button type="button" className={view3d ? "" : "is-active"} aria-pressed={!view3d} onClick={() => setView3d(false)}>{t.product.viewPhoto}</button>
          <button type="button" className={view3d ? "is-active" : ""} aria-pressed={view3d} onClick={() => setView3d(true)}>{t.product.view3d}</button>
        </div>
      </section>

      <section className="pd__info">
        <div className="pd__code"><span>{product.code} / DROP 001</span><button type="button" onClick={share}>{shared ? (es ? "LINK COPIADO ✓" : "LINK COPIED ✓") : es ? "COMPARTIR" : "SHARE"}</button></div>
        <h1>{copy.name}</h1>
        <p className="pd__price"><strong>{money(product.price, language)}</strong> <span>{es ? "3 cuotas sin interés de" : "3 interest-free payments of"} {money(Math.round(product.price / 3), language)}</span></p>
        <p className="pd__tagline">{copy.tagline}</p>

        <div className="pd__row">
          <span>{t.product.size}</span>
          <button type="button" aria-expanded={guideOpen} onClick={() => setGuideOpen(!guideOpen)}>{t.product.sizeGuide} {guideOpen ? "−" : "+"}</button>
        </div>
        <SizeRow value={size} onPick={pick} left={available} label={t.product.size} soldOut={es ? "sin stock" : "sold out"} className="st-sizes--big" />
        <p className="pd__left" role="status">
          {size && left > 0 && left <= 3 ? (es ? `${left === 1 ? "Queda 1" : `Quedan ${left}`} en ${size}.` : `${left} left in ${size}.`) : store.mySize && !size && !soldOut ? (es ? `De esta no queda ${store.mySize}. Probá con otro talle.` : `No ${store.mySize} left in this one. Try another size.`) : ""}
        </p>

        {size && store.myTee !== null && !guideOpen && <p className="pd__fit">{compareText(size, store.myTee, es)}</p>}

        {guideOpen && (
          <div className="pd__guide">
            <TeePlan size={size} mine={store.myTee} onMine={store.setMyTee} available={available} onPick={pick} />
            <details className="pd__nomeasure">
            <summary>{es ? "No tengo con qué medir" : "I can't measure one"}</summary>
            <span>{t.product.fitHeight}</span>
            <div className="pd__opts">
              {t.product.fitHeights.map((label, index) => (
                <button key={label} type="button" className={fitHeight === index ? "is-active" : ""} aria-pressed={fitHeight === index} onClick={() => setFitHeight(index)}>{label}</button>
              ))}
            </div>
            <span>{t.product.fitPreference}</span>
            <div className="pd__opts">
              <button type="button" className={fitCut === "oversize" ? "is-active" : ""} aria-pressed={fitCut === "oversize"} onClick={() => setFitCut("oversize")}>{t.product.fitOversize}</button>
              <button type="button" className={fitCut === "justo" ? "is-active" : ""} aria-pressed={fitCut === "justo"} onClick={() => setFitCut("justo")}>{t.product.fitJusto}</button>
            </div>
            {suggested && (
              <button type="button" className="pd__apply" disabled={available(suggested) <= 0} onClick={() => { pick(suggested); setGuideOpen(false); }}>
                {available(suggested) > 0 ? `${t.product.fitApply} ${suggested} →` : es ? `TU TALLE ES ${suggested}, PERO NO QUEDA` : `YOU'RE ${suggested}, BUT IT'S GONE`}
              </button>
            )}
            </details>
          </div>
        )}

        <div className="pd__row"><span>{t.wash.label}</span></div>
        <div className="pd__opts">
          {(["original", "vintage", "sunFaded"] as const).map((key) => (
            <button key={key} type="button" className={wash === key ? "is-active" : ""} aria-pressed={wash === key} onClick={() => { feedback.tap(); setWash(key); setAdded(false); }}>{t.wash[key]}</button>
          ))}
        </div>
        <p className="pd__note">{t.wash.note}</p>

        <div className="pd__desktop-buy">{buyButton}</div>

        <p className="pd__description">{copy.description}</p>
        {([[t.product.tabDetails, t.product.detailsList], [t.product.tabCare, t.product.careList], [t.product.tabShipping, t.product.shipList]] as const).map(([title, list], index) => (
          <details key={title} open={index === 0}>
            <summary>{title}</summary>
            <ul>{list.map((item) => <li key={item}>{item}</li>)}</ul>
          </details>
        ))}
      </section>

      <section className="pd__next" aria-label={es ? "Otras remeras" : "Other tees"}>
        <h2>{es ? "LOS LOCALES DE AL LADO" : "NEXT DOOR"}</h2>
        <div className="pd__next-strip">
          {others.map((item) => (
            <button key={item.id} type="button" onClick={() => openProduct(item.id)}>
              <span className="pd__next-media"><img src={item.image} alt="" style={photoStyle(item.photos[0])} loading="lazy" /><Shutter className="shutter--next" mark /></span>
              <strong>{productCopy(item.id, language).name}</strong>
              <span>{money(item.price, language)}</span>
            </button>
          ))}
        </div>
      </section>

      <div className={`pd__dock ${askSize ? "is-asking" : ""}`}>
        {!size && !soldOut && <SizeRow value={size} onPick={pick} left={available} label={t.product.size} soldOut={es ? "sin stock" : "sold out"} />}
        {buyButton}
      </div>

      <dialog className="pd__zoom" ref={dialogRef} onClose={() => setZoom(null)} aria-label={copy.name}>
        <button type="button" className="pd__zoom-close" onClick={() => dialogRef.current?.close()}>{t.nav.close} ×</button>
        {zoom !== null && <div className="pd__zoom-pan"><img src={product.photos[zoom].src} alt={t.product.alt.replace("{name}", copy.name)} style={{ filter: WASH_FILTER[wash] }} /></div>}
      </dialog>
    </main>
  );
}
