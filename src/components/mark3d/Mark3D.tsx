import { useEffect, useRef, useState } from "react";
import { Renderer, Camera, Transform, Program, Mesh, Geometry, Color, Mat4, Vec3 } from "ogl";
import type { OGLRenderingContext, RenderTarget } from "ogl";
import { useLanguage } from "../../i18n";
import { feedback } from "../../feedback";
import "./mark3d.css";

/**
 * EL SÍMBOLO EN 3D — la chispa KAFUR extruida en WebGL (ogl).
 *
 * - Estrella de 4 puntas generada por código (frentes + lados), sin assets.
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

/** Estrella de 4 puntas extruida: frentes por triángulos + lados planos. */
function buildStarGeometry(gl: OGLRenderingContext) {
  const points: Array<[number, number]> = [];
  const count = 8;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
    const radius = i % 2 === 0 ? 1 : 0.36;
    points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
  }
  const half = 0.13;
  const positions: number[] = [];
  const normals: number[] = [];

  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
  };

  // Frente (+z) y atrás (-z) como abanicos desde el centro.
  for (let i = 0; i < count; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % count];
    push(0, 0, half, 0, 0, 1);
    push(x0, y0, half, 0, 0, 1);
    push(x1, y1, half, 0, 0, 1);
    push(0, 0, -half, 0, 0, -1);
    push(x1, y1, -half, 0, 0, -1);
    push(x0, y0, -half, 0, 0, -1);
  }

  // Lados con normal plana por arista.
  for (let i = 0; i < count; i += 1) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[(i + 1) % count];
    const dx = x1 - x0;
    const dy = y1 - y0;
    const length = Math.hypot(dx, dy) || 1;
    const nx = dy / length;
    const ny = -dx / length;
    push(x0, y0, half, nx, ny, 0);
    push(x1, y1, half, nx, ny, 0);
    push(x1, y1, -half, nx, ny, 0);
    push(x0, y0, half, nx, ny, 0);
    push(x1, y1, -half, nx, ny, 0);
    push(x0, y0, -half, nx, ny, 0);
  }

  return new Geometry(gl, {
    position: { size: 3, data: new Float32Array(positions) },
    normal: { size: 3, data: new Float32Array(normals) },
  });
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
    const program = new Program(gl, {
      vertex: VERTEX,
      fragment: FRAGMENT,
      cullFace: null,
      uniforms: {
        uBase: { value: new Color("#e9e5dc") },
        uRim: { value: new Color("#d8ff45") },
      },
    });
    const mesh = new Mesh(gl, { geometry: buildStarGeometry(gl), program });
    mesh.setParent(scene);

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
    let rotY = 0.55;
    let rotX = -0.12;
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
        if (!reducedMotion) rotY += 0.3 * delta;
        rotY += velY;
        rotX = clampTilt(rotX + velX);
        velY *= 0.95;
        velX *= 0.95;
        if (Math.abs(velY) < 0.0004) velY = 0;
        if (Math.abs(velX) < 0.0004) velX = 0;
      }
      mesh.rotation.y = rotY;
      mesh.rotation.x = rotX;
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
