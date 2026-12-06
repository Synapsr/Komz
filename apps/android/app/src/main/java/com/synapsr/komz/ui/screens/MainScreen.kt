package com.synapsr.komz.ui.screens

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.InlineTextContent
import androidx.compose.foundation.text.appendInlineContent
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.Placeholder
import androidx.compose.ui.text.PlaceholderVerticalAlign
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import com.synapsr.komz.R
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.history.TranscriptionEntity
import com.synapsr.komz.ui.CapturePhase
import com.synapsr.komz.ui.CaptureUiState
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens
import kotlinx.coroutines.launch
import kotlin.math.abs

/**
 * Komz Design v2 Main Capture screen covering all four states:
 * 1. `main-idle`: minimal brand header, `104dp` monochrome Record button in subtle `144dp` ring,
 *    `Appuyez pour parler`, quiet `Importer un fichier` secondary pill.
 * 2. `recording-active`: top live coral dot + tabular `28sp` timer, full-page borderless `20sp`
 *    live transcript + sea-glass cursor, 19-bar sea-glass waveform, `96dp` sea-glass Stop orb in
 *    `148dp` grainy Komz Sky halo reacting to mic RMS.
 * 3. `importing-progress`: filename, `Transcription… XX %`, `6dp` sea-glass progress bar, live
 *    preview excerpt, `Annuler` secondary pill.
 * 4. `result`: quiet top bar (`Aujourd’hui · 00:18` + `+ Nouveau`), full-page borderless editorial
 *    text, dominant monochrome `Copier` pill + `52dp` circular Share icon, borderless inline
 *    feedback strip (`Bonne transcription ?` + two `48dp` circular thumbs buttons).
 */
@Composable
fun MainScreen(
    captureState: CaptureUiState,
    modelsState: ModelsUiState,
    darkTheme: Boolean = false,
    feedbackConsentGranted: Boolean = false,
    onSetFeedbackConsent: (Boolean) -> Unit = {},
    snackbarHostState: SnackbarHostState,
    onStartRecording: () -> Unit,
    onStopRecording: () -> Unit,
    onImportAudioUri: (Uri) -> Unit,
    onCancelImport: () -> Unit,
    onResetForNewRecording: () -> Unit,
    onSubmitFeedback: (item: TranscriptionEntity, rating: String, correctedText: String?, consent: Boolean) -> Unit,
    onFlushPendingFeedback: () -> Unit = {},
    onOpenSettings: () -> Unit,
    showKeyboardPromo: Boolean = false,
    onOpenKeyboardSetup: () -> Unit = {},
    onDismissKeyboardPromo: () -> Unit = {},
    bottomBar: @Composable () -> Unit = {},
    initialFeedbackRating: String? = null,
    staticSkyOverride: Boolean = false
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val copiedToast = stringResource(R.string.result_copied_toast)
    val activeResult = captureState.activeResult

    var showMicRationale by rememberSaveable { mutableStateOf(false) }
    var showMicSettingsDialog by rememberSaveable { mutableStateOf(false) }
    var pendingConsentRating by rememberSaveable(activeResult?.id, initialFeedbackRating) {
        mutableStateOf(initialFeedbackRating)
    }
    var showNegativeFollowup by rememberSaveable(activeResult?.id) { mutableStateOf(false) }
    var showCorrectionSheet by rememberSaveable(activeResult?.id) { mutableStateOf(false) }
    var feedbackSentRating by rememberSaveable(activeResult?.id) { mutableStateOf<String?>(null) }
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

    val hasResult = captureState.phase == CapturePhase.IDLE &&
        (captureState.transcript.isNotEmpty() || captureState.noSpeechDetected)
    val activePack = modelsState.activePack

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = bottomBar,
        snackbarHost = { KomzPillSnackbarHost(snackbarHostState) }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            when {
                captureState.phase == CapturePhase.RECORDING ||
                    captureState.phase == CapturePhase.FINALIZING -> {
                    RecordingActiveContent(
                        captureState = captureState,
                        darkTheme = darkTheme,
                        staticSkyOverride = staticSkyOverride,
                        onStopRecording = onStopRecording
                    )
                }

                captureState.phase == CapturePhase.IMPORTING -> {
                    ImportingProgressContent(
                        captureState = captureState,
                        onCancelImport = onCancelImport
                    )
                }

                hasResult -> {
                    ResultContent(
                        captureState = captureState,
                        feedbackSentRating = feedbackSentRating,
                        showNegativeFollowup = showNegativeFollowup,
                        onCopy = {
                            UiFormatters.copyToClipboard(context, captureState.transcript) {
                                scope.launch {
                                    snackbarHostState.currentSnackbarData?.dismiss()
                                    snackbarHostState.showSnackbar(
                                        message = copiedToast,
                                        duration = SnackbarDuration.Short
                                    )
                                }
                            }
                        },
                        onShare = { UiFormatters.shareText(context, captureState.transcript) },
                        onNewRecording = {
                            if (showNegativeFollowup) {
                                onFlushPendingFeedback()
                            }
                            onResetForNewRecording()
                        },
                        onThumbTap = { rating ->
                            val result = captureState.activeResult ?: return@ResultContent
                            if (!feedbackConsentGranted) {
                                pendingConsentRating = rating
                            } else {
                                onSubmitFeedback(result, rating, null, true)
                                feedbackSentRating = rating
                                showNegativeFollowup = (rating == FeedbackMetadata.RATING_BAD)
                            }
                        },
                        onOpenCorrection = { showCorrectionSheet = true },
                        onDismissFollowup = {
                            showNegativeFollowup = false
                            onFlushPendingFeedback()
                        }
                    )
                }

                activePack == null && captureState.phase != CapturePhase.LOADING_MODEL -> {
                    MissingModelContent(onOpenSettings = onOpenSettings)
                }

                else -> {
                    MainIdleContent(
                        isLoadingModel = captureState.phase == CapturePhase.LOADING_MODEL,
                        errorMessage = captureState.errorMessage,
                        showKeyboardPromo = showKeyboardPromo,
                        onOpenKeyboardSetup = onOpenKeyboardSetup,
                        onDismissKeyboardPromo = onDismissKeyboardPromo,
                        onStartRecording = ::requestRecordStart,
                        onImportAudio = { audioPickerLauncher.launch(arrayOf("audio/*")) }
                    )
                }
            }
        }
    }

    if (showMicRationale) {
        KomzActionDialog(
            title = stringResource(R.string.permissions_mic_rationale_title),
            body = stringResource(R.string.permissions_mic_rationale_body),
            primaryLabel = stringResource(R.string.permissions_mic_allow),
            onPrimaryClick = {
                showMicRationale = false
                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
            },
            secondaryLabel = stringResource(R.string.errors_dismiss),
            onSecondaryClick = { showMicRationale = false },
            onDismissRequest = { showMicRationale = false },
            iconRes = R.drawable.ic_ph_microphone
        )
    }

    if (showMicSettingsDialog) {
        KomzActionDialog(
            title = stringResource(R.string.errors_mic_denied_title),
            body = stringResource(R.string.errors_mic_denied_body),
            primaryLabel = stringResource(R.string.errors_mic_denied_action),
            onPrimaryClick = {
                showMicSettingsDialog = false
                val intent = Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", context.packageName, null)
                )
                context.startActivity(intent)
            },
            secondaryLabel = stringResource(R.string.main_import_button),
            onSecondaryClick = {
                showMicSettingsDialog = false
                audioPickerLauncher.launch(arrayOf("audio/*"))
            },
            onDismissRequest = { showMicSettingsDialog = false },
            primaryDestructive = false,
            iconRes = R.drawable.ic_ph_microphone_slash
        )
    }

    val pendingRating = pendingConsentRating
    if (pendingRating != null && activeResult != null) {
        FeedbackConsentSheet(
            onAcceptAndSend = {
                pendingConsentRating = null
                onSetFeedbackConsent(true)
                onSubmitFeedback(activeResult, pendingRating, null, true)
                feedbackSentRating = pendingRating
                showNegativeFollowup = (pendingRating == FeedbackMetadata.RATING_BAD)
            },
            onDismiss = { pendingConsentRating = null },
            onOpenPrivacy = { showPrivacyDialog = true }
        )
    }

    if (showCorrectionSheet && activeResult != null) {
        FeedbackCorrectionSheet(
            originalTranscript = activeResult.text,
            onSendCorrection = { corrected ->
                showCorrectionSheet = false
                showNegativeFollowup = false
                if (corrected.isNotBlank() && corrected != activeResult.text) {
                    onSubmitFeedback(activeResult, FeedbackMetadata.RATING_BAD, corrected, true)
                }
            },
            onDismiss = { showCorrectionSheet = false }
        )
    }

    if (showPrivacyDialog) {
        PrivacyDialog(onDismiss = { showPrivacyDialog = false })
    }
}

@Composable
private fun MainIdleContent(
    isLoadingModel: Boolean,
    errorMessage: String?,
    showKeyboardPromo: Boolean,
    onOpenKeyboardSetup: () -> Unit,
    onDismissKeyboardPromo: () -> Unit,
    onStartRecording: () -> Unit,
    onImportAudio: () -> Unit
) {
    val reducedMotion = rememberReducedMotion()
    val startA11y = stringResource(R.string.a11y_record_button_start)
    val importA11y = stringResource(R.string.a11y_import_audio)

    Column(
        modifier = Modifier.fillMaxSize()
    ) {
        KomzBrandTopBar()

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = Dimens.space6),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            if (!errorMessage.isNullOrBlank()) {
                Surface(
                    shape = RoundedCornerShape(Dimens.radiusMd),
                    color = MaterialTheme.colorScheme.errorContainer,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = Dimens.space6)
                ) {
                    Text(
                        text = errorMessage,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onErrorContainer,
                        textAlign = TextAlign.Center,
                        modifier = Modifier.padding(Dimens.space4)
                    )
                }
            }

            // 104dp monochrome Record button inside subtle 144dp neutral hairline ring
            val interactionSource = remember { MutableInteractionSource() }
            val pressed by interactionSource.collectIsPressedAsState()
            val scale by animateFloatAsState(
                targetValue = if (pressed && !reducedMotion && !isLoadingModel) 0.96f else 1f,
                animationSpec = tween(durationMillis = if (reducedMotion) 0 else Dimens.durationFastMs),
                label = "record_idle_scale"
            )

            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier.size(144.dp)
            ) {
                Surface(
                    shape = CircleShape,
                    color = Color.Transparent,
                    border = BorderStroke(
                        width = 1.dp,
                        color = MaterialTheme.colorScheme.onBackground.copy(alpha = 0.09f)
                    ),
                    modifier = Modifier.size(144.dp)
                ) {}

                Surface(
                    shape = CircleShape,
                    color = if (isLoadingModel) {
                        MaterialTheme.colorScheme.surfaceVariant
                    } else {
                        MaterialTheme.colorScheme.primary
                    },
                    contentColor = if (isLoadingModel) {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    } else {
                        MaterialTheme.colorScheme.onPrimary
                    },
                    shadowElevation = if (isLoadingModel) 0.dp else 10.dp,
                    modifier = Modifier
                        .size(Dimens.recordButtonIdle)
                        .scale(scale)
                        .clip(CircleShape)
                        .clickable(
                            enabled = !isLoadingModel,
                            role = Role.Button,
                            interactionSource = interactionSource,
                            indication = null,
                            onClick = onStartRecording
                        )
                        .semantics { contentDescription = startA11y }
                        .testTag("record_toggle_button")
                ) {
                    Box(contentAlignment = Alignment.Center) {
                        if (isLoadingModel) {
                            CircularProgressIndicator(
                                modifier = Modifier.size(Dimens.iconLg),
                                strokeWidth = 3.dp,
                                color = MaterialTheme.colorScheme.primary
                            )
                        } else {
                            Icon(
                                painter = painterResource(R.drawable.ic_ph_microphone_fill),
                                contentDescription = null,
                                modifier = Modifier.size(Dimens.iconLg)
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(Dimens.space5))

            Text(
                text = if (isLoadingModel) {
                    stringResource(R.string.packs_loading)
                } else {
                    stringResource(R.string.main_idle_hint)
                },
                style = MaterialTheme.typography.bodyLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                textAlign = TextAlign.Center
            )

            Spacer(modifier = Modifier.height(Dimens.space6))

            KomzSecondaryPillButton(
                text = stringResource(R.string.main_import_button),
                leadingIconRes = R.drawable.ic_ph_file_arrow_up,
                onClick = onImportAudio,
                enabled = !isLoadingModel,
                modifier = Modifier
                    .semantics { contentDescription = importA11y }
                    .testTag("import_audio_button")
            )
        }

        if (showKeyboardPromo && !isLoadingModel) {
            KeyboardPromoCard(
                onConfigure = onOpenKeyboardSetup,
                onDismiss = onDismissKeyboardPromo,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = Dimens.space6)
                    .padding(bottom = Dimens.space4)
            )
        }
    }
}

@Composable
private fun KeyboardPromoCard(
    onConfigure: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier
) {
    val extraColors = KomzThemeTokens.colors
    val dismissA11y = stringResource(R.string.errors_dismiss)

    Surface(
        shape = RoundedCornerShape(Dimens.radiusMd),
        color = MaterialTheme.colorScheme.surfaceVariant,
        border = BorderStroke(1.dp, extraColors.border),
        modifier = modifier.testTag("main_keyboard_promo_card")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = Dimens.space4, vertical = Dimens.space3),
            verticalArrangement = Arrangement.spacedBy(Dimens.space3)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.Top,
                horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
            ) {
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(38.dp)
                        .clip(CircleShape)
                        .background(extraColors.recordingSubtle)
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_ph_keyboard),
                        contentDescription = null,
                        tint = extraColors.signature,
                        modifier = Modifier.size(20.dp)
                    )
                }

                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    Text(
                        text = stringResource(R.string.keyboard_promo_title),
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = stringResource(R.string.keyboard_promo_subtitle),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .size(32.dp)
                        .clip(CircleShape)
                        .clickable(role = Role.Button, onClick = onDismiss)
                        .semantics { contentDescription = dismissA11y }
                        .testTag("main_keyboard_promo_dismiss")
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_ph_x),
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(16.dp)
                    )
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.End
            ) {
                Surface(
                    shape = RoundedCornerShape(Dimens.radiusFull),
                    color = MaterialTheme.colorScheme.primary,
                    contentColor = MaterialTheme.colorScheme.onPrimary,
                    modifier = Modifier
                        .clip(RoundedCornerShape(Dimens.radiusFull))
                        .clickable(role = Role.Button, onClick = onConfigure)
                        .testTag("main_keyboard_promo_cta")
                ) {
                    Text(
                        text = stringResource(R.string.keyboard_promo_cta),
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                        modifier = Modifier.padding(horizontal = Dimens.space4, vertical = Dimens.space2)
                    )
                }
            }
        }
    }
}

@Composable
private fun MissingModelContent(onOpenSettings: () -> Unit) {
    Column(modifier = Modifier.fillMaxSize()) {
        KomzBrandTopBar()
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = Dimens.space6),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(60.dp)
                    .clip(CircleShape)
                    .background(MaterialTheme.colorScheme.errorContainer)
            ) {
                Icon(
                    painter = painterResource(R.drawable.ic_ph_warning_circle),
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.error,
                    modifier = Modifier.size(28.dp)
                )
            }
            Spacer(modifier = Modifier.height(Dimens.space5))
            Text(
                text = stringResource(R.string.packs_none_installed),
                style = komzTitleStyle(),
                color = MaterialTheme.colorScheme.onBackground,
                textAlign = TextAlign.Center
            )
            Spacer(modifier = Modifier.height(Dimens.space6))
            KomzPrimaryPillButton(
                text = stringResource(R.string.errors_model_load_failed_action),
                onClick = onOpenSettings
            )
        }
    }
}

@Composable
private fun RecordingActiveContent(
    captureState: CaptureUiState,
    darkTheme: Boolean,
    staticSkyOverride: Boolean,
    onStopRecording: () -> Unit
) {
    val extraColors = KomzThemeTokens.colors
    val reducedMotion = rememberReducedMotion()
    val isFinalizing = captureState.phase == CapturePhase.FINALIZING
    val timerText = UiFormatters.formatDuration(captureState.elapsedMs)
    val timerA11y = stringResource(R.string.a11y_recording_timer, timerText)
    val stopA11y = if (isFinalizing) {
        stringResource(R.string.a11y_record_button_processing)
    } else {
        stringResource(R.string.a11y_record_button_stop)
    }

    val smoothLevel by animateFloatAsState(
        targetValue = captureState.liveLevel.coerceIn(0f, 1f),
        animationSpec = tween(durationMillis = if (reducedMotion) 0 else 70),
        label = "recording_rms_level"
    )

    val dotHaloAlpha = if (isFinalizing || reducedMotion || staticSkyOverride) {
        0.22f
    } else {
        val dotTransition = rememberInfiniteTransition(label = "live_dot_pulse")
        val animatedDotAlpha by dotTransition.animateFloat(
            initialValue = 0.14f,
            targetValue = 0.34f,
            animationSpec = infiniteRepeatable(
                animation = tween(
                    durationMillis = Dimens.durationPulseMs / 2,
                    easing = FastOutSlowInEasing
                ),
                repeatMode = RepeatMode.Reverse
            ),
            label = "live_dot_halo_alpha"
        )
        animatedDotAlpha
    }

    val committed = captureState.committedTranscript
    val provisional = captureState.provisionalTranscript
    val hasLiveText = committed.isNotEmpty() || provisional.isNotEmpty()
    val transcriptScrollState = rememberScrollState()

    LaunchedEffect(committed, provisional, transcriptScrollState.maxValue) {
        if (transcriptScrollState.maxValue > 0) {
            if (reducedMotion || staticSkyOverride) {
                transcriptScrollState.scrollTo(transcriptScrollState.maxValue)
            } else {
                transcriptScrollState.animateScrollTo(transcriptScrollState.maxValue)
            }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(horizontal = Dimens.space6)
            .padding(top = Dimens.space4, bottom = Dimens.space6),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        // Minimal live dot + tabular 28sp timer (no red pill box)
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
            modifier = Modifier
                .semantics(mergeDescendants = true) { contentDescription = timerA11y }
                .testTag("recording_timer")
        ) {
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .size(20.dp)
                    .clip(CircleShape)
                    .background(extraColors.recordingDot.copy(alpha = dotHaloAlpha))
            ) {
                Box(
                    modifier = Modifier
                        .size(9.dp)
                        .clip(CircleShape)
                        .background(extraColors.recordingDot)
                )
            }
            Text(
                text = timerText,
                style = KomzTimerTextStyle,
                color = MaterialTheme.colorScheme.onBackground
            )
        }

        Spacer(modifier = Modifier.height(Dimens.space6))

        // Borderless editorial two-tier live transcript directly on canvas:
        // committed finalized segments in textPrimary + provisional preview in textSecondary + pulsing signature cursor
        val textPrimary = MaterialTheme.colorScheme.onBackground
        val textSecondary = MaterialTheme.colorScheme.onSurfaceVariant
        val cursorId = "liveCursor"
        val inlineContent = mapOf(
            cursorId to InlineTextContent(
                Placeholder(
                    width = 6.sp,
                    height = 24.sp,
                    placeholderVerticalAlign = PlaceholderVerticalAlign.Center
                )
            ) {
                LiveSignatureCursor(
                    color = extraColors.signature,
                    reducedMotion = reducedMotion,
                    staticOverride = staticSkyOverride
                )
            }
        )

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(transcriptScrollState)
        ) {
            if (hasLiveText) {
                val annotated = buildAnnotatedString {
                    if (committed.isNotEmpty()) {
                        withStyle(SpanStyle(color = textPrimary)) {
                            append(committed)
                        }
                    }
                    if (provisional.isNotEmpty()) {
                        if (committed.isNotEmpty()) {
                            append(" ")
                        }
                        withStyle(SpanStyle(color = textSecondary)) {
                            append(provisional)
                        }
                    }
                    if (!isFinalizing) {
                        append(" ")
                        appendInlineContent(cursorId, "|")
                    }
                }
                Text(
                    text = annotated,
                    inlineContent = inlineContent,
                    style = KomzTranscriptTextStyle,
                    color = textPrimary,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("transcript_text")
                )
            } else if (isFinalizing) {
                Text(
                    text = stringResource(R.string.recording_status_finalizing),
                    style = KomzTranscriptTextStyle,
                    color = textSecondary,
                    modifier = Modifier.fillMaxWidth()
                )
            } else {
                val placeholder = stringResource(R.string.recording_live_placeholder)
                val annotatedPlaceholder = buildAnnotatedString {
                    withStyle(SpanStyle(color = textSecondary)) {
                        append(placeholder)
                    }
                    append(" ")
                    appendInlineContent(cursorId, "|")
                }
                Text(
                    text = annotatedPlaceholder,
                    inlineContent = inlineContent,
                    style = KomzTranscriptTextStyle,
                    color = textSecondary,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("recording_placeholder")
                )
            }
        }

        Spacer(modifier = Modifier.height(Dimens.space4))

        // 19-bar sea-glass waveform reacting to live mic RMS
        KomzVoiceWaveform(
            level = if (isFinalizing) 0.15f else smoothLevel,
            modifier = Modifier.padding(bottom = Dimens.space5)
        )

        // 96dp sea-glass Stop orb inside 148dp grainy Komz Sky halo
        val haloScale = if (reducedMotion || isFinalizing) 1f else (0.96f + smoothLevel * 0.10f)
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier.size(Dimens.recordButtonRing)
        ) {
            if (!isFinalizing) {
                KomzSkyHalo(
                    darkTheme = darkTheme,
                    intensity = smoothLevel,
                    staticFrameOverride = staticSkyOverride,
                    modifier = Modifier
                        .size(Dimens.recordButtonRing)
                        .scale(haloScale)
                        .clip(CircleShape)
                )
            }

            Surface(
                shape = CircleShape,
                color = if (isFinalizing) {
                    MaterialTheme.colorScheme.surfaceVariant
                } else {
                    extraColors.signature
                },
                contentColor = extraColors.onSignature,
                shadowElevation = if (isFinalizing) 0.dp else 8.dp,
                modifier = Modifier
                    .size(Dimens.recordButton)
                    .clip(CircleShape)
                    .clickable(
                        enabled = !isFinalizing,
                        role = Role.Button,
                        onClick = onStopRecording
                    )
                    .semantics { contentDescription = stopA11y }
                    .testTag("record_toggle_button")
            ) {
                Box(contentAlignment = Alignment.Center) {
                    if (isFinalizing) {
                        CircularProgressIndicator(
                            modifier = Modifier.size(Dimens.iconLg),
                            strokeWidth = 3.dp,
                            color = MaterialTheme.colorScheme.primary
                        )
                    } else {
                        Box(
                            modifier = Modifier
                                .size(Dimens.recordButtonStop)
                                .clip(RoundedCornerShape(7.dp))
                                .background(extraColors.onSignature)
                        )
                    }
                }
            }
        }
    }
}

/**
 * Gentle pulsing sea-glass cursor shown at the live insertion point during active dictation.
 * Renders statically when reduced motion or deterministic screenshot mode is active.
 */
@Composable
private fun LiveSignatureCursor(
    color: Color,
    reducedMotion: Boolean,
    staticOverride: Boolean
) {
    val cursorAlpha = if (reducedMotion || staticOverride) {
        1f
    } else {
        val transition = rememberInfiniteTransition(label = "live_cursor_pulse")
        val animatedAlpha by transition.animateFloat(
            initialValue = 1f,
            targetValue = 0.28f,
            animationSpec = infiniteRepeatable(
                animation = tween(
                    durationMillis = Dimens.durationPulseMs / 2,
                    easing = FastOutSlowInEasing
                ),
                repeatMode = RepeatMode.Reverse
            ),
            label = "live_cursor_alpha"
        )
        animatedAlpha
    }

    Box(
        modifier = Modifier
            .width(2.5.dp)
            .height(22.dp)
            .alpha(cursorAlpha)
            .clip(RoundedCornerShape(2.dp))
            .background(color)
    )
}

/**
 * 19-bar sea-glass waveform (`44dp` tall, `5dp` wide bars, `5dp` gap) matching
 * `design/mockups/png/recording-active-phone-*.png`.
 */
@Composable
private fun KomzVoiceWaveform(
    level: Float,
    modifier: Modifier = Modifier
) {
    val extraColors = KomzThemeTokens.colors
    val a11yLabel = stringResource(R.string.a11y_level_meter)
    val barCount = 19
    val center = (barCount - 1) / 2f
    val activeBrush = Brush.verticalGradient(
        colors = listOf(extraColors.signatureMist, extraColors.signature)
    )

    Row(
        horizontalArrangement = Arrangement.spacedBy(Dimens.levelMeterBarGap, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .fillMaxWidth()
            .height(Dimens.levelMeterHeight)
            .semantics { contentDescription = a11yLabel }
    ) {
        val clamped = level.coerceIn(0f, 1f)
        for (i in 0 until barCount) {
            val distNorm = abs(i - center) / center // 0 at center, 1 at edges
            val envelope = (1f - distNorm * 0.72f).coerceIn(0.18f, 1f)
            // Subtle deterministic organic variation across neighboring bars
            val wave = if (i % 3 == 0) 0.92f else if (i % 2 == 0) 0.76f else 1.0f
            val isOuterSilent = i < 2 || i >= barCount - 2
            val barFraction = if (isOuterSilent) {
                (0.18f + clamped * 0.14f * envelope).coerceIn(0.16f, 0.34f)
            } else {
                (0.22f + clamped * 0.78f * envelope * wave).coerceIn(0.20f, 1f)
            }
            val barHeight = Dimens.levelMeterHeight * barFraction
            Box(
                modifier = Modifier
                    .width(Dimens.levelMeterBarWidth)
                    .height(barHeight)
                    .clip(RoundedCornerShape(Dimens.radiusFull))
                    .then(
                        if (isOuterSilent || clamped < 0.04f) {
                            Modifier.background(extraColors.meterInactive)
                        } else {
                            Modifier.background(activeBrush)
                        }
                    )
            )
        }
    }
}

@Composable
private fun ImportingProgressContent(
    captureState: CaptureUiState,
    onCancelImport: () -> Unit
) {
    val percent = (captureState.importProgress * 100f).toInt().coerceIn(0, 100)
    Column(modifier = Modifier.fillMaxSize()) {
        KomzBrandTopBar()

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .padding(horizontal = Dimens.space6),
            verticalArrangement = Arrangement.Center
        ) {
            Text(
                text = stringResource(R.string.import_title),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(Dimens.space2))

            Text(
                text = stringResource(R.string.import_progress, percent),
                style = komzTitleStyle(),
                color = MaterialTheme.colorScheme.onBackground
            )

            Spacer(modifier = Modifier.height(Dimens.space4))

            KomzLinearProgressBar(progress = captureState.importProgress)

            if (captureState.transcript.isNotBlank()) {
                Spacer(modifier = Modifier.height(Dimens.space5))
                Text(
                    text = captureState.transcript,
                    style = KomzTranscriptTextStyle,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 4
                )
            }

            Spacer(modifier = Modifier.height(Dimens.space6))

            KomzSecondaryPillButton(
                text = stringResource(R.string.import_cancel),
                onClick = onCancelImport
            )
        }
    }
}

@Composable
private fun ResultContent(
    captureState: CaptureUiState,
    feedbackSentRating: String?,
    showNegativeFollowup: Boolean,
    onCopy: () -> Unit,
    onShare: () -> Unit,
    onNewRecording: () -> Unit,
    onThumbTap: (rating: String) -> Unit,
    onOpenCorrection: () -> Unit,
    onDismissFollowup: () -> Unit
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    val hasTranscript = captureState.transcript.isNotEmpty()
    val resultItem = captureState.activeResult
    val metaDay = UiFormatters.formatRelativeDay(
        context,
        resultItem?.createdAtEpochMs ?: System.currentTimeMillis()
    )
    val metaDuration = UiFormatters.formatDuration(
        resultItem?.durationMs ?: captureState.elapsedMs
    )

    val copyA11y = stringResource(R.string.a11y_copy_transcript)
    val shareA11y = stringResource(R.string.a11y_share_transcript)
    val goodA11y = stringResource(R.string.a11y_feedback_good)
    val badA11y = stringResource(R.string.a11y_feedback_bad)

    Column(
        modifier = Modifier
            .fillMaxSize()
            .statusBarsPadding()
            .padding(horizontal = Dimens.space6)
            .padding(top = Dimens.space4, bottom = Dimens.space4)
    ) {
        // Quiet top bar: "Aujourd’hui · 00:18" left, "+ Nouveau" right
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = stringResource(R.string.result_meta, metaDay, metaDuration),
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                modifier = Modifier
                    .clip(RoundedCornerShape(Dimens.radiusFull))
                    .clickable(role = Role.Button, onClick = onNewRecording)
                    .padding(horizontal = Dimens.space2, vertical = Dimens.space2)
                    .testTag("result_new_button")
            ) {
                Icon(
                    painter = painterResource(R.drawable.ic_ph_plus),
                    contentDescription = null,
                    tint = MaterialTheme.colorScheme.onBackground,
                    modifier = Modifier.size(18.dp)
                )
                Text(
                    text = stringResource(R.string.result_new_short),
                    style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                    color = MaterialTheme.colorScheme.onBackground
                )
            }
        }

        Spacer(modifier = Modifier.height(Dimens.space5))

        // Borderless full-page editorial transcript (20sp / 32sp, exact verbatim output)
        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
        ) {
            if (hasTranscript) {
                SelectionContainer {
                    Text(
                        text = captureState.transcript,
                        style = KomzTranscriptTextStyle,
                        color = MaterialTheme.colorScheme.onBackground,
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("transcript_text")
                    )
                }
            } else {
                Text(
                    text = stringResource(R.string.result_empty_speech),
                    style = KomzTranscriptTextStyle,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        if (hasTranscript) {
            Spacer(modifier = Modifier.height(Dimens.space4))

            // Action row: dominant monochrome Copier pill + 52dp circular Share icon
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
            ) {
                KomzPrimaryPillButton(
                    text = stringResource(R.string.result_copy),
                    leadingIconRes = R.drawable.ic_ph_copy,
                    onClick = onCopy,
                    modifier = Modifier
                        .weight(1f)
                        .semantics { contentDescription = copyA11y }
                        .testTag("copy_transcript_button")
                )

                KomzCircleIconButton(
                    iconRes = R.drawable.ic_ph_export,
                    contentDescriptionText = shareA11y,
                    onClick = onShare,
                    size = Dimens.buttonHeight,
                    iconSize = Dimens.iconMd,
                    containerColor = MaterialTheme.colorScheme.surfaceVariant
                )
            }

            if (resultItem != null) {
                Spacer(modifier = Modifier.height(Dimens.space3))

                when {
                    showNegativeFollowup -> {
                        Surface(
                            shape = RoundedCornerShape(Dimens.radiusMd),
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("feedback_negative_followup_card")
                        ) {
                            Column(
                                verticalArrangement = Arrangement.spacedBy(Dimens.space3),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(Dimens.cardPadding)
                            ) {
                                Text(
                                    text = stringResource(R.string.feedback_negative_followup_prompt),
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                AdaptiveActionPair(
                                    primaryLabel = stringResource(R.string.feedback_negative_followup_fix_cta),
                                    onPrimaryClick = onOpenCorrection,
                                    secondaryLabel = stringResource(R.string.feedback_negative_followup_dismiss_cta),
                                    onSecondaryClick = onDismissFollowup,
                                    primaryTag = "feedback_open_correction_button",
                                    secondaryTag = "feedback_dismiss_correction_button"
                                )
                            }
                        }
                    }

                    feedbackSentRating != null -> {
                        Surface(
                            shape = RoundedCornerShape(Dimens.radiusMd),
                            color = extraColors.successSubtle,
                            modifier = Modifier
                                .fillMaxWidth()
                                .testTag("feedback_thanks_strip")
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 18.dp, vertical = 14.dp)
                            ) {
                                Icon(
                                    painter = painterResource(R.drawable.ic_ph_check),
                                    contentDescription = null,
                                    tint = extraColors.onSuccessSubtle,
                                    modifier = Modifier.size(18.dp)
                                )
                                Text(
                                    text = stringResource(R.string.feedback_thanks_inline),
                                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                    color = extraColors.onSuccessSubtle
                                )
                            }
                        }
                    }

                    else -> {
                        // Borderless inline feedback strip: "Bonne transcription ?" + two 48dp circular thumbs
                        Surface(
                            shape = RoundedCornerShape(Dimens.radiusMd),
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(
                                        start = 18.dp,
                                        end = 10.dp,
                                        top = 8.dp,
                                        bottom = 8.dp
                                    )
                            ) {
                                Text(
                                    text = stringResource(R.string.feedback_prompt),
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.weight(1f)
                                )
                                Row(horizontalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                                    KomzCircleIconButton(
                                        iconRes = R.drawable.ic_ph_thumbs_up,
                                        contentDescriptionText = goodA11y,
                                        onClick = { onThumbTap(FeedbackMetadata.RATING_GOOD) },
                                        size = Dimens.minTouchTarget,
                                        iconSize = 20.dp,
                                        containerColor = MaterialTheme.colorScheme.background,
                                        shadowElevation = 2.dp,
                                        modifier = Modifier.testTag("feedback_thumb_up")
                                    )
                                    KomzCircleIconButton(
                                        iconRes = R.drawable.ic_ph_thumbs_down,
                                        contentDescriptionText = badA11y,
                                        onClick = { onThumbTap(FeedbackMetadata.RATING_BAD) },
                                        size = Dimens.minTouchTarget,
                                        iconSize = 20.dp,
                                        containerColor = MaterialTheme.colorScheme.background,
                                        shadowElevation = 2.dp,
                                        modifier = Modifier.testTag("feedback_thumb_down")
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
