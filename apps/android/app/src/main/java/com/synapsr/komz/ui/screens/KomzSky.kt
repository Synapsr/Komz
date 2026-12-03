package com.synapsr.komz.ui.screens

import android.graphics.RuntimeShader
import android.os.Build
import android.provider.Settings
import androidx.annotation.RequiresApi
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import com.synapsr.komz.R
import io.synapsr.komz.design.sky.KOMZ_SKY_AGSL

/**
 * Komz Sky animated grainy atmospheric surface (Breton sea-glass, aqua mist, warm sand;
 * deep midnight ink-to-aqua dark variant).
 *
 * - On Android 13+ (API 33+): renders the canonical [KOMZ_SKY_AGSL] RuntimeShader capped at
 *   30 fps, pauses automatically when the host lifecycle is not RESUMED (offscreen/backgrounded),
 *   and locks to a crisp static grainy frame (`uTime = 1.8`) when reduced motion is enabled
 *   (`ANIMATOR_DURATION_SCALE == 0`).
 * - Below API 33: displays the pre-rendered static grainy PNG frame from `design/sky/frames/`
 *   (never a flat gradient).
 */
@Composable
fun KomzSkyHero(
    darkTheme: Boolean,
    modifier: Modifier = Modifier,
    intensity: Float = 0f,
    grain: Float = 0.052f,
    staticFrameOverride: Boolean = false
) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        KomzSkyAgslSurface(
            modifier = modifier,
            darkTheme = darkTheme,
            intensity = intensity,
            grain = grain,
            vignette = 0f,
            staticFrameOverride = staticFrameOverride
        )
    } else {
        Image(
            painter = painterResource(
                if (darkTheme) R.drawable.komz_sky_hero_phone_dark else R.drawable.komz_sky_hero_phone_light
            ),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = modifier
        )
    }
}

/**
 * Circular feathered Komz Sky halo (`uVignette = 1.0`) behind the active recording Stop button,
 * reacting to live microphone RMS via [intensity].
 */
@Composable
fun KomzSkyHalo(
    darkTheme: Boolean,
    intensity: Float,
    modifier: Modifier = Modifier,
    grain: Float = 0.052f,
    staticFrameOverride: Boolean = false
) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        KomzSkyAgslSurface(
            modifier = modifier,
            darkTheme = darkTheme,
            intensity = intensity,
            grain = grain,
            vignette = 1f,
            staticFrameOverride = staticFrameOverride
        )
    } else {
        Image(
            painter = painterResource(
                if (darkTheme) R.drawable.komz_sky_halo_dark else R.drawable.komz_sky_halo_light
            ),
            contentDescription = null,
            contentScale = ContentScale.Crop,
            modifier = modifier
        )
    }
}

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
@Composable
private fun KomzSkyAgslSurface(
    modifier: Modifier,
    darkTheme: Boolean,
    intensity: Float,
    grain: Float,
    vignette: Float,
    staticFrameOverride: Boolean
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val animationsEnabled = remember(context, staticFrameOverride) {
        if (staticFrameOverride) {
            false
        } else {
            runCatching {
                Settings.Global.getFloat(
                    context.contentResolver,
                    Settings.Global.ANIMATOR_DURATION_SCALE,
                    1f
                ) != 0f
            }.getOrDefault(true)
        }
    }

    var timeSeconds by remember { mutableFloatStateOf(1.8f) }

    LaunchedEffect(lifecycleOwner, animationsEnabled) {
        if (!animationsEnabled) {
            timeSeconds = 1.8f
            return@LaunchedEffect
        }
        lifecycleOwner.lifecycle.repeatOnLifecycle(Lifecycle.State.RESUMED) {
            var lastDrawNanos = 0L
            var elapsedBase = timeSeconds
            var resumeStartNanos = 0L
            val frameIntervalNanos = 33_333_333L // 30 fps cap
            while (true) {
                withFrameNanos { frameNanos ->
                    if (resumeStartNanos == 0L) {
                        resumeStartNanos = frameNanos
                        elapsedBase = timeSeconds
                    }
                    if (frameNanos - lastDrawNanos >= frameIntervalNanos) {
                        lastDrawNanos = frameNanos
                        timeSeconds = elapsedBase + (frameNanos - resumeStartNanos) / 1_000_000_000f
                    }
                }
            }
        }
    }

    val shader = remember { RuntimeShader(KOMZ_SKY_AGSL) }

    Canvas(modifier = modifier) {
        if (size.width <= 0f || size.height <= 0f) return@Canvas
        shader.setFloatUniform("uResolution", size.width, size.height)
        shader.setFloatUniform("uTime", timeSeconds)
        shader.setFloatUniform("uDark", if (darkTheme) 1f else 0f)
        shader.setFloatUniform("uIntensity", intensity.coerceIn(0f, 1f))
        shader.setFloatUniform("uGrain", grain)
        shader.setFloatUniform("uVignette", vignette)
        drawRect(brush = ShaderBrush(shader))
    }
}
