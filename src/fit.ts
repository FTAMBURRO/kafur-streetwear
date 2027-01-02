import { MEASURES, SIZES } from "./catalogue";

/** Anchos razonables, de axila a axila, para una remera propia. */
export const TEE_MIN = 44;
export const TEE_MAX = 70;

/** El talle de Kafur más parecido a una remera de ese ancho. */
export const closestSize = (width: number) =>
  SIZES.reduce((best, item) => (Math.abs(MEASURES[item] - width) < Math.abs(MEASURES[best] - width) ? item : best));

/** "La L es 5 cm más ancha que la tuya." */
export const compareText = (size: string, width: number, es: boolean) => {
  const gap = MEASURES[size] - width;
  if (gap === 0) return es ? `La ${size} mide lo mismo que la tuya.` : `${size} is as wide as yours.`;
  return es
    ? `La ${size} es ${Math.abs(gap)} cm más ${gap > 0 ? "ancha" : "angosta"} que la tuya.`
    : `${size} is ${Math.abs(gap)} cm ${gap > 0 ? "wider" : "narrower"} than yours.`;
};
