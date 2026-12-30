import { useId, type ReactNode } from "react";
import "./home.css";

/**
 * Sello circular KAFUR: texto girando alrededor de un centro (flecha, ojo
 * o carácter). Se usa como botón de compra en el cierre del home y como
 * sticker decorativo en la campaña.
 */
export default function KafSeal({
  text,
  label,
  onClick,
  center = "↗",
  variant = "ember",
  className = "",
  cursorLabel,
}: {
  text: string;
  label: string;
  onClick?: () => void;
  center?: ReactNode;
  variant?: "ember" | "outline" | "ink";
  className?: string;
  cursorLabel?: string;
}) {
  const raw = useId();
  const id = `seal-${raw.replace(/[^a-zA-Z0-9]/g, "")}`;

  const content = (
    <>
      <svg className="kaf-seal__ring" viewBox="0 0 160 160" aria-hidden="true" focusable="false">
        <defs>
          <path id={id} d="M80,80 m-61,0 a61,61 0 1,1 122,0 a61,61 0 1,1 -122,0" />
        </defs>
        <text>
          <textPath href={`#${id}`} startOffset="0">
            {text}
          </textPath>
        </text>
      </svg>
      <span className="kaf-seal__center" aria-hidden="true">
        {center}
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={`kaf-seal kaf-seal--${variant} ${className}`}
        onClick={onClick}
        aria-label={label}
        data-cursor={cursorLabel}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={`kaf-seal kaf-seal--${variant} kaf-seal--static ${className}`} aria-hidden="true">
      {content}
    </div>
  );
}
