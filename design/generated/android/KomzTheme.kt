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
    val surfacePressed: Color,
    val signature: Color,
    val signatureMid: Color,
    val signatureMist: Color,
    val signatureSand: Color,
    val onSignature: Color,
    val recordingDot: Color,
)

val KomzLightExtraColors = KomzExtraColors(
    recording = Color(0xFF0F766E),
    recordingHover = Color(0xFF0B5C56),
    recordingSubtle = Color(0xFFE6F6F3),
    onRecording = Color(0xFFFFFFFF),
    onRecordingSubtle = Color(0xFF0B534D),
    success = Color(0xFF16794B),
    successSubtle = Color(0xFFE7F6EE),
    onSuccess = Color(0xFFFFFFFF),
    onSuccessSubtle = Color(0xFF0E5434),
    warning = Color(0xFF9A5800),
    warningSubtle = Color(0xFFFEF4E0),
    onWarning = Color(0xFFFFFFFF),
    onWarningSubtle = Color(0xFF6B3D00),
    focusRing = Color(0xFF0A0A0B),
    meterInactive = Color(0xFFC7C7CC),
    meterActive = Color(0xFF0F766E),
    meterPeak = Color(0xFF0D8A7E),
    border = Color(0xFFECECEE),
    borderStrong = Color(0xFF76767C),
    controlBorder = Color(0xFF76767C),
    accentHover = Color(0xFF262629),
    surfacePressed = Color(0xFFE7E7E7),
    signature = Color(0xFF0F766E),
    signatureMid = Color(0xFF14B8A6),
    signatureMist = Color(0xFF99E6D8),
    signatureSand = Color(0xFFF0D5B8),
    onSignature = Color(0xFFFFFFFF),
    recordingDot = Color(0xFFD9383E),
)

val KomzDarkExtraColors = KomzExtraColors(
    recording = Color(0xFF2DD4BF),
    recordingHover = Color(0xFF5EEAD4),
    recordingSubtle = Color(0xFF0E3330),
    onRecording = Color(0xFF06211E),
    onRecordingSubtle = Color(0xFFB5F5EB),
    success = Color(0xFF4CD495),
    successSubtle = Color(0xFF113525),
    onSuccess = Color(0xFF062114),
    onSuccessSubtle = Color(0xFFC7F5DE),
    warning = Color(0xFFF0B94D),
    warningSubtle = Color(0xFF3A290B),
    onWarning = Color(0xFF241702),
    onWarningSubtle = Color(0xFFFDE8BC),
    focusRing = Color(0xFFFFFFFF),
    meterInactive = Color(0xFF46464C),
    meterActive = Color(0xFF2DD4BF),
    meterPeak = Color(0xFF5EEAD4),
    border = Color(0xFF27272B),
    borderStrong = Color(0xFF7A7A82),
    controlBorder = Color(0xFF7A7A82),
    accentHover = Color(0xFFE5E5EA),
    surfacePressed = Color(0xFF2C2C30),
    signature = Color(0xFF2DD4BF),
    signatureMid = Color(0xFF14B8A6),
    signatureMist = Color(0xFF5EEAD4),
    signatureSand = Color(0xFFE7CAA6),
    onSignature = Color(0xFF06211E),
    recordingDot = Color(0xFFFF6B6B),
)

val LocalKomzColors = staticCompositionLocalOf { KomzLightExtraColors }

val KomzLightColorScheme: ColorScheme = lightColorScheme(
    primary = Color(0xFF0A0A0B),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFF4F4F4),
    onPrimaryContainer = Color(0xFF0A0A0B),
    secondary = Color(0xFF636369),
    onSecondary = Color(0xFFFBFBFB),
    secondaryContainer = Color(0xFFF4F4F4),
    onSecondaryContainer = Color(0xFF0A0A0B),
    background = Color(0xFFFFFFFF),
    onBackground = Color(0xFF0A0A0B),
    surface = Color(0xFFFBFBFB),
    onSurface = Color(0xFF0A0A0B),
    surfaceVariant = Color(0xFFF4F4F4),
    onSurfaceVariant = Color(0xFF636369),
    outline = Color(0xFF76767C),
    outlineVariant = Color(0xFFECECEE),
    error = Color(0xFFC92A2A),
    onError = Color(0xFFFFFFFF),
    errorContainer = Color(0xFFFDECEC),
    onErrorContainer = Color(0xFF8F1B1B),
    scrim = Color(0x660A0A0B),
)

val KomzDarkColorScheme: ColorScheme = darkColorScheme(
    primary = Color(0xFFFFFFFF),
    onPrimary = Color(0xFF141416),
    primaryContainer = Color(0xFF232326),
    onPrimaryContainer = Color(0xFFFFFFFF),
    secondary = Color(0xFFA1A1A6),
    onSecondary = Color(0xFF1B1B1E),
    secondaryContainer = Color(0xFF232326),
    onSecondaryContainer = Color(0xFFFFFFFF),
    background = Color(0xFF141416),
    onBackground = Color(0xFFFFFFFF),
    surface = Color(0xFF1B1B1E),
    onSurface = Color(0xFFFFFFFF),
    surfaceVariant = Color(0xFF232326),
    onSurfaceVariant = Color(0xFFA1A1A6),
    outline = Color(0xFF7A7A82),
    outlineVariant = Color(0xFF27272B),
    error = Color(0xFFF57670),
    onError = Color(0xFF240605),
    errorContainer = Color(0xFF421716),
    onErrorContainer = Color(0xFFFBD5D2),
    scrim = Color(0xA3000000),
)

fun komzTypography(fontFamily: FontFamily = FontFamily.Default): Typography = Typography(
    displaySmall = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 32.sp,
        lineHeight = 38.sp,
        letterSpacing = (-1.12).sp,
    ),
    headlineLarge = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 32.sp,
        lineHeight = 38.sp,
        letterSpacing = (-1.12).sp,
    ),
    titleLarge = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 24.sp,
        lineHeight = 29.sp,
        letterSpacing = (-0.67).sp,
    ),
    titleMedium = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.SemiBold,
        fontSize = 18.sp,
        lineHeight = 24.sp,
        letterSpacing = (-0.27).sp,
    ),
    bodyLarge = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 17.sp,
        lineHeight = 26.sp,
        letterSpacing = (-0.09).sp,
    ),
    bodyMedium = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 21.sp,
        letterSpacing = 0.00.sp,
    ),
    bodySmall = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        letterSpacing = 0.07.sp,
    ),
    labelLarge = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.Medium,
        fontSize = 15.sp,
        lineHeight = 21.sp,
        letterSpacing = 0.00.sp,
    ),
    labelMedium = TextStyle(
        fontFamily = fontFamily,
        fontWeight = FontWeight.Normal,
        fontSize = 13.sp,
        lineHeight = 18.sp,
        letterSpacing = 0.07.sp,
    ),
)

val KomzTypography: Typography = komzTypography()

val KomzShapes = Shapes(
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(28.dp),
    extraLarge = RoundedCornerShape(35.dp),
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
    val radiusXs: Dp = 8.dp
    val radiusSm: Dp = 12.dp
    val radiusMd: Dp = 18.dp
    val radiusLg: Dp = 28.dp
    val radiusXl: Dp = 35.dp
    val radiusFull: Dp = 9999.dp

    // Component sizes
    val recordButton: Dp = 96.dp
    val recordButtonIdle: Dp = 104.dp
    val recordButtonStop: Dp = 26.dp
    val recordButtonRing: Dp = 148.dp
    val minTouchTarget: Dp = 48.dp
    val buttonHeight: Dp = 52.dp
    val levelMeterHeight: Dp = 44.dp
    val levelMeterBarWidth: Dp = 5.dp
    val levelMeterBarGap: Dp = 5.dp
    val cardPadding: Dp = 20.dp
    val sheetMaxWidth: Dp = 500.dp
    val sheetHandleWidth: Dp = 36.dp
    val sheetHandleHeight: Dp = 4.dp
    val maxContentWidthDesktop: Dp = 640.dp
    val progressBarHeight: Dp = 6.dp
    val iconSm: Dp = 19.dp
    val iconMd: Dp = 22.dp
    val iconLg: Dp = 34.dp

    // Motion durations
    const val durationInstantMs: Int = 0
    const val durationFastMs: Int = 200
    const val durationNormalMs: Int = 250
    const val durationSlowMs: Int = 360
    const val durationPulseMs: Int = 1400
}

object KomzThemeTokens {
    val colors: KomzExtraColors
        @Composable
        @ReadOnlyComposable
        get() = LocalKomzColors.current
}

/**
 * Komz Material 3 theme (v2 monochrome + Breton sea-glass signature).
 * Dynamic color (Material You) is intentionally OFF so Komz preserves its
 * monochrome clarity and verified WCAG AA contrast.
 * Pass a FontFamily loaded from design/fonts/allo_round0.ttf when bundled.
 */
@Composable
fun KomzTheme(
    darkTheme: Boolean = isSystemInDarkTheme(),
    fontFamily: FontFamily = FontFamily.Default,
    content: @Composable () -> Unit,
) {
    val colorScheme = if (darkTheme) KomzDarkColorScheme else KomzLightColorScheme
    val extraColors = if (darkTheme) KomzDarkExtraColors else KomzLightExtraColors
    val typography = if (fontFamily === FontFamily.Default) KomzTypography else komzTypography(fontFamily)

    CompositionLocalProvider(LocalKomzColors provides extraColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = typography,
            shapes = KomzShapes,
            content = content,
        )
    }
}
