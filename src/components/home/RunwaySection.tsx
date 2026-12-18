import { useEffect, useRef, useState } from "react";
import { messages, type Language } from "../../i18n";
import "./home.css";

/**
 * KAFUR — pasarela de NOVEDADES.
 *
 * Adaptación de la idea de profundidad del "Runway Lookbook" (MotionSites):
 * las cuatro piezas se paran en una línea que se pierde en la oscuridad.
 * Arrastrar, tocar una tarjeta o usar las flechas hace avanzar la línea; la
 * pieza del frente crece y el resto retrocede. Sin fondo animado ni canvas:
 * solo fotografía, tipografía, ember y profundidad.
 */

export type RunwayItem = {
  id: number;
  image: string;
  name: string;
  tagline: string;
  price: string;
  installment: string;
  color: string;
  code: string;
};

const wrap = (x: number, n: number) => ((x % n) + n) % n;
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const mix = (a: number[], k: number) => {
  const i = Math.floor(k);
  const j = Math.min(i + 1, 6);
  const t = k - i;
  return a[i] + (a[j] - a[i]) * t;
};

// Paradas de profundidad de -1 (saliendo) a 5 (entrando desde la bruma).
// Cada valor es una fracción del escenario.
const DESKTOP = {
  kx: [0.44, 0.7, 0.79, 0.855, 0.9, 0.935, 0.958],
  ky: [0.54, 0.54, 0.532, 0.526, 0.522, 0.518, 0.514],
  kh: [0.6, 0.7, 0.57, 0.46, 0.37, 0.3, 0.24],
  kb: [8, 0, 0.8, 2, 3.6, 5.5, 8],
  ko: [0, 1, 0.95, 0.78, 0.56, 0.32, 0],
};

const MOBILE = {
  kx: [0.5, 0.5, 0.585, 0.65, 0.7, 0.745, 0.78],
  ky: [0.54, 0.54, 0.53, 0.525, 0.52, 0.515, 0.51],
  kh: [0.38, 0.42, 0.37, 0.31, 0.25, 0.21, 0.17],
  kb: [8, 0, 0.8, 2, 3.6, 5.5, 8],
  ko: [0, 1, 0.92, 0.72, 0.5, 0.3, 0],
};

export default function RunwaySection({
  language,
  items,
  onSelect,
}: {
  language: Language;
  items: RunwayItem[];
  onSelect: (index: number) => void;
}) {
  const es = language === "es";
  const copy = messages[language].home;
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const lineRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const rollRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);
  const pauseUntilRef = useRef(0);

  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const pRef = useRef(0);
  const targetRef = useRef(0);
  const dirtyRef = useRef(true);
  const suppressRef = useRef(false);
  const downRef = useRef(false);
  const startXRef = useRef(0);
  const startTargetRef = useRef(0);
  const movedRef = useRef(0);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const line = lineRef.current;
    if (!section || !stage || !line) return;

    const N = items.length;
    const cards = cardRefs.current.filter(Boolean) as HTMLButtonElement[];
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let table = DESKTOP;
    let W = 0;
    let H = 0;
    let baseW = 0;
    let baseH = 0;
    let raf = 0;
    let running = false;
    let entered = false;
    let last = 0;
    let inView = false;
    let hovered = false;
    let autoAccum = 0;
    let lastVelocity = 0;
    let lastPointerX = 0;
    let lastPointerTime = 0;

    const paint = () => {
      const p = pRef.current;
      cards.forEach((card, i) => {
        let d = wrap(i - p, N);
        if (d > N - 1) d -= N;
        const k = clamp(d + 1, 0, 6);
        const h = mix(table.kh, k) * H;
        const s = h / baseH;
        const w = baseW * s;
        const x = mix(table.kx, k) * W - w / 2;
        const y = mix(table.ky, k) * H - h / 2;
        card.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        card.style.zIndex = String(100 - Math.round(d * 10));
        card.style.opacity = mix(table.ko, k).toFixed(3);
        if (reduced) {
          card.style.filter = "none";
        } else {
          const blur = mix(table.kb, k) / Math.max(s, 0.001);
          card.style.filter = blur < 0.25 ? "none" : `blur(${blur.toFixed(1)}px)`;
        }
      });
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${(wrap(p, N) / N).toFixed(4)})`;
      }
    };

    const syncActive = () => {
      const idx = Math.round(wrap(pRef.current, N)) % N;
      if (idx !== activeRef.current) {
        activeRef.current = idx;
        setActive(idx);
      }
      if (rollRef.current) {
        rollRef.current.style.transform = `translate3d(0,${-idx}em,0)`;
      }
    };

    const measure = () => {
      W = stage.clientWidth;
      H = stage.clientHeight;
      table = W <= 900 ? MOBILE : DESKTOP;
      baseH = H;
      baseW = H * 0.78;
      cards.forEach((card) => {
        card.style.width = `${baseW}px`;
        card.style.height = `${baseH}px`;
      });
      dirtyRef.current = true;
      paint();
    };

    const frame = (now: number) => {
      if (!running) return;
      const dt = Math.min(50, now - last) || 16;
      last = now;
      const prev = pRef.current;
      if (reduced) {
        pRef.current = targetRef.current;
      } else {
        pRef.current += (targetRef.current - pRef.current) * (1 - Math.exp(-dt * 0.008));
      }
      if (Math.abs(targetRef.current - pRef.current) < 0.0005) {
        pRef.current = targetRef.current;
      }
      if (pRef.current !== prev || dirtyRef.current) {
        dirtyRef.current = false;
        paint();
        syncActive();
      }
      // Autoplay suave: avanza sola si está a la vista y nadie la está tocando.
      if (
        !reduced &&
        inView &&
        !hovered &&
        !downRef.current &&
        document.visibilityState === "visible" &&
        now > pauseUntilRef.current
      ) {
        autoAccum += dt;
        if (autoAccum > 3600) {
          autoAccum = 0;
          targetRef.current = Math.round(targetRef.current) + 1;
          pauseUntilRef.current = now + 420;
        }
      } else {
        autoAccum = 0;
      }
      raf = window.requestAnimationFrame(frame);
    };

    const start = () => {
      if (running) return;
      running = true;
      last = performance.now();
      raf = window.requestAnimationFrame(frame);
    };

    const stop = () => {
      running = false;
      window.cancelAnimationFrame(raf);
      raf = 0;
    };

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        inView = entry.isIntersecting;
        if (entry.isIntersecting) {
          if (!entered) {
            entered = true;
            line.classList.add("is-in");
          }
          start();
        } else {
          autoAccum = 0;
          stop();
        }
      },
      { threshold: 0.12 },
    );
    io.observe(section);

    const ro = new ResizeObserver(() => measure());
    ro.observe(stage);

    // Arrastre directo: el puntero manda mientras se mantiene apretado y,
    // al soltar, la línea se acomoda en una pieza entera.
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      downRef.current = true;
      startXRef.current = event.clientX;
      startTargetRef.current = targetRef.current;
      movedRef.current = 0;
      lastVelocity = 0;
      lastPointerX = event.clientX;
      lastPointerTime = performance.now();
      suppressRef.current = false;
      pauseUntilRef.current = performance.now() + 3600;
      stage.classList.add("is-dragging");
    };

    const onMove = (event: PointerEvent) => {
      // Parallax suave del glow y el texto que sigue al puntero.
      if (event.pointerType !== "touch") {
        const rect = stage.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width - 0.5) * 2));
        const ny = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height - 0.5) * 2));
        stage.style.setProperty("--mx", nx.toFixed(3));
        stage.style.setProperty("--my", ny.toFixed(3));
      }
      if (!downRef.current) return;
      const dx = event.clientX - startXRef.current;
      movedRef.current = Math.max(movedRef.current, Math.abs(dx));
      const pull = Math.max(140, stage.clientWidth * 0.18);
      targetRef.current = startTargetRef.current - dx / pull;
      const now = performance.now();
      const elapsed = Math.max(8, now - lastPointerTime);
      lastVelocity = (event.clientX - lastPointerX) / elapsed;
      lastPointerX = event.clientX;
      lastPointerTime = now;
    };

    const onUp = () => {
      if (!downRef.current) return;
      downRef.current = false;
      stage.classList.remove("is-dragging");
      pauseUntilRef.current = performance.now() + 3000;
      if (movedRef.current >= 6) {
        suppressRef.current = true;
        const flick = Math.max(-1.1, Math.min(1.1, -lastVelocity * 0.22));
        targetRef.current = Math.round(targetRef.current + flick);
      }
      lastVelocity = 0;
    };

    const onEnter = () => {
      hovered = true;
    };
    const onLeave = () => {
      hovered = false;
      autoAccum = 0;
      stage.style.setProperty("--mx", "0");
      stage.style.setProperty("--my", "0");
    };

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("pointerenter", onEnter);
    stage.addEventListener("pointerleave", onLeave);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);

    measure();
    syncActive();
    if (reduced) {
      entered = true;
      line.classList.add("is-in");
    }

    return () => {
      stop();
      io.disconnect();
      ro.disconnect();
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("pointerenter", onEnter);
      stage.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      line.classList.remove("is-in");
    };
  }, [items.length]);

  const jumpTo = (index: number) => {
    pauseUntilRef.current = performance.now() + 4200;
    const N = items.length;
    const d = wrap(index - targetRef.current, N);
    if (d > 0 && d < N) targetRef.current = Math.round(targetRef.current) + d;
  };

  const selectCard = (index: number) => {
    if (suppressRef.current) {
      suppressRef.current = false;
      return;
    }
    if (index === activeRef.current) {
      onSelect(index);
      return;
    }
    jumpTo(index);
  };

  const step = (direction: number) => {
    pauseUntilRef.current = performance.now() + 4200;
    targetRef.current = Math.round(targetRef.current) + direction;
  };

  const item = items[active];

  return (
    <section className="kaf-runway" ref={sectionRef} aria-label={es ? "Novedades del Drop 001" : "Drop 001 new arrivals"}>
      <div
        className="kaf-runway__stage"
        ref={stageRef}
        tabIndex={0}
        role="group"
        aria-roledescription={es ? "galería" : "gallery"}
        data-cursor={es ? "ARRASTRÁ" : "DRAG"}
        onKeyDown={(event) => {
          if (event.key === "ArrowRight" || event.key === "ArrowDown") {
            event.preventDefault();
            step(1);
          } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
            event.preventDefault();
            step(-1);
          }
        }}
      >
        <div className="kaf-runway__glow" aria-hidden="true" />
        <div className="kaf-runway__ghost" aria-hidden="true">
          {String(active + 1).padStart(2, "0")}
        </div>

        <div className="kaf-runway__line" ref={lineRef}>
          {items.map((piece, index) => (
            <button
              key={piece.id}
              ref={(node) => {
                cardRefs.current[index] = node;
              }}
              type="button"
              className="kaf-runway__card"
              onClick={() => selectCard(index)}
              aria-label={`${piece.name} — ${piece.price}`}
              data-cursor={es ? "VER" : "VIEW"}
            >
              <img src={piece.image} alt={piece.name} draggable={false} />
              <span className="kaf-runway__code">{piece.code}</span>
            </button>
          ))}
        </div>

        <div className="kaf-runway__intro">
          <span className="kaf-eyebrow">{copy.runwayLabel}</span>
          <h2>
            {copy.runwayTitle}
            <br />
            <em>{copy.runwayEmphasis}</em>
          </h2>
          <span className="kaf-runway__hint" aria-hidden="true">
            {es ? "↔ ARRASTRÁ" : "↔ DRAG"}
          </span>
          <p>{copy.runwayText}</p>
        </div>

        <div className="kaf-runway__meta" aria-live="polite">
          <div className="kaf-runway__index">
            <span className="kaf-runway__roll-window" aria-hidden="true">
              <span className="kaf-runway__roll" ref={rollRef}>
                {items.map((_, index) => (
                  <b key={index}>{String(index + 1).padStart(2, "0")}</b>
                ))}
                <b>01</b>
              </span>
            </span>
            <span className="kaf-runway__total">/ {String(items.length).padStart(2, "0")}</span>
          </div>
          <h3>{item.name}</h3>
          <p className="kaf-runway__tagline">{item.tagline}</p>
          <p className="kaf-runway__price">
            {item.price} <span>·</span> {item.color}
          </p>
          <p className="kaf-runway__inst">{item.installment}</p>
          <button
            className="kaf-runway__view"
            type="button"
            onClick={() => onSelect(active)}
            data-cursor={es ? "ELEGIR" : "PICK"}
          >
            {messages[language].product.chooseSize} <span aria-hidden="true">↗</span>
          </button>
        </div>

          <div className="kaf-runway__controls">
          <div className="kaf-runway__dots">
            {items.map((piece, index) => (
              <button
                key={piece.id}
                type="button"
                className={index === active ? "is-active" : ""}
                onClick={() => jumpTo(index)}
                aria-label={`${es ? "Ver pieza" : "View piece"} ${index + 1}: ${piece.name}`}
                aria-current={index === active}
              >
                <span />
              </button>
            ))}
          </div>
          <span className="kaf-runway__count">
            {String(active + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}
          </span>
          <div className="kaf-runway__arrows">
            <button type="button" onClick={() => step(-1)} aria-label={es ? "Pieza anterior" : "Previous piece"}>
              ←
            </button>
            <button type="button" onClick={() => step(1)} aria-label={es ? "Pieza siguiente" : "Next piece"}>
              →
            </button>
          </div>
        </div>

        <div className="kaf-runway__progress" aria-hidden="true">
          <span ref={barRef} />
        </div>
      </div>
    </section>
  );
}
