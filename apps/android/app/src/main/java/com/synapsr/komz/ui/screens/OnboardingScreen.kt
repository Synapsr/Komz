package com.synapsr.komz.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import com.synapsr.komz.R
import com.synapsr.komz.data.model.DownloadPhase
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelDownloadProgress
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

/**
 * Komz Design v2 Onboarding following `design/DIRECTION.md` and `design/mockups/png/onboarding-*.png`:
 * - Default state: Komz Sky grainy hero (`256dp`, `radius: 28dp`) + white 5-bar waveform,
 *   `Parlez, c’est écrit.`, 1-line subtitle, compact temp-model pill, sticky bottom bar with
 *   ONE primary monochrome pill (`Installer le pack Léger · 107 Mo`), quiet `Choisir un autre modèle`
 *   link opening the borderless model chooser sheet, and phone-only Wi-Fi hint.
 * - Active download / paused / completed states: calm centered layout with `60dp` tinted icon circle,
 *   thin `6dp` sea-glass progress bar, and monochrome pill actions.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun OnboardingScreen(
    modelsState: ModelsUiState,
    darkTheme: Boolean,
    onDownloadPack: (ModelPack) -> Unit,
    onCancelDownload: (String) -> Unit,
    onDismissDownload: (String) -> Unit = onCancelDownload,
    onSetActivePack: (String) -> Unit,
    onFinishOnboarding: () -> Unit,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    initialShowOtherModelSheet: Boolean = false,
    staticSkyOverride: Boolean = false
) {
    val context = LocalContext.current
    val uiLanguage = UiFormatters.currentLanguage(context)
    val packs = modelsState.catalog.packs
    val defaultPackId = packs.firstOrNull { it.isRecommendedForMobile }?.id
        ?: packs.firstOrNull()?.id.orEmpty()
    var selectedPackId by rememberSaveable(defaultPackId) { mutableStateOf(defaultPackId) }
    var showOtherModelSheet by rememberSaveable { mutableStateOf(initialShowOtherModelSheet) }

    val selectedPack = packs.firstOrNull { it.id == selectedPackId } ?: packs.firstOrNull()
    val hasInstalled = modelsState.installedPacks.isNotEmpty()
    val activeDownloadEntry = modelsState.downloads.entries.firstOrNull { (_, p) ->
        p.phase == DownloadPhase.DOWNLOADING ||
            p.phase == DownloadPhase.EXTRACTING ||
            p.phase == DownloadPhase.CANCELLED ||
            p.phase == DownloadPhase.FAILED
    }
    val activeDownloadPack = activeDownloadEntry?.let { (id, _) ->
        packs.firstOrNull { it.id == id }
    } ?: selectedPack
    val activeDownload = activeDownloadEntry?.value

    val lightShortName = stringResource(R.string.packs_light_name)
    val proShortName = stringResource(R.string.packs_pro_name)
    val shortPackName: (ModelPack?) -> String = { pack ->
        when (pack?.id) {
            ModelCatalogRepository.LIGHT_PACK_ID -> lightShortName
            ModelCatalogRepository.PRO_PACK_ID -> proShortName
            else -> pack?.localizedName(uiLanguage).orEmpty()
        }
    }

    when {
        activeDownload != null && (
            activeDownload.phase == DownloadPhase.DOWNLOADING ||
                activeDownload.phase == DownloadPhase.EXTRACTING
            ) -> {
            OnboardingDownloadingView(
                packName = shortPackName(activeDownloadPack),
                progress = activeDownload,
                paused = false,
                onPauseOrResume = { activeDownloadPack?.let { onCancelDownload(it.id) } },
                onCancel = { activeDownloadPack?.let { onDismissDownload(it.id) } }
            )
            return
        }
        activeDownload != null && (
            activeDownload.phase == DownloadPhase.CANCELLED ||
                activeDownload.phase == DownloadPhase.FAILED
            ) -> {
            OnboardingDownloadingView(
                packName = shortPackName(activeDownloadPack),
                progress = activeDownload,
                paused = activeDownload.phase == DownloadPhase.CANCELLED,
                errorMessage = if (activeDownload.phase == DownloadPhase.FAILED) {
                    activeDownload.errorMessage ?: stringResource(R.string.errors_download_failed_body)
                } else null,
                onPauseOrResume = { activeDownloadPack?.let { onDownloadPack(it) } },
                onCancel = { activeDownloadPack?.let { onDismissDownload(it.id) } }
            )
            return
        }
        hasInstalled && !initialShowOtherModelSheet -> {
            val readyPack = modelsState.activePack?.id?.let { id ->
                packs.firstOrNull { it.id == id }
            } ?: selectedPack
            OnboardingDoneView(
                packName = shortPackName(readyPack),
                onStart = onFinishOnboarding
            )
            return
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        snackbarHost = { KomzPillSnackbarHost(snackbarHostState) },
        bottomBar = {
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(Dimens.space3),
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.background)
                    .navigationBarsPadding()
                    .padding(horizontal = Dimens.space6, vertical = Dimens.space4)
            ) {
                if (selectedPack != null) {
                    KomzPrimaryPillButton(
                        text = stringResource(
                            R.string.onboarding_choose_pack_download_cta,
                            shortPackName(selectedPack),
                            UiFormatters.formatBytes(context, selectedPack.downloadSize)
                        ),
                        leadingIconRes = R.drawable.ic_ph_download_simple,
                        onClick = { onDownloadPack(selectedPack) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .testTag("onboarding_primary_cta")
                    )
                }

                TextButton(
                    onClick = { showOtherModelSheet = true },
                    modifier = Modifier.testTag("onboarding_other_model_button")
                ) {
                    Text(
                        text = stringResource(R.string.onboarding_choose_pack_other_model),
                        style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.Medium),
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                // Phone-only Wi-Fi hint (never shown on desktop per design/DIRECTION.md)
                Text(
                    text = stringResource(R.string.onboarding_choose_pack_wifi_hint),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .statusBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = Dimens.space6, vertical = Dimens.space6),
            verticalArrangement = Arrangement.spacedBy(Dimens.space5)
        ) {
            Spacer(modifier = Modifier.height(Dimens.space3))

            // Komz Sky grainy hero card (256dp tall, radius: 28dp) + crisp 5-bar white waveform
            Box(
                contentAlignment = Alignment.Center,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(256.dp)
                    .clip(RoundedCornerShape(Dimens.radiusLg))
            ) {
                KomzSkyHero(
                    darkTheme = darkTheme,
                    staticFrameOverride = staticSkyOverride,
                    modifier = Modifier.fillMaxSize()
                )
                Image(
                    painter = painterResource(R.drawable.ic_launcher_foreground),
                    contentDescription = null,
                    modifier = Modifier.size(164.dp)
                )
            }

            Column(
                verticalArrangement = Arrangement.spacedBy(Dimens.space3),
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = stringResource(R.string.onboarding_welcome_title),
                    style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onBackground
                )

                Text(
                    text = stringResource(R.string.onboarding_welcome_subtitle),
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                KomzStatusPill(
                    text = stringResource(R.string.onboarding_welcome_temp_model_note),
                    tone = KomzPillTone.Neutral,
                    modifier = Modifier.padding(top = Dimens.space1)
                )
            }
        }
    }

    if (showOtherModelSheet) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { showOtherModelSheet = false },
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
            OnboardingOtherModelSheetContent(
                packs = packs,
                selectedPackId = selectedPack?.id.orEmpty(),
                installedPacks = modelsState.installedPacks,
                onSelectPack = { id ->
                    selectedPackId = id
                    if (modelsState.installedPacks.any { it.id == id }) {
                        onSetActivePack(id)
                    }
                },
                onInstallSelected = {
                    val chosen = packs.firstOrNull { it.id == selectedPackId } ?: selectedPack
                    showOtherModelSheet = false
                    if (chosen != null) {
                        if (modelsState.installedPacks.any { it.id == chosen.id }) {
                            onSetActivePack(chosen.id)
                            onFinishOnboarding()
                        } else {
                            onDownloadPack(chosen)
                        }
                    }
                },
                onSkipForNow = {
                    showOtherModelSheet = false
                    onFinishOnboarding()
                },
                onClose = { showOtherModelSheet = false }
            )
        }
    }
}

@Composable
internal fun OnboardingOtherModelSheetContent(
    packs: List<ModelPack>,
    selectedPackId: String,
    installedPacks: List<InstalledModelPack>,
    onSelectPack: (String) -> Unit,
    onInstallSelected: () -> Unit,
    onSkipForNow: () -> Unit,
    onClose: () -> Unit
) {
    val context = LocalContext.current
    val uiLanguage = UiFormatters.currentLanguage(context)
    val selectedPack = packs.firstOrNull { it.id == selectedPackId } ?: packs.firstOrNull()
    val closeA11y = stringResource(R.string.a11y_close_sheet)

    val lightShortName = stringResource(R.string.packs_light_name)
    val proShortName = stringResource(R.string.packs_pro_name)
    val shortPackName: (ModelPack) -> String = { pack ->
        when (pack.id) {
            ModelCatalogRepository.LIGHT_PACK_ID -> lightShortName
            ModelCatalogRepository.PRO_PACK_ID -> proShortName
            else -> pack.localizedName(uiLanguage)
        }
    }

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
                text = stringResource(R.string.onboarding_choose_pack_title),
                style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                color = MaterialTheme.colorScheme.onSurface,
                modifier = Modifier.weight(1f)
            )
            KomzCircleIconButton(
                iconRes = R.drawable.ic_ph_x,
                contentDescriptionText = closeA11y,
                onClick = onClose,
                containerColor = MaterialTheme.colorScheme.background,
                shadowElevation = 2.dp
            )
        }

        Text(
            text = stringResource(R.string.onboarding_choose_pack_subtitle),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )

        for (pack in packs) {
            val isSelected = pack.id == selectedPack?.id
            val isInstalled = installedPacks.any { it.id == pack.id }
            val description = when (pack.id) {
                ModelCatalogRepository.LIGHT_PACK_ID -> stringResource(R.string.packs_light_description)
                ModelCatalogRepository.PRO_PACK_ID -> stringResource(R.string.packs_pro_description)
                else -> "${pack.language.uppercase()} · ${UiFormatters.formatBytes(context, pack.downloadSize)}"
            }

            Surface(
                shape = RoundedCornerShape(Dimens.radiusMd),
                color = MaterialTheme.colorScheme.surfaceVariant,
                border = if (isSelected) {
                    BorderStroke(2.dp, MaterialTheme.colorScheme.primary)
                } else {
                    null
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(Dimens.radiusMd))
                    .clickable(role = Role.RadioButton) { onSelectPack(pack.id) }
                    .semantics { selected = isSelected }
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(Dimens.cardPadding),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "${shortPackName(pack)} · ${UiFormatters.formatBytes(context, pack.downloadSize)}",
                            style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                            color = MaterialTheme.colorScheme.onSurface,
                            modifier = Modifier.weight(1f)
                        )
                        KomzMonochromeRadioDot(selected = isSelected)
                    }

                    if (pack.isRecommendedForMobile) {
                        KomzStatusPill(
                            text = stringResource(R.string.packs_light_badge),
                            tone = KomzPillTone.Accent
                        )
                    } else if (pack.recommendedFor.any { it.equals("desktop", ignoreCase = true) }) {
                        KomzStatusPill(
                            text = stringResource(R.string.packs_pro_badge),
                            tone = KomzPillTone.Surface
                        )
                    } else if (isInstalled) {
                        KomzStatusPill(
                            text = stringResource(R.string.packs_status_installed),
                            tone = KomzPillTone.Success
                        )
                    }

                    Text(
                        text = description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
            }
        }

        if (selectedPack != null) {
            KomzPrimaryPillButton(
                text = stringResource(
                    R.string.onboarding_choose_pack_download_cta,
                    shortPackName(selectedPack),
                    UiFormatters.formatBytes(context, selectedPack.downloadSize)
                ),
                leadingIconRes = R.drawable.ic_ph_download_simple,
                onClick = onInstallSelected,
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(top = Dimens.space1)
            )
        }

        TextButton(
            onClick = onSkipForNow,
            modifier = Modifier.align(Alignment.CenterHorizontally)
        ) {
            Text(
                text = stringResource(R.string.onboarding_skip),
                style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun KomzMonochromeRadioDot(selected: Boolean) {
    val extraColors = KomzThemeTokens.colors
    Box(
        contentAlignment = Alignment.Center,
        modifier = Modifier
            .size(22.dp)
            .clip(CircleShape)
            .background(Color.Transparent)
            .let { mod ->
                mod
            }
    ) {
        Surface(
            shape = CircleShape,
            color = Color.Transparent,
            border = BorderStroke(
                width = 2.dp,
                color = if (selected) MaterialTheme.colorScheme.primary else extraColors.controlBorder
            ),
            modifier = Modifier.size(22.dp)
        ) {
            if (selected) {
                Box(contentAlignment = Alignment.Center) {
                    Box(
                        modifier = Modifier
                            .size(10.dp)
                            .clip(CircleShape)
                            .background(MaterialTheme.colorScheme.primary)
                    )
                }
            }
        }
    }
}

@Composable
private fun OnboardingDownloadingView(
    packName: String,
    progress: ModelDownloadProgress,
    paused: Boolean,
    errorMessage: String? = null,
    onPauseOrResume: () -> Unit,
    onCancel: () -> Unit
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    val percent = (progress.fraction * 100f).toInt().coerceIn(0, 100)
    val progressA11y = stringResource(R.string.a11y_download_progress, percent)
    val isExtracting = progress.phase == DownloadPhase.EXTRACTING

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = Dimens.space6),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(60.dp)
                .clip(CircleShape)
                .background(
                    if (errorMessage != null) MaterialTheme.colorScheme.errorContainer
                    else extraColors.recordingSubtle
                )
        ) {
            Icon(
                painter = painterResource(
                    when {
                        errorMessage != null -> R.drawable.ic_ph_warning_circle
                        paused -> R.drawable.ic_ph_pause
                        else -> R.drawable.ic_ph_download_simple
                    }
                ),
                contentDescription = null,
                tint = if (errorMessage != null) MaterialTheme.colorScheme.error else extraColors.signature,
                modifier = Modifier.size(28.dp)
            )
        }

        Spacer(modifier = Modifier.height(Dimens.space5))

        Text(
            text = when {
                errorMessage != null -> stringResource(R.string.errors_download_failed_title)
                paused -> stringResource(R.string.onboarding_downloading_paused)
                else -> stringResource(R.string.onboarding_downloading_title)
            },
            style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onBackground,
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(Dimens.space2))

        Text(
            text = errorMessage ?: stringResource(R.string.onboarding_downloading_subtitle, packName),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(Dimens.space6))

        KomzLinearProgressBar(
            progress = if (isExtracting) 1f else progress.fraction,
            modifier = Modifier.semantics { contentDescription = progressA11y }
        )

        Spacer(modifier = Modifier.height(Dimens.space3))

        Text(
            text = if (isExtracting) {
                stringResource(R.string.onboarding_downloading_verifying)
            } else {
                stringResource(
                    R.string.onboarding_downloading_progress,
                    UiFormatters.formatBytes(context, progress.downloadedBytes),
                    UiFormatters.formatBytes(context, progress.totalBytes),
                    percent
                )
            },
            style = MaterialTheme.typography.bodyMedium,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(Dimens.space6))

        KomzPrimaryPillButton(
            text = when {
                errorMessage != null -> stringResource(R.string.errors_download_failed_action)
                paused -> stringResource(R.string.onboarding_downloading_resume)
                else -> stringResource(R.string.onboarding_downloading_pause)
            },
            leadingIconRes = if (paused || errorMessage != null) R.drawable.ic_ph_play else R.drawable.ic_ph_pause,
            onClick = onPauseOrResume,
            modifier = Modifier.fillMaxWidth()
        )

        Spacer(modifier = Modifier.height(Dimens.space3))

        KomzSecondaryPillButton(
            text = stringResource(R.string.onboarding_downloading_cancel),
            onClick = onCancel,
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Composable
private fun OnboardingDoneView(
    packName: String,
    onStart: () -> Unit
) {
    val extraColors = KomzThemeTokens.colors
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .statusBarsPadding()
            .navigationBarsPadding()
            .padding(horizontal = Dimens.space6),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier
                .size(60.dp)
                .clip(CircleShape)
                .background(extraColors.successSubtle)
        ) {
            Icon(
                painter = painterResource(R.drawable.ic_ph_check),
                contentDescription = null,
                tint = extraColors.success,
                modifier = Modifier.size(28.dp)
            )
        }

        Spacer(modifier = Modifier.height(Dimens.space5))

        Text(
            text = stringResource(R.string.onboarding_done_title),
            style = MaterialTheme.typography.displaySmall.copy(fontWeight = FontWeight.Bold),
            color = MaterialTheme.colorScheme.onBackground,
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(Dimens.space3))

        Text(
            text = stringResource(R.string.onboarding_done_subtitle, packName),
            style = MaterialTheme.typography.bodyLarge,
            color = MaterialTheme.colorScheme.onSurfaceVariant,
            textAlign = TextAlign.Center
        )

        Spacer(modifier = Modifier.height(Dimens.space8))

        KomzPrimaryPillButton(
            text = stringResource(R.string.onboarding_done_start_cta),
            onClick = onStart,
            modifier = Modifier.fillMaxWidth()
        )
    }
}
