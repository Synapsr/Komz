package com.synapsr.komz.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.ThumbDown
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import com.synapsr.komz.BuildConfig
import com.synapsr.komz.R
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.history.TranscriptionEntity
import com.synapsr.komz.data.model.DownloadPhase
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelDownloadProgress
import com.synapsr.komz.data.model.ModelPack
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens
import java.io.File

private const val WIDE_VIEWPORT_BREAKPOINT_DP = 720

/**
 * Responsive primary + secondary/cancel button pair following `design/README.md`:
 * - On phones (< 720dp): full-width vertically stacked (primary on top, cancel below) so long
 *   French labels such as "Enregistrer en local" never wrap.
 * - On tablets/desktop (>= 720dp): side-by-side (cancel left, primary right).
 */
@Composable
fun AdaptiveActionPair(
    primaryLabel: String,
    onPrimaryClick: () -> Unit,
    secondaryLabel: String,
    onSecondaryClick: () -> Unit,
    modifier: Modifier = Modifier,
    isDestructive: Boolean = false,
    primaryTestTag: String? = null
) {
    val isPhone = LocalConfiguration.current.screenWidthDp < WIDE_VIEWPORT_BREAKPOINT_DP
    val extraColors = KomzThemeTokens.colors
    val primaryColors = if (isDestructive) {
        ButtonDefaults.buttonColors(
            containerColor = MaterialTheme.colorScheme.error,
            contentColor = MaterialTheme.colorScheme.onError
        )
    } else {
        ButtonDefaults.buttonColors()
    }

    if (isPhone) {
        Column(
            modifier = modifier.fillMaxWidth(),
            verticalArrangement = Arrangement.spacedBy(Dimens.space2)
        ) {
            Button(
                onClick = onPrimaryClick,
                colors = primaryColors,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(Dimens.buttonHeight)
                    .let { if (primaryTestTag != null) it.testTag(primaryTestTag) else it }
            ) {
                Text(text = primaryLabel, maxLines = 1)
            }
            OutlinedButton(
                onClick = onSecondaryClick,
                border = BorderStroke(1.5.dp, extraColors.controlBorder),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(Dimens.buttonHeight)
            ) {
                Text(text = secondaryLabel, maxLines = 1)
            }
        }
    } else {
        Row(
            modifier = modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
        ) {
            OutlinedButton(
                onClick = onSecondaryClick,
                border = BorderStroke(1.5.dp, extraColors.controlBorder),
                modifier = Modifier
                    .weight(1f)
                    .height(Dimens.buttonHeight)
            ) {
                Text(text = secondaryLabel, maxLines = 1)
            }
            Button(
                onClick = onPrimaryClick,
                colors = primaryColors,
                modifier = Modifier
                    .weight(1f)
                    .height(Dimens.buttonHeight)
                    .let { if (primaryTestTag != null) it.testTag(primaryTestTag) else it }
            ) {
                Text(text = primaryLabel, maxLines = 1)
            }
        }
    }
}

/**
 * Confirmation/rationale dialog that stacks its primary + cancel buttons full-width on phones
 * (< 720dp) and lays them side-by-side on wider screens (>= 720dp).
 */
@Composable
fun KomzActionDialog(
    title: String,
    body: String,
    primaryLabel: String,
    onPrimaryClick: () -> Unit,
    secondaryLabel: String,
    onDismiss: () -> Unit,
    isDestructive: Boolean = false
) {
    Dialog(onDismissRequest = onDismiss) {
        Surface(
            shape = MaterialTheme.shapes.extraLarge,
            color = MaterialTheme.colorScheme.surface,
            tonalElevation = 6.dp,
            border = BorderStroke(1.dp, KomzThemeTokens.colors.border),
            modifier = Modifier
                .fillMaxWidth()
                .widthIn(max = Dimens.sheetMaxWidth)
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(Dimens.space6),
                verticalArrangement = Arrangement.spacedBy(Dimens.space4)
            ) {
                Text(
                    text = title,
                    style = MaterialTheme.typography.titleLarge
                )
                Text(
                    text = body,
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                AdaptiveActionPair(
                    primaryLabel = primaryLabel,
                    onPrimaryClick = onPrimaryClick,
                    secondaryLabel = secondaryLabel,
                    onSecondaryClick = onDismiss,
                    isDestructive = isDestructive
                )
            }
        }
    }
}

@Composable
fun PrivacyDialog(onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.privacy_title)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Dimens.space3)
            ) {
                PrivacyPoint(
                    title = stringResource(R.string.privacy_point_offline_title),
                    body = stringResource(R.string.privacy_point_offline_body)
                )
                PrivacyPoint(
                    title = stringResource(R.string.privacy_point_no_tracking_title),
                    body = stringResource(R.string.privacy_point_no_tracking_body)
                )
                PrivacyPoint(
                    title = stringResource(R.string.privacy_point_network_title),
                    body = stringResource(R.string.privacy_point_network_body)
                )
                PrivacyPoint(
                    title = stringResource(R.string.privacy_point_dataset_title),
                    body = stringResource(R.string.privacy_point_dataset_body)
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.privacy_close))
            }
        }
    )
}

@Composable
private fun PrivacyPoint(title: String, body: String) {
    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space1)) {
        Text(
            text = title,
            style = MaterialTheme.typography.titleMedium
        )
        Text(
            text = body,
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

@Composable
fun AboutDialog(onDismiss: () -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.settings_about_title)) },
        text = {
            Column(
                modifier = Modifier.verticalScroll(rememberScrollState()),
                verticalArrangement = Arrangement.spacedBy(Dimens.space3)
            ) {
                Text(
                    text = stringResource(R.string.settings_about_version, BuildConfig.VERSION_NAME),
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.primary
                )
                Text(
                    text = stringResource(R.string.settings_about_body),
                    style = MaterialTheme.typography.bodyMedium
                )
                Text(
                    text = stringResource(R.string.settings_licenses_body),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        },
        confirmButton = {
            TextButton(onClick = onDismiss) {
                Text(stringResource(R.string.privacy_close))
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FeedbackSheet(
    item: TranscriptionEntity,
    initialRating: String,
    feedbackServerConfigured: Boolean,
    onOpenPrivacy: () -> Unit,
    onDismiss: () -> Unit,
    onSubmit: (rating: String, correctedText: String?, consentAccepted: Boolean) -> Unit
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var rating by rememberSaveable(item.id, initialRating) { mutableStateOf(initialRating) }
    var correctedText by rememberSaveable(item.id) { mutableStateOf(item.text) }
    // Consent checkbox MUST be unchecked by default.
    var consentChecked by rememberSaveable(item.id) { mutableStateOf(false) }

    val hasAudio = remember(item.audioFilePath) {
        !item.audioFilePath.isNullOrBlank() && File(item.audioFilePath).isFile
    }
    val consentA11y = stringResource(R.string.a11y_consent_checkbox)

    ModalBottomSheet(
        onDismissRequest = onDismiss,
        sheetState = sheetState
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = Dimens.space6)
                .padding(bottom = Dimens.space8),
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(Dimens.space1)) {
                Text(
                    text = if (rating == FeedbackMetadata.RATING_GOOD) {
                        stringResource(R.string.feedback_sheet_title_good)
                    } else {
                        stringResource(R.string.feedback_sheet_title_bad)
                    },
                    style = MaterialTheme.typography.titleLarge
                )
                Text(
                    text = stringResource(R.string.feedback_sheet_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
            ) {
                FilterChip(
                    selected = rating == FeedbackMetadata.RATING_GOOD,
                    onClick = { rating = FeedbackMetadata.RATING_GOOD },
                    label = { Text(stringResource(R.string.feedback_thumb_up)) },
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Default.ThumbUp,
                            contentDescription = null,
                            modifier = Modifier.size(Dimens.iconSm)
                        )
                    },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("feedback_rating_good")
                )
                FilterChip(
                    selected = rating == FeedbackMetadata.RATING_BAD,
                    onClick = { rating = FeedbackMetadata.RATING_BAD },
                    label = { Text(stringResource(R.string.feedback_thumb_down)) },
                    leadingIcon = {
                        Icon(
                            imageVector = Icons.Default.ThumbDown,
                            contentDescription = null,
                            modifier = Modifier.size(Dimens.iconSm)
                        )
                    },
                    modifier = Modifier
                        .weight(1f)
                        .testTag("feedback_rating_bad")
                )
            }

            OutlinedTextField(
                value = correctedText,
                onValueChange = { correctedText = it },
                label = { Text(stringResource(R.string.feedback_correct_text_label)) },
                placeholder = { Text(stringResource(R.string.feedback_correct_text_placeholder)) },
                minLines = 3,
                maxLines = 6,
                modifier = Modifier
                    .fillMaxWidth()
                    .testTag("feedback_corrected_field")
            )

            if (hasAudio) {
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = if (consentChecked) {
                        MaterialTheme.colorScheme.primaryContainer
                    } else {
                        MaterialTheme.colorScheme.surfaceVariant
                    },
                    border = BorderStroke(
                        width = 1.5.dp,
                        color = if (consentChecked) {
                            MaterialTheme.colorScheme.primary
                        } else {
                            KomzThemeTokens.colors.controlBorder
                        }
                    ),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(Dimens.space3),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                    ) {
                        Row(
                            verticalAlignment = Alignment.Top,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable(role = Role.Checkbox) {
                                    consentChecked = !consentChecked
                                }
                                .testTag("feedback_consent_row")
                        ) {
                            Checkbox(
                                checked = consentChecked,
                                onCheckedChange = { consentChecked = it },
                                modifier = Modifier
                                    .semantics { contentDescription = consentA11y }
                                    .testTag("feedback_consent_checkbox")
                            )
                            Spacer(modifier = Modifier.width(Dimens.space2))
                            Text(
                                text = stringResource(R.string.feedback_consent_label),
                                style = MaterialTheme.typography.bodyMedium,
                                modifier = Modifier.padding(top = Dimens.space2)
                            )
                        }

                        TextButton(
                            onClick = onOpenPrivacy,
                            modifier = Modifier.padding(start = Dimens.space10)
                        ) {
                            Text(
                                text = stringResource(R.string.feedback_consent_privacy_link),
                                textDecoration = TextDecoration.Underline
                            )
                        }
                    }
                }

                if (consentChecked && !feedbackServerConfigured) {
                    Surface(
                        shape = MaterialTheme.shapes.small,
                        color = KomzThemeTokens.colors.warningSubtle,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text(
                            text = stringResource(R.string.feedback_status_unconfigured_body),
                            style = MaterialTheme.typography.bodyMedium,
                            color = KomzThemeTokens.colors.onWarningSubtle,
                            modifier = Modifier.padding(Dimens.space3)
                        )
                    }
                } else if (!consentChecked) {
                    Text(
                        text = stringResource(R.string.feedback_consent_local_note),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            } else {
                Text(
                    text = stringResource(R.string.feedback_audio_unavailable),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            AdaptiveActionPair(
                primaryLabel = if (hasAudio && consentChecked) {
                    stringResource(R.string.feedback_send)
                } else {
                    stringResource(R.string.feedback_save_local)
                },
                onPrimaryClick = {
                    onSubmit(
                        rating,
                        correctedText,
                        hasAudio && consentChecked
                    )
                    onDismiss()
                },
                secondaryLabel = stringResource(R.string.feedback_cancel),
                onSecondaryClick = onDismiss,
                primaryTestTag = "feedback_submit_button"
            )
        }
    }
}

/**
 * Rounded pill badge matching `design/mockups/styles.css` (`.pill-accent` / `.pill-neutral`):
 * tinted accent container + accent text for the recommended pack, neutral surface-variant chip
 * for the secondary pack.
 */
@Composable
fun PackRecommendationPill(
    text: String,
    accented: Boolean,
    modifier: Modifier = Modifier
) {
    Surface(
        shape = RoundedCornerShape(Dimens.radiusFull),
        color = if (accented) {
            MaterialTheme.colorScheme.primaryContainer
        } else {
            MaterialTheme.colorScheme.surfaceVariant
        },
        modifier = modifier
    ) {
        Text(
            text = text,
            style = MaterialTheme.typography.labelMedium,
            fontWeight = FontWeight.SemiBold,
            color = if (accented) {
                MaterialTheme.colorScheme.onPrimaryContainer
            } else {
                MaterialTheme.colorScheme.onSurfaceVariant
            },
            maxLines = 1,
            modifier = Modifier.padding(
                horizontal = Dimens.space3,
                vertical = Dimens.space1
            )
        )
    }
}

@Composable
fun ModelPackCard(
    pack: ModelPack,
    installed: InstalledModelPack?,
    isActive: Boolean,
    downloadProgress: ModelDownloadProgress?,
    onDownload: () -> Unit,
    onCancelDownload: () -> Unit,
    onSetActive: () -> Unit,
    onDelete: (() -> Unit)? = null
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    val isDownloading = downloadProgress?.phase == DownloadPhase.DOWNLOADING ||
        downloadProgress?.phase == DownloadPhase.EXTRACTING
    val isFailedOrCancelled = downloadProgress?.phase == DownloadPhase.FAILED ||
        downloadProgress?.phase == DownloadPhase.CANCELLED

    val uiLanguage = UiFormatters.currentLanguage(context)
    val displayName = pack.localizedName(uiLanguage)
    val description = when (pack.id) {
        ModelCatalogRepository.LIGHT_PACK_ID -> stringResource(R.string.packs_light_description)
        ModelCatalogRepository.PRO_PACK_ID -> stringResource(R.string.packs_pro_description)
        else -> "${pack.language.uppercase()} · ${UiFormatters.formatBytes(context, pack.downloadSize)}"
    }

    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = if (isActive) {
                MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f)
            } else {
                MaterialTheme.colorScheme.surface
            }
        ),
        border = BorderStroke(
            width = if (isActive) 1.5.dp else 1.dp,
            color = if (isActive) MaterialTheme.colorScheme.primary else extraColors.border
        )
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
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = displayName,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    Spacer(modifier = Modifier.height(Dimens.space1))
                    Text(
                        text = description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                if (isActive) {
                    AssistChip(
                        onClick = {},
                        enabled = false,
                        label = { Text(stringResource(R.string.packs_status_active)) },
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = extraColors.success,
                                modifier = Modifier.size(Dimens.iconSm)
                            )
                        }
                    )
                }
            }

            if (pack.isRecommendedForMobile) {
                PackRecommendationPill(
                    text = stringResource(R.string.packs_light_badge),
                    accented = true
                )
            } else if (pack.recommendedFor.any { it.equals("desktop", ignoreCase = true) }) {
                PackRecommendationPill(
                    text = stringResource(R.string.packs_pro_badge),
                    accented = false
                )
            }

            when {
                isDownloading -> {
                    val phase = downloadProgress!!.phase
                    if (phase == DownloadPhase.EXTRACTING) {
                        Text(
                            text = stringResource(R.string.onboarding_downloading_verifying),
                            style = MaterialTheme.typography.bodyMedium
                        )
                        LinearProgressIndicator(
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(Dimens.progressBarHeight)
                        )
                    } else {
                        val percent = (downloadProgress.fraction * 100f).toInt().coerceIn(0, 100)
                        val progressA11y = stringResource(R.string.a11y_download_progress, percent)
                        Text(
                            text = stringResource(
                                R.string.onboarding_downloading_progress,
                                UiFormatters.formatBytes(context, downloadProgress.downloadedBytes),
                                UiFormatters.formatBytes(context, downloadProgress.totalBytes),
                                percent
                            ),
                            style = MaterialTheme.typography.bodyMedium
                        )
                        LinearProgressIndicator(
                            progress = { downloadProgress.fraction },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(Dimens.progressBarHeight)
                                .semantics { contentDescription = progressA11y }
                        )
                    }
                    OutlinedButton(
                        onClick = onCancelDownload,
                        border = BorderStroke(1.5.dp, extraColors.controlBorder),
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(Dimens.minTouchTarget)
                    ) {
                        Icon(Icons.Default.Close, contentDescription = null, modifier = Modifier.size(Dimens.iconSm))
                        Spacer(modifier = Modifier.width(Dimens.space2))
                        Text(stringResource(R.string.packs_action_cancel))
                    }
                }
                installed != null -> {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        if (!isActive) {
                            FilledTonalButton(
                                onClick = onSetActive,
                                modifier = Modifier
                                    .weight(1f)
                                    .height(Dimens.minTouchTarget)
                            ) {
                                Text(stringResource(R.string.packs_action_set_active))
                            }
                        } else {
                            Text(
                                text = "${stringResource(R.string.packs_status_installed)} (${UiFormatters.formatBytes(context, installed.diskSizeBytes)})",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.weight(1f)
                            )
                        }
                        if (onDelete != null) {
                            IconButton(onClick = onDelete) {
                                Icon(
                                    imageVector = Icons.Default.Delete,
                                    contentDescription = stringResource(R.string.packs_action_delete),
                                    tint = MaterialTheme.colorScheme.error
                                )
                            }
                        }
                    }
                }
                else -> {
                    if (isFailedOrCancelled) {
                        val msg = downloadProgress?.errorMessage
                            ?: stringResource(R.string.errors_download_failed_body)
                        Text(
                            text = msg,
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.error
                        )
                    }
                    Button(
                        onClick = onDownload,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(Dimens.buttonHeight)
                    ) {
                        Icon(
                            imageVector = if (isFailedOrCancelled) Icons.Default.Refresh else Icons.Default.Download,
                            contentDescription = null,
                            modifier = Modifier.size(Dimens.iconSm)
                        )
                        Spacer(modifier = Modifier.width(Dimens.space2))
                        Text(
                            if (isFailedOrCancelled) {
                                stringResource(R.string.packs_action_retry)
                            } else {
                                stringResource(
                                    R.string.packs_action_download,
                                    UiFormatters.formatBytes(context, pack.downloadSize)
                                )
                            }
                        )
                    }
                }
            }
        }
    }
}
