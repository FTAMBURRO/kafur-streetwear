import { useEffect, useRef } from "react";

/**
 * Botón magnético: sigue apenas al puntero y vuelve solo.
 * Solo puntero fino y sin reduced-motion. Escribe `--mx` / `--my` en el
 * elemento; el CSS decide cómo aplicarlos (transform).
 */
export function useMagnetic<T extends HTMLElement>(strength = 0.14) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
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
      el.style.setProperty("--mx", `${x.toFixed(2)}px`);
      el.style.setProperty("--my", `${y.toFixed(2)}px`);
      const settled = Math.abs(targetX - x) < 0.15 && Math.abs(targetY - y) < 0.15;
      frame = settled && !hovering ? 0 : requestAnimationFrame(paint);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = el.getBoundingClientRect();
      targetX = (event.clientX - (rect.left + rect.width / 2)) * strength;
      targetY = (event.clientY - (rect.top + rect.height / 2)) * strength * 1.7;
      hovering = true;
      schedule();
    };
    const onLeave = () => {
      hovering = false;
      targetX = 0;
      targetY = 0;
      schedule();
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.style.removeProperty("--mx");
      el.style.removeProperty("--my");
    };
  }, [strength]);

  return ref;
}
