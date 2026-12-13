// Komz Sky — Zero-dependency WebGL2 animated atmospheric surface (Apache-2.0)
// Canonical implementation aligned with design/sky/komz-sky.ts.
//
// Features:
// - Half-resolution backing canvas (0.5x CSS px) for organic risograph/film grain
// - 30 fps frame cap
// - Auto-pauses when document is hidden or canvas is offscreen
// - Respects `prefers-reduced-motion: reduce` (renders one crisp static frame)
// - Graceful fallback to pre-rendered WebP sky images if WebGL2 is unavailable

export interface KomzSkyOptions {
  theme?: 'light' | 'dark' | 'auto';
  grain?: number;
  vignette?: number;
  intensity?: number;
  initialTime?: number;
  loopSeconds?: number;
  maxFps?: number;
}

export interface KomzSkyController {
  setTheme(theme: 'light' | 'dark' | 'auto'): void;
  setIntensity(intensity: number): void;
  setPaused(paused: boolean): void;
  renderFrame(timeSeconds: number): void;
  destroy(): void;
}

const VERT_SRC = `#version 300 es
const vec2 POSITIONS[3] = vec2[3](
  vec2(-1.0, -1.0),
  vec2( 3.0, -1.0),
  vec2(-1.0,  3.0)
);
out vec2 vUv;
void main() {
  vec2 p = POSITIONS[gl_VertexID];
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const FRAG_SRC = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform vec2  uResolution;
uniform float uTime;
uniform float uLoopSeconds;
uniform float uDark;
uniform float uIntensity;
uniform float uGrain;
uniform float uVignette;
const float TAU = 6.28318530718;
const mat2 OCTAVE_ROT = mat2(0.80, -0.60, 0.60, 0.80);
uint hashUint(uint x) {
  x ^= x >> 16u; x *= 0x7feb352du;
  x ^= x >> 15u; x *= 0x846ca68bu;
  x ^= x >> 16u; return x;
}
float hash21(vec2 p) {
  ivec2 ip = ivec2(floor(p));
  uint h = hashUint(uint(ip.x) * 374761393u + uint(ip.y) * 668265263u);
  return float(h & 0x00ffffffu) / float(0x01000000u);
}
float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = hash21(i + vec2(0.0, 0.0));
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float fbm(vec2 p) {
  float sum = 0.0; float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    sum += amp * valueNoise(p);
    p = OCTAVE_ROT * p * 2.03 + vec2(13.7, 9.2);
    amp *= 0.49;
  }
  return sum;
}
float filmGrain(vec2 fragPx, float frameSeed) {
  uvec2 px = uvec2(fragPx); uint s = uint(frameSeed);
  uint h1 = hashUint(px.x * 1664525u ^ px.y * 1013904223u ^ (s * 2246822519u));
  uint h2 = hashUint((px.x + 193u) * 2654435761u ^ (px.y + 97u) * 3266489917u ^ (s * 668265263u));
  float n1 = float(h1 & 0x00ffffffu) / float(0x01000000u);
  float n2 = float(h2 & 0x00ffffffu) / float(0x01000000u);
  return (n1 + n2) - 1.0;
}
void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  vec2 driftA; vec2 driftB;
  if (uLoopSeconds > 0.0) {
    float ph = TAU * fract(uTime / uLoopSeconds);
    driftA = vec2(cos(ph) * 0.46, sin(ph) * 0.38);
    driftB = vec2(sin(ph + 1.1) * 0.52, -cos(ph + 0.6) * 0.44);
  } else {
    float t = uTime * 0.16;
    driftA = vec2(t * 0.48, -t * 0.34);
    driftB = vec2(-t * 0.31, t * 0.42);
  }
  vec2 q = vec2(
    fbm(p * 1.45 + driftA + vec2(1.7, 3.1)),
    fbm(p * 1.45 + driftB + vec2(6.4, 2.3))
  );
  float warpAmp = 0.72 + uIntensity * 0.24;
  vec2 r = vec2(
    fbm(p * 1.85 + warpAmp * q + driftB * 0.65 + vec2(4.2, 8.9)),
    fbm(p * 1.85 + warpAmp * q - driftA * 0.55 + vec2(9.1, 1.4))
  );
  float cloud = fbm(p * 1.35 + 0.68 * r);
  float diag = dot(uv - 0.5, vec2(0.76, 0.65)) + 0.5;
  float field = clamp(mix(diag, cloud, 0.54) + (q.x - 0.5) * 0.22, 0.0, 1.0);
  float sunlitRidge = smoothstep(0.56, 0.94, field + (r.y - 0.48) * 0.24);
  vec3 lightDeep = vec3(0.043, 0.345, 0.335);
  vec3 lightMid  = vec3(0.180, 0.695, 0.645);
  vec3 lightFoam = vec3(0.665, 0.905, 0.855);
  vec3 lightSand = vec3(0.955, 0.855, 0.725);
  vec3 colLight = mix(lightDeep, lightMid, smoothstep(0.04, 0.48, field));
  colLight = mix(colLight, lightFoam, smoothstep(0.40, 0.76, field));
  colLight = mix(colLight, lightSand, sunlitRidge * 0.88);
  float darkField = clamp(pow(field, 1.32) + (r.x - 0.5) * 0.14 - 0.04, 0.0, 1.0);
  vec3 darkInk   = vec3(0.052, 0.064, 0.072);
  vec3 darkAbyss = vec3(0.020, 0.165, 0.172);
  vec3 darkTeal  = vec3(0.036, 0.395, 0.378);
  vec3 darkAqua  = vec3(0.135, 0.770, 0.705);
  vec3 darkSand  = vec3(0.955, 0.870, 0.745);
  vec3 colDark = mix(darkInk, darkAbyss, smoothstep(0.04, 0.28, darkField));
  colDark = mix(colDark, darkTeal, smoothstep(0.22, 0.56, darkField));
  colDark = mix(colDark, darkAqua, smoothstep(0.50, 0.84, darkField));
  float darkCrest = smoothstep(0.72, 0.98, darkField) * smoothstep(0.55, 0.96, sunlitRidge);
  colDark = mix(colDark, darkSand, darkCrest * 0.28);
  vec3 rgb = mix(colLight, colDark, clamp(uDark, 0.0, 1.0));
  float grainAmp = uGrain > 0.0 ? uGrain : 0.052;
  float gLuma = filmGrain(gl_FragCoord.xy, 1.0);
  float gWarm = filmGrain(gl_FragCoord.xy + vec2(37.0, 19.0), 7.0);
  vec3 grainDelta = vec3(gLuma) * grainAmp + vec3(gWarm, 0.0, -gWarm) * (grainAmp * 0.16);
  rgb = clamp(rgb + grainDelta, 0.0, 1.0);
  float alpha = 1.0;
  if (uVignette > 0.0) {
    float dist = length((uv - 0.5) * 2.0);
    float ring = 1.0 - smoothstep(0.42, 0.98, dist);
    alpha = mix(1.0, ring, clamp(uVignette, 0.0, 1.0));
  }
  fragColor = vec4(rgb * alpha, alpha);
}`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string
): WebGLShader | null {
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

export function mountKomzSky(
  canvas: HTMLCanvasElement,
  options: KomzSkyOptions = {}
): KomzSkyController {
  const maxFps = options.maxFps ?? 30;
  const frameIntervalMs = 1000 / Math.max(1, maxFps);
  const grain = options.grain ?? 0.052;
  const vignette = options.vignette ?? 0.0;
  const loopSeconds = options.loopSeconds ?? 0.0;

  let themeMode: 'light' | 'dark' | 'auto' = options.theme ?? 'auto';
  let intensity = options.intensity ?? 0.0;
  let userPaused = false;
  let isVisible = true;
  let isDocHidden = typeof document !== 'undefined' ? document.hidden : false;
  let elapsedSeconds = options.initialTime ?? 0;
  let lastTickMs = 0;
  let rafId = 0;
  let destroyed = false;

  const reducedMotionQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
  const darkSchemeQuery =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;

  const isReducedMotion = () => Boolean(reducedMotionQuery?.matches);
  const isDark = () =>
    themeMode === 'auto' ? Boolean(darkSchemeQuery?.matches) : themeMode === 'dark';

  const noopController: KomzSkyController = {
    setTheme: () => {},
    setIntensity: () => {},
    setPaused: () => {},
    renderFrame: () => {},
    destroy: () => {},
  };

  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: true,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    });
  } catch {
    gl = null;
  }

  if (!gl) {
    // Keep canvas transparent so the pre-rendered WebP sky behind it shows cleanly
    canvas.dataset.skyState = 'fallback';
    return noopController;
  }

  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
  const program = vs && fs ? gl.createProgram() : null;
  if (!vs || !fs || !program) {
    canvas.dataset.skyState = 'fallback';
    return noopController;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    canvas.dataset.skyState = 'fallback';
    return noopController;
  }

  const vao = gl.createVertexArray();
  const locRes = gl.getUniformLocation(program, 'uResolution');
  const locTime = gl.getUniformLocation(program, 'uTime');
  const locLoop = gl.getUniformLocation(program, 'uLoopSeconds');
  const locDark = gl.getUniformLocation(program, 'uDark');
  const locIntensity = gl.getUniformLocation(program, 'uIntensity');
  const locGrain = gl.getUniformLocation(program, 'uGrain');
  const locVignette = gl.getUniformLocation(program, 'uVignette');

  function syncHalfResSize(): void {
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(2, Math.round(rect.width || canvas.clientWidth || 320));
    const cssH = Math.max(2, Math.round(rect.height || canvas.clientHeight || 200));
    const targetW = Math.max(1, Math.round(cssW * 0.5));
    const targetH = Math.max(1, Math.round(cssH * 0.5));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
  }

  function draw(timeSeconds: number): void {
    if (destroyed || !gl || gl.isContextLost()) return;
    syncHalfResSize();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.bindVertexArray(vao);
    gl.uniform2f(locRes, canvas.width, canvas.height);
    gl.uniform1f(locTime, timeSeconds);
    gl.uniform1f(locLoop, loopSeconds);
    gl.uniform1f(locDark, isDark() ? 1.0 : 0.0);
    gl.uniform1f(locIntensity, intensity);
    gl.uniform1f(locGrain, grain);
    gl.uniform1f(locVignette, vignette);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function shouldAnimate(): boolean {
    return !destroyed && !userPaused && isVisible && !isDocHidden && !isReducedMotion();
  }

  function stopLoop(): void {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  function tick(nowMs: number): void {
    rafId = 0;
    if (!shouldAnimate()) return;
    if (lastTickMs === 0) lastTickMs = nowMs;
    const deltaMs = nowMs - lastTickMs;
    if (deltaMs >= frameIntervalMs) {
      elapsedSeconds += Math.min(deltaMs, 100) / 1000;
      lastTickMs = nowMs - (deltaMs % frameIntervalMs);
      draw(elapsedSeconds);
    }
    rafId = requestAnimationFrame(tick);
  }

  function updateLoopState(): void {
    if (shouldAnimate()) {
      if (!rafId) {
        lastTickMs = 0;
        rafId = requestAnimationFrame(tick);
      }
    } else {
      stopLoop();
      draw(elapsedSeconds);
    }
  }

  const onVisibility = () => {
    isDocHidden = document.hidden;
    updateLoopState();
  };
  const onMediaChange = () => {
    draw(elapsedSeconds);
    updateLoopState();
  };
  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopLoop();
    canvas.dataset.skyState = 'fallback';
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
  }
  reducedMotionQuery?.addEventListener?.('change', onMediaChange);
  darkSchemeQuery?.addEventListener?.('change', onMediaChange);
  canvas.addEventListener('webglcontextlost', onContextLost);

  const resizeObserver =
    typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => draw(elapsedSeconds))
      : null;
  resizeObserver?.observe(canvas);

  const intersectionObserver =
    typeof IntersectionObserver !== 'undefined'
      ? new IntersectionObserver(
          (entries) => {
            isVisible = entries.some((entry) => entry.isIntersecting);
            updateLoopState();
          },
          { threshold: 0.01 }
        )
      : null;
  intersectionObserver?.observe(canvas);

  canvas.dataset.skyState = 'webgl2';
  draw(elapsedSeconds);
  updateLoopState();

  return {
    setTheme(next) {
      themeMode = next;
      draw(elapsedSeconds);
    },
    setIntensity(next) {
      intensity = Math.max(0, Math.min(1, next));
      if (!rafId) draw(elapsedSeconds);
    },
    setPaused(paused) {
      userPaused = paused;
      updateLoopState();
    },
    renderFrame(timeSeconds) {
      elapsedSeconds = timeSeconds;
      draw(elapsedSeconds);
    },
    destroy() {
      destroyed = true;
      stopLoop();
      resizeObserver?.disconnect();
      intersectionObserver?.disconnect();
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
      reducedMotionQuery?.removeEventListener?.('change', onMediaChange);
      darkSchemeQuery?.removeEventListener?.('change', onMediaChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      gl?.deleteVertexArray(vao);
      gl?.deleteProgram(program);
      gl?.deleteShader(vs);
      gl?.deleteShader(fs);
    },
  };
}

export function resolveActiveTheme(): 'light' | 'dark' | 'auto' {
  const attr = document.documentElement.dataset.theme;
  if (attr === 'light' || attr === 'dark') return attr;
  return 'auto';
}

export function initKomzSkies(): void {
  const canvases = document.querySelectorAll<HTMLCanvasElement>('canvas[data-komz-sky]');
  if (!canvases.length) return;

  const controllers: KomzSkyController[] = [];
  const currentTheme = resolveActiveTheme();

  canvases.forEach((canvas) => {
    const initialTime = Number(canvas.dataset.initialTime ?? '0') || 0;
    const grain = Number(canvas.dataset.grain ?? '0.052') || 0.052;
    const controller = mountKomzSky(canvas, {
      theme: currentTheme,
      grain,
      initialTime,
      maxFps: 30,
    });
    controllers.push(controller);
  });

  const syncTheme = () => {
    const theme = resolveActiveTheme();
    for (const controller of controllers) {
      controller.setTheme(theme);
    }
  };

  window.addEventListener('komz:theme-change', syncTheme);

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.attributeName === 'data-theme') {
        syncTheme();
        break;
      }
    }
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
