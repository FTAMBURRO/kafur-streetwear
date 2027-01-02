import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
import Shutter from "../shutter/Shutter";
import WallLight from "./WallLight";
import { useWallZoom } from "./useWallZoom";
import "./wall-hero.css";

/**
 * KAFUR — hero principal "El muro".
 * El local arranca con la persiana baja y el símbolo pintado en la chapa; sube
 * sola y deja ver el muro con el póster amarillo. Un sol suave recorre la
 * pared siguiendo al puntero, y la persiana se puede agarrar y tirar. Debajo, una base negra con el mensaje del drop
 * y el botón directo a los productos.
 * Al bajar, el scroll te acerca hasta el póster (ver useWallZoom).
 * El interludio amarillo sube por encima como una cortina (ver
 * brand-interlude.css) mientras el hero queda clavado.
 */
export default function WallHero({ onShop }: { onShop: () => void }) {
  const { t } = useLanguage();
  const ctaRef = useRef<HTMLButtonElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLElement>(null);
  const [up, setUp] = useState(false);

  const pulled = useRef(false);
  const drag = useRef<{ y: number; from: number; last: number; at: number; speed: number } | null>(null);
  const moved = useRef(false);

  /** 1 = persiana baja, 0 = arriba. Los valores intermedios son el arrastre. */
  const setDrop = (value: number) => stageRef.current?.style.setProperty("--drop", value.toFixed(4));
  const settle = (nextUp: boolean) => {
    setDrop(nextUp ? 0 : 1);
    setUp(nextUp);
  };

  // Si bajás con la persiana cerrada, se levanta para dejarte pasar.
  useWallZoom(heroRef, () => {
    pulled.current = true;
    settle(true);
  });

  // La persiana sube sola una vez, salvo que ya la hayan agarrado.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (!pulled.current) settle(true);
    }, 750);
    return () => window.clearTimeout(timer);
  }, []);

  const onPullDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    pulled.current = true;
    moved.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { y: event.clientY, from: up ? 0 : 1, last: event.clientY, at: event.timeStamp, speed: 0 };
  };
  const onPullMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    const stage = stageRef.current;
    if (!state || !stage) return;
    const delta = event.clientY - state.y;
    if (!moved.current && Math.abs(delta) < 5) return;
    moved.current = true;
    stage.classList.add("is-pulling");
    const elapsed = Math.max(1, event.timeStamp - state.at);
    state.speed = (event.clientY - state.last) / elapsed;
    state.last = event.clientY;
    state.at = event.timeStamp;
    setDrop(Math.min(1, Math.max(0, state.from + delta / Math.max(1, stage.clientHeight))));
  };
  const onPullEnd = (event: React.PointerEvent<HTMLButtonElement>) => {
    const state = drag.current;
    const stage = stageRef.current;
    drag.current = null;
    if (!state || !stage || !moved.current) return;
    stage.classList.remove("is-pulling");
    const position = state.from + (state.last - state.y) / Math.max(1, stage.clientHeight);
    // Un tirón rápido gana; si no, cae del lado más cercano.
    const goesUp = Math.abs(state.speed) > 0.45 && event.type === "pointerup" ? state.speed < 0 : position < 0.5;
    feedback.shutter();
    settle(goesUp);
  };

  // Botón magnético: sigue apenas al puntero y vuelve solo. Solo puntero fino.
  useEffect(() => {
    const cta = ctaRef.current;
    if (!cta) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let targetX = 0;
    let targetY = 0;
    let x = 0;
    let y = 0;
    let hovering = false;

    const paint = () => {
      x += (targetX - x) * 0.16;
      y += (targetY - y) * 0.16;
      cta.style.setProperty("--mx", `${x.toFixed(2)}px`);
      cta.style.setProperty("--my", `${y.toFixed(2)}px`);
      const settled = Math.abs(targetX - x) < 0.15 && Math.abs(targetY - y) < 0.15;
      frame = settled && !hovering ? 0 : requestAnimationFrame(paint);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onMove = (event: PointerEvent) => {
      const rect = cta.getBoundingClientRect();
      targetX = (event.clientX - (rect.left + rect.width / 2)) * 0.14;
      targetY = (event.clientY - (rect.top + rect.height / 2)) * 0.26;
      hovering = true;
      schedule();
    };
    const onLeave = () => {
      hovering = false;
      targetX = 0;
      targetY = 0;
      schedule();
    };

    cta.addEventListener("pointermove", onMove);
    cta.addEventListener("pointerleave", onLeave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      cta.removeEventListener("pointermove", onMove);
      cta.removeEventListener("pointerleave", onLeave);
      cta.style.removeProperty("--mx");
      cta.style.removeProperty("--my");
    };
  }, []);

  return (
    <div className="wall-hero-pin">
      <section className="wall-hero" ref={heroRef} aria-labelledby="wall-hero-title">
        <div className="wall-hero__stage" ref={stageRef} data-up={up}>
          <img
            className="wall-hero__img"
            src="/assets/kafur-wall.webp"
            alt={t.hero.alt}
            fetchPriority="high"
            decoding="async"
          />
          <img className="wall-hero__zoom" src="/assets/kafur-wall.webp" alt="" aria-hidden="true" decoding="async" />
          <WallLight src="/assets/kafur-wall.webp" />
          <Shutter className="shutter--hero" mark />
          <div className="wall-hero__pull-track">
            <button
              type="button"
              className="wall-hero__pull"
              aria-pressed={up}
              data-cursor={t.hero.pull}
              onPointerDown={onPullDown}
              onPointerMove={onPullMove}
              onPointerUp={onPullEnd}
              onPointerCancel={onPullEnd}
              onClick={() => {
                if (moved.current) {
                  moved.current = false;
                  return;
                }
                pulled.current = true;
                feedback.shutter();
                settle(!up);
              }}
            >
              {up ? t.hero.lower : t.hero.raise}
            </button>
          </div>
          <div className="wall-hero__tags">
            <span className="wall-hero__tag wall-hero__tag--accent">
              <i aria-hidden="true" />
              {t.hero.tag}
            </span>
            <span className="wall-hero__tag wall-hero__tag--ink">{t.hero.city}</span>
          </div>
          <span className="wall-hero__scroll" aria-hidden="true">
            {t.hero.scroll}
            <i />
          </span>
        </div>

        <span className="wall-hero__yellow" aria-hidden="true" />
        <div className="wall-hero__dock">
          <div className="wall-hero__copy">
            <span className="wall-hero__eyebrow">{t.hero.eyebrow}</span>
            <h1 className="wall-hero__title" id="wall-hero-title">
              {t.hero.title} <em>{t.hero.emphasis}</em>
            </h1>
          </div>
          <div className="wall-hero__action">
            <span className="wall-hero__meta">{t.hero.meta}</span>
            <button
              ref={ctaRef}
              type="button"
              className="wall-hero__cta"
              onClick={onShop}
              data-cursor={t.hero.cursor}
            >
              <span className="wall-hero__cta-label">{t.hero.cta}</span>
              <span className="wall-hero__cta-arrow" aria-hidden="true">
                ↗
              </span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
