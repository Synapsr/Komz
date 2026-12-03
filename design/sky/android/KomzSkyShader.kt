// Komz Sky — Android AGSL RuntimeShader reference port (API 33+, Apache-2.0)
// Clean-room port of design/sky/komz-sky.frag.glsl with identical parameters.
// Below API 33, render one of the pre-rendered grainy PNGs from design/sky/frames/.

package io.synapsr.komz.design.sky

import android.graphics.RuntimeShader
import android.os.Build
import android.provider.Settings
import androidx.annotation.RequiresApi
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.platform.LocalContext

const val KOMZ_SKY_AGSL: String = """
uniform float2 uResolution;
uniform float  uTime;
uniform float  uDark;
uniform float  uIntensity;
uniform float  uGrain;
uniform float  uVignette;

float hash21(float2 p) {
    float2 q = fract(p * float2(0.1031, 0.1030));
    q += dot(q, q.yx + 33.33);
    return fract((q.x + q.y) * q.x);
}

float valueNoise(float2 p) {
    float2 i = floor(p);
    float2 f = fract(p);
    float2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = hash21(i + float2(0.0, 0.0));
    float b = hash21(i + float2(1.0, 0.0));
    float c = hash21(i + float2(0.0, 1.0));
    float d = hash21(i + float2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(float2 p) {
    float2x2 rot = float2x2(0.80, -0.60, 0.60, 0.80);
    float sum = 0.0;
    float amp = 0.52;
    for (int i = 0; i < 4; i++) {
        sum += amp * valueNoise(p);
        p = rot * p * 2.03 + float2(13.7, 9.2);
        amp *= 0.49;
    }
    return sum;
}

float filmGrain(float2 cell) {
    float n1 = hash21(cell + float2(1.3, 7.1));
    float n2 = hash21(cell + float2(193.7, 97.3));
    return (n1 + n2) - 1.0;
}

half4 main(float2 fragCoord) {
    float2 safeRes = max(uResolution, float2(1.0));
    float2 uv = float2(fragCoord.x / safeRes.x, 1.0 - (fragCoord.y / safeRes.y));
    float aspect = safeRes.x / safeRes.y;
    float2 p = (uv - 0.5) * float2(aspect, 1.0);

    float t = uTime * 0.16;
    float2 driftA = float2(t * 0.48, -t * 0.34);
    float2 driftB = float2(-t * 0.31, t * 0.42);

    float2 q = float2(
        fbm(p * 1.45 + driftA + float2(1.7, 3.1)),
        fbm(p * 1.45 + driftB + float2(6.4, 2.3))
    );
    float warpAmp = 0.72 + uIntensity * 0.24;
    float2 r = float2(
        fbm(p * 1.85 + warpAmp * q + driftB * 0.65 + float2(4.2, 8.9)),
        fbm(p * 1.85 + warpAmp * q - driftA * 0.55 + float2(9.1, 1.4))
    );

    float cloud = fbm(p * 1.35 + 0.68 * r);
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

    float3 rgb = mix(colLight, colDark, clamp(uDark, 0.0, 1.0));

    // Coarse grain cell (scaled by 0.25 of physical px at ~2x density -> ~2dp grain)
    float2 grainCell = floor(fragCoord * 0.25);
    float amp = uGrain > 0.0 ? uGrain : 0.052;
    float gLuma = filmGrain(grainCell);
    float gWarm = filmGrain(grainCell + float2(37.0, 19.0));
    rgb = clamp(rgb + float3(gLuma) * amp + float3(gWarm, 0.0, -gWarm) * (amp * 0.16), 0.0, 1.0);

    float alpha = 1.0;
    if (uVignette > 0.0) {
        float dist = length((uv - 0.5) * 2.0);
        alpha = mix(1.0, 1.0 - smoothstep(0.42, 0.98, dist), clamp(uVignette, 0.0, 1.0));
    }
    return half4(half3(rgb * alpha), half(alpha));
}
"""

@Composable
fun KomzSkySurface(
    modifier: Modifier = Modifier,
    darkTheme: Boolean = isSystemInDarkTheme(),
    intensity: Float = 0f,
    grain: Float = 0.052f,
    vignette: Float = 0f,
) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        KomzSkyAgslCanvas(modifier, darkTheme, intensity, grain, vignette)
    } else {
        // Pre-API 33 fallback: use a bundled static PNG from design/sky/frames/
        // in production apps; linear sea-glass brush kept as a zero-asset safe default.
        val colors = if (darkTheme) {
            listOf(Color(0xFF083635), Color(0xFF18887E), Color(0xFF141416))
        } else {
            listOf(Color(0xFF0B5855), Color(0xFF2EB1A4), Color(0xFFF4DAB9))
        }
        Box(modifier = modifier.background(Brush.linearGradient(colors)))
    }
}

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
@Composable
private fun KomzSkyAgslCanvas(
    modifier: Modifier,
    darkTheme: Boolean,
    intensity: Float,
    grain: Float,
    vignette: Float,
) {
    val context = LocalContext.current
    val animationsEnabled = remember(context) {
        Settings.Global.getFloat(
            context.contentResolver,
            Settings.Global.ANIMATOR_DURATION_SCALE,
            1f,
        ) != 0f
    }

    var timeSeconds by remember { mutableFloatStateOf(1.8f) }
    LaunchedEffect(animationsEnabled) {
        if (!animationsEnabled) return@LaunchedEffect
        var startNanos = 0L
        var lastDrawNanos = 0L
        val frameIntervalNanos = 33_333_333L // 30 fps cap
        while (true) {
            withFrameNanos { frameNanos ->
                if (startNanos == 0L) startNanos = frameNanos
                if (frameNanos - lastDrawNanos >= frameIntervalNanos) {
                    lastDrawNanos = frameNanos
                    timeSeconds = 1.8f + (frameNanos - startNanos) / 1_000_000_000f
                }
            }
        }
    }

    val shader = remember { RuntimeShader(KOMZ_SKY_AGSL) }

    Canvas(modifier = modifier) {
        shader.setFloatUniform("uResolution", size.width, size.height)
        shader.setFloatUniform("uTime", timeSeconds)
        shader.setFloatUniform("uDark", if (darkTheme) 1f else 0f)
        shader.setFloatUniform("uIntensity", intensity.coerceIn(0f, 1f))
        shader.setFloatUniform("uGrain", grain)
        shader.setFloatUniform("uVignette", vignette)
        drawRect(brush = ShaderBrush(shader))
    }
}
