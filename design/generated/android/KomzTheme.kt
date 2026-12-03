// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json
// Regenerate with: pnpm --dir design build

package io.synapsr.komz.design

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.ReadOnlyComposable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Immutable
data class KomzExtraColors(
    val recording: Color,
    val recordingHover: Color,
    val recordingSubtle: Color,
    val onRecording: Color,
    val onRecordingSubtle: Color,
    val success: Color,
    val successSubtle: Color,
    val onSuccess: Color,
    val onSuccessSubtle: Color,
    val warning: Color,
    val warningSubtle: Color,
    val onWarning: Color,
    val onWarningSubtle: Color,
    val focusRing: Color,
    val meterInactive: Color,
    val meterActive: Color,
    val meterPeak: Color,
    val border: Color,
    val borderStrong: Color,
    val controlBorder: Color,
    val accentHover: Color,
)

val KomzLightExtraColors = KomzExtraColors(
    recording = Color(0xFFC43425),
    recordingHover = Color(0xFFA6281B),
    recordingSubtle = Color(0xFFFDECE9),
    onRecording = Color(0xFFFFFFFF),
    onRecordingSubtle = Color(0xFF8F1F14),
    success = Color(0xFF176B3E),
    successSubtle = Color(0xFFE6F5EC),
    onSuccess = Color(0xFFFFFFFF),
    onSuccessSubtle = Color(0xFF0E4D2B),
    warning = Color(0xFF8A4F00),
    warningSubtle = Color(0xFFFEF3DC),
    onWarning = Color(0xFFFFFFFF),
    onWarningSubtle = Color(0xFF6B3C00),
    focusRing = Color(0xFF1E4E8C),
    meterInactive = Color(0xFFD3DDE8),
    meterActive = Color(0xFF1E4E8C),
    meterPeak = Color(0xFFC43425),
    border = Color(0xFFD3DDE8),
    borderStrong = Color(0xFF6C819A),
    controlBorder = Color(0xFF6C819A),
    accentHover = Color(0xFF173D70),
)

val KomzDarkExtraColors = KomzExtraColors(
    recording = Color(0xFFF47A6B),
    recordingHover = Color(0xFFF7968A),
    recordingSubtle = Color(0xFF441814),
    onRecording = Color(0xFF1E0705),
    onRecordingSubtle = Color(0xFFFAD4CE),
    success = Color(0xFF5ED492),
    successSubtle = Color(0xFF113823),
    onSuccess = Color(0xFF062414),
    onSuccessSubtle = Color(0xFFCCF2DC),
    warning = Color(0xFFF0B64D),
    warningSubtle = Color(0xFF3E2A09),
    onWarning = Color(0xFF241602),
    onWarningSubtle = Color(0xFFFCE6BA),
    focusRing = Color(0xFF7BB3F5),
    meterInactive = Color(0xFF324155),
    meterActive = Color(0xFF7BB3F5),
    meterPeak = Color(0xFFF47A6B),
    border = Color(0xFF324155),
    borderStrong = Color(0xFF6E85A3),
    controlBorder = Color(0xFF6E85A3),
    accentHover = Color(0xFF9AC6F8),
)

val LocalKomzColors = staticCompositionLocalOf { KomzLightExtraColors }

val KomzLightColorScheme: ColorScheme = lightColorScheme(
    primary = Color(0xFF1E4E8C),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFE6EFFA),
    onPrimaryContainer = Color(0xFF143561),
    secondary = Color(0xFF44556B),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFEAF0F6),
    onSecondaryContainer = Color(0xFF111B27),
    background = Color(0xFFF7F9FC),
    onBackground = Color(0xFF111B27),
    surface = Color(0xFFFFFFFF),
    onSurface = Color(0xFF111B27),
    surfaceVariant = Color(0xFFEAF0F6),
    onSurfaceVariant = Color(0xFF44556B),
    outline = Color(0xFF6C819A),
    outlineVariant = Color(0xFFD3DDE8),
    error = Color(0xFFB52622),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFDEBEB),
    onErrorContainer = Color(0xFF8A1916),
    scrim = Color(0x6B111B27),
)

val KomzDarkColorScheme: ColorScheme = darkColorScheme(
    primary = Color(0xFF7BB3F5),
    onPrimary = Color(0xFF071529),
    primaryContainer = Color(0xFF1A3861),
    onPrimaryContainer = Color(0xFFDDEAF8),
    secondary = Color(0xFFA6B7CC),
    onSecondary = Color(0xFF161E29),
    secondaryContainer = Color(0xFF202B3A),
    onSecondaryContainer = Color(0xFFF1F5FA),
    background = Color(0xFF0E131A),
    onBackground = Color(0xFFF1F5FA),
    surface = Color(0xFF161E29),
    onSurface = Color(0xFFF1F5FA),
    surfaceVariant = Color(0xFF202B3A),
    onSurfaceVariant = Color(0xFFA6B7CC),
    outline = Color(0xFF6E85A3),
    outlineVariant = Color(0xFF324155),
    error = Color(0xFFF57B74),
    onError = Color(0xFF240605),
    errorContainer = Color(0xFF471614),
    onErrorContainer = Color(0xFFFBD5D2),
    scrim = Color(0xA3000000),
)

val KomzTypography = Typography(
    displaySmall = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Bold,
        fontSize = 32.sp,
        lineHeight = 40.sp,
        letterSpacing = (-0.64).sp,
    ),
    headlineLarge = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Bold,
        fontSize = 32.sp,
        lineHeight = 40.sp,
        letterSpacing = (-0.64).sp,
    ),
    titleLarge = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Bold,
        fontSize = 24.sp,
        lineHeight = 32.sp,
        letterSpacing = (-0.24).sp,
    ),
    titleMedium = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        lineHeight = 25.sp,
        letterSpacing = 0.00.sp,
    ),
    bodyLarge = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Normal,
        fontSize = 17.sp,
        lineHeight = 26.sp,
        letterSpacing = 0.00.sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 22.sp,
        letterSpacing = 0.00.sp,
    ),
    bodySmall = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        letterSpacing = 0.13.sp,
    ),
    labelLarge = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 22.sp,
        letterSpacing = 0.00.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = FontFamily.Default,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        letterSpacing = 0.13.sp,
    ),
)

val KomzShapes = Shapes(
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
    extraLarge = RoundedCornerShape(24.dp),
)

object Dimens {
    // 4-dp spacing scale
    val space0: Dp = 0.dp
    val space1: Dp = 4.dp
    val space2: Dp = 8.dp
    val space3: Dp = 12.dp
    val space4: Dp = 16.dp
    val space5: Dp = 20.dp
    val space6: Dp = 24.dp
    val space8: Dp = 32.dp
    val space10: Dp = 40.dp
    val space12: Dp = 48.dp
    val space16: Dp = 64.dp

    // Corner radii
    val radiusNone: Dp = 0.dp
    val radiusSm: Dp = 8.dp
    val radiusMd: Dp = 12.dp
    val radiusLg: Dp = 16.dp
    val radiusXl: Dp = 24.dp
    val radiusFull: Dp = 9999.dp

    // Component sizes
    val recordButton: Dp = 96.dp
    val recordButtonStop: Dp = 32.dp
    val recordButtonRing: Dp = 116.dp
    val minTouchTarget: Dp = 48.dp
    val buttonHeight: Dp = 52.dp
    val levelMeterHeight: Dp = 48.dp
    val levelMeterBarWidth: Dp = 6.dp
    val levelMeterBarGap: Dp = 4.dp
    val cardPadding: Dp = 20.dp
    val sheetMaxWidth: Dp = 520.dp
    val sheetHandleWidth: Dp = 36.dp
    val sheetHandleHeight: Dp = 4.dp
    val maxContentWidthDesktop: Dp = 720.dp
    val progressBarHeight: Dp = 8.dp
    val iconSm: Dp = 18.dp
    val iconMd: Dp = 24.dp
    val iconLg: Dp = 32.dp

    // Motion durations
    const val durationInstantMs: Int = 0
    const val durationFastMs: Int = 150
    const val durationNormalMs: Int = 250
    const val durationSlowMs: Int = 400
    const val durationPulseMs: Int = 1400
}

object KomzThemeTokens {
    val colors: KomzExtraColors
        @Composable
        @ReadOnlyComposable
        get() = LocalKomzColors.current
}

/**
 * Komz Material 3 theme.
 * Dynamic color (Material You) is intentionally OFF so Komz preserves its
 * consistent deep blue (#1E4E8C) brand identity and verified WCAG AA contrast.
 */
@Composable
fun KomzTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) KomzDarkColorScheme else KomzLightColorScheme
    val extraColors = if (darkTheme) KomzDarkExtraColors else KomzLightExtraColors

    CompositionLocalProvider(LocalKomzColors provides extraColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = KomzTypography,
            shapes = KomzShapes,
            content = content,
        )
    }
}
