#version 300 es
// Komz Sky — Breton Sea-Glass & Coastal Light fragment shader (Apache-2.0)
// Clean-room implementation for Komz (Synapsr).
//
// Technique:
//   - Two-stage domain-warped rotated quintic value FBM (non-grid organic flow)
//   - Two-segment luminous coastal palette (deep sea-glass -> aqua mist -> warm sand)
//     avoiding muddy RGB midtones
//   - Dark-mode variant opens soft charcoal (#141416) atmospheric voids
//   - Per-pixel integer-hash triangular (TPDF) risograph/film grain drawn on a
//     half-resolution canvas for tangible, banding-free texture
//   - Premultiplied alpha output for clean feathered compositing

precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform vec2  uResolution;   // Backbuffer size in pixels (drawn at 0.5x CSS size)
uniform float uTime;         // Elapsed seconds (free drift or loop position)
uniform float uLoopSeconds;  // 0.0 = free continuous drift; > 0.0 = seamless loop period
uniform float uDark;         // 0.0 = light mode, 1.0 = dark mode
uniform float uIntensity;    // 0.0..1.0 subtle reactivity (e.g. live voice RMS)
uniform float uGrain;        // Grain amplitude (default ~0.052)
uniform float uVignette;     // 0.0 = full bleed rectangle, 1.0 = radial soft disc (recording halo)

const float TAU = 6.28318530718;
const mat2 OCTAVE_ROT = mat2(0.80, -0.60, 0.60, 0.80);

// Integer PCG-style hash — avoids trigonometric precision bands on mobile GPUs.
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
  // C2-continuous quintic interpolation for smooth, artifact-free gradients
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

// Triangular-distribution (TPDF) per-pixel film grain in [-1, 1]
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

  // Slow organic drift (or exact periodic orbit when uLoopSeconds > 0 for seamless video loops)
  vec2 driftA;
  vec2 driftB;
  if (uLoopSeconds > 0.0) {
    float ph = TAU * fract(uTime / uLoopSeconds);
    driftA = vec2(cos(ph) * 0.46, sin(ph) * 0.38);
    driftB = vec2(sin(ph + 1.1) * 0.52, -cos(ph + 0.6) * 0.44);
  } else {
    float t = uTime * 0.16;
    driftA = vec2(t * 0.48, -t * 0.34);
    driftB = vec2(-t * 0.31, t * 0.42);
  }

  // Stage 1: broad coastal current warp
  vec2 q = vec2(
    fbm(p * 1.45 + driftA + vec2(1.7, 3.1)),
    fbm(p * 1.45 + driftB + vec2(6.4, 2.3))
  );

  // Stage 2: secondary organic fold modulated gently by live voice intensity
  float warpAmp = 0.72 + uIntensity * 0.24;
  vec2 r = vec2(
    fbm(p * 1.85 + warpAmp * q + driftB * 0.65 + vec2(4.2, 8.9)),
    fbm(p * 1.85 + warpAmp * q - driftA * 0.55 + vec2(9.1, 1.4))
  );

  float cloud = fbm(p * 1.35 + 0.68 * r);

  // Diagonal Breton coastal horizon field (deep Atlantic bottom-left -> sunlit sand top-right)
  float diag = dot(uv - 0.5, vec2(0.76, 0.65)) + 0.5;
  float field = clamp(mix(diag, cloud, 0.54) + (q.x - 0.5) * 0.22, 0.0, 1.0);
  float sunlitRidge = smoothstep(0.56, 0.94, field + (r.y - 0.48) * 0.24);

  // Light palette: Atlantic sea-glass teal -> luminous aqua mist -> warm Breton sand
  vec3 lightDeep  = vec3(0.043, 0.345, 0.335); // #0B5855
  vec3 lightMid   = vec3(0.180, 0.695, 0.645); // #2EB1A4
  vec3 lightFoam  = vec3(0.665, 0.905, 0.855); // #AAE7DA
  vec3 lightSand  = vec3(0.955, 0.855, 0.725); // #F4DAB9

  vec3 colLight = mix(lightDeep, lightMid, smoothstep(0.04, 0.48, field));
  colLight = mix(colLight, lightFoam, smoothstep(0.40, 0.76, field));
  colLight = mix(colLight, lightSand, sunlitRidge * 0.88);

  // Dark palette: deep midnight tide -> glowing sea-glass -> moonlit mist + dark voids
  vec3 darkBase   = vec3(0.078, 0.078, 0.086); // #141416 Komz dark canvas
  vec3 darkDeep   = vec3(0.028, 0.195, 0.198); // #073233
  vec3 darkMid    = vec3(0.078, 0.505, 0.470); // #148178
  vec3 darkMist   = vec3(0.320, 0.770, 0.715); // #52C4B6
  vec3 darkSand   = vec3(0.840, 0.715, 0.565); // #D6B690

  vec3 colDark = mix(darkDeep, darkMid, smoothstep(0.08, 0.50, field));
  colDark = mix(colDark, darkMist, smoothstep(0.45, 0.80, field));
  colDark = mix(colDark, darkSand, sunlitRidge * 0.48);

  // Soft atmospheric dark openings ("holes") in dark mode so #141416 breathes through cleanly
  float voidField = fbm(p * 1.25 - driftA * 0.7 + vec2(3.1, 8.4));
  float voidMask = smoothstep(0.42, 0.68, voidField) * 0.90;
  colDark = mix(colDark, darkBase, voidMask);

  vec3 rgb = mix(colLight, colDark, clamp(uDark, 0.0, 1.0));

  // Crisp risograph / film grain (static spatial pattern gently stepping at ~10Hz when animated)
  float grainAmp = uGrain > 0.0 ? uGrain : 0.052;
  float gLuma = filmGrain(gl_FragCoord.xy, 1.0);
  float gWarm = filmGrain(gl_FragCoord.xy + vec2(37.0, 19.0), 7.0);
  // Subtle luminance-weighted grain so highlights and shadows keep crisp paper feel
  vec3 grainDelta = vec3(gLuma) * grainAmp + vec3(gWarm, 0.0, -gWarm) * (grainAmp * 0.16);
  rgb = clamp(rgb + grainDelta, 0.0, 1.0);

  // Optional radial feathered disc mask for live recording halo (premultiplied alpha)
  float alpha = 1.0;
  if (uVignette > 0.0) {
    float dist = length((uv - 0.5) * 2.0);
    float ring = 1.0 - smoothstep(0.42, 0.98, dist);
    alpha = mix(1.0, ring, clamp(uVignette, 0.0, 1.0));
  }

  fragColor = vec4(rgb * alpha, alpha);
}
