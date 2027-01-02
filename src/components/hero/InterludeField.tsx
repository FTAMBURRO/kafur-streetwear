import { useEffect, useRef } from "react";
import { trackSection } from "../motion/trackSection";
import { Mesh, Program, Renderer, Triangle, Vec2 } from "ogl";

/**
 * KAFUR — campo de tinta para el interludio amarillo.
 * Una trama de semitono en WebGL (ogl) que fluye como impresión riso: los
 * puntos respiran con el scroll de la cortina, reaccionan al puntero y
 * quedan quietos si el usuario pide reduced-motion. Si no hay WebGL, el
 * póster sigue siendo amarillo plano sin romper nada.
 */

const VERTEX = `
attribute vec2 uv;
attribute vec2 position;
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const FRAGMENT = `
precision highp float;

uniform float uTime;
uniform float uProgress;
uniform vec2 uSize;
uniform vec2 uPointer;

varying vec2 vUv;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.52;
  for (int i = 0; i < 3; i++) {
    v += a * noise(p);
    p = p * 2.07 + vec2(13.7, 7.3);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 px = vUv * uSize;
  vec2 p = (px - 0.5 * uSize) / max(uSize.y, 1.0);
  float t = uTime;

  // Campo de tinta que fluye y se desplaza con el scroll de la cortina.
  float f1 = fbm(p * 2.35 + vec2(t * 0.05 + uProgress * 0.85, -t * 0.036));
  float f2 = fbm(p * 5.4 - vec2(t * 0.03, t * 0.048 + uProgress * 0.55));
  float field = f1 * 0.72 + f2 * 0.28;
  float wave = 0.5 + 0.5 * sin(p.x * 2.4 + p.y * 1.9 + field * 4.6 - uProgress * 2.4);

  // Trama de semitono rotada a 45°, medida en píxeles CSS.
  float cell = 15.0;
  mat2 rot = mat2(0.70710678, -0.70710678, 0.70710678, 0.70710678);
  vec2 g = rot * px / cell;
  float d = length(fract(g) - 0.5);

  float radius = mix(0.05, 0.34, smoothstep(0.2, 0.84, field * 0.76 + wave * 0.24));

  // Lente del puntero: los puntos se hinchan cerca del cursor.
  float pd = distance(px, uPointer);
  radius += 0.28 * exp(-(pd * pd) / 24000.0);

  float aa = 0.04;
  float dots = smoothstep(radius + aa, radius - aa, d);

  // Microtrama de puntos chicos para textura de impresión.
  vec2 g2 = rot * px / 7.0;
  float d2 = length(fract(g2) - 0.5);
  float tiny = smoothstep(0.13, 0.045, d2);

  float density = mix(0.42, 0.2, smoothstep(0.0, 1.0, field));
  float alpha = (dots * 0.88 + tiny * 0.12) * density;

  // Salida con alpha recto: ogl compone con SRC_ALPHA / ONE_MINUS_SRC_ALPHA.
  vec3 ink = vec3(0.039, 0.039, 0.035);
  gl_FragColor = vec4(ink, alpha);
}
`;

export default function InterludeField() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;

    let renderer: Renderer;
    try {
      renderer = new Renderer({
        canvas,
        alpha: true,
        antialias: false,
        dpr: 1,
      });
    } catch {
      canvas.style.display = "none";
      return;
    }
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);

    const program = new Program(gl, {
      vertex: VERTEX,
      fragment: FRAGMENT,
      transparent: true,
      depthTest: false,
      cullFace: false,
      uniforms: {
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uSize: { value: new Vec2(1, 1) },
        uPointer: { value: new Vec2(-9999, -9999) },
      },
    });
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const section = host.closest<HTMLElement>(".brand-interlude");
    const size = program.uniforms.uSize.value as Vec2;
    const pointerUniform = program.uniforms.uPointer.value as Vec2;
    const t0 = performance.now();
    const target = { x: -9999, y: -9999 };
    const pointer = { x: -9999, y: -9999 };
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let skip = false;
    let lastScroll = -1;
    let pointerInit = false;
    let raf = 0;
    let inView = true;
    let visible = document.visibilityState === "visible";

    const draw = (now: number) => {
      program.uniforms.uTime.value = reduced ? 7.5 : (now - t0) / 1000;
      if (!reduced) {
        pointer.x += (target.x - pointer.x) * 0.075;
        pointer.y += (target.y - pointer.y) * 0.075;
        pointerUniform.set(pointer.x, pointer.y);
      }
      renderer.render({ scene: mesh });
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      skip = !skip;
      if (skip) return;
      // En el celular la trama se mueve solo con el dedo: quieta, no gasta.
      if (coarse && window.scrollY === lastScroll) return;
      lastScroll = window.scrollY;
      draw(now);
    };
    const start = () => {
      if (reduced || raf) return;
      raf = requestAnimationFrame(loop);
    };
    const stop = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height);
      size.set(width, height);
      draw(performance.now());
    };

    const onMove = (event: PointerEvent) => {
      if (reduced || event.pointerType === "touch") return;
      const rect = canvas.getBoundingClientRect();
      target.x = event.clientX - rect.left;
      target.y = rect.height - (event.clientY - rect.top);
      if (!pointerInit) {
        pointer.x = target.x;
        pointer.y = target.y;
        pointerInit = true;
      }
    };
    const onLeave = () => {
      target.x = -9999;
      target.y = -9999;
    };
    const onVisibility = () => {
      visible = document.visibilityState === "visible";
      if (visible && inView) start();
      else stop();
    };

    const untrack = section ? trackSection(section, (p) => (program.uniforms.uProgress.value = p)) : () => undefined;
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    if (reduced) {
      draw(performance.now());
      return () => {
        ro.disconnect();
        untrack();
      };
    }

    const io = new IntersectionObserver(
      (entries) => {
        inView = entries[0]?.isIntersecting ?? true;
        if (inView && visible) start();
        else stop();
      },
      { rootMargin: "120px 0px" },
    );
    io.observe(host);
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      untrack();
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return <canvas ref={canvasRef} className="brand-interlude__field" aria-hidden="true" />;
}
