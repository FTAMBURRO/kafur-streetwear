import { useEffect, useRef, useState } from "react";
import { Renderer, Camera, Transform, Program, Mesh, Geometry, Color, Texture } from "ogl";
import type { OGLRenderingContext } from "ogl";
import type { Product } from "../../catalogue";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
import "./tee3d.css";

/**
 * LA REMERA EN 3D — visor WebGL de la pieza en la ficha de producto.
 *
 * - Silueta de remera generada por código: polígono (cuello, mangas,
 *   bajada) triangulado con ear-clipping, subdividido e inflado como tela;
 *   cuello, puños y ruedo quedan abiertos y el rib es una cinta aparte.
 * - Estampa procedural en el frente: canvas con el ojo KAFUR + código
 *   y nombre de la pieza; el color de la tela sale del `swatch` real.
 * - El filtro de lavado (original/vintage/sunFaded) tiñe la tela en vivo
 *   con interpolación — misma semántica que los filtros CSS de la foto.
 * - Arrastre con inercia + auto-rotación, pausa fuera de pantalla y
 *   `prefers-reduced-motion`. Sin WebGL: fallback a la foto.
 */

type Wash = "original" | "vintage" | "sunFaded";

type Pt = [number, number];

const VERTEX = /* glsl */ `
attribute vec3 position;
attribute vec3 normal;
attribute vec2 uv;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vNormal = normalMatrix * normal;
  vUv = uv;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uMap;
uniform vec3 uBase;
uniform vec3 uRim;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(-vViewPos);
  if (!gl_FrontFacing) n = -n;
  vec3 lightDir = normalize(vec3(-0.45, 0.6, 0.75));
  float diffuse = max(dot(n, lightDir), 0.0);
  float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  vec4 ink = gl_FrontFacing ? texture2D(uMap, vUv) : vec4(0.0);
  vec3 fabric = uBase * (0.42 + 0.66 * diffuse);
  vec3 print = ink.rgb * (0.55 + 0.5 * diffuse);
  vec3 color = mix(fabric, print, ink.a);
  color += uRim * fresnel * 0.16;
  if (!gl_FrontFacing) color *= 0.45;
  // Grano de tejido: rompe el plano perfecto sin assets.
  float grain = fract(sin(dot(floor(vUv * 720.0), vec2(12.9898, 78.233))) * 43758.5453);
  color *= 0.965 + 0.05 * grain;
  gl_FragColor = vec4(color, 1.0);
}
`;

/* ------------------------------------------------------------------ */
/* Silueta: polígono simple (CCW) — cuello, hombros, mangas, bajada    */
/* ------------------------------------------------------------------ */

const OUTLINE: Pt[] = [
  [-0.17, 1.0], // cuello izquierdo
  [-0.44, 1.02], // punta de hombro
  [-1.02, 0.74], // mangas: borde superior exterior
  [-1.1, 0.4], // esquina exterior
  [-0.72, 0.26], // rango de manga (interior)
  [-0.53, 0.44], // axila
  [-0.57, -0.1], // costado
  [-0.6, -1.0], // bajada izquierda
  [-0.58, -1.04], // dobladillo
  [0.58, -1.04],
  [0.6, -1.0],
  [0.57, -0.1],
  [0.53, 0.44], // axila derecha
  [0.72, 0.26],
  [1.1, 0.4],
  [1.02, 0.74],
  [0.44, 1.02],
  [0.17, 1.0], // cuello derecho
  [0.15, 0.93], // escote (vuelta derecha → izquierda)
  [0.08, 0.87],
  [0.0, 0.85],
  [-0.08, 0.87],
  [-0.15, 0.93],
];

/** Escote de atrás: más alto que el de adelante, como en una remera real. */
const BACK_NECK: Pt[] = [
  [0.15, 0.985],
  [0.08, 0.97],
  [0.0, 0.965],
  [-0.08, 0.97],
  [-0.15, 0.985],
];
const NECK_START = 18;
const BACK_OUTLINE: Pt[] = [...OUTLINE.slice(0, NECK_START), ...BACK_NECK];

/** Bordes cosidos (hombros, mangas y costados). Cuello, puños y ruedo quedan abiertos. */
const SEAMS = [0, 1, 3, 4, 5, 6, 10, 11, 12, 13, 15, 16].map((i) => [OUTLINE[i], OUTLINE[i + 1]] as const);

const signedArea = (poly: Pt[]) => {
  let area = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const [x0, y0] = poly[i];
    const [x1, y1] = poly[(i + 1) % poly.length];
    area += x0 * y1 - x1 * y0;
  }
  return area / 2;
};

/** Ear-clipping: triangula cualquier polígono simple (concavo incluido). */
function earclip(raw: Pt[]): number[] {
  const poly = signedArea(raw) < 0 ? [...raw].reverse() : raw;
  const n = poly.length;
  const idx: number[] = Array.from({ length: n }, (_, i) => i);
  const out: number[] = [];
  const cross = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p: Pt, a: Pt, b: Pt, c: Pt) =>
    cross(a, b, p) >= -1e-9 && cross(b, c, p) >= -1e-9 && cross(c, a, p) >= -1e-9;

  let i = 0;
  let guard = 0;
  while (idx.length > 3 && guard < n * n) {
    guard += 1;
    const len = idx.length;
    const i0 = (i - 1 + len) % len;
    const i1 = i % len;
    const i2 = (i + 1) % len;
    const a = poly[idx[i0]];
    const b = poly[idx[i1]];
    const c = poly[idx[i2]];
    const convex = cross(a, b, c) > 1e-9;
    let blocked = false;
    if (convex) {
      for (const k of idx) {
        if (k === idx[i0] || k === idx[i1] || k === idx[i2]) continue;
        if (inside(poly[k], a, b, c)) {
          blocked = true;
          break;
        }
      }
    }
    if (convex && !blocked) {
      out.push(idx[i0], idx[i1], idx[i2]);
      idx.splice(i1, 1);
      i = 0;
    } else {
      i = (i + 1) % idx.length;
    }
  }
  if (idx.length === 3) out.push(idx[0], idx[1], idx[2]);
  return out;
}

/** Bounding box de la silueta → UV normalizado (0..1) del frente. */
const BBOX = { minX: -1.1, maxX: 1.1, minY: -1.04, maxY: 1.02 };
const toUV = (p: Pt): [number, number] => [
  (p[0] - BBOX.minX) / (BBOX.maxX - BBOX.minX),
  (p[1] - BBOX.minY) / (BBOX.maxY - BBOX.minY),
];
/** UV "vacío" (esquina transparente del canvas) para dorado, costuras y cuello. */
const EMPTY_UV: [number, number] = [0.02, 0.02];

/** Distancia suave a las costuras: ahí la tela se junta y el volumen es cero. */
function seamDistance(x: number, y: number) {
  const k = 0.045;
  let sum = 0;
  for (const [[ax, ay], [bx, by]] of SEAMS) {
    const dx = bx - ax;
    const dy = by - ay;
    const u = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
    const d = Math.hypot(x - ax - u * dx, y - ay - u * dy);
    if (d < 1e-6) return 0;
    sum += Math.exp(-d / k);
  }
  return Math.max(0, -k * Math.log(sum));
}

/** Cuánto se infla la tela en cada punto, con pliegues que caen desde las axilas. */
function puff(x: number, y: number, side: 1 | -1) {
  const d = seamDistance(x, y);
  const t = Math.min(1, d / 0.42);
  const body = 0.24 * Math.sqrt(1 - (1 - t) * (1 - t));
  const ax = Math.abs(x);
  const low = Math.max(0, Math.min(1, (0.7 - y) / 1.5));
  const folds =
    Math.sin(ax * 13 + y * 5.5 + side * 1.3 + x * 2) * 0.02 * low +
    Math.sin(x * 21 - y * 3 + side) * 0.009 * low +
    Math.sin((ax + y) * 17) * 0.01 * Math.max(0, ax - 0.45);
  return body + folds * Math.min(1, d / 0.12);
}

/** Frente o espalda: triangula la silueta, la subdivide y le da volumen. */
function sculpt(gl: OGLRenderingContext, outline: Pt[], side: 1 | -1) {
  const poly = signedArea(outline) < 0 ? [...outline].reverse() : outline;
  const points: Pt[] = [...poly];
  let tris = earclip(poly);
  for (let level = 0; level < 5; level += 1) {
    const middles = new Map<number, number>();
    const middle = (a: number, b: number) => {
      const key = Math.min(a, b) * 65536 + Math.max(a, b);
      let index = middles.get(key);
      if (index === undefined) {
        index = points.length;
        points.push([(points[a][0] + points[b][0]) / 2, (points[a][1] + points[b][1]) / 2]);
        middles.set(key, index);
      }
      return index;
    };
    const next: number[] = [];
    for (let k = 0; k < tris.length; k += 3) {
      const [a, b, c] = [tris[k], tris[k + 1], tris[k + 2]];
      const ab = middle(a, b);
      const bc = middle(b, c);
      const ca = middle(c, a);
      next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
    }
    tris = next;
  }

  const position = new Float32Array(points.length * 3);
  const normal = new Float32Array(points.length * 3);
  const uv = new Float32Array(points.length * 2);
  const e = 0.012;
  points.forEach(([x, y], i) => {
    position.set([x, y, side * puff(x, y, side)], i * 3);
    const nx = -(puff(x + e, y, side) - puff(x - e, y, side)) / (2 * e);
    const ny = -(puff(x, y + e, side) - puff(x, y - e, side)) / (2 * e);
    const len = Math.hypot(nx, ny, 1);
    normal.set([nx / len, ny / len, side / len], i * 3);
    uv.set(side > 0 ? toUV([x, y]) : EMPTY_UV, i * 2);
  });
  const index = new Uint16Array(tris.length);
  for (let k = 0; k < tris.length; k += 3) {
    index.set(side > 0 ? [tris[k], tris[k + 1], tris[k + 2]] : [tris[k], tris[k + 2], tris[k + 1]], k);
  }
  return new Geometry(gl, {
    position: { size: 3, data: position },
    normal: { size: 3, data: normal },
    uv: { size: 2, data: uv },
    index: { data: index },
  });
}

/** Rib del cuello: una cinta que da toda la vuelta al escote. */
function collarRing(gl: OGLRenderingContext) {
  const front = [OUTLINE[17], ...OUTLINE.slice(18), OUTLINE[0]];
  const back = [...BACK_NECK].reverse();
  const base = [
    ...front.map(([x, y]) => [x, y, puff(x, y, 1)]),
    ...back.map(([x, y]) => [x, y, -puff(x, y, -1)]),
  ];
  // Suaviza la vuelta para que no se vean los tramos rectos.
  let ring = base;
  for (let pass = 0; pass < 2; pass += 1) {
    ring = ring.flatMap((p, i) => {
      const q = ring[(i + 1) % ring.length];
      return [p.map((v, k) => v * 0.75 + q[k] * 0.25), p.map((v, k) => v * 0.25 + q[k] * 0.75)];
    });
  }
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const at = (p: number[], top: boolean) => {
    const len = Math.hypot(p[0], p[2]) || 1;
    const out = [p[0] / len, p[2] / len];
    const reach = top ? -0.012 : 0.022;
    position.push(p[0] + out[0] * reach, p[1] + (top ? 0.045 : -0.022), p[2] + out[1] * reach);
    normal.push(out[0] * 0.9, 0.43, out[1] * 0.9);
    uv.push(...EMPTY_UV);
  };
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length];
    at(p, false); at(p, true); at(q, false);
    at(q, false); at(p, true); at(q, true);
  });
  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(position) },
    normal: { size: 3, data: new Float32Array(normal) },
    uv: { size: 2, data: new Float32Array(uv) },
  });
}

/* ------------------------------------------------------------------ */
/* Estampa procedural: ojo + código + nombre (canvas 512²)          */
/* ------------------------------------------------------------------ */

const luminance = (hex: string) => {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16) / 255;
  const g = parseInt(value.slice(2, 4), 16) / 255;
  const b = parseInt(value.slice(4, 6), 16) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
};

function drawTracked(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, tracking: number) {
  const widths = [...text].map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, w) => sum + w, 0) + tracking * (text.length - 1);
  let x = cx - total / 2;
  [...text].forEach((ch, i) => {
    ctx.fillText(ch, x, y);
    x += widths[i] + tracking;
  });
}

function buildGraphic(product: Product) {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Tinta según claridad de la tela: oscura en claras, amarilla en oscuras.
  const ink = luminance(product.swatch) > 0.4 ? "#111110" : "#f5df4d";
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  // Ojo KAFUR: almendra, iris en anillo, pupila en lente y aguja vertical.
  const cx = 256;
  const cy = 146;
  const s = 0.8;
  ctx.save();
  ctx.translate(cx - 100 * s, cy - 60 * s);
  ctx.scale(s, s);
  ctx.lineJoin = "miter";
  ctx.lineCap = "butt";

  ctx.beginPath();
  ctx.moveTo(100, 38);
  ctx.bezierCurveTo(108.5, 47, 108.5, 73, 100, 82);
  ctx.bezierCurveTo(91.5, 73, 91.5, 47, 100, 38);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(100, 60, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(6, 60);
  ctx.bezierCurveTo(36, 30, 68, 15, 100, 15);
  ctx.bezierCurveTo(132, 15, 164, 30, 194, 60);
  ctx.bezierCurveTo(164, 90, 132, 105, 100, 105);
  ctx.bezierCurveTo(68, 105, 36, 90, 6, 60);
  ctx.closePath();
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(100, 0);
  ctx.lineTo(104.2, 19);
  ctx.lineTo(95.8, 19);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(100, 120);
  ctx.lineTo(104.2, 101);
  ctx.lineTo(95.8, 101);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(100, 19);
  ctx.lineTo(100, 36);
  ctx.moveTo(100, 84);
  ctx.lineTo(100, 101);
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.font = "700 30px ui-monospace, SFMono-Regular, Menlo, monospace";
  drawTracked(ctx, "KAFUR", cx, 274, 9);
  ctx.font = "500 19px ui-monospace, SFMono-Regular, Menlo, monospace";
  drawTracked(ctx, product.code, cx, 306, 4);
  ctx.font = "400 14px ui-monospace, SFMono-Regular, Menlo, monospace";
  drawTracked(ctx, product.name, cx, 332, 2.5);

  return canvas;
}

/* ------------------------------------------------------------------ */
/* Lavado: misma semántica que los filtros CSS de la galería           */
/* ------------------------------------------------------------------ */

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ];
}

/** CSS filters approx: sepia(a) → saturate(s) → contrast(c) → brightness(b). */
function washRgb(hex: string, wash: Wash): [number, number, number] {
  const [r0, g0, b0] = hexToRgb(hex);
  if (wash === "original") return [r0 / 255, g0 / 255, b0 / 255];
  const a = wash === "vintage" ? 0.42 : 0.24;
  const sat = wash === "vintage" ? 0.78 : 0.62;
  const contrast = wash === "vintage" ? 0.94 : 0.88;
  const bright = wash === "vintage" ? 1.05 : 1.14;
  const sepia = (r: number, g: number, b: number) => [
    r * (1 - a) + (r * 0.393 + g * 0.769 + b * 0.189) * a,
    g * (1 - a) + (r * 0.349 + g * 0.534 + b * 0.131) * a,
    b * (1 - a) + (r * 0.272 + g * 0.534 + b * 0.197) * a,
  ];
  const [r1, g1, b1] = sepia(r0, g0, b0);
  const lum = 0.299 * r1 + 0.587 * g1 + 0.114 * b1;
  const [r2, g2, b2] = [r1, g1, b1].map((c) => lum + (c - lum) * sat);
  const [r3, g3, b3] = [r2, g2, b2].map((c) => (c / 255 - 0.5) * contrast + 0.5);
  return [
    Math.min(1, r3 * bright),
    Math.min(1, g3 * bright),
    Math.min(1, b3 * bright),
  ];
}

/* ------------------------------------------------------------------ */

function TeeViewer3D({ product, wash }: { product: Product; wash: Wash }) {
  const { t } = useLanguage();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [failed, setFailed] = useState(false);

  // El efecto de WebGL corre una vez; el lavado cambia por refs.
  const washRef = useRef(wash);
  washRef.current = wash;
  const targetRef = useRef<[number, number, number]>(washRgb(product.swatch, wash));

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;
    // Re-sincroniza el color objetivo si cambió la pieza (deps = product).
    targetRef.current = washRgb(product.swatch, washRef.current);

    let renderer: Renderer;
    try {
      renderer = new Renderer({
        canvas,
        alpha: true,
        antialias: true,
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        width: stage.clientWidth || 320,
        height: stage.clientHeight || 320,
      });
    } catch {
      setFailed(true);
      return; // sin WebGL: la ficha queda con la foto.
    }
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);

    const camera = new Camera(gl, { fov: 36, aspect: (stage.clientWidth || 1) / (stage.clientHeight || 1) });

    const scene = new Transform();
    const graphic = buildGraphic(product);
    const program = new Program(gl, {
      vertex: VERTEX,
      fragment: FRAGMENT,
      cullFace: null,
      uniforms: {
        uMap: {
          value: new Texture(gl, { image: graphic, generateMipmaps: false, minFilter: gl.LINEAR }),
        },
        uBase: { value: new Color(...targetRef.current) },
        uRim: { value: new Color("#f5df4d") },
      },
    });

    const group = new Transform();
    group.setParent(scene);
    for (const geometry of [sculpt(gl, OUTLINE, 1), sculpt(gl, BACK_OUTLINE, -1), collarRing(gl)]) {
      new Mesh(gl, { geometry, program }).setParent(group);
    }

    // --- resize: encuadre según aspecto (ficha mobile es retrato) ------
    const resize = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      const aspect = width / height;
      camera.perspective({ fov: 36, aspect });
      camera.position.set(0, 0, aspect >= 1 ? 4.2 : 5.1);
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);

    // --- arrastre + inercia --------------------------------------------
    let rotY = -0.45;
    let rotX = -0.06;
    let velY = 0;
    let velX = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    const clampTilt = (value: number) => Math.max(-0.9, Math.min(0.9, value));

    const onPointerDown = (event: PointerEvent) => {
      dragging = true;
      velY = 0;
      velX = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
      feedback.tap();
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      rotY += dx * 0.008;
      rotX = clampTilt(rotX + dy * 0.008);
      velY = dx * 0.008;
      velX = dy * 0.008;
    };
    const stopDrag = () => {
      dragging = false;
    };
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", stopDrag);
    canvas.addEventListener("pointercancel", stopDrag);

    // --- pausa fuera de pantalla / pestaña oculta -----------------------
    let inView = true;
    const syncRenderFlag = () => {
      stage.dataset.rendering = inView && !document.hidden ? "1" : "0";
    };
    const intersectionObserver = new IntersectionObserver((entries) => {
      inView = entries[0]?.isIntersecting ?? true;
      syncRenderFlag();
    });
    intersectionObserver.observe(stage);
    document.addEventListener("visibilitychange", syncRenderFlag);
    syncRenderFlag();

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // --- bucle: auto-rotación + interpolación del lavado ---------------
    let disposed = false;
    let frame = 0;
    let lastTime = performance.now();
    const base = program.uniforms.uBase.value as unknown as Color;
    const current: [number, number, number] = [...targetRef.current];
    let lastWash = washRef.current;

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (disposed) return;
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!inView || document.hidden) return;

      // Lavado nuevo → recalcular objetivo y perseguirlo suave.
      if (washRef.current !== lastWash) {
        lastWash = washRef.current;
        targetRef.current = washRgb(product.swatch, lastWash);
      }
      const target = targetRef.current;
      const ease = 1 - Math.pow(0.0018, delta); // ~99% en 0.6s
      current[0] += (target[0] - current[0]) * ease;
      current[1] += (target[1] - current[1]) * ease;
      current[2] += (target[2] - current[2]) * ease;
      base[0] = current[0];
      base[1] = current[1];
      base[2] = current[2];

      if (!dragging) {
        if (!reducedMotion) rotY += 0.34 * delta;
        rotY += velY;
        rotX = clampTilt(rotX + velX);
        velY *= 0.95;
        velX *= 0.95;
        if (Math.abs(velY) < 0.0004) velY = 0;
        if (Math.abs(velX) < 0.0004) velX = 0;
      }
      group.rotation.y = rotY;
      group.rotation.x = rotX;
      renderer.render({ scene, camera });
    };
    frame = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", stopDrag);
      canvas.removeEventListener("pointercancel", stopDrag);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", syncRenderFlag);
    };
  }, [product]);

  if (failed) return null;

  return (
    <div className="tee3d" ref={stageRef}>
      <canvas ref={canvasRef} role="img" aria-label={t.product.hint3d} />
      <span className="tee3d__hint">{t.product.hint3d}</span>
    </div>
  );
}

export default TeeViewer3D;
