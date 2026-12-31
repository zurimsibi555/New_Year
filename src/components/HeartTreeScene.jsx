import { useEffect, useRef, useState } from 'react';
import heroImageUrl from '../assets/heart-tree-scene.webp';
import ambientBgUrl from '../assets/heart-tree-bg.webp';
import {
  createInitialPetals,
  updateAndDrawOverlayPetals,
  createBokehMotes,
  drawAtmosphereOverlay,
} from '../utils/sceneEffects.js';

const VERTEX_SHADER_SRC = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    v_uv.y = 1.0 - v_uv.y;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

/**
 * Leaves-only gentle wind-sway shader (desktop / landscape):
 * - Keeps trunk, bark, sky, hills, grass & garden bench 100% locked
 * - Only sways crimson heart foliage in the upper canopy
 */
const FRAGMENT_SHADER_SRC = `
  precision mediump float;

  uniform sampler2D u_tex;
  uniform vec2 u_resolution;
  uniform vec2 u_imgSize;
  uniform float u_time;

  varying vec2 v_uv;

  float softEllipse(vec2 p, vec2 center, vec2 radius, float feather) {
    vec2 d = (p - center) / radius;
    float dist = length(d);
    return 1.0 - smoothstep(1.0 - feather, 1.0 + feather, dist);
  }

  void main() {
    float viewAspect = u_resolution.x / max(1.0, u_resolution.y);
    float imgAspect = u_imgSize.x / max(1.0, u_imgSize.y);

    vec2 scale = vec2(1.0);
    if (viewAspect > imgAspect) {
      scale.y = imgAspect / viewAspect;
    } else {
      scale.x = viewAspect / imgAspect;
    }

    float overscan = 0.985;
    vec2 halfSpan = 0.5 * scale * overscan;
    vec2 minFocal = halfSpan + vec2(0.006);
    vec2 maxFocal = vec2(1.0) - halfSpan - vec2(0.006);
    vec2 focal = clamp(vec2(0.50, 0.50), minFocal, maxFocal);
    vec2 uv = (v_uv - 0.5) * scale * overscan + focal;

    vec2 baseUv = clamp(uv, 0.002, 0.998);
    vec3 baseCol = texture2D(u_tex, baseUv).rgb;

    // Strictly lock trunk, bark, sky, grass & garden bench
    float trunkMask = softEllipse(uv, vec2(0.76, 0.62), vec2(0.115, 0.27), 0.30);
    float benchMask = softEllipse(uv, vec2(0.34, 0.74), vec2(0.20, 0.18), 0.25);
    float solidGuard = 1.0 - clamp(max(trunkMask, benchMask), 0.0, 1.0);

    float redness = baseCol.r - max(baseCol.g, baseCol.b);
    float isRedLeaf = smoothstep(0.11, 0.26, redness);
    float inCanopyY = 1.0 - smoothstep(0.45, 0.58, uv.y);
    float leafMask = isRedLeaf * inCanopyY * solidGuard;

    float outerWeight = smoothstep(0.06, 0.38, length((uv - vec2(0.76, 0.36)) * vec2(1.0, 1.2)));
    float swayWeight = leafMask * (0.35 + 0.65 * outerWeight);

    float t = u_time;
    float breeze = sin(t * 0.85 - uv.x * 2.6) * 0.65
                 + sin(t * 1.65 - uv.x * 4.8 + uv.y * 2.2) * 0.35;
    float rustle = sin(t * 2.8 + uv.x * 16.0 + uv.y * 12.0) * 0.25;

    vec2 offset = vec2(
      swayWeight * (breeze * 0.0024 + rustle * 0.0007),
      swayWeight * (sin(t * 1.1 - uv.x * 3.2) * 0.00055)
    );

    vec2 shiftedUv = clamp(uv + offset, 0.002, 0.998);
    vec3 shiftedCol = texture2D(u_tex, shiftedUv).rgb;
    float shiftedRed = shiftedCol.r - max(shiftedCol.g, shiftedCol.b);
    float blendSafe = smoothstep(0.06, 0.18, shiftedRed) * swayWeight;
    vec3 col = mix(baseCol, shiftedCol, blendSafe);

    float sunGlow = softEllipse(uv, vec2(0.14, 0.22), vec2(0.30, 0.25), 0.55);
    float breathe = 0.5 + 0.5 * sin(t * 0.75);
    col += vec3(0.032, 0.018, 0.008) * sunGlow * breathe * leafMask;

    float bottomShade = smoothstep(0.68, 1.0, v_uv.y);
    float centerBand = 1.0 - smoothstep(0.12, 0.62, abs(v_uv.x - 0.5));
    col *= 1.0 - bottomShade * (0.14 + centerBand * 0.08);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function shouldUsePortraitLayout() {
  if (typeof window === 'undefined') return false;
  return window.innerWidth / Math.max(1, window.innerHeight) < 0.9;
}

/**
 * Adaptive high-performance renderer:
 * - Portrait mobile: shows the COMPLETE uncropped Heart Tree + Bench inside a
 *   feathered frame over a tiny 0.6 KB pre-blurred ambient backdrop (zero black bars,
 *   zero WebGL GPU overhead, silky-smooth 60fps floating heart petals!).
 * - Desktop / landscape: full-bleed cover-fit WebGL leaves-only wind-sway shader
 *   with atmospheric sun rays, bokeh motes & tumbling heart petals.
 */
export default function HeartTreeScene({ className = '' }) {
  const containerRef = useRef(null);
  const glCanvasRef = useRef(null);
  const fxCanvasRef = useRef(null);
  const [isPortrait, setIsPortrait] = useState(shouldUsePortraitLayout);
  const [webglFailed, setWebglFailed] = useState(false);

  // Track portrait vs landscape cleanly on resize / phone rotation
  useEffect(() => {
    const updateOrientation = () => {
      setIsPortrait(shouldUsePortraitLayout());
    };
    window.addEventListener('resize', updateOrientation, { passive: true });
    return () => window.removeEventListener('resize', updateOrientation);
  }, []);

  const useWebGL = !isPortrait && !webglFailed;

  useEffect(() => {
    const container = containerRef.current;
    const glCanvas = glCanvasRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!container || !fxCanvas) return;

    const fxCtx = fxCanvas.getContext('2d');
    if (!fxCtx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let gl = null;
    let program = null;
    let buffer = null;
    let texture = null;
    let uniforms = null;
    let imageReady = false;
    let imgWidth = 1344;
    let imgHeight = 756;

    const handleContextLost = (e) => {
      e.preventDefault();
      setWebglFailed(true);
    };

    const initWebGL = () => {
      if (!useWebGL || !glCanvas) return false;
      try {
        gl =
          glCanvas.getContext('webgl', { alpha: true, antialias: false, powerPreference: 'default' }) ||
          glCanvas.getContext('experimental-webgl');
      } catch {
        return false;
      }
      if (!gl || gl.isContextLost()) return false;

      glCanvas.addEventListener('webglcontextlost', handleContextLost, false);

      const vert = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
      const frag = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
      if (!vert || !frag) {
        if (vert) gl.deleteShader(vert);
        if (frag) gl.deleteShader(frag);
        return false;
      }

      program = gl.createProgram();
      gl.attachShader(program, vert);
      gl.attachShader(program, frag);
      gl.linkProgram(program);
      gl.deleteShader(vert);
      gl.deleteShader(frag);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        program = null;
        return false;
      }

      gl.useProgram(program);

      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );

      const posLoc = gl.getAttribLocation(program, 'a_position');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      uniforms = {
        tex: gl.getUniformLocation(program, 'u_tex'),
        resolution: gl.getUniformLocation(program, 'u_resolution'),
        imgSize: gl.getUniformLocation(program, 'u_imgSize'),
        time: gl.getUniformLocation(program, 'u_time'),
      };

      texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

      gl.clearColor(0.0, 0.0, 0.0, 0.0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return true;
    };

    if (useWebGL && !initWebGL()) {
      setWebglFailed(true);
    }

    const view = { w: 1280, h: 720, dpr: 1 };
    const pointer = {
      nx: 0.5,
      ny: 0.5,
      lastX: null,
      vx: 0,
      strength: 0,
    };

    const isSmallScreen = (window.innerWidth || 1280) < 768;
    const motes = createBokehMotes(isSmallScreen ? 12 : 24);
    let petals = [];

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || window.innerWidth || 1280));
      const h = Math.max(1, Math.round(rect.height || window.innerHeight || 720));
      const maxDpr = w < 768 ? 1.25 : 2;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const pw = Math.round(w * dpr);
      const ph = Math.round(h * dpr);

      if (view.w === w && view.h === h && view.dpr === dpr && fxCanvas.width === pw && fxCanvas.height === ph) {
        if (!gl || !glCanvas || (glCanvas.width === pw && glCanvas.height === ph)) {
          return;
        }
      }

      view.w = w;
      view.h = h;
      view.dpr = dpr;

      fxCanvas.width = pw;
      fxCanvas.height = ph;

      if (gl && glCanvas) {
        glCanvas.width = pw;
        glCanvas.height = ph;
        gl.viewport(0, 0, gl.drawingBufferWidth || pw, gl.drawingBufferHeight || ph);
      }

      if (petals.length === 0) {
        petals = createInitialPetals(w, h, w < 768 ? 9 : 20);
      }
    };

    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / Math.max(1, rect.width);
      const ny = (e.clientY - rect.top) / Math.max(1, rect.height);

      if (pointer.lastX !== null) {
        pointer.vx = Math.max(-2.0, Math.min(2.0, (nx - pointer.lastX) * 28));
      }
      pointer.lastX = nx;
      pointer.nx = nx;
      pointer.ny = ny;
      pointer.strength = 1;
    };

    const handlePointerLeave = () => {
      pointer.lastX = null;
    };

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let isHidden = typeof document !== 'undefined' && document.hidden;
    let disposed = false;
    let renderFrame = null;

    const handleVisibilityChange = () => {
      isHidden = document.hidden;
      if (isHidden) {
        cancelAnimationFrame(rafId);
      } else if (!prefersReducedMotion && !disposed) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    if (useWebGL) {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (disposed) return;
        imgWidth = img.naturalWidth || 1344;
        imgHeight = img.naturalHeight || 756;
        if (gl && texture) {
          gl.bindTexture(gl.TEXTURE_2D, texture);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
          imageReady = true;
          if (prefersReducedMotion && renderFrame) {
            renderFrame(performance.now());
          }
        }
      };
      img.onerror = () => {
        if (!disposed) setWebglFailed(true);
      };
      img.src = heroImageUrl;
    }

    resize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null;
    if (resizeObserver) {
      resizeObserver.observe(container);
    }
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', handleVisibilityChange);
    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave);

    renderFrame = (now) => {
      if (isHidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (!prefersReducedMotion) {
        elapsed += dt;
      }

      resize();

      pointer.strength = Math.max(0, pointer.strength - dt * 1.4);
      pointer.vx *= Math.pow(0.08, dt);

      // 1) WebGL leaves-only sway on desktop / landscape only
      if (gl && !gl.isContextLost() && program && uniforms && imageReady) {
        const dbW = gl.drawingBufferWidth || view.w;
        const dbH = gl.drawingBufferHeight || view.h;
        gl.viewport(0, 0, dbW, dbH);
        gl.useProgram(program);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(uniforms.tex, 0);
        gl.uniform2f(uniforms.resolution, dbW, dbH);
        gl.uniform2f(uniforms.imgSize, imgWidth, imgHeight);
        gl.uniform1f(uniforms.time, prefersReducedMotion ? 0 : elapsed);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      }

      // 2) Lightweight floating red heart petals & golden dust motes
      fxCtx.save();
      fxCtx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      fxCtx.clearRect(0, 0, view.w, view.h);

      drawAtmosphereOverlay(fxCtx, motes, view.w, view.h, elapsed);
      updateAndDrawOverlayPetals(
        fxCtx,
        petals,
        view.w,
        view.h,
        prefersReducedMotion ? 0 : dt,
        elapsed,
        prefersReducedMotion ? null : pointer
      );
      fxCtx.restore();

      if (!prefersReducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    if (!isHidden) {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      if (resizeObserver) resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      if (glCanvas) {
        glCanvas.removeEventListener('webglcontextlost', handleContextLost, false);
      }
      if (gl && !gl.isContextLost()) {
        if (texture) gl.deleteTexture(texture);
        if (buffer) gl.deleteBuffer(buffer);
        if (program) gl.deleteProgram(program);
      }
    };
  }, [useWebGL]);

  return (
    <div
      ref={containerRef}
      className={`heart-tree-stage ${isPortrait ? 'heart-tree-stage--portrait' : ''} ${className}`}
      role="img"
      aria-label="A sunlit ancient tree on the right with sweeping branches full of crimson heart-shaped leaves swaying gently in the wind above green meadow grass and a wooden park bench"
    >
      {/* Pre-blurred 0.6 KB ambient backdrop for seamless full-screen mobile portrait framing */}
      <img
        src={ambientBgUrl}
        alt=""
        className="heart-tree-ambient-bg"
        aria-hidden="true"
      />

      {/* Full crisp hero photo: complete uncropped tree + bench on mobile portrait, cover-fit fallback on desktop */}
      <div className="heart-tree-hero-frame">
        <img
          src={heroImageUrl}
          alt=""
          className="heart-tree-fallback-img"
          fetchPriority="high"
          decoding="async"
          aria-hidden="true"
        />
      </div>

      {/* Subtle bottom vignette so the Get Started button pops cleanly */}
      <div className="heart-tree-vignette" aria-hidden="true" />

      {useWebGL && (
        <canvas
          ref={glCanvasRef}
          className="heart-tree-canvas heart-tree-canvas--bg"
          aria-hidden="true"
        />
      )}
      <canvas
        ref={fxCanvasRef}
        className="heart-tree-canvas heart-tree-canvas--fx"
        aria-hidden="true"
      />
    </div>
  );
}
