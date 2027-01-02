import { useEffect, useRef } from "react";

/**
 * Cursor de juego: punto + anillo que sigue al puntero y se transforma en
 * etiqueta cuando pasa por elementos con `data-cursor="VER"` / "ARRASTRÁ"…
 * Solo puntero fino y sin reduced-motion. El cursor nativo queda de fallback.
 */
export default function PlayCursor() {
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const dot = dotRef.current;
    const ring = ringRef.current;
    const label = labelRef.current;
    if (!dot || !ring || !label) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = document.documentElement;
    root.classList.add("kaf-cursor-on");

    let targetX = -100;
    let targetY = -100;
    let dotX = -100;
    let dotY = -100;
    let ringX = -100;
    let ringY = -100;
    let seen = false;
    let raf = 0;

    const setVisible = (on: boolean) => {
      dot.classList.toggle("is-visible", on);
      ring.classList.toggle("is-visible", on);
    };

    const tick = () => {
      dotX += (targetX - dotX) * 0.55;
      dotY += (targetY - dotY) * 0.55;
      ringX += (targetX - ringX) * 0.16;
      ringY += (targetY - ringY) * 0.16;
      dot.style.transform = `translate3d(${dotX.toFixed(2)}px, ${dotY.toFixed(2)}px, 0) translate(-50%, -50%)`;
      ring.style.transform = `translate3d(${ringX.toFixed(2)}px, ${ringY.toFixed(2)}px, 0) translate(-50%, -50%)`;
      // Quieto el puntero, quieto el trabajo.
      const settled = Math.abs(targetX - ringX) < 0.1 && Math.abs(targetY - ringY) < 0.1;
      raf = settled ? 0 : window.requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      targetX = event.clientX;
      targetY = event.clientY;
      if (!seen) {
        seen = true;
        dotX = targetX;
        dotY = targetY;
        ringX = targetX;
        ringY = targetY;
        setVisible(true);
      }
      if (!raf) raf = window.requestAnimationFrame(tick);
    };

    const onOver = (event: PointerEvent) => {
      const target = event.target as Element | null;
      if (!target || typeof target.closest !== "function") return;
      const labelled = target.closest("[data-cursor]") as HTMLElement | null;
      const text = labelled?.dataset.cursor?.trim();
      if (text) {
        ring.classList.add("has-label");
        ring.classList.remove("is-link");
        if (label.textContent !== text) label.textContent = text;
        return;
      }
      ring.classList.remove("has-label");
      label.textContent = "";
      const interactive = target.closest("button, a, [role='button'], input, textarea, select, label");
      ring.classList.toggle("is-link", !!interactive);
    };

    const onDown = () => ring.classList.add("is-down");
    const onUp = () => ring.classList.remove("is-down");
    const onLeave = () => setVisible(false);
    const onEnter = () => {
      if (seen) setVisible(true);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerover", onOver, { passive: true });
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    document.addEventListener("mouseleave", onLeave);
    document.addEventListener("mouseenter", onEnter);

    return () => {
      root.classList.remove("kaf-cursor-on");
      window.cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerover", onOver);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("mouseleave", onLeave);
      document.removeEventListener("mouseenter", onEnter);
    };
  }, []);

  return (
    <>
      <div className="kaf-cursor-dot" ref={dotRef} aria-hidden="true" />
      <div className="kaf-cursor-ring" ref={ringRef} aria-hidden="true">
        <span ref={labelRef} />
      </div>
    </>
  );
}
