// Komz Sky — WebGL2 GLSL organic coastal gradient shader (Apache-2.0)
// Adapted from design/sky/komz-sky.frag.glsl with Breton sea-glass, deep Iroise
// ocean blue-teal, luminous sea-foam mist, warm coastal dawn/sand, and TPDF grain.

export type SkyPalette = 'ocean' | 'cobalt' | 'sunset' | 'twilight';

const SKY_PALETTE_INDEX: Record<SkyPalette, number> = {
  ocean: 0.0,
  cobalt: 1.0,
  sunset: 2.0,
  twilight: 3.0,
};

export const SKY_VERT_SRC = `#version 300 es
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

export const SKY_FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2  uResolution;
uniform float uTime;
uniform float uDark;
uniform float uGrain;
uniform float uMode; // 0.0 = atmospheric surface, 1.0 = luminous SkyWord text fill
uniform float uPalette; // 0.0 = ocean, 1.0 = cobalt, 2.0 = sunset, 3.0 = twilight

const mat2 OCTAVE_ROT = mat2(0.80, -0.60, 0.60, 0.80);

uint hashUint(uint x) {
  x ^= x >> 16u;
  x *= 0x7feb352du;
  x ^= x >> 15u;
  x *= 0x846ca68bu;
  x ^= x >> 16u;
  return x;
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
  float sum = 0.0;
  float amp = 0.52;
  for (int i = 0; i < 4; i++) {
    sum += amp * valueNoise(p);
    p = OCTAVE_ROT * p * 2.03 + vec2(13.7, 9.2);
    amp *= 0.49;
  }
  return sum;
}

float filmGrain(vec2 fragPx, float frameSeed) {
  uvec2 px = uvec2(fragPx);
  uint s = uint(frameSeed);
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

  if (uMode > 0.5) {
    // Luminous coastal SkyWord gradient with a subtle flowing light sheen
    float t = uTime * 0.28;
    vec2 wp = vec2(p.x * 0.85, p.y * 1.1);
    float n1 = fbm(wp + vec2(t * 0.45, -t * 0.22));
    float n2 = fbm(wp * 1.4 + vec2(-t * 0.30, t * 0.28) + n1 * 0.65);
    float blend = clamp(uv.x * 0.68 + (n2 - 0.5) * 0.55 + 0.14, 0.0, 1.0);

    vec3 foam  = vec3(0.706, 0.969, 0.922); // #B4F7EB sea-foam light
    vec3 aqua  = vec3(0.369, 0.918, 0.831); // #5EEAD4 Komz luminous aqua
    vec3 sky   = vec3(0.686, 0.867, 0.969); // #AFDDF7 Breton sky mist
    vec3 sand  = vec3(0.988, 0.886, 0.722); // #FCE2B8 warm Finistere dawn
    vec3 amber = vec3(0.961, 0.745, 0.435); // #F5BE6F coastal sunrise amber

    vec3 wordCol = mix(foam, aqua, smoothstep(0.0, 0.34, blend));
    wordCol = mix(wordCol, sky, smoothstep(0.28, 0.58, blend) * 0.65);
    wordCol = mix(wordCol, sand, smoothstep(0.48, 0.80, blend));
    wordCol = mix(wordCol, amber, smoothstep(0.76, 1.0, blend) * 0.72);

    // Gentle travelling luminous sweep
    float sweepPos = fract(uTime * 0.14) * 1.8 - 0.4;
    float sheen = exp(-pow((uv.x - sweepPos) * 3.8, 2.0)) * 0.22;
    wordCol = clamp(wordCol + vec3(sheen * 0.95, sheen, sheen * 0.92), 0.0, 1.0);

    fragColor = vec4(wordCol, 1.0);
    return;
  }

  // Organic slow drift + subtle coastal wave undulation
  float t = uTime * 0.14;
  vec2 driftA = vec2(t * 0.42, -t * 0.28);
  vec2 driftB = vec2(-t * 0.26, t * 0.36);

  float wave = sin(p.x * 1.9 + t * 1.1) * 0.045 + cos(p.y * 2.1 - t * 0.85) * 0.035;
  vec2 pw = p + vec2(wave, -wave * 0.7);

  vec2 q = vec2(
    fbm(pw * 1.35 + driftA + vec2(1.7, 3.1)),
    fbm(pw * 1.35 + driftB + vec2(6.4, 2.3))
  );

  vec2 r = vec2(
    fbm(pw * 1.75 + 0.72 * q + driftB * 0.62 + vec2(4.2, 8.9)),
    fbm(pw * 1.75 + 0.72 * q - driftA * 0.54 + vec2(9.1, 1.4))
  );

  float cloud = fbm(pw * 1.25 + 0.64 * r);

  // Diagonal Breton horizon: deeper Atlantic ocean top-left -> sea-glass center -> sunlit dawn lower-right
  float diag = dot(vec2(uv.x - 0.42, (1.0 - uv.y) - 0.48), vec2(0.78, 0.62)) + 0.48;
  float field = clamp(mix(diag, cloud, 0.50) + (q.x - 0.5) * 0.20, 0.0, 1.0);
  float dawnRidge = smoothstep(0.56, 0.94, field + (r.y - 0.48) * 0.26);

  // Palette selection: 0 = ocean (Hero), 1 = cobalt (STT), 2 = sunset (TTS), 3 = twilight (Troer)
  vec3 lightOcean = vec3(0.055, 0.220, 0.325); // #0E3853 Breton Atlantic depth
  vec3 lightDeep  = vec3(0.067, 0.408, 0.420); // #11686B Komz sea-glass teal
  vec3 lightMid   = vec3(0.149, 0.678, 0.643); // #26ADA4 luminous sea-glass aqua
  vec3 lightFoam  = vec3(0.569, 0.859, 0.875); // #91DBDF coastal sky & sea-foam
  vec3 lightDawn  = vec3(0.953, 0.741, 0.467); // #F3BD77 warm Breton sunrise amber-sand

  vec3 darkInk    = vec3(0.047, 0.063, 0.082); // #0C1015 midnight ink
  vec3 darkAbyss  = vec3(0.035, 0.145, 0.192); // #092531 abyssal Iroise ocean
  vec3 darkTeal   = vec3(0.047, 0.345, 0.349); // #0C5859 deep sea-glass teal
  vec3 darkAqua   = vec3(0.129, 0.667, 0.620); // #21AA9E luminous aqua band
  vec3 darkDawn   = vec3(0.894, 0.690, 0.455); // #E4B074 soft warm horizon glow

  if (uPalette > 0.5 && uPalette < 1.5) {
    // Cobalt / Iroise sapphire & sky glacier (STT — distinctly cooler & bluer than ocean header)
    lightOcean = vec3(0.051, 0.133, 0.345); // #0D2258 deep sapphire
    lightDeep  = vec3(0.106, 0.298, 0.725); // #1B4CB9 royal cobalt
    lightMid   = vec3(0.188, 0.533, 0.929); // #3088ED bright azure
    lightFoam  = vec3(0.545, 0.835, 0.992); // #8BD5FD icy sky mist
    lightDawn  = vec3(0.969, 0.804, 0.690); // #F7CDB0 soft pearl-peach sheen

    darkInk    = vec3(0.039, 0.059, 0.125); // #0A0F20 midnight sapphire
    darkAbyss  = vec3(0.067, 0.149, 0.365); // #11265D deep abyssal blue
    darkTeal   = vec3(0.118, 0.329, 0.722); // #1E54B8 cobalt band
    darkAqua   = vec3(0.247, 0.620, 0.961); // #3F9EF5 luminous sky glow
    darkDawn   = vec3(0.894, 0.745, 0.659); // #E4BEA8 warm pearl highlight
  } else if (uPalette >= 1.5 && uPalette < 2.5) {
    // Sunset Sondine — warm coral, burnt amber, golden dawn & coastal lagoon touch (TTS)
    lightOcean = vec3(0.412, 0.129, 0.086); // #692116 deep terracotta
    lightDeep  = vec3(0.753, 0.286, 0.106); // #C0491B burnt copper
    lightMid   = vec3(0.914, 0.506, 0.220); // #E98138 warm solar amber
    lightFoam  = vec3(0.973, 0.761, 0.494); // #F8C27E sunlit apricot gold
    lightDawn  = vec3(0.278, 0.651, 0.741); // #47A6BD coastal lagoon counterpoint

    darkInk    = vec3(0.133, 0.051, 0.047); // #220D0C ember ink
    darkAbyss  = vec3(0.388, 0.133, 0.082); // #632215 dark terracotta
    darkTeal   = vec3(0.718, 0.302, 0.122); // #B74D1F rich copper glow
    darkAqua   = vec3(0.910, 0.569, 0.286); // #E89149 warm amber light
    darkDawn   = vec3(0.306, 0.659, 0.745); // #4EA8BE twilight lagoon mist
  } else if (uPalette >= 2.5) {
    // Twilight — indigo, royal violet, luminous amethyst & rose-opal aurora (Troer)
    lightOcean = vec3(0.129, 0.078, 0.337); // #211456 deep indigo
    lightDeep  = vec3(0.306, 0.184, 0.686); // #4E2FAF royal violet
    lightMid   = vec3(0.514, 0.322, 0.969); // #8352F7 vibrant amethyst
    lightFoam  = vec3(0.773, 0.561, 0.992); // #C58FFD lilac mist
    lightDawn  = vec3(0.961, 0.678, 0.875); // #F5ADE0 rose-opal aurora

    darkInk    = vec3(0.067, 0.047, 0.141); // #110C24 midnight violet
    darkAbyss  = vec3(0.165, 0.098, 0.388); // #2A1963 deep dusk indigo
    darkTeal   = vec3(0.357, 0.216, 0.722); // #5B37B8 amethyst band
    darkAqua   = vec3(0.616, 0.435, 0.976); // #9D6FF9 luminous lavender
    darkDawn   = vec3(0.922, 0.643, 0.863); // #EBA4DC soft rose shimmer
  }

  vec3 colLight = mix(lightOcean, lightDeep, smoothstep(0.04, 0.36, field));
  colLight = mix(colLight, lightMid, smoothstep(0.28, 0.62, field));
  colLight = mix(colLight, lightFoam, smoothstep(0.52, 0.82, field) * 0.82);
  colLight = mix(colLight, lightDawn, dawnRidge * 0.84);

  // Dark mode velvety tide
  float darkField = clamp(pow(field, 1.24) + (r.x - 0.5) * 0.14 - 0.03, 0.0, 1.0);
  vec3 colDark = mix(darkInk, darkAbyss, smoothstep(0.04, 0.30, darkField));
  colDark = mix(colDark, darkTeal, smoothstep(0.24, 0.60, darkField));
  colDark = mix(colDark, darkAqua, smoothstep(0.54, 0.88, darkField));
  float darkCrest = smoothstep(0.66, 0.98, darkField) * smoothstep(0.50, 0.94, dawnRidge);
  colDark = mix(colDark, darkDawn, darkCrest * 0.42);

  vec3 rgb = mix(colLight, colDark, clamp(uDark, 0.0, 1.0));

  // Subtle photographic triangular film grain (prevents banding, adds tactile print warmth)
  float grainAmp = uGrain > 0.0 ? uGrain : 0.042;
  float gLuma = filmGrain(gl_FragCoord.xy, 1.0);
  float gWarm = filmGrain(gl_FragCoord.xy + vec2(37.0, 19.0), 7.0);
  vec3 grainDelta = vec3(gLuma) * grainAmp + vec3(gWarm, 0.0, -gWarm) * (grainAmp * 0.15);
  rgb = clamp(rgb + grainDelta, 0.0, 1.0);

  fragColor = vec4(rgb, 1.0);
}`;

export interface CompiledSkyProgram {
  gl: WebGL2RenderingContext;
  program: WebGLProgram;
  vao: WebGLVertexArrayObject | null;
  vs: WebGLShader;
  fs: WebGLShader;
  uniforms: {
    resolution: WebGLUniformLocation | null;
    time: WebGLUniformLocation | null;
    dark: WebGLUniformLocation | null;
    grain: WebGLUniformLocation | null;
    mode: WebGLUniformLocation | null;
    palette: WebGLUniformLocation | null;
  };
  destroy: () => void;
}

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

export function createSkyProgram(canvas: HTMLCanvasElement): CompiledSkyProgram | null {
  let gl: WebGL2RenderingContext | null = null;
  try {
    gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: true,
      powerPreference: 'low-power',
    });
  } catch {
    return null;
  }

  if (!gl) return null;

  const vs = compileShader(gl, gl.VERTEX_SHADER, SKY_VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, SKY_FRAG_SRC);
  const program = vs && fs ? gl.createProgram() : null;
  if (!vs || !fs || !program) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }

  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }

  const vao = gl.createVertexArray();
  const uniforms = {
    resolution: gl.getUniformLocation(program, 'uResolution'),
    time: gl.getUniformLocation(program, 'uTime'),
    dark: gl.getUniformLocation(program, 'uDark'),
    grain: gl.getUniformLocation(program, 'uGrain'),
    mode: gl.getUniformLocation(program, 'uMode'),
    palette: gl.getUniformLocation(program, 'uPalette'),
  };

  return {
    gl,
    program,
    vao,
    vs,
    fs,
    uniforms,
    destroy() {
      gl.deleteVertexArray(vao);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    },
  };
}

export function drawSkyFrame(
  compiled: CompiledSkyProgram,
  params: {
    width: number;
    height: number;
    timeSeconds: number;
    dark: boolean;
    grain: number;
    mode: 'surface' | 'word';
    palette?: SkyPalette;
  }
): void {
  const { gl, program, vao, uniforms } = compiled;
  if (gl.isContextLost()) return;
  gl.viewport(0, 0, params.width, params.height);
  gl.useProgram(program);
  gl.bindVertexArray(vao);
  gl.uniform2f(uniforms.resolution, params.width, params.height);
  gl.uniform1f(uniforms.time, params.timeSeconds);
  gl.uniform1f(uniforms.dark, params.dark ? 1.0 : 0.0);
  gl.uniform1f(uniforms.grain, params.grain);
  gl.uniform1f(uniforms.mode, params.mode === 'word' ? 1.0 : 0.0);
  if (uniforms.palette !== null) {
    gl.uniform1f(uniforms.palette, SKY_PALETTE_INDEX[params.palette ?? 'ocean']);
  }
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

export function getReducedMotionPreference(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}
