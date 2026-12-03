package com.synapsr.komz.ui.screens

import androidx.annotation.DrawableRes
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.synapsr.komz.BuildConfig
import com.synapsr.komz.R
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.model.DownloadPhase
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelDownloadProgress
import com.synapsr.komz.data.model.ModelPack
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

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
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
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
 * Komz Design v2 Feedback sheet matching `design/mockups/png/feedback-unchecked-phone-*.png`:
 * - Borderless `surface` sheet (`radius: 28dp`, `36×4dp` drag handle)
 * - Header title + `48dp` circular close button
 * - Recessed `surfaceVariant` editable transcript field with `controlBorder` (WCAG 1.4.11 >= 3:1)
 * - Lighter `surfaceVariant` consent container with **UNCHECKED-by-default** `controlBorder`
 *   checkbox + **verbatim** consent text + underlined `Confidentialité` link
 * - Short local-only line + stacked monochrome pill CTA (`Enregistrer en local` → `Envoyer`)
 *   and `Annuler` secondary pill.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedbackSheet(
    initialRating: String,
    originalTranscript: String,
    hasAudio: Boolean,
    feedbackServerConfigured: Boolean,
    onDismiss: () -> Unit,
    onOpenPrivacy: () -> Unit,
    onSubmit: (rating: String, correctedText: String?, consentAccepted: Boolean) -> Unit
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
        FeedbackSheetBody(
            initialRating = initialRating,
            originalTranscript = originalTranscript,
            hasAudio = hasAudio,
            feedbackServerConfigured = feedbackServerConfigured,
            onDismiss = onDismiss,
            onOpenPrivacy = onOpenPrivacy,
            onSubmit = onSubmit
        )
    }
}

@Composable
internal fun FeedbackSheetBody(
    initialRating: String,
    originalTranscript: String,
    hasAudio: Boolean,
    feedbackServerConfigured: Boolean,
    onDismiss: () -> Unit,
    onOpenPrivacy: () -> Unit,
    onSubmit: (rating: String, correctedText: String?, consentAccepted: Boolean) -> Unit
) {
    var rating by rememberSaveable { mutableStateOf(initialRating) }
    var correctedText by rememberSaveable { mutableStateOf(originalTranscript) }
    // STRICT PRIVACY CONTRACT: Consent checkbox MUST always start UNCHECKED.
    var consentChecked by rememberSaveable { mutableStateOf(false) }

    val extraColors = KomzThemeTokens.colors
    val consentA11y = stringResource(R.string.a11y_consent_checkbox)
    val closeA11y = stringResource(R.string.a11y_close_sheet)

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
                text = if (rating == FeedbackMetadata.RATING_GOOD) {
                    stringResource(R.string.feedback_sheet_title_good)
                } else {
                    stringResource(R.string.feedback_sheet_title_bad)
                },
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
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

        Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
            Text(
                text = stringResource(R.string.feedback_correct_text_label),
                style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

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
        }

        if (hasAudio) {
            Surface(
                shape = RoundedCornerShape(Dimens.radiusMd),
                color = MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.Top,
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable(role = Role.Checkbox) {
                            consentChecked = !consentChecked
                        }
                        .padding(Dimens.space4)
                        .testTag("feedback_consent_row")
                ) {
                    Checkbox(
                        checked = consentChecked,
                        onCheckedChange = { consentChecked = it },
                        colors = CheckboxDefaults.colors(
                            checkedColor = MaterialTheme.colorScheme.primary,
                            checkmarkColor = MaterialTheme.colorScheme.onPrimary,
                            uncheckedColor = extraColors.controlBorder
                        ),
                        modifier = Modifier
                            .semantics { contentDescription = consentA11y }
                            .testTag("feedback_consent_checkbox")
                    )
                    Spacer(modifier = Modifier.width(Dimens.space2))
                    Column(
                        verticalArrangement = Arrangement.spacedBy(Dimens.space2),
                        modifier = Modifier.padding(top = Dimens.space2)
                    ) {
                        Text(
                            text = stringResource(R.string.feedback_consent_label),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurface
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
                    }
                }
            }

            if (consentChecked && !feedbackServerConfigured) {
                Surface(
                    shape = RoundedCornerShape(Dimens.radiusSm),
                    color = extraColors.warningSubtle,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text(
                        text = stringResource(R.string.feedback_status_unconfigured_body),
                        style = MaterialTheme.typography.bodyMedium,
                        color = extraColors.onWarningSubtle,
                        modifier = Modifier.padding(Dimens.space3)
                    )
                }
            } else if (!consentChecked) {
                Text(
                    text = stringResource(R.string.feedback_consent_local_note),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        } else {
            Text(
                text = stringResource(R.string.feedback_audio_unavailable),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        val submitLabel = if (hasAudio && consentChecked) {
            stringResource(R.string.feedback_send)
        } else {
            stringResource(R.string.feedback_save_local)
        }

        AdaptiveActionPair(
            primaryLabel = submitLabel,
            onPrimaryClick = {
                onSubmit(rating, correctedText, hasAudio && consentChecked)
            },
            secondaryLabel = stringResource(R.string.feedback_cancel),
            onSecondaryClick = onDismiss,
            primaryTag = "feedback_submit_button",
            secondaryTag = "feedback_cancel_button"
        )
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
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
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
                    style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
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
                        text = stringResource(R.string.settings_about_body),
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
 * Borderless v2 pack row used inside Settings -> Packs Manager (`settings-packs-manager`).
 */
@Composable
fun ModelPackCard(
    pack: ModelPack,
    installed: InstalledModelPack?,
    isActive: Boolean,
    downloadProgress: ModelDownloadProgress?,
    onDownload: () -> Unit,
    onCancelDownload: () -> Unit,
    onSetActive: () -> Unit,
    onDelete: (() -> Unit)?
) {
    val context = LocalContext.current
    val uiLanguage = UiFormatters.currentLanguage(context)
    val shortName = when (pack.id) {
        ModelCatalogRepository.LIGHT_PACK_ID -> stringResource(R.string.packs_light_name)
        ModelCatalogRepository.PRO_PACK_ID -> stringResource(R.string.packs_pro_name)
        else -> pack.localizedName(uiLanguage)
    }
    val sizeLabel = UiFormatters.formatBytes(
        context,
        installed?.diskSizeBytes ?: pack.downloadSize
    )
    val description = when (pack.id) {
        ModelCatalogRepository.LIGHT_PACK_ID -> stringResource(R.string.packs_light_description)
        ModelCatalogRepository.PRO_PACK_ID -> stringResource(R.string.packs_pro_description)
        else -> "${pack.language.uppercase()} · $sizeLabel"
    }

    val isDownloading = downloadProgress?.phase == DownloadPhase.DOWNLOADING ||
        downloadProgress?.phase == DownloadPhase.EXTRACTING
    val isFailedOrCancelled = downloadProgress?.phase == DownloadPhase.FAILED ||
        downloadProgress?.phase == DownloadPhase.CANCELLED

    Surface(
        shape = RoundedCornerShape(Dimens.radiusMd),
        color = MaterialTheme.colorScheme.surfaceVariant,
        border = if (isActive) BorderStroke(2.dp, MaterialTheme.colorScheme.primary) else null,
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Dimens.cardPadding),
            verticalArrangement = Arrangement.spacedBy(Dimens.space3)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = "$shortName · $sizeLabel",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    modifier = Modifier.weight(1f)
                )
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

            Text(
                text = description,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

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
                installed != null && !isActive -> {
                    Row(
                        horizontalArrangement = Arrangement.spacedBy(Dimens.space3),
                        verticalAlignment = Alignment.CenterVertically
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
                            stringResource(R.string.packs_action_download, sizeLabel)
                        },
                        leadingIconRes = R.drawable.ic_ph_download_simple,
                        onClick = onDownload
                    )
                }
            }
        }
    }
}
