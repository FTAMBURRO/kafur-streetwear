import { useEffect, useRef, useState } from "react";
import { Renderer, Camera, Transform, Program, Mesh, Geometry, Color, Mat4, Vec3 } from "ogl";
import type { OGLRenderingContext, RenderTarget } from "ogl";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
import "./mark3d.css";

/**
 * EL SÍMBOLO EN 3D — el ojo KAFUR extruido en WebGL (ogl).
 *
 * - Ojo almendrado con iris en anillo, pupila en lente y aguja vertical;
 *   todo generado por código (frentes + lados), sin assets.
 * - Arrastre con inercia + auto-rotación lenta; pausa fuera de pantalla
 *   y respeta `prefers-reduced-motion`.
 * - WebXR: el botón "MODO VR" aparece solo si el navegador soporta
 *   `immersive-vr`. En la sesión, se renderiza por vista (ojo) con la
 *   pose de la cámara del headset.
 */

type XRSessionLike = {
  requestReferenceSpace(type: string): Promise<unknown>;
  updateRenderState?(state: { baseLayer: unknown }): Promise<void>;
  requestAnimationFrame(callback: (time: number, frame: unknown) => void): number;
  addEventListener(type: string, listener: () => void): void;
  removeEventListener?(type: string, listener: () => void): void;
  end(): Promise<void>;
};

type XRFrameLike = {
  getViewerPose(referenceSpace: unknown): { views: XRViewLike[] } | null;
};

type XRViewLike = {
  projectionMatrix: Float32Array | number[];
  transform: { matrix: Float32Array | number[] };
};

type XRLayerLike = {
  framebuffer: WebGLFramebuffer;
  framebufferWidth: number;
  framebufferHeight: number;
  getViewport(view: XRViewLike): { x: number; y: number; width: number; height: number } | null;
};

const VERTEX = /* glsl */ `
attribute vec3 position;
attribute vec3 normal;
uniform mat4 modelViewMatrix;
uniform mat4 projectionMatrix;
uniform mat3 normalMatrix;
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vNormal = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}
`;

const FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uBase;
uniform vec3 uRim;
varying vec3 vNormal;
varying vec3 vViewPos;
void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(-vViewPos);
  if (dot(n, viewDir) < 0.0) n = -n;
  vec3 lightDir = normalize(vec3(0.45, 0.75, 0.55));
  float diffuse = max(dot(n, lightDir), 0.0);
  float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 2.6);
  vec3 color = uBase * (0.30 + 0.75 * diffuse) + uRim * fresnel * 0.9;
  gl_FragColor = vec4(color, 1.0);
}
`;

type Vec2 = [number, number];

/** Punto de una curva Bézier cúbica (sin incluir el extremo final). */
function sampleCubic(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, steps: number, out: Vec2[]) {
  for (let i = 0; i < steps; i += 1) {
    const t = i / steps;
    const u = 1 - t;
    out.push([
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
}

/** Piezas 2D del ojo KAFUR en unidades de mundo (centradas en 0). */
function eyeShapes() {
  const S = 0.013;
  const w = ([x, y]: Vec2): Vec2 => [(x - 100) * S, (60 - y) * S];

  // Párpados: almendra simétrica del emblema (viewBox 200 × 120).
  const lidsPx: Vec2[] = [];
  sampleCubic([6, 60], [36, 30], [68, 15], [100, 15], 10, lidsPx);
  sampleCubic([100, 15], [132, 15], [164, 30], [194, 60], 10, lidsPx);
  sampleCubic([194, 60], [164, 90], [132, 105], [100, 105], 10, lidsPx);
  sampleCubic([100, 105], [68, 105], [36, 90], [6, 60], 10, lidsPx);

  // Aguja vertical: puntas arriba y abajo, eco del trazo del logo.
  const tipsPx: Vec2[][] = [
    [[96.7, 19], [100, 0], [103.3, 19]],
    [[96.7, 101], [100, 120], [103.3, 101]],
  ];

  // Pupila en lente vertical.
  const pupilPx: Vec2[] = [];
  sampleCubic([100, 38], [108.5, 47], [108.5, 73], [100, 82], 12, pupilPx);
  sampleCubic([100, 82], [91.5, 73], [91.5, 47], [100, 38], 12, pupilPx);

  return {
    lids: lidsPx.map(w),
    tips: tipsPx.map((tri) => tri.map(w)),
    pupil: pupilPx.map(w),
  };
}

type MeshBuffers = { positions: number[]; normals: number[] };

function push3(buffers: MeshBuffers, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  buffers.positions.push(x, y, z);
  buffers.normals.push(nx, ny, nz);
}

/** Extruye un polígono convexo (frente, dorso y laterales) sobre el buffer. */
function appendExtruded(buffers: MeshBuffers, points: Vec2[], half: number) {
  const count = points.length;
  let cx = 0;
  let cy = 0;
  for (const [x, y] of points) {
    cx += x;
    cy += y;
  }
  cx /= count;
  cy /= count;

  for (let i = 0; i < count; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % count];
    push3(buffers, cx, cy, half, 0, 0, 1);
    push3(buffers, x0, y0, half, 0, 0, 1);
    push3(buffers, x1, y1, half, 0, 0, 1);
    push3(buffers, cx, cy, -half, 0, 0, -1);
    push3(buffers, x1, y1, -half, 0, 0, -1);
    push3(buffers, x0, y0, -half, 0, 0, -1);

    const dx = x1 - x0;
    const dy = y1 - y0;
    const length = Math.hypot(dx, dy) || 1;
    const nx = dy / length;
    const ny = -dx / length;
    push3(buffers, x0, y0, half, nx, ny, 0);
    push3(buffers, x1, y1, half, nx, ny, 0);
    push3(buffers, x1, y1, -half, nx, ny, 0);
    push3(buffers, x0, y0, half, nx, ny, 0);
    push3(buffers, x1, y1, -half, nx, ny, 0);
    push3(buffers, x0, y0, -half, nx, ny, 0);
  }
}

/** Anillo extruido (iris): frente, dorso, canto exterior y canto interior. */
function appendRing(buffers: MeshBuffers, outer: number, inner: number, half: number, segments = 48) {
  for (let i = 0; i < segments; i += 1) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const ox0 = c0 * outer;
    const oy0 = s0 * outer;
    const ox1 = c1 * outer;
    const oy1 = s1 * outer;
    const ix0 = c0 * inner;
    const iy0 = s0 * inner;
    const ix1 = c1 * inner;
    const iy1 = s1 * inner;

    push3(buffers, ox0, oy0, half, 0, 0, 1);
    push3(buffers, ix0, iy0, half, 0, 0, 1);
    push3(buffers, ix1, iy1, half, 0, 0, 1);
    push3(buffers, ox0, oy0, half, 0, 0, 1);
    push3(buffers, ix1, iy1, half, 0, 0, 1);
    push3(buffers, ox1, oy1, half, 0, 0, 1);

    push3(buffers, ox0, oy0, -half, 0, 0, -1);
    push3(buffers, ix1, iy1, -half, 0, 0, -1);
    push3(buffers, ix0, iy0, -half, 0, 0, -1);
    push3(buffers, ox0, oy0, -half, 0, 0, -1);
    push3(buffers, ox1, oy1, -half, 0, 0, -1);
    push3(buffers, ix1, iy1, -half, 0, 0, -1);

    push3(buffers, ox0, oy0, half, c0, s0, 0);
    push3(buffers, ox1, oy1, half, c1, s1, 0);
    push3(buffers, ox1, oy1, -half, c1, s1, 0);
    push3(buffers, ox0, oy0, half, c0, s0, 0);
    push3(buffers, ox1, oy1, -half, c1, s1, 0);
    push3(buffers, ox0, oy0, -half, c0, s0, 0);

    push3(buffers, ix0, iy0, half, -c0, -s0, 0);
    push3(buffers, ix1, iy1, -half, -c1, -s1, 0);
    push3(buffers, ix1, iy1, half, -c1, -s1, 0);
    push3(buffers, ix0, iy0, half, -c0, -s0, 0);
    push3(buffers, ix0, iy0, -half, -c0, -s0, 0);
    push3(buffers, ix1, iy1, -half, -c1, -s1, 0);
  }
}

/** Geometrías del ojo en 3D: cáscara de papel, iris en anillo y pupila. */
function buildEyeGeometry(gl: OGLRenderingContext) {
  const { lids, tips, pupil } = eyeShapes();
  const S = 0.013;

  const shell: MeshBuffers = { positions: [], normals: [] };
  appendExtruded(shell, lids, 0.16);
  for (const tip of tips) appendExtruded(shell, tip, 0.065);

  const iris: MeshBuffers = { positions: [], normals: [] };
  appendRing(iris, 27.5 * S, 20.5 * S, 0.2);

  const pupilBuffers: MeshBuffers = { positions: [], normals: [] };
  appendExtruded(pupilBuffers, pupil, 0.245);

  const toGeometry = (buffers: MeshBuffers) =>
    new Geometry(gl, {
      position: { size: 3, data: new Float32Array(buffers.positions) },
      normal: { size: 3, data: new Float32Array(buffers.normals) },
    });

  return {
    shell: toGeometry(shell),
    iris: toGeometry(iris),
    pupil: toGeometry(pupilBuffers),
  };
}

function Mark3D() {
  const { t } = useLanguage();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const xrControls = useRef<{ start: () => Promise<void>; end: () => Promise<void> } | null>(null);
  const [vrSupported, setVrSupported] = useState(false);
  const [vrActive, setVrActive] = useState(false);

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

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
      return; // sin WebGL: la sección queda con el copy nomás.
    }
    const gl = renderer.gl;
    gl.clearColor(0, 0, 0, 0);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);

    const camera = new Camera(gl, { fov: 38, aspect: (stage.clientWidth || 1) / (stage.clientHeight || 1) });
    camera.position.set(0, 0, 4.4);

    const scene = new Transform();

    // Tres piezas con la paleta del sello: cáscara papel, iris y pupila en
    // tinta con canto acid. Todas comparten el mismo shader.
    const eye = buildEyeGeometry(gl);
    const makeMesh = (geometry: Geometry, base: string, rim: string) => {
      const program = new Program(gl, {
        vertex: VERTEX,
        fragment: FRAGMENT,
        cullFace: null,
        uniforms: {
          uBase: { value: new Color(base) },
          uRim: { value: new Color(rim) },
        },
      });
      const part = new Mesh(gl, { geometry, program });
      part.setParent(scene);
      return part;
    };
    makeMesh(eye.shell, "#e9e5dc", "#d8ff45");
    makeMesh(eye.iris, "#12120f", "#d8ff45");
    makeMesh(eye.pupil, "#12120f", "#d8ff45");

    // --- resize ------------------------------------------------------------
    const resize = () => {
      const width = stage.clientWidth;
      const height = stage.clientHeight;
      if (!width || !height) return;
      renderer.setSize(width, height);
      camera.perspective({ fov: 38, aspect: width / height });
      camera.position.set(0, 0, width < 600 ? 5 : 4.4);
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);

    // --- arrastre + inercia ------------------------------------------------
    let rotY = 0.35;
    let rotX = -0.1;
    let velY = 0;
    let velX = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;

    const clampTilt = (value: number) => Math.max(-1.1, Math.min(1.1, value));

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

    // --- pausa fuera de pantalla / pestaña oculta --------------------------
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

    // --- WebXR --------------------------------------------------------------
    let xrSession: XRSessionLike | null = null;
    let xrLayer: XRLayerLike | null = null;
    let xrReferenceSpace: unknown = null;
    const poseMatrix = new Mat4();
    const poseScale = new Vec3();

    const onXRFrame = (time: number, frame: unknown) => {
      const session = xrSession;
      if (!session || disposed) return;
      session.requestAnimationFrame(onXRFrame);
      const xrFrame = frame as XRFrameLike;
      const pose = xrReferenceSpace ? xrFrame.getViewerPose(xrReferenceSpace) : null;
      const layer = xrLayer;
      if (!pose || !layer) return;

      const framebuffer = layer.framebuffer;
      renderer.bindFramebuffer({ target: gl.FRAMEBUFFER, buffer: framebuffer });

      // Limpio el framebuffer completo una vez, antes de los ojos.
      const fbWidth = layer.framebufferWidth || gl.drawingBufferWidth;
      const fbHeight = layer.framebufferHeight || gl.drawingBufferHeight;
      renderer.state.viewport = { x: 0, y: 0, width: fbWidth, height: fbHeight };
      gl.viewport(0, 0, fbWidth, fbHeight);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      for (const view of pose.views) {
        const viewport = layer.getViewport(view);
        if (!viewport) continue;
        camera.projectionMatrix.fromArray(view.projectionMatrix);
        poseMatrix.fromArray(view.transform.matrix);
        (
          poseMatrix as unknown as {
            decompose: (quaternion: typeof camera.quaternion, position: typeof camera.position, scale: typeof poseScale) => void;
          }
        ).decompose(camera.quaternion, camera.position, poseScale);
        // setViewport hace early-return solo si coinciden width/height:
        // pre-seteo el ojo (x, y) y render() lo respeta.
        renderer.setViewport(viewport.width, viewport.height, viewport.x, viewport.y);
        renderer.render({
          scene,
          camera,
          clear: false,
          frustumCull: false,
          target: {
            buffer: framebuffer,
            target: gl.FRAMEBUFFER,
            width: viewport.width,
            height: viewport.height,
            depth: true,
            stencil: false,
          } as unknown as RenderTarget,
        });
      }
    };

    const endSession = async () => {
      try {
        await xrSession?.end();
      } catch {
        /* ya terminó */
      }
    };

    const onSessionEnd = () => {
      if (xrSession) {
        try {
          xrSession.removeEventListener?.("end", onSessionEnd);
        } catch {
          /* noop */
        }
      }
      xrSession = null;
      xrLayer = null;
      xrReferenceSpace = null;
      // Vuelvo al canvas normal: sentinela para forzar el próximo setViewport.
      renderer.bindFramebuffer();
      renderer.state.viewport = { x: -1, y: -1, width: -1, height: -1 };
      setVrActive(false);
    };

    const startSession = async () => {
      const xr = (navigator as unknown as { xr?: { requestSession?: (mode: string, options?: unknown) => Promise<XRSessionLike> } }).xr;
      if (!xr?.requestSession) return;
      try {
        const session = await xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor", "bounded-floor"] });
        const LayerCtor = (window as unknown as {
          XRWebGLLayer?: new (s: unknown, g: unknown) => XRLayerLike;
        }).XRWebGLLayer;
        if (!LayerCtor) {
          await session.end();
          return;
        }
        xrSession = session;
        xrLayer = new LayerCtor(session, gl);
        if (session.updateRenderState) await session.updateRenderState({ baseLayer: xrLayer });
        xrReferenceSpace = await session.requestReferenceSpace("local");
        session.addEventListener("end", onSessionEnd);
        setVrActive(true);
        session.requestAnimationFrame(onXRFrame);
      } catch (error) {
        console.warn("WebXR: no se pudo iniciar la sesión", error);
        xrSession = null;
        xrLayer = null;
        setVrActive(false);
      }
    };
    xrControls.current = { start: startSession, end: endSession };

    // --- bucle de render ----------------------------------------------------
    let disposed = false;
    let frame = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (disposed) return;
      const delta = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      if (!inView || document.hidden || xrSession) return;
      if (!dragging) {
        if (!reducedMotion) rotY += 0.24 * delta;
        rotY += velY;
        rotX = clampTilt(rotX + velX);
        velY *= 0.95;
        velX *= 0.95;
        if (Math.abs(velY) < 0.0004) velY = 0;
        if (Math.abs(velX) < 0.0004) velX = 0;
      }
      scene.rotation.y = rotY;
      scene.rotation.x = rotX;
      renderer.render({ scene, camera });
    };
    frame = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      xrControls.current = null;
      if (xrSession) void xrSession.end().catch(() => undefined);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", stopDrag);
      canvas.removeEventListener("pointercancel", stopDrag);
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", syncRenderFlag);
    };
  }, []);

  useEffect(() => {
    const xr = (navigator as unknown as { xr?: { isSessionSupported?: (mode: string) => Promise<boolean> } }).xr;
    if (!xr?.isSessionSupported) return;
    let cancelled = false;
    xr.isSessionSupported("immersive-vr")
      .then((supported) => {
        if (!cancelled) setVrSupported(Boolean(supported));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleVr = () => {
    feedback.tap();
    if (vrActive) void xrControls.current?.end();
    else void xrControls.current?.start();
  };

  return (
    <section className="mark3d" aria-label={t.mark3d.eyebrow}>
      <div className="mark3d__copy">
        <span>{t.mark3d.eyebrow}</span>
        <h2>
          {t.mark3d.headline.split("\n").map((line, index) => (
            <span key={line}>
              {index > 0 && <br />}
              {line}
            </span>
          ))}
        </h2>
        <p>{t.mark3d.text}</p>
        <small>{t.mark3d.hint}</small>
      </div>
      <div className="mark3d__stage" ref={stageRef}>
        <canvas ref={canvasRef} role="img" aria-label={t.mark3d.hint} />
        {vrSupported && (
          <button type="button" className="mark3d__vr" onClick={toggleVr}>
            {vrActive ? t.mark3d.vrExit : t.mark3d.vr}
          </button>
        )}
      </div>
    </section>
  );
}

export default Mark3D;
