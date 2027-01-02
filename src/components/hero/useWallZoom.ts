import { useEffect, type RefObject } from "react";

/** Tamaño de la foto y punto liso del póster amarillo, en proporción. */
const PHOTO = { width: 1248, height: 832 };
const POSTER = { x: 0.811, y: 0.517 };
/** Recorrido de scroll de la escena, en altos de pantalla. Va de la mano con .wall-hero-pin. */
const TRAVEL = 0.72;
const MAX_SCALE = 13;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const range = (value: number, from: number, to: number) => clamp((value - from) / (to - from));
const smooth = (t: number) => t * t * (3 - 2 * t);

/**
 * El scroll es la cámara: caminás desde la vereda hasta el póster amarillo de la
 * pared y, cuando lo tenés encima, ese amarillo ya es el de la sección que sigue.
 *
 * 0.00–0.10  se apagan las etiquetas y la persiana termina de enrollarse
 * 0.00–0.80  la cámara avanza y el póster viene al centro; la base negra baja
 * 0.66–0.94  el papel se vuelve el amarillo de la marca
 */
export function useWallZoom(heroRef: RefObject<HTMLElement | null>, onEnter: () => void) {
  useEffect(() => {
    const hero = heroRef.current;
    const pin = hero?.parentElement;
    const stage = hero?.querySelector<HTMLElement>(".wall-hero__stage");
    const photo = hero?.querySelector<HTMLElement>(".wall-hero__zoom");
    const yellow = hero?.querySelector<HTMLElement>(".wall-hero__yellow");
    const dock = hero?.querySelector<HTMLElement>(".wall-hero__dock");
    const light = hero?.querySelector<HTMLElement>(".wall-hero__light");
    if (!hero || !pin || !stage || !photo || !yellow || !dock) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let last = -1;
    let inside = false;
    let box = { w: 0, h: 0, hero: 0, dock: 0, start: 0, view: 1, x: 0, y: 0, pw: 0, ph: 0 };

    // Mismo recorte que object-fit: cover con el object-position de wall-hero.css.
    const measure = () => {
      const w = stage.clientWidth;
      const h = stage.clientHeight;
      const fit = Math.max(w / PHOTO.width, h / PHOTO.height);
      const pw = PHOTO.width * fit;
      const ph = PHOTO.height * fit;
      const [px, py] = window.innerWidth <= 900 ? [0.46, 0.3] : [0.5, 0.28];
      box = { w, h, hero: hero.clientHeight, start: 0, view: window.innerHeight, dock: dock.offsetHeight, x: (w - pw) * px, y: (h - ph) * py, pw, ph };
      // Posición en la página, para no medir mientras se baja.
      const top = parseFloat(getComputedStyle(hero).top) || 0;
      box.start = pin.getBoundingClientRect().top + window.scrollY - top;
      photo.style.width = `${pw}px`;
      photo.style.height = `${ph}px`;
      last = -1;
      schedule();
    };

    const paint = () => {
      frame = 0;
      const p = clamp((window.scrollY - box.start) / (box.view * TRAVEL));
      if (Math.abs(p - last) < 0.0002) return;
      last = p;

      if ((p > 0.01) !== inside) {
        inside = p > 0.01;
        stage.classList.toggle("is-entering", inside);
        if (inside) onEnter();
      }
      if (p === 0) {
        photo.style.opacity = "0";
        dock.style.transform = "";
        yellow.style.opacity = "0";
        if (light) light.style.transform = light.style.opacity = "";
        return;
      }

      const scale = MAX_SCALE ** (range(p, 0, 0.94) ** 1.35);
      const focusX = box.x + POSTER.x * box.pw;
      const focusY = box.y + POSTER.y * box.ph;
      const turn = smooth(range(p, 0, 0.55));
      const goalX = focusX + (box.w / 2 - focusX) * turn;
      const goalY = focusY + (box.hero / 2 - focusY) * turn;
      // Nunca se ve el borde de la foto.
      const tx = clamp(goalX - scale * focusX, box.w - scale * (box.x + box.pw), -scale * box.x);
      const ty = clamp(goalY - scale * focusY, box.h - scale * (box.y + box.ph), -scale * box.y);
      // La base baja solo hasta donde la pared ya la puede reemplazar.
      const drop = clamp(ty + scale * (box.y + box.ph) - box.h, 0, box.dock);

      photo.style.opacity = "1";
      photo.style.transform = `translate3d(${tx + scale * box.x}px, ${ty + scale * box.y}px, 0) scale(${scale})`;
      if (light) {
        light.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale})`;
        if (light.classList.contains("is-ready")) light.style.opacity = String(1 - range(p, 0.02, 0.24));
      }
      stage.style.setProperty("--chrome-fade", String(1 - range(p, 0, 0.1)));
      dock.style.transform = `translate3d(0, ${drop}px, 0)`;
      yellow.style.opacity = String(smooth(range(p, 0.66, 0.94)));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
