/**
 * Avance del scroll dentro de una sección alta con contenido pegado:
 * 0 cuando llega arriba, 1 cuando se suelta. La posición se mide solo si la
 * página cambia de alto, así bajar no obliga a recalcular el diseño, y avisa
 * únicamente cuando el valor cambió.
 */
export function trackSection(section: HTMLElement, onChange: (progress: number) => void) {
  let start = 0;
  let length = 1;
  let last = -1;
  let frame = 0;

  const paint = () => {
    frame = 0;
    const progress = Math.min(Math.max((window.scrollY - start) / length, 0), 1);
    if (progress === last) return;
    last = progress;
    onChange(progress);
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(paint);
  };
  const measure = () => {
    start = section.getBoundingClientRect().top + window.scrollY;
    length = Math.max(section.offsetHeight - window.innerHeight, 1);
    schedule();
  };

  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(document.body);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", measure);
  return () => {
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", measure);
  };
}
