package com.synapsr.komz.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.synapsr.komz.BuildConfig
import com.synapsr.komz.R
import com.synapsr.komz.data.model.DownloadPhase
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelDownloadProgress
import com.synapsr.komz.data.model.ModelPack
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

/**
 * Plain-language voice name without technical jargon (`Komz Mini`, `Komz Pro`).
 */
@Composable
fun voiceDisplayName(pack: ModelPack?): String {
    if (pack == null) return ""
    val context = LocalContext.current
    val uiLanguage = UiFormatters.currentLanguage(context)
    return when {
        pack.isMiniTier -> stringResource(R.string.voice_mini_name)
        pack.isProTier -> stringResource(R.string.voice_pro_name)
        else -> pack.localizedName(uiLanguage).substringBefore("—").trim()
    }
}

@Composable
fun voiceDisplayName(installed: InstalledModelPack): String {
    val context = LocalContext.current
    val uiLanguage = UiFormatters.currentLanguage(context)
    val tier = ModelCatalogRepository.inferTier(installed.config.tier, installed.id)
    return when (tier) {
        "mini" -> stringResource(R.string.voice_mini_name)
        "pro" -> stringResource(R.string.voice_pro_name)
        else -> installed.config.localizedName(uiLanguage).substringBefore("—").trim()
    }
}

@Composable
fun voiceDescription(pack: ModelPack): String = when {
    pack.isMiniTier -> stringResource(R.string.voice_mini_description)
    pack.isProTier -> stringResource(R.string.voice_pro_description)
    else -> stringResource(R.string.voice_mini_description)
}

/**
 * Discrete `ⓘ` info button placed on each voice model card for curious/technical users.
 */
@Composable
fun ModelInfoIconButton(
    pack: ModelPack,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val voiceName = voiceDisplayName(pack)
    val infoA11y = stringResource(R.string.a11y_model_info, voiceName)
    Box(
        contentAlignment = Alignment.Center,
        modifier = modifier
            .size(36.dp)
            .clip(CircleShape)
            .clickable(role = Role.Button, onClick = onClick)
            .semantics { contentDescription = infoA11y }
            .testTag("model_info_button_${pack.id}")
    ) {
        Icon(
            painter = painterResource(R.drawable.ic_ph_info),
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.8f),
            modifier = Modifier.size(18.dp)
        )
    }
}

/**
 * Compact technical details dialog opened when tapping the discrete `ⓘ` icon on a model card.
 */
@Composable
fun ModelInfoDialog(
    pack: ModelPack,
    installedSizeBytes: Long?,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    val closeA11y = stringResource(R.string.a11y_close_sheet)
    val exactSize = UiFormatters.formatExactBytes(
        context,
        installedSizeBytes ?: pack.downloadSize
    )
    val languagesText = if (pack.isProTier) {
        stringResource(R.string.model_info_language_pro)
    } else {
        stringResource(R.string.model_info_language_br)
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        KomzDialogSystemBars()
        Surface(
            shape = RoundedCornerShape(Dimens.radiusLg),
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 0.dp,
            shadowElevation = 12.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = Dimens.space6)
                .widthIn(max = Dimens.sheetMaxWidth)
                .testTag("model_info_dialog")
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(Dimens.space6),
                verticalArrangement = Arrangement.spacedBy(Dimens.space4)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Text(
                        text = voiceDisplayName(pack),
                        style = komzTitleStyle(),
                        color = MaterialTheme.colorScheme.onSurface,
                        modifier = Modifier.weight(1f)
                    )
                    KomzCircleIconButton(
                        iconRes = R.drawable.ic_ph_x,
                        contentDescriptionText = closeA11y,
                        onClick = onDismiss,
                        containerColor = MaterialTheme.colorScheme.background,
                        shadowElevation = 2.dp
                    )
                }

                Surface(
                    shape = RoundedCornerShape(Dimens.radiusMd),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(Dimens.space4),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space3)
                    ) {
                        ModelInfoRow(
                            label = stringResource(R.string.model_info_generation),
                            value = pack.generationLabel
                        )
                        HorizontalDivider(thickness = 1.dp, color = extraColors.border)
                        ModelInfoRow(
                            label = stringResource(R.string.model_info_id),
                            value = pack.id,
                            monospace = true
                        )
                        HorizontalDivider(thickness = 1.dp, color = extraColors.border)
                        ModelInfoRow(
                            label = stringResource(R.string.model_info_size),
                            value = exactSize
                        )
                        HorizontalDivider(thickness = 1.dp, color = extraColors.border)
                        ModelInfoRow(
                            label = stringResource(R.string.model_info_language),
                            value = languagesText
                        )
                    }
                }

                KomzSecondaryPillButton(
                    text = stringResource(R.string.model_info_open_card),
                    leadingIconRes = R.drawable.ic_ph_export,
                    onClick = {
                        runCatching {
                            val intent = Intent(Intent.ACTION_VIEW, Uri.parse(pack.effectiveInfoUrl))
                            context.startActivity(intent)
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                )

                KomzPrimaryPillButton(
                    text = stringResource(R.string.privacy_close),
                    onClick = onDismiss,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }
    }
}

@Composable
private fun ModelInfoRow(
    label: String,
    value: String,
    monospace: Boolean = false
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Spacer(modifier = Modifier.width(Dimens.space3))
        Text(
            text = value,
            style = MaterialTheme.typography.bodyMedium.copy(
                fontWeight = FontWeight.SemiBold,
                fontFamily = if (monospace) FontFamily.Monospace else MaterialTheme.typography.bodyMedium.fontFamily
            ),
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

/**
 * Adaptive primary + secondary pill action pair per `design/README.md`:
 * - Phones (`screenWidthDp < 720`): stacked vertically full-width (primary on top, cancel below).
 * - Tablets / Desktop (`screenWidthDp >= 720`): side-by-side (cancel left, primary right).
 */
@Composable
fun AdaptiveActionPair(
    primaryLabel: String,
    onPrimaryClick: () -> Unit,
    secondaryLabel: String,
    onSecondaryClick: () -> Unit,
    modifier: Modifier = Modifier,
    primaryDestructive: Boolean = false,
    primaryTag: String? = null,
    secondaryTag: String? = null
) {
    val isCompactWidth = LocalConfiguration.current.screenWidthDp < 720
    val primaryModifier = Modifier
        .let { if (isCompactWidth) it.fillMaxWidth() else it.widthIn(min = 128.dp) }
        .let { if (primaryTag != null) it.testTag(primaryTag) else it }
    val secondaryModifier = Modifier
        .let { if (isCompactWidth) it.fillMaxWidth() else it.widthIn(min = 112.dp) }
        .let { if (secondaryTag != null) it.testTag(secondaryTag) else it }

    if (isCompactWidth) {
        Column(
            modifier = modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Dimens.space3)
        ) {
            if (primaryDestructive) {
                KomzDangerPillButton(
                    text = primaryLabel,
                    onClick = onPrimaryClick,
                    modifier = primaryModifier
                )
            } else {
                KomzPrimaryPillButton(
                    text = primaryLabel,
                    onClick = onPrimaryClick,
                    modifier = primaryModifier
                )
            }
            KomzSecondaryPillButton(
                text = secondaryLabel,
                onClick = onSecondaryClick,
                modifier = secondaryModifier
            )
        }
    } else {
        Row(
            modifier = modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Dimens.space3, Alignment.End),
            verticalAlignment = Alignment.CenterVertically
        ) {
            KomzSecondaryPillButton(
                text = secondaryLabel,
                onClick = onSecondaryClick,
                modifier = secondaryModifier
            )
            if (primaryDestructive) {
                KomzDangerPillButton(
                    text = primaryLabel,
                    onClick = onPrimaryClick,
                    modifier = primaryModifier
                )
            } else {
                KomzPrimaryPillButton(
                    text = primaryLabel,
                    onClick = onPrimaryClick,
                    modifier = primaryModifier
                )
            }
        }
    }
}

/**
 * Calm borderless v2 dialog/sheet (`radius: 28dp`, optional `60dp` tinted icon circle,
 * short title, 1-sentence guidance, adaptive monochrome/danger pills).
 */
@Composable
fun KomzActionDialog(
    title: String,
    body: String,
    primaryLabel: String,
    onPrimaryClick: () -> Unit,
    secondaryLabel: String,
    onSecondaryClick: () -> Unit,
    onDismissRequest: () -> Unit,
    primaryDestructive: Boolean = false,
    @DrawableRes iconRes: Int? = null
) {
    Dialog(
        onDismissRequest = onDismissRequest,
        properties = DialogProperties(usePlatformDefaultWidth = false)
    ) {
        KomzDialogSystemBars()
        Surface(
            shape = RoundedCornerShape(Dimens.radiusLg),
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 0.dp,
            shadowElevation = 12.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = Dimens.space6)
                .widthIn(max = Dimens.sheetMaxWidth)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(Dimens.space6),
                horizontalAlignment = if (iconRes != null) Alignment.CenterHorizontally else Alignment.Start,
                verticalArrangement = Arrangement.spacedBy(Dimens.space4)
            ) {
                if (iconRes != null) {
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier
                            .size(60.dp)
                            .clip(CircleShape)
                            .background(
                                if (primaryDestructive) MaterialTheme.colorScheme.errorContainer
                                else MaterialTheme.colorScheme.surfaceVariant
                            )
                    ) {
                        Icon(
                            painter = painterResource(iconRes),
                            contentDescription = null,
                            tint = if (primaryDestructive) {
                                MaterialTheme.colorScheme.error
                            } else {
                                MaterialTheme.colorScheme.onSurface
                            },
                            modifier = Modifier.size(28.dp)
                        )
                    }
                }
                Text(
                    text = title,
                    style = komzTitleStyle(),
                    color = MaterialTheme.colorScheme.onSurface,
                    textAlign = if (iconRes != null) TextAlign.Center else TextAlign.Start
                )
                Text(
                    text = body,
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = if (iconRes != null) TextAlign.Center else TextAlign.Start
                )
                AdaptiveActionPair(
                    primaryLabel = primaryLabel,
                    onPrimaryClick = onPrimaryClick,
                    secondaryLabel = secondaryLabel,
                    onSecondaryClick = onSecondaryClick,
                    primaryDestructive = primaryDestructive
                )
            }
        }
    }
}

/**
 * One-time privacy consent sheet shown ONLY the first time the user taps 👍 or 👎.
 * Once accepted, future feedback is sent immediately in 1 tap (revocable anytime in Settings).
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedbackConsentSheet(
    onAcceptAndSend: () -> Unit,
    onDismiss: () -> Unit,
    onOpenPrivacy: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = Dimens.radiusLg, topEnd = Dimens.radiusLg),
        containerColor = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = Dimens.space3, bottom = Dimens.space2)
                    .width(Dimens.sheetHandleWidth)
                    .height(Dimens.sheetHandleHeight)
                    .clip(RoundedCornerShape(Dimens.radiusFull))
                    .background(MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f))
            )
        }
    ) {
        KomzDialogSystemBars()
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = Dimens.space6)
                .padding(bottom = Dimens.space6),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(56.dp)
                    .clip(CircleShape)
                    .background(MaterialTheme.colorScheme.surfaceVariant)
            ) {
                Icon(
                    painter = painterResource(R.drawable.ic_ph_shield_check),
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.size(26.dp)
                )
            }

            Text(
                text = stringResource(R.string.feedback_consent_sheet_title),
                style = komzTitleStyle(),
                color = MaterialTheme.colorScheme.onSurface,
                textAlign = TextAlign.Center
            )

            Text(
                text = stringResource(R.string.feedback_consent_sheet_body),
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )

            Text(
                text = stringResource(R.string.feedback_consent_privacy_link),
                style = MaterialTheme.typography.bodyMedium.copy(
                    fontWeight = FontWeight.Medium,
                    textDecoration = TextDecoration.Underline
                ),
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.clickable(role = Role.Button, onClick = onOpenPrivacy)
            )

            Spacer(modifier = Modifier.height(Dimens.space1))

            AdaptiveActionPair(
                primaryLabel = stringResource(R.string.feedback_consent_accept_cta),
                onPrimaryClick = onAcceptAndSend,
                secondaryLabel = stringResource(R.string.feedback_consent_later_cta),
                onSecondaryClick = onDismiss,
                primaryTag = "feedback_consent_accept",
                secondaryTag = "feedback_consent_later"
            )
        }
    }
}

/**
 * Optional text correction sheet opened only if the user explicitly taps "Corriger le texte"
 * after a negative (👎) rating has already been sent.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedbackCorrectionSheet(
    originalTranscript: String,
    onSendCorrection: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var correctedText by rememberSaveable(originalTranscript) { mutableStateOf(originalTranscript) }
    val extraColors = KomzThemeTokens.colors
    val closeA11y = stringResource(R.string.a11y_close_sheet)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = Dimens.radiusLg, topEnd = Dimens.radiusLg),
        containerColor = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp,
        dragHandle = {
            Box(
                modifier = Modifier
                    .padding(top = Dimens.space3, bottom = Dimens.space2)
                    .width(Dimens.sheetHandleWidth)
                    .height(Dimens.sheetHandleHeight)
                    .clip(RoundedCornerShape(Dimens.radiusFull))
                    .background(MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.45f))
            )
        }
    ) {
        KomzDialogSystemBars()
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = Dimens.space6)
                .padding(bottom = Dimens.space6),
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = stringResource(R.string.feedback_correction_sheet_title),
                    style = komzTitleStyle(),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f)
                )
                KomzCircleIconButton(
                    iconRes = R.drawable.ic_ph_x,
                    contentDescriptionText = closeA11y,
                    onClick = onDismiss,
                    containerColor = MaterialTheme.colorScheme.background,
                    shadowElevation = 2.dp
                )
            }

            OutlinedTextField(
                value = correctedText,
                onValueChange = { correctedText = it },
                placeholder = {
                    Text(
                        text = stringResource(R.string.feedback_correct_text_placeholder),
                        style = MaterialTheme.typography.bodyLarge
                    )
                },
                textStyle = MaterialTheme.typography.bodyLarge,
                shape = RoundedCornerShape(Dimens.radiusMd),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = MaterialTheme.colorScheme.surfaceVariant,
                    unfocusedContainerColor = MaterialTheme.colorScheme.surfaceVariant,
                    focusedBorderColor = MaterialTheme.colorScheme.primary,
                    unfocusedBorderColor = extraColors.controlBorder
                ),
                minLines = 3,
                maxLines = 5,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("feedback_corrected_field")
            )

            AdaptiveActionPair(
                primaryLabel = stringResource(R.string.feedback_correction_send_cta),
                onPrimaryClick = { onSendCorrection(correctedText.trim()) },
                secondaryLabel = stringResource(R.string.feedback_cancel),
                onSecondaryClick = onDismiss,
                primaryTag = "feedback_correction_submit",
                secondaryTag = "feedback_correction_cancel"
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun PrivacyDialog(onDismiss: () -> Unit) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val closeA11y = stringResource(R.string.a11y_close_sheet)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = Dimens.radiusLg, topEnd = Dimens.radiusLg),
        containerColor = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = Dimens.space6)
                .padding(bottom = Dimens.space6),
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = stringResource(R.string.privacy_title),
                    style = komzTitleStyle(),
                    color = MaterialTheme.colorScheme.onSurface
                )
                KomzCircleIconButton(
                    iconRes = R.drawable.ic_ph_x,
                    contentDescriptionText = closeA11y,
                    onClick = onDismiss,
                    containerColor = MaterialTheme.colorScheme.background,
                    shadowElevation = 2.dp
                )
            }

            PrivacyPointCard(
                title = stringResource(R.string.privacy_point_offline_title),
                body = stringResource(R.string.privacy_point_offline_body)
            )
            PrivacyPointCard(
                title = stringResource(R.string.privacy_point_no_tracking_title),
                body = stringResource(R.string.privacy_point_no_tracking_body)
            )
            PrivacyPointCard(
                title = stringResource(R.string.privacy_point_network_title),
                body = stringResource(R.string.privacy_point_network_body)
            )
            PrivacyPointCard(
                title = stringResource(R.string.settings_telemetry_title),
                body = stringResource(R.string.settings_telemetry_body)
            )
            PrivacyPointCard(
                title = stringResource(R.string.privacy_point_dataset_title),
                body = stringResource(R.string.privacy_point_dataset_body)
            )

            KomzPrimaryPillButton(
                text = stringResource(R.string.privacy_close),
                onClick = onDismiss,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

@Composable
private fun PrivacyPointCard(title: String, body: String) {
    Surface(
        shape = RoundedCornerShape(Dimens.radiusMd),
        color = MaterialTheme.colorScheme.surfaceVariant,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(Dimens.space4),
            verticalArrangement = Arrangement.spacedBy(Dimens.space1)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = body,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AboutDialog(onDismiss: () -> Unit) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val closeA11y = stringResource(R.string.a11y_close_sheet)
    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState,
        shape = RoundedCornerShape(topStart = Dimens.radiusLg, topEnd = Dimens.radiusLg),
        containerColor = MaterialTheme.colorScheme.surface,
        tonalElevation = 0.dp
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .navigationBarsPadding()
                .padding(horizontal = Dimens.space6)
                .padding(bottom = Dimens.space6),
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = stringResource(R.string.settings_about_title),
                    style = komzTitleStyle(),
                    color = MaterialTheme.colorScheme.onSurface
                )
                KomzCircleIconButton(
                    iconRes = R.drawable.ic_ph_x,
                    contentDescriptionText = closeA11y,
                    onClick = onDismiss,
                    containerColor = MaterialTheme.colorScheme.background,
                    shadowElevation = 2.dp
                )
            }

            Surface(
                shape = RoundedCornerShape(Dimens.radiusMd),
                color = MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(Dimens.space4),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                ) {
                    Text(
                        text = stringResource(R.string.settings_about_version, BuildConfig.VERSION_NAME),
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = stringResource(R.string.settings_about_komz_body),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            Surface(
                shape = RoundedCornerShape(Dimens.radiusMd),
                color = MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier.padding(Dimens.space4),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                ) {
                    Text(
                        text = stringResource(R.string.settings_licenses_link),
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = stringResource(R.string.settings_licenses_body),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }

            KomzPrimaryPillButton(
                text = stringResource(R.string.privacy_close),
                onClick = onDismiss,
                modifier = Modifier.fillMaxWidth()
            )
        }
    }
}

/**
 * Clean, zero-jargon voice model card used inside Settings -> Breton voice.
 * Size is shown in very small discrete text; a subtle `ⓘ` icon opens technical details.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ModelPackCard(
    pack: ModelPack,
    installed: InstalledModelPack?,
    isActive: Boolean,
    hasUpdate: Boolean = false,
    downloadProgress: ModelDownloadProgress?,
    onDownload: () -> Unit,
    onCancelDownload: () -> Unit,
    onSetActive: () -> Unit,
    onDelete: (() -> Unit)?,
    onShowInfo: () -> Unit
) {
    val context = LocalContext.current
    val shortName = voiceDisplayName(pack)
    val approxSize = UiFormatters.formatApproxBytes(
        context,
        installed?.diskSizeBytes ?: pack.downloadSize
    )
    val description = voiceDescription(pack)

    val isDownloading = downloadProgress?.phase == DownloadPhase.DOWNLOADING ||
        downloadProgress?.phase == DownloadPhase.EXTRACTING
    val isFailedOrCancelled = downloadProgress?.phase == DownloadPhase.FAILED ||
        downloadProgress?.phase == DownloadPhase.CANCELLED

    Surface(
        shape = RoundedCornerShape(Dimens.radiusMd),
        color = MaterialTheme.colorScheme.surfaceVariant,
        border = if (isActive) BorderStroke(2.dp, MaterialTheme.colorScheme.primary) else null,
        modifier = Modifier
            .fillMaxWidth()
            .testTag("model_pack_card_${pack.id}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Dimens.cardPadding),
            verticalArrangement = Arrangement.spacedBy(Dimens.space2)
        ) {
            // Line 1: Voice title + discrete (i) + compact status pill (never crowds badges)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = shortName,
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )

                ModelInfoIconButton(pack = pack, onClick = onShowInfo)

                when {
                    isActive -> KomzStatusPill(
                        text = stringResource(R.string.packs_status_active),
                        tone = KomzPillTone.Success,
                        leadingIconRes = R.drawable.ic_ph_check
                    )
                    installed != null -> KomzStatusPill(
                        text = stringResource(R.string.packs_status_installed),
                        tone = KomzPillTone.Surface
                    )
                    isDownloading -> {
                        val percent = ((downloadProgress?.fraction ?: 0f) * 100f).toInt().coerceIn(0, 100)
                        KomzStatusPill(
                            text = stringResource(R.string.packs_status_downloading, percent),
                            tone = KomzPillTone.Surface
                        )
                    }
                    else -> KomzStatusPill(
                        text = stringResource(R.string.packs_status_available),
                        tone = KomzPillTone.Surface
                    )
                }
            }

            // Line 2 (dedicated FlowRow for secondary badges so no pill ever wraps mid-word at 360dp)
            if (pack.isRecommendedForMobile || hasUpdate) {
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space1),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    if (pack.isRecommendedForMobile) {
                        KomzStatusPill(
                            text = stringResource(R.string.voice_mini_badge),
                            tone = KomzPillTone.Accent
                        )
                    }
                    if (hasUpdate) {
                        KomzStatusPill(
                            text = stringResource(R.string.voice_update_available_badge),
                            tone = KomzPillTone.Warning
                        )
                    }
                }
            }

            Text(
                text = description,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Text(
                text = approxSize,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.72f)
            )

            Spacer(modifier = Modifier.height(Dimens.space1))

            when {
                isDownloading -> {
                    val phase = downloadProgress!!.phase
                    val percent = (downloadProgress.fraction * 100f).toInt().coerceIn(0, 100)
                    val progressA11y = stringResource(R.string.a11y_download_progress, percent)
                    KomzLinearProgressBar(
                        progress = if (phase == DownloadPhase.EXTRACTING) 1f else downloadProgress.fraction,
                        modifier = Modifier.semantics { contentDescription = progressA11y }
                    )
                    Text(
                        text = if (phase == DownloadPhase.EXTRACTING) {
                            stringResource(R.string.onboarding_downloading_verifying)
                        } else {
                            stringResource(
                                R.string.onboarding_downloading_progress,
                                UiFormatters.formatBytes(context, downloadProgress.downloadedBytes),
                                UiFormatters.formatBytes(context, downloadProgress.totalBytes),
                                percent
                            )
                        },
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    KomzSecondaryPillButton(
                        text = stringResource(R.string.packs_action_cancel),
                        onClick = onCancelDownload,
                        containerColor = MaterialTheme.colorScheme.background
                    )
                }
                hasUpdate -> {
                    KomzPrimaryPillButton(
                        text = stringResource(R.string.voice_update_cta),
                        leadingIconRes = R.drawable.ic_ph_download_simple,
                        onClick = onDownload
                    )
                }
                installed != null && !isActive -> {
                    FlowRow(
                        horizontalArrangement = Arrangement.spacedBy(Dimens.space3),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space2),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        KomzPrimaryPillButton(
                            text = stringResource(R.string.packs_action_set_active),
                            onClick = onSetActive
                        )
                        if (onDelete != null) {
                            KomzSoftDangerPillButton(
                                text = stringResource(R.string.packs_action_delete),
                                onClick = onDelete
                            )
                        }
                    }
                }
                installed == null -> {
                    if (isFailedOrCancelled) {
                        val msg = downloadProgress?.errorMessage
                            ?: stringResource(R.string.errors_download_failed_body)
                        Text(
                            text = msg,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.error
                        )
                    }
                    KomzPrimaryPillButton(
                        text = if (isFailedOrCancelled) {
                            stringResource(R.string.packs_action_retry)
                        } else {
                            stringResource(R.string.voice_install_simple)
                        },
                        leadingIconRes = R.drawable.ic_ph_download_simple,
                        onClick = onDownload
                    )
                }
            }
        }
    }
}
