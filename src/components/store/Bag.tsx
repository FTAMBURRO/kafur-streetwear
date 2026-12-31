import { useEffect, useRef } from "react";
import { money, productCopy, products } from "../../catalogue";
import { FREE_SHIPPING_THRESHOLD, SHIPPING_FLAT } from "../../commerce";
import { useLanguage } from "../../i18n";
import { photoStyle } from "./Shop";
import type { Store } from "./useStore";

export function Totals({ store }: { store: Store }) {
  const { language, t } = useLanguage();
  const es = language === "es";
  const free = store.subtotal >= FREE_SHIPPING_THRESHOLD;
  const shipping = free ? 0 : SHIPPING_FLAT;
  return (
    <dl className="bag-totals">
      <div><dt>{t.cart.subtotal}</dt><dd>{money(store.subtotal, language)}</dd></div>
      <div>
        <dt>{es ? "Envío" : "Shipping"}</dt>
        <dd>{free ? (es ? "Gratis" : "Free") : shipping === null ? (es ? "A coordinar" : "To be arranged") : money(shipping, language)}</dd>
      </div>
      <div className="bag-totals__total"><dt>{es ? "Pagás ahora" : "You pay now"}</dt><dd>{money(store.subtotal + (shipping ?? 0), language)}</dd></div>
    </dl>
  );
}

export function BagItems({ store }: { store: Store }) {
  const { language, t } = useLanguage();
  return (
    <ul className="bag-items">
      {store.cart.map((item) => {
        const product = products.find((p) => p.id === item.id) ?? products[0];
        const copy = productCopy(product.id, language);
        return (
          <li key={`${item.id}-${item.size}-${item.wash ?? ""}`}>
            <span className="bag-items__photo"><img src={product.image} alt="" style={photoStyle(product.photos[0])} /></span>
            <div>
              <h3>{copy.name}</h3>
              <p>{copy.color} / {t.cart.size} {item.size}{item.wash && item.wash !== "original" ? ` / ${t.wash[item.wash]}` : ""}</p>
              <div className="bag-items__foot">
                <div className="bag-qty">
                  <button type="button" onClick={() => store.update(item, item.quantity - 1)} aria-label={t.cart.decrease}>−</button>
                  <span>{item.quantity}</span>
                  <button type="button" disabled={store.remaining(item.id, item.size) <= 0} onClick={() => store.update(item, item.quantity + 1)} aria-label={t.cart.increase}>+</button>
                </div>
                <strong>{money(product.price * item.quantity, language)}</strong>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** En el celular la bolsa sube desde abajo y se baja arrastrando, como una
 *  persiana al revés. En compu entra desde el costado. */
export function BagSheet({
  open,
  close,
  store,
  goShop,
  goCheckout,
  openProduct,
}: {
  open: boolean;
  close: () => void;
  store: Store;
  goShop: () => void;
  goCheckout: () => void;
  openProduct: (id: number) => void;
}) {
  const { language, t } = useLanguage();
  const sheetRef = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; at: number } | null>(null);
  const others = products.filter((product) => !store.cart.some((item) => item.id === product.id));
  const freeLeft = Math.max(0, FREE_SHIPPING_THRESHOLD - store.subtotal);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add("bag-open");
    sheetRef.current?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => {
      document.documentElement.classList.remove("bag-open");
      window.removeEventListener("keydown", onKey);
      previous?.focus?.({ preventScroll: true });
    };
    // close cambia en cada render y no hace falta volver a enfocar por eso
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const release = (event: React.PointerEvent) => {
    const start = drag.current;
    const sheet = sheetRef.current;
    drag.current = null;
    if (!start || !sheet) return;
    const moved = event.clientY - start.y;
    const speed = moved / Math.max(1, performance.now() - start.at);
    sheet.style.transition = "";
    sheet.style.transform = "";
    if (event.type !== "pointercancel" && (moved > 140 || (moved > 30 && speed > 0.6))) close();
  };

  return (
    <div className={`bag ${open ? "is-open" : ""}`} inert={!open}>
      <button type="button" className="bag__backdrop" onClick={close} aria-label={t.cart.close} tabIndex={-1} />
      <aside className="bag__sheet" ref={sheetRef} role="dialog" aria-modal="true" aria-label={t.cart.heading} tabIndex={-1}>
        <header
          className="bag__head"
          onPointerDown={(event) => {
            if (event.pointerType === "mouse" || (event.target as HTMLElement).closest("button")) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            drag.current = { y: event.clientY, at: performance.now() };
          }}
          onPointerMove={(event) => {
            if (!drag.current || !sheetRef.current) return;
            sheetRef.current.style.transition = "none";
            sheetRef.current.style.transform = `translateY(${Math.max(0, event.clientY - drag.current.y)}px)`;
          }}
          onPointerUp={release}
          onPointerCancel={release}
        >
          <h2>{t.cart.heading} <span>{store.count}</span></h2>
          <button type="button" onClick={close}>{t.cart.close} ×</button>
        </header>
        <div className="bag__body">
          {store.cart.length ? (
            <BagItems store={store} />
          ) : (
            <div className="bag__empty"><h3>{t.cart.emptyTitle}</h3><p>{t.cart.emptyText}</p><button type="button" className="st-buy" onClick={goShop}><span>{t.cart.explore}</span></button></div>
          )}
          {!!store.cart.length && !!others.length && (
            <div className="bag__more">
              <span>{t.cart.completeDrop}</span>
              <div>
                {others.map((product) => (
                  <button key={product.id} type="button" onClick={() => openProduct(product.id)}>
                    <img src={product.image} alt="" style={{ objectPosition: product.photos[0].at }} />
                    <strong>{productCopy(product.id, language).name}</strong>
                    <small>{money(product.price, language)}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {!!store.cart.length && (
          <div className="bag__foot">
            <p className="bag__meter">
              <span>{freeLeft ? t.shipping.left.replace("{amount}", money(freeLeft, language)) : t.shipping.free}</span>
              <i aria-hidden="true"><b style={{ width: `${Math.min(100, (store.subtotal / FREE_SHIPPING_THRESHOLD) * 100)}%` }} /></i>
            </p>
            <button type="button" className="st-buy" onClick={goCheckout}><span>{t.cart.checkout} · {money(store.subtotal, language)}</span></button>
          </div>
        )}
      </aside>
    </div>
  );
}
