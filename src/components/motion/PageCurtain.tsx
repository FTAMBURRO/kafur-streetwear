import KafEye from "../mark/KafEye";
import "./page-curtain.css";

export type CurtainPhase = "idle" | "cover" | "reveal";

/**
 * KAFUR — cortina de transición entre páginas.
 * Un póster amarillo sube desde abajo con el ojo KAFUR abriéndose, tapa el
 * cambio de página y se va hacia arriba con un parpadeo que revela la nueva
 * vista. Solo se anima si App la dispara; con reduced-motion ni se muestra
 * (cambio instantáneo).
 */
export default function PageCurtain({ phase, label }: { phase: CurtainPhase; label?: string }) {
  return (
    <div className="page-curtain" data-phase={phase} aria-hidden="true">
      <div className="page-curtain__panel">
        <span className="page-curtain__meta">KAFUR® — BUENOS AIRES / 2025</span>
        <KafEye className="page-curtain__eye" />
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
