import { useState } from "react";
import { MEASURES, SIZES } from "../../catalogue";
import { feedback } from "../../feedback";
import { useLanguage } from "../../i18n";

/** Escala del dibujo: píxeles por centímetro de ancho. */
const PX = 3.1;
const BASE = 57;
const MIN = 44;
const MAX = 70;

/** Plano de la remera, dibujado para un ancho de 57 cm; el resto de los talles se escala. */
const BODY = `M${160 - 30} 34 L${160 - 76} 44 L26 92 L50 134 L${160 - (BASE * PX) / 2} 112 V262 H${160 + (BASE * PX) / 2} V112 L270 134 L294 92 L${160 + 76} 44 L${160 + 30} 34 Q160 62 ${160 - 30} 34 Z`;
const SEAMS = `M${160 - 76} 44 Q${160 - 84} 84 ${160 - (BASE * PX) / 2} 112 M${160 + 76} 44 Q${160 + 84} 84 ${160 + (BASE * PX) / 2} 112 M${160 - 37} 35 Q160 75 ${160 + 37} 35 M${160 - (BASE * PX) / 2} 254 H${160 + (BASE * PX) / 2}`;
const scaled = (width: number) => ({ transform: `scaleX(${width / BASE})` });

/**
 * Guía de talles como plano técnico: la cota muestra el ancho real de cada talle
 * y podés superponer una remera tuya para ver la diferencia en centímetros.
 */
export default function TeePlan({
  size,
  available,
  onPick,
}: {
  size: string | null;
  available: (size: string) => number;
  onPick: (size: string) => void;
}) {
  const { language } = useLanguage();
  const es = language === "es";
  const [shown, setShown] = useState(size ?? SIZES[Math.floor((SIZES.length - 1) / 2)]);
  const [mine, setMine] = useState<number | null>(null);

  const width = MEASURES[shown];
  const half = (width * PX) / 2;
  const closest = mine === null ? null : SIZES.reduce((best, item) => (Math.abs(MEASURES[item] - mine) < Math.abs(MEASURES[best] - mine) ? item : best));
  const gap = mine === null ? 0 : width - mine;

  const show = (next: string) => {
    feedback.tap();
    setShown(next);
    if (available(next) > 0) onPick(next);
  };
  const measure = (value: number) => {
    const next = Math.max(MIN, Math.min(MAX, value));
    setMine(next);
  };

  return (
    <div className="plan">
      <svg viewBox="0 0 320 290" role="img" aria-label={es ? `Plano de la remera en talle ${shown}: ${width} centímetros de axila a axila` : `Tee drawing in size ${shown}: ${width} centimetres from armpit to armpit`}>
        <g className="plan__tee" style={scaled(width)}>
          <path d={BODY} />
          <path className="plan__seam" d={SEAMS} />
        </g>
        {mine !== null && <path className="plan__mine" d={BODY} style={scaled(mine)} />}
        <g className="plan__cota">
          <line x1={160 - half} x2={160 + half} y1="150" y2="150" />
          <line x1={160 - half} x2={160 - half} y1="142" y2="158" />
          <line x1={160 + half} x2={160 + half} y1="142" y2="158" />
          <rect x="124" y="137" width="72" height="26" />
          <text x="160" y="156">{width} cm</text>
        </g>
      </svg>

      <div className="plan__sizes" role="group" aria-label={es ? "Ver el ancho de cada talle" : "See the width of each size"}>
        {SIZES.map((item) => (
          <button key={item} type="button" className={shown === item ? "is-active" : ""} aria-pressed={shown === item} onClick={() => show(item)}>
            <span>{item}</span> <small>{MEASURES[item]} cm</small>
          </button>
        ))}
      </div>

      <div className="plan__mine-box">
        <label htmlFor="plan-mine">{es ? "Comparala con una tuya" : "Compare it with one of yours"}</label>
        <p>{es ? "Apoyá tu remera preferida en la mesa y medila de axila a axila." : "Lay your favourite tee flat and measure it from armpit to armpit."}</p>
        <div className="plan__slider">
          <button type="button" onClick={() => measure((mine ?? 54) - 1)} aria-label={es ? "Un centímetro menos" : "One centimetre less"}><span>−</span></button>
          <input id="plan-mine" type="range" min={MIN} max={MAX} step="1" value={mine ?? 54} aria-valuetext={`${mine ?? 54} cm`} onChange={(event) => measure(Number(event.target.value))} />
          <button type="button" onClick={() => measure((mine ?? 54) + 1)} aria-label={es ? "Un centímetro más" : "One centimetre more"}><span>+</span></button>
          <output htmlFor="plan-mine">{mine === null ? "—" : `${mine} cm`}</output>
        </div>
        {mine !== null && closest && (
          <p className="plan__verdict" role="status">
            {gap === 0
              ? es ? `La ${shown} mide lo mismo que la tuya.` : `${shown} is as wide as yours.`
              : es ? `La ${shown} es ${Math.abs(gap)} cm más ${gap > 0 ? "ancha" : "angosta"} que la tuya.` : `${shown} is ${Math.abs(gap)} cm ${gap > 0 ? "wider" : "narrower"} than yours.`}
            {closest !== shown && (
              <button type="button" onClick={() => show(closest)}>{es ? `Ver la más parecida: ${closest}` : `See the closest one: ${closest}`}</button>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
