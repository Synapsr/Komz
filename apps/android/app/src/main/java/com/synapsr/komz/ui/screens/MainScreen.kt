package com.synapsr.komz.ui.screens

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AudioFile
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.ThumbDown
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material.icons.filled.VerifiedUser
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledIconButton
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import com.synapsr.komz.R
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.history.TranscriptionEntity
import com.synapsr.komz.ui.CapturePhase
import com.synapsr.komz.ui.CaptureUiState
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens
import kotlin.math.abs

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun MainScreen(
    captureState: CaptureUiState,
    modelsState: ModelsUiState,
    feedbackServerConfigured: Boolean,
    snackbarHostState: SnackbarHostState,
    onStartRecording: () -> Unit,
    onStopRecording: () -> Unit,
    onImportAudioUri: (Uri) -> Unit,
    onCancelImport: () -> Unit,
    onResetForNewRecording: () -> Unit,
    onSubmitFeedback: (item: TranscriptionEntity, rating: String, correctedText: String?, consent: Boolean) -> Unit,
    onOpenSettings: () -> Unit,
    bottomBar: @Composable () -> Unit = {}
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors

    val reducedMotion = remember(context) {
        runCatching {
            Settings.Global.getFloat(
                context.contentResolver,
                Settings.Global.ANIMATOR_DURATION_SCALE,
                1f
            ) == 0f
        }.getOrDefault(false)
    }

    var showMicRationale by rememberSaveable { mutableStateOf(false) }
    var showMicSettingsDialog by rememberSaveable { mutableStateOf(false) }
    var feedbackSheetRating by rememberSaveable { mutableStateOf<String?>(null) }
    var showPrivacyDialog by rememberSaveable { mutableStateOf(false) }

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            onStartRecording()
        } else {
            showMicSettingsDialog = true
        }
    }

    val audioPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            onImportAudioUri(uri)
        }
    }

    fun requestRecordStart() {
        val granted = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        if (granted) {
            onStartRecording()
        } else {
            showMicRationale = true
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text(
                        text = stringResource(R.string.main_app_name),
                        fontWeight = FontWeight.Bold
                    )
                },
                actions = {
                    Surface(
                        shape = RoundedCornerShape(Dimens.radiusFull),
                        color = extraColors.successSubtle,
                        modifier = Modifier.padding(end = Dimens.space4)
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(Dimens.space1),
                            modifier = Modifier.padding(
                                horizontal = Dimens.space3,
                                vertical = Dimens.space1
                            )
                        ) {
                            Icon(
                                imageVector = Icons.Default.VerifiedUser,
                                contentDescription = null,
                                tint = extraColors.onSuccessSubtle,
                                modifier = Modifier.size(Dimens.iconSm)
                            )
                            Text(
                                text = stringResource(R.string.main_offline_badge),
                                style = MaterialTheme.typography.labelMedium,
                                color = extraColors.onSuccessSubtle
                            )
                        }
                    }
                }
            )
        },
        bottomBar = bottomBar,
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = Dimens.space5, vertical = Dimens.space3),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(Dimens.space5)
        ) {
            // Active model indicator or missing-model banner
            val activePack = modelsState.activePack
            if (activePack != null) {
                AssistChip(
                    onClick = onOpenSettings,
                    label = {
                        Text(
                            text = stringResource(
                                R.string.main_active_pack,
                                activePack.config.localizedName()
                            ),
                            maxLines = 1
                        )
                    }
                )
            } else {
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = MaterialTheme.colorScheme.errorContainer,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(Dimens.space4),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                    ) {
                        Text(
                            text = stringResource(R.string.packs_none_installed),
                            style = MaterialTheme.typography.titleMedium,
                            color = MaterialTheme.colorScheme.onErrorContainer
                        )
                        FilledTonalButton(onClick = onOpenSettings) {
                            Text(stringResource(R.string.packs_none_installed_cta))
                        }
                    }
                }
            }

            // Progressive transcript / result card
            val hasTranscript = captureState.transcript.isNotEmpty()
            val isRecording = captureState.phase == CapturePhase.RECORDING
            val isImporting = captureState.phase == CapturePhase.IMPORTING
            val isBusy = captureState.phase != CapturePhase.IDLE

            if (hasTranscript || captureState.noSpeechDetected || isRecording) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    shape = MaterialTheme.shapes.large,
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    ),
                    border = BorderStroke(1.dp, extraColors.border)
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(Dimens.cardPadding),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space4)
                    ) {
                        Text(
                            text = stringResource(R.string.result_title),
                            style = MaterialTheme.typography.labelLarge,
                            color = MaterialTheme.colorScheme.primary
                        )

                        when {
                            hasTranscript -> {
                                // Display model output EXACTLY inside a SelectionContainer
                                SelectionContainer {
                                    Text(
                                        text = captureState.transcript,
                                        style = MaterialTheme.typography.bodyLarge,
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .testTag("transcript_text")
                                    )
                                }
                            }
                            isRecording -> {
                                Text(
                                    text = stringResource(R.string.recording_live_placeholder),
                                    style = MaterialTheme.typography.bodyLarge,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            else -> {
                                Text(
                                    text = stringResource(R.string.result_empty_speech),
                                    style = MaterialTheme.typography.bodyLarge,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        if (!isBusy && hasTranscript) {
                            val copyA11y = stringResource(R.string.a11y_copy_transcript)
                            val shareA11y = stringResource(R.string.a11y_share_transcript)

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
                            ) {
                                Button(
                                    onClick = {
                                        UiFormatters.copyToClipboard(context, captureState.transcript)
                                    },
                                    modifier = Modifier
                                        .weight(1.4f)
                                        .height(Dimens.buttonHeight)
                                        .semantics { contentDescription = copyA11y }
                                        .testTag("copy_transcript_button")
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.ContentCopy,
                                        contentDescription = null,
                                        modifier = Modifier.size(Dimens.iconSm)
                                    )
                                    Spacer(modifier = Modifier.width(Dimens.space2))
                                    Text(stringResource(R.string.result_copy))
                                }

                                FilledTonalButton(
                                    onClick = {
                                        UiFormatters.shareText(context, captureState.transcript)
                                    },
                                    modifier = Modifier
                                        .weight(1f)
                                        .height(Dimens.buttonHeight)
                                        .semantics { contentDescription = shareA11y }
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Share,
                                        contentDescription = null,
                                        modifier = Modifier.size(Dimens.iconSm)
                                    )
                                    Spacer(modifier = Modifier.width(Dimens.space2))
                                    Text(stringResource(R.string.result_share))
                                }
                            }

                            OutlinedButton(
                                onClick = onResetForNewRecording,
                                border = BorderStroke(1.5.dp, extraColors.controlBorder),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(Dimens.minTouchTarget)
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Refresh,
                                    contentDescription = null,
                                    modifier = Modifier.size(Dimens.iconSm)
                                )
                                Spacer(modifier = Modifier.width(Dimens.space2))
                                Text(stringResource(R.string.result_new_recording))
                            }
                        }
                    }
                }
            }

            // Feedback prompt directly under a finished transcript result (design/README.md §6):
            // hairline border separator + two equal-width outlined buttons with icon + text
            val activeResult = captureState.activeResult
            if (!isBusy && activeResult != null) {
                Column(
                    modifier = Modifier.fillMaxWidth(),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space3)
                ) {
                    HorizontalDivider(color = extraColors.border)
                    Text(
                        text = if (activeResult.localRating != null) {
                            stringResource(R.string.feedback_sheet_title_good)
                        } else {
                            stringResource(R.string.feedback_prompt)
                        },
                        style = MaterialTheme.typography.titleMedium
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
                    ) {
                        val goodSelected = activeResult.localRating == FeedbackMetadata.RATING_GOOD
                        val badSelected = activeResult.localRating == FeedbackMetadata.RATING_BAD
                        val goodA11y = stringResource(R.string.a11y_feedback_good)
                        val badA11y = stringResource(R.string.a11y_feedback_bad)

                        OutlinedButton(
                            onClick = { feedbackSheetRating = FeedbackMetadata.RATING_GOOD },
                            border = BorderStroke(
                                1.5.dp,
                                if (goodSelected) extraColors.success else extraColors.controlBorder
                            ),
                            contentPadding = PaddingValues(horizontal = Dimens.space3),
                            modifier = Modifier
                                .weight(1f)
                                .height(Dimens.buttonHeight)
                                .semantics { contentDescription = goodA11y }
                                .testTag("feedback_thumb_up")
                        ) {
                            Icon(
                                imageVector = Icons.Default.ThumbUp,
                                contentDescription = null,
                                tint = if (goodSelected) extraColors.success else MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(Dimens.iconSm)
                            )
                            Spacer(modifier = Modifier.width(Dimens.space2))
                            Text(stringResource(R.string.feedback_thumb_up))
                        }

                        OutlinedButton(
                            onClick = { feedbackSheetRating = FeedbackMetadata.RATING_BAD },
                            border = BorderStroke(
                                1.5.dp,
                                if (badSelected) MaterialTheme.colorScheme.error else extraColors.controlBorder
                            ),
                            contentPadding = PaddingValues(horizontal = Dimens.space3),
                            modifier = Modifier
                                .weight(1f)
                                .height(Dimens.buttonHeight)
                                .semantics { contentDescription = badA11y }
                                .testTag("feedback_thumb_down")
                        ) {
                            Icon(
                                imageVector = Icons.Default.ThumbDown,
                                contentDescription = null,
                                tint = if (badSelected) MaterialTheme.colorScheme.error else MaterialTheme.colorScheme.onSurface,
                                modifier = Modifier.size(Dimens.iconSm)
                            )
                            Spacer(modifier = Modifier.width(Dimens.space2))
                            Text(stringResource(R.string.feedback_thumb_down))
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(Dimens.space2))

            // Primary capture area: big round record button + 14-bar level meter + tabular timer
            when (captureState.phase) {
                CapturePhase.LOADING_MODEL -> {
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(Dimens.space3),
                        modifier = Modifier.padding(vertical = Dimens.space6)
                    ) {
                        CircularProgressIndicator()
                        Text(
                            text = stringResource(R.string.packs_loading),
                            style = MaterialTheme.typography.bodyLarge
                        )
                    }
                }
                CapturePhase.FINALIZING -> {
                    val processingA11y = stringResource(R.string.a11y_record_button_processing)
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(Dimens.space3),
                        modifier = Modifier
                            .padding(vertical = Dimens.space6)
                            .semantics { contentDescription = processingA11y }
                    ) {
                        Surface(
                            shape = CircleShape,
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            border = BorderStroke(1.5.dp, extraColors.controlBorder),
                            modifier = Modifier.size(Dimens.recordButton)
                        ) {
                            Box(contentAlignment = Alignment.Center) {
                                CircularProgressIndicator(color = MaterialTheme.colorScheme.primary)
                            }
                        }
                        Text(
                            text = stringResource(R.string.recording_status_finalizing),
                            style = MaterialTheme.typography.bodyLarge
                        )
                    }
                }
                CapturePhase.IMPORTING -> {
                    val pct = (captureState.importProgress * 100f).toInt().coerceIn(0, 100)
                    Column(
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(Dimens.space3),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(vertical = Dimens.space4)
                    ) {
                        Text(
                            text = stringResource(R.string.import_progress, pct),
                            style = MaterialTheme.typography.titleMedium
                        )
                        LinearProgressIndicator(
                            progress = { captureState.importProgress.coerceIn(0f, 1f) },
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(Dimens.progressBarHeight)
                        )
                        OutlinedButton(
                            onClick = onCancelImport,
                            border = BorderStroke(1.5.dp, extraColors.controlBorder),
                            modifier = Modifier.height(Dimens.minTouchTarget)
                        ) {
                            Text(stringResource(R.string.import_cancel))
                        }
                    }
                }
                else -> {
                    val animatedLevel by animateFloatAsState(
                        targetValue = if (isRecording) captureState.liveLevel else 0f,
                        animationSpec = tween(
                            durationMillis = if (reducedMotion) Dimens.durationInstantMs else Dimens.durationFastMs
                        ),
                        label = "micLevel"
                    )
                    val recordButtonCd = if (isRecording) {
                        stringResource(R.string.a11y_record_button_stop)
                    } else {
                        stringResource(R.string.a11y_record_button_start)
                    }

                    // Tabular timer & 14-bar pill live level meter during recording
                    if (isRecording) {
                        val formattedTimer = UiFormatters.formatDuration(captureState.elapsedMs)
                        val timerA11y = stringResource(R.string.a11y_recording_timer, formattedTimer)
                        Text(
                            text = formattedTimer,
                            style = MaterialTheme.typography.titleLarge.copy(
                                fontFeatureSettings = "tnum"
                            ),
                            modifier = Modifier.semantics { contentDescription = timerA11y }
                        )
                        LiveLevelMeterBars(level = animatedLevel)
                        Text(
                            text = stringResource(R.string.recording_status_listening),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    // Big round record/stop button (96dp) with 116dp breathing ring (design/README.md §1)
                    val pulseScale = if (isRecording && !reducedMotion) {
                        val transition = rememberInfiniteTransition(label = "recordPulse")
                        val animated by transition.animateFloat(
                            initialValue = 1.0f,
                            targetValue = 1.08f,
                            animationSpec = infiniteRepeatable(
                                animation = tween(durationMillis = Dimens.durationPulseMs),
                                repeatMode = RepeatMode.Reverse
                            ),
                            label = "pulseScale"
                        )
                        animated
                    } else {
                        1.0f
                    }

                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.size(Dimens.recordButtonRing + Dimens.space4)
                    ) {
                        if (isRecording) {
                            Box(
                                modifier = Modifier
                                    .size(Dimens.recordButtonRing)
                                    .scale(pulseScale)
                                    .clip(CircleShape)
                                    .background(extraColors.recordingSubtle)
                                    .border(2.dp, extraColors.recording, CircleShape)
                            )
                        }
                        FilledIconButton(
                            onClick = {
                                if (isRecording) {
                                    onStopRecording()
                                } else {
                                    requestRecordStart()
                                }
                            },
                            enabled = activePack != null,
                            shape = CircleShape,
                            colors = IconButtonDefaults.filledIconButtonColors(
                                containerColor = if (isRecording) {
                                    extraColors.recording
                                } else {
                                    MaterialTheme.colorScheme.primary
                                },
                                contentColor = if (isRecording) {
                                    extraColors.onRecording
                                } else {
                                    MaterialTheme.colorScheme.onPrimary
                                }
                            ),
                            modifier = Modifier
                                .size(Dimens.recordButton)
                                .semantics { contentDescription = recordButtonCd }
                                .testTag("record_button")
                        ) {
                            if (isRecording) {
                                Box(
                                    modifier = Modifier
                                        .size(Dimens.recordButtonStop)
                                        .clip(RoundedCornerShape(Dimens.radiusSm))
                                        .background(extraColors.onRecording)
                                )
                            } else {
                                Icon(
                                    imageVector = Icons.Default.Mic,
                                    contentDescription = null,
                                    modifier = Modifier.size(Dimens.iconLg)
                                )
                            }
                        }
                    }

                    Text(
                        text = if (isRecording) {
                            stringResource(R.string.recording_stop_button)
                        } else {
                            stringResource(R.string.main_idle_hint)
                        },
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center
                    )

                    if (!isRecording) {
                        val importA11y = stringResource(R.string.a11y_import_audio)
                        OutlinedButton(
                            onClick = { audioPickerLauncher.launch(arrayOf("audio/*")) },
                            enabled = activePack != null && !isImporting,
                            border = BorderStroke(1.5.dp, extraColors.controlBorder),
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(Dimens.buttonHeight)
                                .semantics { contentDescription = importA11y }
                                .testTag("import_audio_button")
                        ) {
                            Icon(
                                imageVector = Icons.Default.AudioFile,
                                contentDescription = null,
                                modifier = Modifier.size(Dimens.iconSm)
                            )
                            Spacer(modifier = Modifier.width(Dimens.space2))
                            Text(
                                text = stringResource(R.string.main_import_button),
                                style = MaterialTheme.typography.labelLarge
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(Dimens.space4))
        }
    }

    if (showMicRationale) {
        AlertDialog(
            onDismissRequest = { showMicRationale = false },
            title = { Text(stringResource(R.string.permissions_mic_rationale_title)) },
            text = { Text(stringResource(R.string.permissions_mic_rationale_body)) },
            confirmButton = {
                Button(
                    onClick = {
                        showMicRationale = false
                        micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    }
                ) {
                    Text(stringResource(R.string.permissions_mic_allow))
                }
            },
            dismissButton = {
                TextButton(onClick = { showMicRationale = false }) {
                    Text(stringResource(R.string.feedback_cancel))
                }
            }
        )
    }

    if (showMicSettingsDialog) {
        AlertDialog(
            onDismissRequest = { showMicSettingsDialog = false },
            title = { Text(stringResource(R.string.errors_mic_denied_title)) },
            text = { Text(stringResource(R.string.errors_mic_denied_body)) },
            confirmButton = {
                Button(
                    onClick = {
                        showMicSettingsDialog = false
                        val intent = Intent(
                            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.fromParts("package", context.packageName, null)
                        )
                        context.startActivity(intent)
                    }
                ) {
                    Text(stringResource(R.string.errors_mic_denied_action))
                }
            },
            dismissButton = {
                TextButton(onClick = { showMicSettingsDialog = false }) {
                    Text(stringResource(R.string.errors_dismiss))
                }
            }
        )
    }

    val currentResult = captureState.activeResult
    val openRating = feedbackSheetRating
    if (currentResult != null && openRating != null) {
        FeedbackSheet(
            item = currentResult,
            initialRating = openRating,
            feedbackServerConfigured = feedbackServerConfigured,
            onOpenPrivacy = { showPrivacyDialog = true },
            onDismiss = { feedbackSheetRating = null },
            onSubmit = { rating, corrected, consent ->
                onSubmitFeedback(currentResult, rating, corrected, consent)
            }
        )
    }

    if (showPrivacyDialog) {
        PrivacyDialog(onDismiss = { showPrivacyDialog = false })
    }
}

/**
 * 14-bar centered pill live audio level meter following design/README.md §2:
 * height 48dp, bar width 6dp, bar gap 4dp, using meterInactive / meterActive / meterPeak (> 85%).
 */
@Composable
private fun LiveLevelMeterBars(level: Float) {
    val extraColors = KomzThemeTokens.colors
    val meterCd = stringResource(R.string.a11y_level_meter)
    val barCount = 14
    val center = (barCount - 1) / 2f

    Row(
        horizontalArrangement = Arrangement.spacedBy(Dimens.levelMeterBarGap),
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .height(Dimens.levelMeterHeight)
            .semantics(mergeDescendants = true) { contentDescription = meterCd }
    ) {
        for (i in 0 until barCount) {
            val distanceNorm = abs(i - center) / center // 0 at center, 1 at edges
            val envelope = (1f - distanceNorm * 0.65f)
            val barFill = (level * envelope).coerceIn(0f, 1f)
            val minFraction = 0.16f
            val heightFraction = (minFraction + barFill * (1f - minFraction)).coerceIn(minFraction, 1f)

            val barColor = when {
                level < 0.04f -> extraColors.meterInactive
                level > 0.85f && distanceNorm < 0.35f -> extraColors.meterPeak
                barFill > 0.08f -> extraColors.meterActive
                else -> extraColors.meterInactive
            }

            Box(
                modifier = Modifier
                    .width(Dimens.levelMeterBarWidth)
                    .height(Dimens.levelMeterHeight * heightFraction)
                    .clip(RoundedCornerShape(Dimens.radiusFull))
                    .background(barColor)
            )
        }
    }
}
