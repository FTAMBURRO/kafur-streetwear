import "./page-curtain.css";

export type CurtainPhase = "idle" | "cover" | "reveal";

/**
 * KAFUR — cortina de transición entre páginas.
 * Un póster amarillo sube desde abajo con la chispa girando, tapa el cambio
 * de página y se va hacia arriba revelando la nueva vista. Solo se anima si
 * App la dispara; con reduced-motion ni se muestra (cambio instantáneo).
 */
export default function PageCurtain({ phase, label }: { phase: CurtainPhase; label?: string }) {
  return (
    <div className="page-curtain" data-phase={phase} aria-hidden="true">
      <div className="page-curtain__panel">
        <span className="page-curtain__meta">KAFUR® — BUENOS AIRES / 2025</span>
        <svg className="page-curtain__star" viewBox="0 0 100 100" focusable="false">
          <path d="M50 0c3.6 29.5 20.5 46.4 50 50-29.5 3.6-46.4 20.5-50 50C46.4 70.5 29.5 53.6 0 50 29.5 46.4 46.4 29.5 50 0Z" />
        </svg>
        <span className="page-curtain__bottom">
          <span className="page-curtain__mark">
            KAFUR<sup>®</sup>
          </span>
          {label ? <span className="page-curtain__label">{label}</span> : null}
        </span>
      </div>
    </div>
  );
}
