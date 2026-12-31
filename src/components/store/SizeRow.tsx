import { SIZES } from "../../catalogue";
import { feedback } from "../../feedback";

/** Fila de talles única para toda la tienda. Los agotados quedan tachados. */
export default function SizeRow({
  value,
  onPick,
  left,
  label,
  soldOut,
  className = "",
}: {
  value: string | null;
  onPick: (size: string) => void;
  left?: (size: string) => number;
  label: string;
  soldOut: string;
  className?: string;
}) {
  return (
    <div className={`st-sizes ${className}`} role="group" aria-label={label}>
      {SIZES.map((size) => {
        const none = left ? left(size) <= 0 : false;
        return (
          <button
            key={size}
            type="button"
            className={value === size ? "is-active" : ""}
            aria-pressed={value === size}
            aria-label={none ? `${size}, ${soldOut}` : size}
            disabled={none}
            onClick={() => {
              feedback.tap();
              onPick(size);
            }}
          >
            {size}
          </button>
        );
      })}
    </div>
  );
}
