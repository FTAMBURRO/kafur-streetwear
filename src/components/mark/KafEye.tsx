import "./kaf-eye.css";

/**
 * OJO KAFUR — emblema de la mirada.
 * Un ojo almendrado con pupila vertical en lente y una aguja que lo atraviesa
 * arriba y abajo, eco del trazo vertical del logo. Se dibuja con currentColor
 * para heredar tinta o papel según el fondo.
 */
export default function KafEye({ className = "" }: { className?: string }) {
  return (
    <svg
      className={`kaf-eye ${className}`.trim()}
      viewBox="0 0 200 120"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <g className="kaf-eye__pupil">
        <path d="M100 38c8.5 9 8.5 35 0 44-8.5-9-8.5-35 0-44Z" fill="currentColor" />
      </g>
      <circle className="kaf-eye__iris" cx="100" cy="60" r="24" stroke="currentColor" strokeWidth="7" />
      <path
        className="kaf-eye__lids"
        d="M6 60C36 30 68 15 100 15s64 15 94 45c-30 30-62 45-94 45S36 90 6 60Z"
        stroke="currentColor"
        strokeWidth="7"
      />
      <path
        className="kaf-eye__needle"
        d="M100 0l4.2 19h-8.4L100 0ZM100 120l4.2-19h-8.4L100 120ZM100 19v17M100 84v17"
        stroke="currentColor"
        strokeWidth="4"
      />
    </svg>
  );
}
