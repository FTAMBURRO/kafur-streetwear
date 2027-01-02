import { useEffect, useRef } from "react";
import { Mesh, Program, Renderer, Texture, Triangle, Vec2 } from "ogl";

/**
 * KAFUR — luz viva sobre el muro.
 * Lee la foto de la pared y calcula su relieve a partir del claroscuro: la luz
 * rasante sigue al puntero y prende las grietas, el revoque y los bordes de
 * los afiches. Además entra luz por debajo de la persiana mientras se mueve.
 * Si no hay WebGL o el usuario pide menos movimiento, queda la foto original.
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

uniform sampler2D tMap;
uniform vec2 uSize;
uniform vec2 uImage;
uniform vec2 uFocus;
uniform vec2 uLight;
uniform float uEdge;
uniform float uTime;

varying vec2 vUv;

float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
float height(vec2 uv) { return luma(texture2D(tMap, uv).rgb); }

float grain(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime) * 43758.5453);
}

void main() {
  // Mismo encuadre que object-fit: cover.
  vec2 px = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  float scale = max(uSize.x / uImage.x, uSize.y / uImage.y);
  vec2 shown = uImage * scale;
  vec2 uv = (px + (shown - uSize) * uFocus) / shown;
  uv.y = 1.0 - uv.y;

  vec3 color = texture2D(tMap, uv).rgb;
  vec2 e = 1.4 / uImage;
  vec2 slope = vec2(
    height(uv + vec2(e.x, 0.0)) - height(uv - vec2(e.x, 0.0)),
    height(uv - vec2(0.0, e.y)) - height(uv + vec2(0.0, e.y))
  );
  vec3 normal = normalize(vec3(-slope * 3.2, 1.0));

  float reach = max(uSize.x, uSize.y) * 0.44;
  vec2 toLight = uLight - px;
  float d = length(toLight) / reach;
  float falloff = exp(-d * d * 1.5);
  vec3 dir = normalize(vec3(toLight / reach, 0.34));
  float raking = max(dot(normal, dir), 0.0) / max(dir.z, 0.25);
  float lit = falloff * clamp(raking, 0.0, 2.4);

  // Luz que se cuela por debajo de la persiana.
  float below = px.y - uEdge;
  float leak = below > 0.0 ? exp(-below / 110.0) * smoothstep(0.0, 50.0, uEdge) * 0.55 : 0.0;

  vec3 warm = vec3(1.0, 0.92, 0.66);
  vec3 outColor = color * vec3(0.68, 0.7, 0.76);
  outColor += color * warm * lit * 0.5;
  outColor += warm * leak * (0.35 + color);
  outColor += (grain(px) - 0.5) * 0.028;
  gl_FragColor = vec4(outColor, 1.0);
}
`;

export default function WallLight({ src }: { src: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let renderer: Renderer;
    try {
      renderer = new Renderer({ canvas, alpha: false, antialias: false, dpr: 1 });
    } catch {
      return;
    }
    const gl = renderer.gl;
    if (!gl) return;

    const texture = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR });
    const size = new Vec2(1, 1);
    const imageSize = new Vec2(1, 1);
    const focus = new Vec2(0.5, 0.28);
    const light = new Vec2(0, 0);
    const program = new Program(gl, {
      vertex: VERTEX,
      fragment: FRAGMENT,
      depthTest: false,
      cullFace: false,
      uniforms: {
        tMap: { value: texture },
        uSize: { value: size },
        uImage: { value: imageSize },
        uFocus: { value: focus },
        uLight: { value: light },
        uEdge: { value: 0 },
        uTime: { value: 0 },
      },
    });
    const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
    const rail = host.querySelector<HTMLElement>(".shutter__rail");

    let raf = 0;
    let ready = false;
    let inView = true;
    let disposed = false;
    let pointer: { x: number; y: number } | null = null;

    const coarse = window.matchMedia("(pointer: coarse)").matches;
    let skip = false;
    let dirty = true;
    let movingUntil = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      // Tapada por el acercamiento al póster, no hay nada que dibujar.
      if (canvas.style.opacity === "0") return;
      // Media tasa: la luz es lenta y así queda aire para el scroll.
      skip = !skip;
      if (skip) return;
      const time = now / 1000;
      // Sin puntero, el sol deriva solo por la pared.
      const drift = coarse ? 0 : time;
      const goalX = pointer ? pointer.x : size.x * (0.52 + 0.3 * Math.sin(drift * 0.28));
      const goalY = pointer ? pointer.y : size.y * (0.42 + 0.16 * Math.cos(drift * 0.21));
      // La persiana se mide solo mientras se mueve: medir obliga a recalcular la página.
      const moving = dirty || now < movingUntil || host.classList.contains("is-pulling");
      const edge = rail && moving ? rail.getBoundingClientRect().bottom - host.getBoundingClientRect().top : program.uniforms.uEdge.value;
      const still = Math.abs(goalX - light.x) + Math.abs(goalY - light.y) < 1 && Math.abs(edge - program.uniforms.uEdge.value) < 0.5;
      if (still && !moving) {
        // En el celular, sin nada que cambie, el dibujo se apaga del todo.
        if (coarse) {
          cancelAnimationFrame(raf);
          raf = 0;
        }
        return;
      }
      dirty = false;
      light.set(light.x + (goalX - light.x) * 0.14, light.y + (goalY - light.y) * 0.14);
      program.uniforms.uEdge.value = edge;
      renderer.render({ scene: mesh });
    };
    const sync = () => {
      const run = ready && inView && !disposed && document.visibilityState === "visible";
      if (run && !raf) raf = requestAnimationFrame(frame);
      if (!run && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    const onShutter = () => {
      movingUntil = performance.now() + 1700;
      sync();
    };
    const resize = () => {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height);
      size.set(width, height);
      dirty = true;
      sync();
      // Igual que object-position en wall-hero.css.
      if (window.innerWidth <= 900) focus.set(0.46, 0.3);
      else focus.set(0.5, 0.28);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      const rect = host.getBoundingClientRect();
      pointer = { x: event.clientX - rect.left, y: event.clientY - rect.top };
      sync();
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointer = null;
    };
    // En el celular la luz se mueve al inclinarlo, como una linterna. En iPhone
    // haría falta pedir permiso, así que ahí sigue la deriva del sol.
    let restBeta: number | null = null;
    const onTilt = (event: DeviceOrientationEvent) => {
      if (event.gamma === null || event.beta === null) return;
      restBeta ??= event.beta;
      const lean = (value: number) => Math.max(-1, Math.min(1, value / 24));
      pointer = {
        x: size.x * (0.5 + 0.46 * lean(event.gamma)),
        y: size.y * (0.42 + 0.36 * lean(event.beta - restBeta)),
      };
      sync();
    };
    const onLost = (event: Event) => {
      event.preventDefault();
      canvas.classList.remove("is-ready");
      ready = false;
      sync();
    };

    const image = new Image();
    image.onload = () => {
      if (disposed) return;
      texture.image = image;
      imageSize.set(image.naturalWidth, image.naturalHeight);
      light.set(size.x * 0.5, size.y * 0.4);
      ready = true;
      canvas.classList.add("is-ready");
      sync();
    };
    image.src = src;

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      sync();
    });
    io.observe(host);
    host.addEventListener("transitionrun", onShutter);
    host.addEventListener("pointerdown", onShutter);
    host.addEventListener("pointermove", onMove, { passive: true });
    host.addEventListener("pointerleave", onLeave);
    const tilts = window.matchMedia("(pointer: coarse)").matches;
    if (tilts) window.addEventListener("deviceorientation", onTilt);
    canvas.addEventListener("webglcontextlost", onLost);
    document.addEventListener("visibilitychange", sync);

    return () => {
      disposed = true;
      sync();
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("transitionrun", onShutter);
      host.removeEventListener("pointerdown", onShutter);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("deviceorientation", onTilt);
      canvas.removeEventListener("webglcontextlost", onLost);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [src]);

  return <canvas ref={canvasRef} className="wall-hero__light" aria-hidden="true" />;
}
