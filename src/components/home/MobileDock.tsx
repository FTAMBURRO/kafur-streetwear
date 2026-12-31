import { useEffect, useState } from "react";
import { money } from "../../catalogue";
import { FREE_SHIPPING_THRESHOLD } from "../../commerce";
import { useLanguage } from "../../i18n";
import KafEye from "../mark/KafEye";
import "./mobile-dock.css";

/**
 * KAFUR — dock de conversión mobile-first.
 * Barra flotante abajo (solo mobile) que aparece cuando el hero ya quedó atrás:
 * - Sin bolsa: muestra el drop, el precio de entrada y lleva a las piezas.
 * - Con bolsa: muestra unidades + subtotal y abre la bolsa; el borde superior
 *   es una barra de progreso hacia el envío gratis.
 * En páginas con productos (home/shop) espera al scroll para no tapar el hero.
 */
export default function MobileDock({
  page,
  cartCount,
  subtotal,
  fromPrice,
  hidden,
  onChoose,
  onBag,
}: {
  page: string;
  cartCount: number;
  subtotal: number;
  fromPrice: string;
  hidden: boolean;
  onChoose: () => void;
  onBag: () => void;
}) {
  const { language, t } = useLanguage();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > Math.max(window.innerHeight * 0.86, 640));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [page]);

  const browsePage = page === "home" || page === "shop";
  const eligible = !["product", "checkout", "thanks"].includes(page) && (browsePage || cartCount > 0);
  const visible = !hidden && eligible && (browsePage ? scrolled : true);
  const progress = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  return (
    <div className={`kaf-dock ${visible ? "is-visible" : ""}`} aria-hidden={!visible}>
      {cartCount > 0 ? (
        <>
          <button type="button" className="kaf-dock__info" onClick={onBag} tabIndex={visible ? 0 : -1}>
            <span className="kaf-dock__badge" aria-hidden="true">
              {cartCount}
            </span>
            <span className="kaf-dock__copy">
              <small>{t.dock.bag}</small>
              <strong>{money(subtotal, language)}</strong>
            </span>
          </button>
          <button type="button" className="kaf-dock__cta" onClick={onBag} tabIndex={visible ? 0 : -1}>
            {t.dock.viewBag} <span aria-hidden="true">→</span>
          </button>
          <span className="kaf-dock__meter" aria-hidden="true">
            <i style={{ width: `${progress}%` }} />
          </span>
        </>
      ) : (
        <>
          <span className="kaf-dock__eye" aria-hidden="true">
            <KafEye />
          </span>
          <span className="kaf-dock__copy">
            <small>{t.dock.drop}</small>
            <strong>
              {t.dock.from} {fromPrice}
            </strong>
          </span>
          <button type="button" className="kaf-dock__cta" onClick={onChoose} tabIndex={visible ? 0 : -1}>
            {t.dock.choose} <span aria-hidden="true">↗</span>
          </button>
        </>
      )}
    </div>
  );
}
