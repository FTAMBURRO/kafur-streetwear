import type { CSSProperties, ReactNode } from "react";

/**
 * Persiana metálica KAFUR. Es solo la chapa: quien la usa decide cuándo sube
 * (con `up` o desde su propio CSS moviendo `--shutter-y`). El contenido se
 * pinta sobre las tablitas, como el logo en la persiana de un local.
 */
export default function Shutter({
  className = "",
  up = false,
  mark = false,
  style,
  children,
}: {
  className?: string;
  up?: boolean;
  mark?: boolean;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <span className={`shutter ${up ? "is-up" : ""} ${className}`.trim()} style={style} aria-hidden="true">
      {mark && <span className="shutter__mark" />}
      {children}
      <span className="shutter__slats" />
      <span className="shutter__rail" />
    </span>
  );
}
