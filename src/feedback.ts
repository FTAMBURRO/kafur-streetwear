/**
 * Microinteracciones: sonido sutil + vibración háptica (app-first).
 * Todo es opt-out: el toggle queda en localStorage ("kafur-feedback").
 * WebAudio se crea en el primer gesto del usuario (política de autoplay).
 */

const STORAGE_KEY = "kafur-feedback";

let enabled = typeof window !== "undefined" && window.localStorage.getItem(STORAGE_KEY) !== "off";
let audio: AudioContext | null = null;
const listeners = new Set<(value: boolean) => void>();

function ensureAudio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!audio) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
  }
  if (audio.state === "suspended") void audio.resume();
  return audio;
}

type ToneOptions = { freq: number; duration?: number; delay?: number; volume?: number; type?: OscillatorType };

function tone({ freq, duration = 0.06, delay = 0, volume = 0.05, type = "sine" }: ToneOptions) {
  if (!enabled) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function vibrate(pattern: number | number[]) {
  if (!enabled) return;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    navigator.vibrate(pattern);
  }
}

export const feedback = {
  get enabled() {
    return enabled;
  },
  setEnabled(value: boolean) {
    enabled = value;
    window.localStorage.setItem(STORAGE_KEY, value ? "on" : "off");
    listeners.forEach((listener) => listener(value));
    if (value) feedback.tap();
  },
  subscribe(listener: (value: boolean) => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  /** clic en chip / talle / toggle */
  tap() {
    tone({ freq: 880, duration: 0.045, volume: 0.035, type: "triangle" });
    vibrate(8);
  },
  /** agregar a la bolsa: tono ascendente doble */
  add() {
    tone({ freq: 523, duration: 0.07, volume: 0.05, type: "triangle" });
    tone({ freq: 784, duration: 0.1, delay: 0.07, volume: 0.05, type: "triangle" });
    vibrate([12, 40, 18]);
  },
  /** éxito: lista de espera / código verificado */
  success() {
    tone({ freq: 659, duration: 0.08, volume: 0.05, type: "triangle" });
    tone({ freq: 880, duration: 0.08, delay: 0.08, volume: 0.05, type: "triangle" });
    tone({ freq: 1174, duration: 0.14, delay: 0.16, volume: 0.045, type: "triangle" });
    vibrate([10, 30, 10, 30, 24]);
  },
  /** persiana: traqueteo de chapa corto y grave */
  shutter() {
    for (let step = 0; step < 9; step += 1) {
      tone({ freq: step % 2 ? 96 : 132, duration: 0.05, delay: step * 0.085, volume: 0.03, type: "square" });
    }
    vibrate([10, 60, 10, 60, 10, 60, 22]);
  },
  /** error: código inválido */
  deny() {
    tone({ freq: 180, duration: 0.16, volume: 0.05, type: "sawtooth" });
    vibrate(60);
  },
};
