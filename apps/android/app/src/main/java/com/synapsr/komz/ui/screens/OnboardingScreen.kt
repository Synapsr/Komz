package com.synapsr.komz.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.RadioButton
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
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
 * Onboarding pack selection following `design/mockups/onboarding-choose-pack.html` and
 * `design/README.md`: scrollable welcome + pack list with a sticky `Scaffold(bottomBar = ...)`
 * pinning the Wi-Fi hint and primary CTA so the user never has to scroll to progress.
 */
@Composable
fun OnboardingScreen(
    modelsState: ModelsUiState,
    onDownloadPack: (ModelPack) -> Unit,
    onCancelDownload: (String) -> Unit,
    onSetActivePack: (String) -> Unit,
    onFinishOnboarding: () -> Unit
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    val packs = modelsState.catalog.packs
    val defaultPackId = packs.firstOrNull { it.isRecommendedForMobile }?.id
        ?: packs.firstOrNull()?.id.orEmpty()
    var selectedPackId by rememberSaveable(defaultPackId) { mutableStateOf(defaultPackId) }

    val selectedPack = packs.firstOrNull { it.id == selectedPackId } ?: packs.firstOrNull()
    val hasInstalled = modelsState.installedPacks.isNotEmpty()
    val selectedDownload = selectedPack?.let { modelsState.downloads[it.id] }
    val isDownloadingSelected = selectedDownload?.phase == DownloadPhase.DOWNLOADING ||
        selectedDownload?.phase == DownloadPhase.EXTRACTING
    val isFailedOrCancelled = selectedDownload?.phase == DownloadPhase.FAILED ||
        selectedDownload?.phase == DownloadPhase.CANCELLED

    val shortPackName = when (selectedPack?.id) {
        ModelCatalogRepository.LIGHT_PACK_ID -> stringResource(R.string.packs_light_name)
        ModelCatalogRepository.PRO_PACK_ID -> stringResource(R.string.packs_pro_name)
        else -> selectedPack?.localizedName().orEmpty()
    }

    Scaffold(
        bottomBar = {
            Surface(
                color = MaterialTheme.colorScheme.background,
                tonalElevation = 2.dp,
                modifier = Modifier.fillMaxWidth()
            ) {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .navigationBarsPadding()
                ) {
                    HorizontalDivider(color = extraColors.border)
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = Dimens.space5, vertical = Dimens.space3),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                    ) {
                        if (!hasInstalled) {
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Icon(
                                    imageVector = Icons.Default.Wifi,
                                    contentDescription = null,
                                    tint = if (modelsState.isMeteredNetwork) {
                                        extraColors.warning
                                    } else {
                                        MaterialTheme.colorScheme.onSurfaceVariant
                                    },
                                    modifier = Modifier.size(Dimens.iconSm)
                                )
                                Text(
                                    text = stringResource(R.string.onboarding_choose_pack_wifi_hint),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }

                        when {
                            hasInstalled -> {
                                Button(
                                    onClick = onFinishOnboarding,
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(Dimens.buttonHeight)
                                ) {
                                    Text(
                                        text = stringResource(R.string.onboarding_done_start_cta),
                                        style = MaterialTheme.typography.titleMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1
                                    )
                                }
                            }
                            isDownloadingSelected -> {
                                val downloadingPack = selectedPack!!
                                OutlinedButton(
                                    onClick = { onCancelDownload(downloadingPack.id) },
                                    border = BorderStroke(1.5.dp, extraColors.controlBorder),
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(Dimens.buttonHeight)
                                ) {
                                    Icon(
                                        imageVector = Icons.Default.Close,
                                        contentDescription = null,
                                        modifier = Modifier.size(Dimens.iconSm)
                                    )
                                    Spacer(modifier = Modifier.width(Dimens.space2))
                                    Text(stringResource(R.string.onboarding_downloading_cancel))
                                }
                            }
                            selectedPack != null -> {
                                Button(
                                    onClick = { onDownloadPack(selectedPack) },
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .height(Dimens.buttonHeight)
                                ) {
                                    Icon(
                                        imageVector = if (isFailedOrCancelled) {
                                            Icons.Default.Refresh
                                        } else {
                                            Icons.Default.Download
                                        },
                                        contentDescription = null,
                                        modifier = Modifier.size(Dimens.iconSm)
                                    )
                                    Spacer(modifier = Modifier.width(Dimens.space2))
                                    Text(
                                        text = if (isFailedOrCancelled) {
                                            stringResource(R.string.onboarding_downloading_resume)
                                        } else {
                                            stringResource(
                                                R.string.onboarding_choose_pack_download_cta,
                                                shortPackName,
                                                UiFormatters.formatBytes(context, selectedPack.downloadSize)
                                            )
                                        },
                                        maxLines = 1
                                    )
                                }
                            }
                        }

                        if (!hasInstalled) {
                            TextButton(
                                onClick = onFinishOnboarding,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(stringResource(R.string.onboarding_skip))
                            }
                        }
                    }
                }
            }
        }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = Dimens.space5, vertical = Dimens.space5),
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            // Compact centered hero matching design/mockups/onboarding-choose-pack.html
            Column(
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(Dimens.space2),
                modifier = Modifier.fillMaxWidth()
            ) {
                Surface(
                    shape = MaterialTheme.shapes.medium,
                    color = MaterialTheme.colorScheme.primary,
                    modifier = Modifier.size(Dimens.minTouchTarget)
                ) {
                    Icon(
                        imageVector = Icons.Default.GraphicEq,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onPrimary,
                        modifier = Modifier.padding(Dimens.space2)
                    )
                }
                Text(
                    text = stringResource(R.string.onboarding_welcome_title),
                    style = MaterialTheme.typography.titleLarge,
                    textAlign = TextAlign.Center
                )
                Text(
                    text = stringResource(R.string.onboarding_welcome_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    textAlign = TextAlign.Center
                )
            }

            // Temporary French model banner
            Surface(
                shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.primaryContainer,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    verticalAlignment = Alignment.Top,
                    horizontalArrangement = Arrangement.spacedBy(Dimens.space3),
                    modifier = Modifier.padding(Dimens.space3)
                ) {
                    Icon(
                        imageVector = Icons.Default.Info,
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onPrimaryContainer,
                        modifier = Modifier
                            .padding(top = 2.dp)
                            .size(Dimens.iconSm)
                    )
                    Text(
                        text = stringResource(R.string.onboarding_welcome_temp_model_note),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                }
            }

            Column(verticalArrangement = Arrangement.spacedBy(Dimens.space1)) {
                Text(
                    text = stringResource(R.string.onboarding_choose_pack_title),
                    style = MaterialTheme.typography.titleMedium
                )
                Text(
                    text = stringResource(R.string.onboarding_choose_pack_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            for (pack in packs) {
                val installed = modelsState.installedPacks.firstOrNull { it.id == pack.id }
                val progress = modelsState.downloads[pack.id]
                OnboardingPackOptionCard(
                    pack = pack,
                    selected = selectedPack?.id == pack.id,
                    installed = installed,
                    downloadProgress = progress,
                    onSelect = {
                        selectedPackId = pack.id
                        if (installed != null) {
                            onSetActivePack(pack.id)
                        }
                    }
                )
            }

            Text(
                text = stringResource(
                    R.string.packs_disk_available,
                    UiFormatters.formatBytes(context, modelsState.availableDiskBytes)
                ),
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
    }
}

@Composable
private fun OnboardingPackOptionCard(
    pack: ModelPack,
    selected: Boolean,
    installed: InstalledModelPack?,
    downloadProgress: ModelDownloadProgress?,
    onSelect: () -> Unit
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    val isDownloading = downloadProgress?.phase == DownloadPhase.DOWNLOADING ||
        downloadProgress?.phase == DownloadPhase.EXTRACTING
    val isFailed = downloadProgress?.phase == DownloadPhase.FAILED

    val description = when (pack.id) {
        ModelCatalogRepository.LIGHT_PACK_ID -> stringResource(R.string.packs_light_description)
        ModelCatalogRepository.PRO_PACK_ID -> stringResource(R.string.packs_pro_description)
        else -> "${pack.language.uppercase()} · ${UiFormatters.formatBytes(context, pack.downloadSize)}"
    }

    Card(
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = if (selected) {
                MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f)
            } else {
                MaterialTheme.colorScheme.surface
            }
        ),
        border = BorderStroke(
            width = if (selected) 2.dp else 1.5.dp,
            color = if (selected) MaterialTheme.colorScheme.primary else extraColors.controlBorder
        ),
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.RadioButton, onClick = onSelect)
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
                verticalAlignment = Alignment.Top
            ) {
                Column(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space1)
                ) {
                    Text(
                        text = pack.localizedName(),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    if (pack.isRecommendedForMobile) {
                        Text(
                            text = stringResource(R.string.packs_light_badge),
                            style = MaterialTheme.typography.labelLarge,
                            color = MaterialTheme.colorScheme.primary
                        )
                    } else if (pack.recommendedFor.any { it.equals("desktop", ignoreCase = true) }) {
                        Text(
                            text = stringResource(R.string.packs_pro_badge),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Text(
                        text = description,
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }

                if (installed != null) {
                    AssistChip(
                        onClick = onSelect,
                        label = { Text(stringResource(R.string.packs_status_installed)) },
                        leadingIcon = {
                            Icon(
                                imageVector = Icons.Default.CheckCircle,
                                contentDescription = null,
                                tint = extraColors.success,
                                modifier = Modifier.size(Dimens.iconSm)
                            )
                        }
                    )
                } else {
                    RadioButton(
                        selected = selected,
                        onClick = onSelect
                    )
                }
            }

            if (isDownloading) {
                val phase = downloadProgress!!.phase
                if (phase == DownloadPhase.EXTRACTING) {
                    Text(
                        text = stringResource(R.string.onboarding_downloading_verifying),
                        style = MaterialTheme.typography.bodySmall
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
                        style = MaterialTheme.typography.bodySmall
                    )
                    LinearProgressIndicator(
                        progress = { downloadProgress.fraction },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(Dimens.progressBarHeight)
                            .semantics { contentDescription = progressA11y }
                    )
                }
            } else if (isFailed) {
                Text(
                    text = downloadProgress?.errorMessage
                        ?: stringResource(R.string.errors_download_failed_body),
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.error
                )
            }
        }
    }
}
