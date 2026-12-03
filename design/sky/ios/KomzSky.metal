// Komz Sky — SwiftUI Metal Shader (iOS 17+, Apache-2.0)
// Clean-room port of design/sky/komz-sky.frag.glsl with identical parameters.

#include <metal_stdlib>
#include <SwiftUI/SwiftUI_Metal.h>
using namespace metal;

static inline uint komzHashUint(uint x) {
    x ^= x >> 16u;
    x *= 0x7feb352du;
    x ^= x >> 15u;
    x *= 0x846ca68bu;
    x ^= x >> 16u;
    return x;
}

static inline float komzHash21(float2 p) {
    int2 ip = int2(floor(p));
    uint h = komzHashUint(uint(ip.x) * 374761393u + uint(ip.y) * 668265263u);
    return float(h & 0x00ffffffu) / float(0x01000000u);
}

static inline float komzValueNoise(float2 p) {
    float2 i = floor(p);
    float2 f = fract(p);
    float2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = komzHash21(i + float2(0.0, 0.0));
    float b = komzHash21(i + float2(1.0, 0.0));
    float c = komzHash21(i + float2(0.0, 1.0));
    float d = komzHash21(i + float2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

static inline float komzFbm(float2 p) {
    const float2x2 rot = float2x2(0.80, -0.60, 0.60, 0.80);
    float sum = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
        sum += amp * komzValueNoise(p);
        p = rot * p * 2.03 + float2(13.7, 9.2);
        amp *= 0.49;
    }
    return sum;
}

static inline float komzFilmGrain(float2 grainCell, uint seed) {
    uint2 px = uint2(floor(grainCell));
    uint h1 = komzHashUint(px.x * 1664525u ^ px.y * 1013904223u ^ (seed * 2246822519u));
    uint h2 = komzHashUint((px.x + 193u) * 2654435761u ^ (px.y + 97u) * 3266489917u ^ (seed * 668265263u));
    float n1 = float(h1 & 0x00ffffffu) / float(0x01000000u);
    float n2 = float(h2 & 0x00ffffffu) / float(0x01000000u);
    return (n1 + n2) - 1.0;
}

[[stitchable]] half4 komzSky(
    float2 position,
    half4 currentColor,
    float2 size,
    float time,
    float isDark,
    float intensity,
    float grainAmp,
    float vignette
) {
    float2 safeSize = max(size, float2(1.0));
    // Flip Y so top-right matches WebGL2 UV (1,1) warm coastal sunlight corner
    float2 uv = float2(position.x / safeSize.x, 1.0 - (position.y / safeSize.y));
    float aspect = safeSize.x / safeSize.y;
    float2 p = (uv - 0.5) * float2(aspect, 1.0);

    float t = time * 0.16;
    float2 driftA = float2(t * 0.48, -t * 0.34);
    float2 driftB = float2(-t * 0.31, t * 0.42);

    float2 q = float2(
        komzFbm(p * 1.45 + driftA + float2(1.7, 3.1)),
        komzFbm(p * 1.45 + driftB + float2(6.4, 2.3))
    );

    float warpAmp = 0.72 + intensity * 0.24;
    float2 r = float2(
        komzFbm(p * 1.85 + warpAmp * q + driftB * 0.65 + float2(4.2, 8.9)),
        komzFbm(p * 1.85 + warpAmp * q - driftA * 0.55 + float2(9.1, 1.4))
    );

    float cloud = komzFbm(p * 1.35 + 0.68 * r);
    float diag = dot(uv - 0.5, float2(0.76, 0.65)) + 0.5;
    float field = clamp(mix(diag, cloud, 0.54) + (q.x - 0.5) * 0.22, 0.0, 1.0);
    float sunlitRidge = smoothstep(0.56, 0.94, field + (r.y - 0.48) * 0.24);

    float3 lightDeep = float3(0.043, 0.345, 0.335);
    float3 lightMid  = float3(0.180, 0.695, 0.645);
    float3 lightFoam = float3(0.665, 0.905, 0.855);
    float3 lightSand = float3(0.955, 0.855, 0.725);
    float3 colLight = mix(lightDeep, lightMid, smoothstep(0.04, 0.48, field));
    colLight = mix(colLight, lightFoam, smoothstep(0.40, 0.76, field));
    colLight = mix(colLight, lightSand, sunlitRidge * 0.88);

    float darkField = clamp(pow(field, 1.32) + (r.x - 0.5) * 0.14 - 0.04, 0.0, 1.0);
    float3 darkInk   = float3(0.052, 0.064, 0.072);
    float3 darkAbyss = float3(0.020, 0.165, 0.172);
    float3 darkTeal  = float3(0.036, 0.395, 0.378);
    float3 darkAqua  = float3(0.135, 0.770, 0.705);
    float3 darkSand  = float3(0.955, 0.870, 0.745);
    float3 colDark = mix(darkInk, darkAbyss, smoothstep(0.04, 0.28, darkField));
    colDark = mix(colDark, darkTeal, smoothstep(0.22, 0.56, darkField));
    colDark = mix(colDark, darkAqua, smoothstep(0.50, 0.84, darkField));
    float darkCrest = smoothstep(0.72, 0.98, darkField) * smoothstep(0.55, 0.96, sunlitRidge);
    colDark = mix(colDark, darkSand, darkCrest * 0.28);

    float3 rgb = mix(colLight, colDark, clamp(isDark, 0.0, 1.0));

    // Half-point grain cell (2pt) reproduces the WebGL2 half-res organic risograph texture
    float2 grainCell = position * 0.5;
    float amp = grainAmp > 0.0 ? grainAmp : 0.052;
    float gLuma = komzFilmGrain(grainCell, 1u);
    float gWarm = komzFilmGrain(grainCell + float2(37.0, 19.0), 7u);
    rgb = clamp(rgb + float3(gLuma) * amp + float3(gWarm, 0.0, -gWarm) * (amp * 0.16), 0.0, 1.0);

    float alpha = 1.0;
    if (vignette > 0.0) {
        float dist = length((uv - 0.5) * 2.0);
        alpha = mix(1.0, 1.0 - smoothstep(0.42, 0.98, dist), clamp(vignette, 0.0, 1.0));
    }

    return half4(half3(rgb * alpha), half(alpha)) * currentColor.a;
}
