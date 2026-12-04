package com.synapsr.komz.ui.screens

import android.app.Activity
import android.graphics.Color as AndroidColor
import android.os.Build
import android.provider.Settings
import android.view.Window
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.annotation.DrawableRes
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.ExperimentalTextApi
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontVariation
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.DialogWindowProvider
import com.synapsr.komz.R
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

/**
 * Variable Allo (Round 0, SIL OFL-1.1) body/UI font family bundled from `design/fonts/allo_round0.ttf`.
 * Supports full French & Breton glyph sets (716 codepoints) with variable weight axes on API 26+.
 */
@OptIn(ExperimentalTextApi::class)
val KomzAlloFontFamily: FontFamily = FontFamily(
    Font(
        resId = R.font.allo_round0,
        weight = FontWeight.Normal,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(400),
            FontVariation.opticalSizing(16.sp)
        )
    ),
    Font(
        resId = R.font.allo_round0,
        weight = FontWeight.Medium,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(500),
            FontVariation.opticalSizing(16.sp)
        )
    ),
    Font(
        resId = R.font.allo_round0,
        weight = FontWeight.SemiBold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(600),
            FontVariation.opticalSizing(18.sp)
        )
    ),
    Font(
        resId = R.font.allo_round0,
        weight = FontWeight.Bold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(660),
            FontVariation.opticalSizing(24.sp)
        )
    )
)

/**
 * Variable Allo Display font family with `opsz = 32` (Allo Display optical size axis) and
 * display weights (`640` / `680`), matching `design/tokens.json` and `design/mockups/png/`.
 */
@OptIn(ExperimentalTextApi::class)
val KomzAlloDisplayFontFamily: FontFamily = FontFamily(
    Font(
        resId = R.font.allo_round0,
        weight = FontWeight.SemiBold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(650),
            FontVariation.opticalSizing(32.sp)
        )
    ),
    Font(
        resId = R.font.allo_round0,
        weight = FontWeight.Bold,
        variationSettings = FontVariation.Settings(
            FontVariation.weight(700),
            FontVariation.opticalSizing(32.sp)
        )
    )
)

/** v2 Display headline (`34sp / 40sp`, Allo Display `opsz=32`, `-0.035em` tracking). */
@Composable
fun komzDisplayStyle(): TextStyle = MaterialTheme.typography.displaySmall.copy(
    fontFamily = KomzAlloDisplayFontFamily,
    fontWeight = FontWeight.Bold,
    fontSize = 34.sp,
    lineHeight = 40.sp,
    letterSpacing = (-1.19).sp
)

/** v2 Screen & sheet title (`26sp / 31sp`, Allo Display `opsz=32`, `-0.028em` tracking). */
@Composable
fun komzTitleStyle(): TextStyle = MaterialTheme.typography.titleLarge.copy(
    fontFamily = KomzAlloDisplayFontFamily,
    fontWeight = FontWeight.Bold,
    fontSize = 26.sp,
    lineHeight = 31.sp,
    letterSpacing = (-0.73).sp
)

/** Applies true edge-to-edge transparent system bars with contrast-matched light/dark icons. */
fun Window.applyKomzEdgeToEdge(darkTheme: Boolean) {
    WindowCompat.setDecorFitsSystemWindows(this, false)
    @Suppress("DEPRECATION")
    statusBarColor = AndroidColor.TRANSPARENT
    @Suppress("DEPRECATION")
    navigationBarColor = AndroidColor.TRANSPARENT
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        isStatusBarContrastEnforced = false
        isNavigationBarContrastEnforced = false
    }
    WindowInsetsControllerCompat(this, decorView).apply {
        isAppearanceLightStatusBars = !darkTheme
        isAppearanceLightNavigationBars = !darkTheme
    }
}

/** Applies true edge-to-edge transparent system bars with contrast-matched light/dark icons. */
fun Activity.applyKomzEdgeToEdge(darkTheme: Boolean) {
    window.applyKomzEdgeToEdge(darkTheme)
}

/**
 * Synchronizes a modal dialog or ModalBottomSheet window's system bar icon contrast with Komz's
 * active theme so dark-mode sheets always render light status/navigation bar icons over the scrim.
 */
@Composable
fun KomzDialogSystemBars() {
    val view = LocalView.current
    val darkTheme = MaterialTheme.colorScheme.background.luminance() < 0.5f
    SideEffect {
        var parent = view.parent
        var dialogWindow: Window? = null
        while (parent != null && dialogWindow == null) {
            if (parent is DialogWindowProvider) {
                dialogWindow = parent.window
            }
            parent = parent.parent
        }
        dialogWindow?.let { win ->
            win.applyKomzEdgeToEdge(darkTheme)
            view.post { win.applyKomzEdgeToEdge(darkTheme) }
        }
    }
}

/** Editorial transcript style (`20sp / 32sp`, Allo Regular) for live recording and Result screens. */
val KomzTranscriptTextStyle: TextStyle = TextStyle(
    fontFamily = KomzAlloFontFamily,
    fontWeight = FontWeight.Normal,
    fontSize = 20.sp,
    lineHeight = 32.sp,
    letterSpacing = (-0.16).sp
)

/** Recording timer style (`28sp / 32sp`, tabular numerals `tnum`). */
val KomzTimerTextStyle: TextStyle = TextStyle(
    fontFamily = KomzAlloFontFamily,
    fontWeight = FontWeight.SemiBold,
    fontSize = 28.sp,
    lineHeight = 32.sp,
    letterSpacing = (-0.84).sp,
    fontFeatureSettings = "tnum"
)

@Composable
fun rememberReducedMotion(): Boolean {
    val context = LocalContext.current
    return remember(context) {
        runCatching {
            Settings.Global.getFloat(
                context.contentResolver,
                Settings.Global.ANIMATOR_DURATION_SCALE,
                1f
            ) == 0f
        }.getOrDefault(false)
    }
}

/**
 * Minimal v2 brand header: 28dp rounded sea-glass Komz icon + bold Allo "Komz" wordmark.
 * Zero extra badges or borders.
 */
@Composable
fun KomzBrandTopBar(
    modifier: Modifier = Modifier,
    trailing: (@Composable () -> Unit)? = null
) {
    Row(
        modifier = modifier
            .fillMaxWidth()
            .statusBarsPadding()
            .padding(horizontal = Dimens.space6, vertical = Dimens.space4),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
        ) {
            Image(
                painter = painterResource(R.drawable.ic_komz_brand_mark),
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier
                    .size(28.dp)
                    .clip(RoundedCornerShape(7.dp))
            )
            Text(
                text = stringResource(R.string.main_app_name),
                style = MaterialTheme.typography.titleLarge.copy(
                    fontFamily = KomzAlloDisplayFontFamily,
                    fontSize = 22.sp,
                    lineHeight = 26.sp,
                    fontWeight = FontWeight.Bold,
                    letterSpacing = (-0.62).sp
                ),
                color = MaterialTheme.colorScheme.onBackground
            )
        }
        if (trailing != null) {
            trailing()
        }
    }
}

/**
 * Dominant monochrome pill CTA (`#0A0A0B` light / `#FFFFFF` dark, `52dp` height, `radius: 9999dp`)
 * with subtle `0.97` press scale respecting reduced motion.
 */
@Composable
fun KomzPrimaryPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    @DrawableRes leadingIconRes: Int? = null,
    enabled: Boolean = true
) {
    val reducedMotion = rememberReducedMotion()
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !reducedMotion && enabled) 0.97f else 1f,
        animationSpec = tween(durationMillis = if (reducedMotion) 0 else Dimens.durationFastMs),
        label = "primary_pill_scale"
    )

    Button(
        onClick = onClick,
        enabled = enabled,
        interactionSource = interactionSource,
        shape = RoundedCornerShape(Dimens.radiusFull),
        colors = ButtonDefaults.buttonColors(
            containerColor = MaterialTheme.colorScheme.primary,
            contentColor = MaterialTheme.colorScheme.onPrimary,
            disabledContainerColor = MaterialTheme.colorScheme.surfaceVariant,
            disabledContentColor = MaterialTheme.colorScheme.onSurfaceVariant
        ),
        elevation = ButtonDefaults.buttonElevation(
            defaultElevation = 0.dp,
            pressedElevation = 0.dp
        ),
        contentPadding = PaddingValues(horizontal = Dimens.space5),
        modifier = modifier
            .height(Dimens.buttonHeight)
            .scale(scale)
    ) {
        if (leadingIconRes != null) {
            Icon(
                painter = painterResource(leadingIconRes),
                contentDescription = null,
                modifier = Modifier.size(Dimens.iconSm)
            )
            Spacer(modifier = Modifier.width(Dimens.space2))
        }
        Text(
            text = text,
            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * Quiet borderless secondary pill (`surfaceVariant` fill, `52dp` height, `radius: 9999dp`).
 */
@Composable
fun KomzSecondaryPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    @DrawableRes leadingIconRes: Int? = null,
    enabled: Boolean = true,
    containerColor: Color = MaterialTheme.colorScheme.surfaceVariant,
    contentColor: Color = MaterialTheme.colorScheme.onBackground
) {
    val reducedMotion = rememberReducedMotion()
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !reducedMotion && enabled) 0.97f else 1f,
        animationSpec = tween(durationMillis = if (reducedMotion) 0 else Dimens.durationFastMs),
        label = "secondary_pill_scale"
    )

    Button(
        onClick = onClick,
        enabled = enabled,
        interactionSource = interactionSource,
        shape = RoundedCornerShape(Dimens.radiusFull),
        colors = ButtonDefaults.buttonColors(
            containerColor = containerColor,
            contentColor = contentColor,
            disabledContainerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f),
            disabledContentColor = MaterialTheme.colorScheme.onSurfaceVariant
        ),
        elevation = ButtonDefaults.buttonElevation(
            defaultElevation = 0.dp,
            pressedElevation = 0.dp
        ),
        contentPadding = PaddingValues(horizontal = Dimens.space5),
        modifier = modifier
            .height(Dimens.buttonHeight)
            .scale(scale)
    ) {
        if (leadingIconRes != null) {
            Icon(
                painter = painterResource(leadingIconRes),
                contentDescription = null,
                modifier = Modifier.size(Dimens.iconSm)
            )
            Spacer(modifier = Modifier.width(Dimens.space2))
        }
        Text(
            text = text,
            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/** Solid danger pill for destructive confirmations. */
@Composable
fun KomzDangerPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    @DrawableRes leadingIconRes: Int? = null
) {
    KomzSecondaryPillButton(
        text = text,
        onClick = onClick,
        modifier = modifier,
        leadingIconRes = leadingIconRes,
        containerColor = MaterialTheme.colorScheme.error,
        contentColor = MaterialTheme.colorScheme.onError
    )
}

/** Soft danger pill (`errorContainer` / `onErrorContainer`) for inline delete buttons in Packs Manager. */
@Composable
fun KomzSoftDangerPillButton(
    text: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    @DrawableRes leadingIconRes: Int? = R.drawable.ic_ph_trash
) {
    KomzSecondaryPillButton(
        text = text,
        onClick = onClick,
        modifier = modifier,
        leadingIconRes = leadingIconRes,
        containerColor = MaterialTheme.colorScheme.errorContainer,
        contentColor = MaterialTheme.colorScheme.onErrorContainer
    )
}

/**
 * Circular borderless icon button (`48dp` for thumbs/copy/close, `52dp` for share/delete)
 * with explicit screen-reader label and soft shadow when elevated on a tonal strip.
 */
@Composable
fun KomzCircleIconButton(
    @DrawableRes iconRes: Int,
    contentDescriptionText: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    size: Dp = Dimens.minTouchTarget,
    iconSize: Dp = Dimens.iconMd,
    containerColor: Color = MaterialTheme.colorScheme.surfaceVariant,
    contentColor: Color = MaterialTheme.colorScheme.onBackground,
    shadowElevation: Dp = 0.dp,
    enabled: Boolean = true
) {
    val reducedMotion = rememberReducedMotion()
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !reducedMotion && enabled) 0.94f else 1f,
        animationSpec = tween(durationMillis = if (reducedMotion) 0 else Dimens.durationFastMs),
        label = "circle_icon_scale"
    )

    Surface(
        shape = CircleShape,
        color = containerColor,
        contentColor = contentColor,
        shadowElevation = shadowElevation,
        modifier = modifier
            .size(size)
            .scale(scale)
            .clip(CircleShape)
            .clickable(
                enabled = enabled,
                role = Role.Button,
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick
            )
            .semantics { contentDescription = contentDescriptionText }
    ) {
        Box(contentAlignment = Alignment.Center) {
            Icon(
                painter = painterResource(iconRes),
                contentDescription = null,
                modifier = Modifier.size(iconSize)
            )
        }
    }
}

/**
 * Pill-shaped segmented control matching `design/mockups/png/settings-packs-phone-*.png`.
 */
@Composable
fun <T> KomzSegmentedControl(
    options: List<Pair<T, String>>,
    selected: T,
    onSelect: (T) -> Unit,
    modifier: Modifier = Modifier
) {
    val extraColors = KomzThemeTokens.colors
    Row(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(Dimens.radiusFull))
            .background(extraColors.surfacePressed)
            .padding(4.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp)
    ) {
        options.forEach { (value, label) ->
            val isSelected = value == selected
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .weight(1f)
                    .height(40.dp)
                    .then(
                        if (isSelected) {
                            Modifier.shadow(
                                elevation = 2.dp,
                                shape = RoundedCornerShape(Dimens.radiusFull),
                                ambientColor = Color.Black.copy(alpha = 0.08f),
                                spotColor = Color.Black.copy(alpha = 0.08f)
                            )
                        } else {
                            Modifier
                        }
                    )
                    .clip(RoundedCornerShape(Dimens.radiusFull))
                    .background(
                        if (isSelected) MaterialTheme.colorScheme.background else Color.Transparent
                    )
                    .clickable(role = Role.RadioButton) { onSelect(value) }
                    .semantics { this.selected = isSelected }
                    .padding(horizontal = if (options.size >= 3) Dimens.space1 else Dimens.space2)
            ) {
                Text(
                    text = label,
                    style = MaterialTheme.typography.labelLarge.copy(
                        fontSize = if (options.size >= 3) 13.sp else MaterialTheme.typography.labelLarge.fontSize,
                        fontWeight = if (isSelected) FontWeight.SemiBold else FontWeight.Medium
                    ),
                    color = if (isSelected) {
                        MaterialTheme.colorScheme.onBackground
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    },
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }
}

enum class KomzPillTone {
    Neutral,
    Accent,
    Success,
    Warning,
    Surface
}

/**
 * Clean borderless rounded status/badge pill matching v2 mockups.
 */
@Composable
fun KomzStatusPill(
    text: String,
    tone: KomzPillTone,
    modifier: Modifier = Modifier,
    @DrawableRes leadingIconRes: Int? = null
) {
    val extraColors = KomzThemeTokens.colors
    val (bg, fg) = when (tone) {
        KomzPillTone.Neutral -> MaterialTheme.colorScheme.surfaceVariant to MaterialTheme.colorScheme.onSurfaceVariant
        KomzPillTone.Surface -> MaterialTheme.colorScheme.background to MaterialTheme.colorScheme.onSurfaceVariant
        KomzPillTone.Accent -> MaterialTheme.colorScheme.primary to MaterialTheme.colorScheme.onPrimary
        KomzPillTone.Success -> extraColors.successSubtle to extraColors.onSuccessSubtle
        KomzPillTone.Warning -> extraColors.warningSubtle to extraColors.onWarningSubtle
    }
    Surface(
        shape = RoundedCornerShape(Dimens.radiusFull),
        color = bg,
        contentColor = fg,
        modifier = modifier
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Dimens.space1),
            modifier = Modifier.padding(horizontal = Dimens.space3, vertical = Dimens.space1)
        ) {
            if (leadingIconRes != null) {
                Icon(
                    painter = painterResource(leadingIconRes),
                    contentDescription = null,
                    modifier = Modifier.size(14.dp)
                )
            }
            Text(
                text = text,
                style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

/**
 * Thin `6dp` sea-glass gradient progress bar used during model downloads and audio file import.
 */
@Composable
fun KomzLinearProgressBar(
    progress: Float,
    modifier: Modifier = Modifier
) {
    val extraColors = KomzThemeTokens.colors
    val clamped = progress.coerceIn(0f, 1f)
    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(Dimens.progressBarHeight)
            .clip(RoundedCornerShape(Dimens.radiusFull))
            .background(MaterialTheme.colorScheme.surfaceVariant)
    ) {
        if (clamped > 0f) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(clamped)
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(Dimens.radiusFull))
                    .background(
                        Brush.horizontalGradient(
                            colors = listOf(
                                extraColors.signature,
                                extraColors.signatureMid
                            )
                        )
                    )
            )
        }
    }
}

/**
 * Non-blocking high-contrast monochrome pill toast host (`Copié`, settings notices, errors).
 */
@Composable
fun KomzPillSnackbarHost(
    hostState: SnackbarHostState,
    modifier: Modifier = Modifier
) {
    SnackbarHost(hostState = hostState, modifier = modifier) { data ->
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = Dimens.space6, vertical = Dimens.space4)
        ) {
            Surface(
                shape = RoundedCornerShape(Dimens.radiusFull),
                color = MaterialTheme.colorScheme.primary,
                contentColor = MaterialTheme.colorScheme.onPrimary,
                shadowElevation = 6.dp
            ) {
                Text(
                    text = data.visuals.message,
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                    modifier = Modifier.padding(
                        horizontal = Dimens.space5,
                        vertical = Dimens.space2
                    )
                )
            }
        }
    }
}
