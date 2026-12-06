package com.synapsr.komz.ui.screens

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.scale
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalWindowInfo
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.synapsr.komz.R
import com.synapsr.komz.data.model.DownloadPhase
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.keyboard.KeyboardSetupStatus
import com.synapsr.komz.keyboard.KeyboardSetupStep
import com.synapsr.komz.keyboard.KeyboardStatusChecker
import com.synapsr.komz.keyboard.KomzImeEvents
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

/**
 * Guided, live-updating installation assistant for the Komz Breton voice keyboard.
 *
 * Reads real Android system state on every `ON_RESUME` and window focus return (e.g., after
 * dismissing Android's input method picker), shows a calm 4-step checklist with animated green
 * checkmarks, provides a single primary CTA for the next missing step, and embeds a live try-it
 * text field so the user can dictate in Breton right inside the setup screen.
 */
@Composable
fun KeyboardSetupScreen(
    modelsState: ModelsUiState,
    keyboardStatus: KeyboardSetupStatus,
    onRefreshStatus: () -> Unit,
    onMarkKeyboardTried: () -> Unit,
    onDownloadPack: (ModelPack) -> Unit,
    onOpenVoiceSettings: () -> Unit,
    onBack: () -> Unit,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() }
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val windowInfo = LocalWindowInfo.current
    val extraColors = KomzThemeTokens.colors

    val lastDictatedEpoch by KomzImeEvents.lastDictatedEpochMs.collectAsStateWithLifecycle()
    val openedAtEpoch = remember { System.currentTimeMillis() }

    var tryFieldText by rememberSaveable { mutableStateOf("") }
    var showMicDeniedDialog by rememberSaveable { mutableStateOf(false) }
    val tryFieldFocusRequester = remember { FocusRequester() }

    // Refresh real system status whenever user returns from Settings or closes the IME picker.
    DisposableEffect(lifecycleOwner) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                onRefreshStatus()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(windowInfo.isWindowFocused) {
        if (windowInfo.isWindowFocused) {
            onRefreshStatus()
        }
    }

    LaunchedEffect(modelsState.activePack?.id) {
        onRefreshStatus()
    }

    LaunchedEffect(lastDictatedEpoch) {
        if (lastDictatedEpoch > openedAtEpoch && keyboardStatus.isKeyboardEnabled) {
            onMarkKeyboardTried()
            onRefreshStatus()
        }
    }

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        onRefreshStatus()
        if (!granted) {
            showMicDeniedDialog = true
        }
    }

    val recommendedPack = remember(modelsState.catalog) {
        modelsState.catalog.packs.firstOrNull { it.id == ModelCatalogRepository.LIGHT_PACK_ID }
            ?: modelsState.catalog.packs.firstOrNull { it.isRecommendedForMobile }
            ?: modelsState.catalog.packs.firstOrNull()
    }
    val recommendedDownload = recommendedPack?.let { modelsState.downloads[it.id] }
    val isDownloadingVoice = recommendedDownload != null && (
        recommendedDownload.phase == DownloadPhase.DOWNLOADING ||
            recommendedDownload.phase == DownloadPhase.EXTRACTING
        )

    val backA11y = stringResource(R.string.a11y_back)
    val activeVoiceLabel = modelsState.activePack?.let { KeyboardStatusChecker.formatActiveModelBadge(it) }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        snackbarHost = { KomzPillSnackbarHost(snackbarHostState) }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .navigationBarsPadding()
                .imePadding()
        ) {
            KomzBrandTopBar(
                trailing = {
                    KomzCircleIconButton(
                        iconRes = R.drawable.ic_ph_arrow_left,
                        contentDescriptionText = backA11y,
                        onClick = onBack,
                        size = Dimens.minTouchTarget,
                        iconSize = 20.dp,
                        containerColor = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.testTag("keyboard_setup_back")
                    )
                }
            )

            Column(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = Dimens.space6)
                    .padding(top = Dimens.space1, bottom = Dimens.space8),
                verticalArrangement = Arrangement.spacedBy(Dimens.space5)
            ) {
                // Header
                Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(Dimens.space2)
                    ) {
                        KomzStatusPill(
                            text = if (keyboardStatus.isReady) {
                                stringResource(R.string.keyboard_setup_badge_ready)
                            } else {
                                stringResource(
                                    R.string.keyboard_setup_progress_pill,
                                    keyboardStatus.completedSteps,
                                    keyboardStatus.totalSteps
                                )
                            },
                            tone = if (keyboardStatus.isReady) KomzPillTone.Success else KomzPillTone.Neutral,
                            leadingIconRes = if (keyboardStatus.isReady) R.drawable.ic_ph_check else R.drawable.ic_ph_keyboard
                        )
                        KomzStatusPill(
                            text = stringResource(R.string.main_offline_badge),
                            tone = KomzPillTone.Neutral
                        )
                    }

                    Text(
                        text = stringResource(R.string.keyboard_setup_title),
                        style = komzTitleStyle(),
                        color = MaterialTheme.colorScheme.onBackground,
                        modifier = Modifier.testTag("keyboard_setup_title")
                    )
                    Text(
                        text = stringResource(R.string.keyboard_setup_subtitle),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                // Ready confirmation card when all 4 steps are done
                AnimatedVisibility(
                    visible = keyboardStatus.isReady,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut()
                ) {
                    Surface(
                        shape = RoundedCornerShape(Dimens.radiusMd),
                        color = extraColors.successSubtle,
                        border = BorderStroke(1.dp, extraColors.success.copy(alpha = 0.25f)),
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("keyboard_setup_ready_card")
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(Dimens.cardPadding),
                            verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                        ) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Dimens.space2)
                            ) {
                                Box(
                                    contentAlignment = Alignment.Center,
                                    modifier = Modifier
                                        .size(28.dp)
                                        .clip(CircleShape)
                                        .background(extraColors.success)
                                ) {
                                    Icon(
                                        painter = painterResource(R.drawable.ic_ph_check),
                                        contentDescription = null,
                                        tint = extraColors.onSuccess,
                                        modifier = Modifier.size(16.dp)
                                    )
                                }
                                Text(
                                    text = stringResource(R.string.keyboard_setup_ready_title),
                                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                                    color = extraColors.onSuccessSubtle
                                )
                            }
                            Text(
                                text = stringResource(R.string.keyboard_setup_ready_tip),
                                style = MaterialTheme.typography.bodySmall,
                                color = extraColors.onSuccessSubtle
                            )
                        }
                    }
                }

                // 4-step live checklist card
                Surface(
                    shape = RoundedCornerShape(Dimens.radiusMd),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("keyboard_setup_checklist")
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(Dimens.cardPadding),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space4)
                    ) {
                        SetupStepRow(
                            stepNumber = 1,
                            title = stringResource(R.string.keyboard_step_voice_title),
                            subtitle = when {
                                keyboardStatus.isVoiceDone && !activeVoiceLabel.isNullOrBlank() ->
                                    stringResource(R.string.keyboard_step_voice_done, activeVoiceLabel)
                                isDownloadingVoice ->
                                    stringResource(
                                        R.string.packs_status_downloading,
                                        ((recommendedDownload?.fraction ?: 0f) * 100f).toInt().coerceIn(0, 100)
                                    )
                                else -> stringResource(R.string.keyboard_step_voice_pending)
                            },
                            completed = keyboardStatus.isVoiceDone,
                            isCurrent = keyboardStatus.nextStep == KeyboardSetupStep.INSTALL_VOICE,
                            extraContent = if (isDownloadingVoice) {
                                {
                                    Spacer(modifier = Modifier.height(Dimens.space2))
                                    KomzLinearProgressBar(progress = recommendedDownload?.fraction ?: 0f)
                                }
                            } else {
                                null
                            }
                        )

                        HorizontalDivider(thickness = 1.dp, color = extraColors.border)

                        SetupStepRow(
                            stepNumber = 2,
                            title = stringResource(R.string.keyboard_step_mic_title),
                            subtitle = if (keyboardStatus.isMicDone) {
                                stringResource(R.string.keyboard_step_mic_done)
                            } else {
                                stringResource(R.string.keyboard_step_mic_pending)
                            },
                            completed = keyboardStatus.isMicDone,
                            isCurrent = keyboardStatus.nextStep == KeyboardSetupStep.GRANT_MIC
                        )

                        HorizontalDivider(thickness = 1.dp, color = extraColors.border)

                        SetupStepRow(
                            stepNumber = 3,
                            title = stringResource(R.string.keyboard_step_enable_title),
                            subtitle = if (keyboardStatus.isEnabledDone) {
                                stringResource(R.string.keyboard_step_enable_done)
                            } else {
                                stringResource(R.string.keyboard_step_enable_pending)
                            },
                            completed = keyboardStatus.isEnabledDone,
                            isCurrent = keyboardStatus.nextStep == KeyboardSetupStep.ENABLE_KEYBOARD,
                            extraContent = if (!keyboardStatus.isEnabledDone) {
                                {
                                    Spacer(modifier = Modifier.height(Dimens.space2))
                                    Surface(
                                        shape = RoundedCornerShape(Dimens.radiusSm),
                                        color = MaterialTheme.colorScheme.background,
                                        modifier = Modifier.fillMaxWidth()
                                    ) {
                                        Row(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(Dimens.space3),
                                            horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                                            verticalAlignment = Alignment.Top
                                        ) {
                                            Icon(
                                                painter = painterResource(R.drawable.ic_ph_shield_check),
                                                contentDescription = null,
                                                tint = extraColors.signature,
                                                modifier = Modifier
                                                    .padding(top = 2.dp)
                                                    .size(16.dp)
                                            )
                                            Text(
                                                text = stringResource(R.string.keyboard_android_warning_reassurance),
                                                style = MaterialTheme.typography.bodySmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                        }
                                    }
                                }
                            } else {
                                null
                            }
                        )

                        HorizontalDivider(thickness = 1.dp, color = extraColors.border)

                        SetupStepRow(
                            stepNumber = 4,
                            title = stringResource(R.string.keyboard_step_try_title),
                            subtitle = if (keyboardStatus.isTryDone) {
                                stringResource(R.string.keyboard_step_try_done)
                            } else {
                                stringResource(R.string.keyboard_step_try_pending)
                            },
                            completed = keyboardStatus.isTryDone,
                            isCurrent = keyboardStatus.nextStep == KeyboardSetupStep.TRY_KEYBOARD
                        )
                    }
                }

                // Single primary CTA that always advances the next missing step
                val primaryCtaLabel = when (keyboardStatus.nextStep) {
                    KeyboardSetupStep.INSTALL_VOICE -> if (isDownloadingVoice) {
                        stringResource(R.string.onboarding_downloading_title)
                    } else if (recommendedPack != null) {
                        stringResource(R.string.voice_onboarding_install_cta, voiceDisplayName(recommendedPack))
                    } else {
                        stringResource(R.string.errors_model_load_failed_action)
                    }
                    KeyboardSetupStep.GRANT_MIC -> stringResource(R.string.permissions_mic_allow)
                    KeyboardSetupStep.ENABLE_KEYBOARD -> stringResource(R.string.keyboard_cta_enable)
                    KeyboardSetupStep.TRY_KEYBOARD -> stringResource(R.string.keyboard_cta_pick_keyboard)
                    KeyboardSetupStep.READY -> stringResource(R.string.keyboard_cta_done)
                }

                val primaryCtaIcon = when (keyboardStatus.nextStep) {
                    KeyboardSetupStep.INSTALL_VOICE -> R.drawable.ic_ph_download_simple
                    KeyboardSetupStep.GRANT_MIC -> R.drawable.ic_ph_microphone
                    KeyboardSetupStep.ENABLE_KEYBOARD -> R.drawable.ic_ph_keyboard
                    KeyboardSetupStep.TRY_KEYBOARD -> R.drawable.ic_ph_globe
                    KeyboardSetupStep.READY -> R.drawable.ic_ph_check
                }

                KomzPrimaryPillButton(
                    text = primaryCtaLabel,
                    leadingIconRes = primaryCtaIcon,
                    enabled = !(keyboardStatus.nextStep == KeyboardSetupStep.INSTALL_VOICE && isDownloadingVoice),
                    onClick = {
                        when (keyboardStatus.nextStep) {
                            KeyboardSetupStep.INSTALL_VOICE -> {
                                if (recommendedPack != null) {
                                    onDownloadPack(recommendedPack)
                                } else {
                                    onOpenVoiceSettings()
                                }
                            }
                            KeyboardSetupStep.GRANT_MIC -> {
                                micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                            }
                            KeyboardSetupStep.ENABLE_KEYBOARD -> {
                                KeyboardStatusChecker.openInputMethodSettings(context)
                            }
                            KeyboardSetupStep.TRY_KEYBOARD -> {
                                runCatching { tryFieldFocusRequester.requestFocus() }
                                KeyboardStatusChecker.showInputMethodPicker(context)
                            }
                            KeyboardSetupStep.READY -> {
                                onBack()
                            }
                        }
                    },
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("keyboard_setup_primary_cta")
                )

                // Integrated live try-it text field
                Surface(
                    shape = RoundedCornerShape(Dimens.radiusMd),
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    modifier = Modifier
                        .fillMaxWidth()
                        .testTag("keyboard_try_card")
                ) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(Dimens.cardPadding),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space3)
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(
                                text = stringResource(R.string.keyboard_try_title),
                                style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                                color = MaterialTheme.colorScheme.onSurface
                            )
                            if (keyboardStatus.isKeyboardEnabled) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(Dimens.space1),
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(Dimens.radiusFull))
                                        .background(MaterialTheme.colorScheme.background)
                                        .clickable(role = Role.Button) {
                                            runCatching { tryFieldFocusRequester.requestFocus() }
                                            KeyboardStatusChecker.showInputMethodPicker(context)
                                        }
                                        .padding(horizontal = Dimens.space3, vertical = Dimens.space1)
                                        .testTag("keyboard_try_switch_button")
                                ) {
                                    Icon(
                                        painter = painterResource(R.drawable.ic_ph_globe),
                                        contentDescription = null,
                                        tint = extraColors.signature,
                                        modifier = Modifier.size(15.dp)
                                    )
                                    Text(
                                        text = stringResource(R.string.keyboard_try_switch_short),
                                        style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.SemiBold),
                                        color = MaterialTheme.colorScheme.onBackground
                                    )
                                }
                            }
                        }

                        OutlinedTextField(
                            value = tryFieldText,
                            onValueChange = { updated ->
                                tryFieldText = updated
                                if (updated.isNotBlank() && keyboardStatus.isKeyboardEnabled) {
                                    onMarkKeyboardTried()
                                    onRefreshStatus()
                                }
                            },
                            placeholder = {
                                Text(
                                    text = stringResource(R.string.keyboard_try_placeholder),
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.75f)
                                )
                            },
                            minLines = 2,
                            maxLines = 4,
                            shape = RoundedCornerShape(Dimens.radiusSm),
                            colors = OutlinedTextFieldDefaults.colors(
                                focusedContainerColor = MaterialTheme.colorScheme.background,
                                unfocusedContainerColor = MaterialTheme.colorScheme.background,
                                focusedBorderColor = extraColors.signature,
                                unfocusedBorderColor = extraColors.border,
                                cursorColor = extraColors.signature
                            ),
                            modifier = Modifier
                                .fillMaxWidth()
                                .focusRequester(tryFieldFocusRequester)
                                .testTag("keyboard_try_field")
                        )

                        Text(
                            text = stringResource(R.string.keyboard_try_hint),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }

    if (showMicDeniedDialog) {
        KomzActionDialog(
            title = stringResource(R.string.errors_mic_denied_title),
            body = stringResource(R.string.errors_mic_denied_body),
            primaryLabel = stringResource(R.string.errors_mic_denied_action),
            onPrimaryClick = {
                showMicDeniedDialog = false
                val intent = Intent(
                    Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.fromParts("package", context.packageName, null)
                )
                context.startActivity(intent)
            },
            secondaryLabel = stringResource(R.string.errors_dismiss),
            onSecondaryClick = { showMicDeniedDialog = false },
            onDismissRequest = { showMicDeniedDialog = false },
            iconRes = R.drawable.ic_ph_microphone_slash
        )
    }
}

@Composable
private fun SetupStepRow(
    stepNumber: Int,
    title: String,
    subtitle: String,
    completed: Boolean,
    isCurrent: Boolean,
    extraContent: (@Composable () -> Unit)? = null
) {
    val extraColors = KomzThemeTokens.colors
    val reducedMotion = rememberReducedMotion()

    val badgeBg by animateColorAsState(
        targetValue = when {
            completed -> extraColors.success
            isCurrent -> extraColors.signature
            else -> MaterialTheme.colorScheme.background
        },
        animationSpec = tween(durationMillis = if (reducedMotion) 0 else Dimens.durationNormalMs),
        label = "setup_step_bg"
    )
    val badgeScale by animateFloatAsState(
        targetValue = if (completed) 1f else if (isCurrent) 1.04f else 0.96f,
        animationSpec = if (reducedMotion) {
            tween(0)
        } else {
            spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium)
        },
        label = "setup_step_scale"
    )

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(Dimens.space3),
        verticalAlignment = Alignment.Top
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .padding(top = 2.dp)
                .size(28.dp)
                .scale(badgeScale)
                .clip(CircleShape)
                .background(badgeBg)
        ) {
            if (completed) {
                Icon(
                    painter = painterResource(R.drawable.ic_ph_check),
                    contentDescription = null,
                    tint = extraColors.onSuccess,
                    modifier = Modifier.size(16.dp)
                )
            } else {
                Text(
                    text = stepNumber.toString(),
                    style = MaterialTheme.typography.labelMedium.copy(fontWeight = FontWeight.Bold),
                    color = if (isCurrent) {
                        extraColors.onSignature
                    } else {
                        MaterialTheme.colorScheme.onSurfaceVariant
                    }
                )
            }
        }

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(2.dp)
        ) {
            Text(
                text = title,
                style = MaterialTheme.typography.bodyLarge.copy(
                    fontWeight = if (isCurrent || completed) FontWeight.SemiBold else FontWeight.Medium
                ),
                color = MaterialTheme.colorScheme.onSurface
            )
            Text(
                text = subtitle,
                style = MaterialTheme.typography.bodySmall,
                color = if (completed) {
                    extraColors.onSuccessSubtle
                } else {
                    MaterialTheme.colorScheme.onSurfaceVariant
                }
            )
            extraContent?.invoke()
        }
    }
}
