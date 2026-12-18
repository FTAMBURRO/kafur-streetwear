import { useEffect, useState } from "react";
import { messages, type Language } from "../../i18n";
import "./home.css";

/**
 * Prueba social viva: una tarjeta chica abajo a la izquierda que cuenta
 * quién se está llevando una pieza. Se puede cerrar y no tapa el checkout.
 */
export default function LiveDrop({
  language,
  products,
  onOpen,
  hidden = false,
}: {
  language: Language;
  products: { id: number; image: string }[];
  onOpen: (productId: number) => void;
  hidden?: boolean;
}) {
  const copy = messages[language].live;
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (hidden || dismissed) {
      setVisible(false);
      return;
    }
    let hideTimer = 0;
    let nextTimer = 0;
    let startTimer = 0;

    const show = () => {
      setVisible(true);
      hideTimer = window.setTimeout(() => {
        setVisible(false);
        nextTimer = window.setTimeout(() => {
          setIndex((current) => (current + 1) % copy.items.length);
          show();
        }, 2800);
      }, 7200);
    };

    startTimer = window.setTimeout(show, 4600);
    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(hideTimer);
      window.clearTimeout(nextTimer);
    };
  }, [hidden, dismissed, copy.items.length]);

  if (dismissed) return null;
  const item = copy.items[index] ?? copy.items[0];
  if (!item) return null;
  const product = products.find((entry) => entry.id === item.product) ?? products[0];

  return (
    <aside
      className={`kaf-live ${visible && !hidden ? "is-visible" : ""}`}
      aria-hidden={!visible || hidden}
      aria-live="polite"
    >
      <div className="kaf-live__card">
        <button
          type="button"
          className="kaf-live__main"
          tabIndex={visible && !hidden ? 0 : -1}
          onClick={() => onOpen(item.product)}
          data-cursor={messages[language].live.now === "NOW" ? "VIEW" : "VER"}
        >
          <img src={product?.image} alt="" />
          <span className="kaf-live__copy">
            <span className="kaf-live__now">
              <i aria-hidden="true" /> {copy.now}
            </span>
            <strong>{item.text}</strong>
            <small>{item.meta}</small>
          </span>
          <span className="kaf-live__arrow" aria-hidden="true">
            ↗
          </span>
        </button>
        <button
          type="button"
          className="kaf-live__close"
          aria-label={copy.dismiss}
          tabIndex={visible && !hidden ? 0 : -1}
          onClick={() => setDismissed(true)}
        >
          ×
        </button>
      </div>
    </aside>
  );
}
