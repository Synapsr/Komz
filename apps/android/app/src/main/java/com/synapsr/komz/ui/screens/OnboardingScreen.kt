package com.synapsr.komz.ui.screens

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CloudOff
import androidx.compose.material.icons.filled.GraphicEq
import androidx.compose.material.icons.filled.Lock
import androidx.compose.material.icons.filled.RecordVoiceOver
import androidx.compose.material.icons.filled.Wifi
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import com.synapsr.komz.R
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

@Composable
fun OnboardingScreen(
    modelsState: ModelsUiState,
    onDownloadPack: (ModelPack) -> Unit,
    onCancelDownload: (String) -> Unit,
    onSetActivePack: (String) -> Unit,
    onFinishOnboarding: () -> Unit
) {
    var step by rememberSaveable { mutableIntStateOf(0) }
    val context = LocalContext.current

    Scaffold { innerPadding ->
        if (step == 0) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = Dimens.space6, vertical = Dimens.space8),
                verticalArrangement = Arrangement.SpaceBetween
            ) {
                Column(verticalArrangement = Arrangement.spacedBy(Dimens.space6)) {
                    Surface(
                        shape = MaterialTheme.shapes.extraLarge,
                        color = MaterialTheme.colorScheme.primaryContainer,
                        modifier = Modifier.size(Dimens.space16)
                    ) {
                        Icon(
                            imageVector = Icons.Default.GraphicEq,
                            contentDescription = null,
                            tint = MaterialTheme.colorScheme.primary,
                            modifier = Modifier.padding(Dimens.space4)
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space3)) {
                        Text(
                            text = stringResource(R.string.onboarding_welcome_title),
                            style = MaterialTheme.typography.headlineLarge
                        )
                        Text(
                            text = stringResource(R.string.onboarding_welcome_subtitle),
                            style = MaterialTheme.typography.bodyLarge,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }

                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space4)) {
                        OnboardingBullet(
                            icon = Icons.Default.CloudOff,
                            text = stringResource(R.string.privacy_point_offline_body)
                        )
                        OnboardingBullet(
                            icon = Icons.Default.Lock,
                            text = stringResource(R.string.privacy_point_no_tracking_body)
                        )
                        OnboardingBullet(
                            icon = Icons.Default.RecordVoiceOver,
                            text = stringResource(R.string.onboarding_welcome_temp_model_note)
                        )
                    }
                }

                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(top = Dimens.space8),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                ) {
                    Button(
                        onClick = { step = 1 },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(Dimens.buttonHeight)
                    ) {
                        Text(
                            text = stringResource(R.string.onboarding_welcome_continue),
                            style = MaterialTheme.typography.titleMedium
                        )
                    }
                }
            }
        } else {
            val hasInstalled = modelsState.installedPacks.isNotEmpty()
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = Dimens.space5, vertical = Dimens.space6),
                verticalArrangement = Arrangement.spacedBy(Dimens.space4)
            ) {
                Text(
                    text = stringResource(R.string.onboarding_choose_pack_title),
                    style = MaterialTheme.typography.titleLarge
                )
                Text(
                    text = stringResource(R.string.onboarding_choose_pack_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                if (modelsState.isMeteredNetwork) {
                    Surface(
                        shape = MaterialTheme.shapes.medium,
                        color = KomzThemeTokens.colors.warningSubtle,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(Dimens.space3),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                imageVector = Icons.Default.Wifi,
                                contentDescription = null,
                                tint = KomzThemeTokens.colors.onWarningSubtle
                            )
                            Spacer(modifier = Modifier.width(Dimens.space3))
                            Text(
                                text = stringResource(R.string.onboarding_choose_pack_wifi_hint),
                                style = MaterialTheme.typography.bodyMedium,
                                color = KomzThemeTokens.colors.onWarningSubtle
                            )
                        }
                    }
                }

                Text(
                    text = stringResource(
                        R.string.packs_disk_available,
                        UiFormatters.formatBytes(context, modelsState.availableDiskBytes)
                    ),
                    style = MaterialTheme.typography.labelLarge,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )

                for (pack in modelsState.catalog.packs) {
                    val installed = modelsState.installedPacks.firstOrNull { it.id == pack.id }
                    ModelPackCard(
                        pack = pack,
                        installed = installed,
                        isActive = modelsState.activePack?.id == pack.id,
                        downloadProgress = modelsState.downloads[pack.id],
                        onDownload = { onDownloadPack(pack) },
                        onCancelDownload = { onCancelDownload(pack.id) },
                        onSetActive = { onSetActivePack(pack.id) }
                    )
                }

                Spacer(modifier = Modifier.height(Dimens.space2))

                if (hasInstalled) {
                    Button(
                        onClick = onFinishOnboarding,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(Dimens.buttonHeight)
                    ) {
                        Text(
                            text = stringResource(R.string.onboarding_done_start_cta),
                            style = MaterialTheme.typography.titleMedium,
                            fontWeight = FontWeight.SemiBold
                        )
                    }
                } else {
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

@Composable
private fun OnboardingBullet(
    icon: ImageVector,
    text: String
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.Top
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = MaterialTheme.colorScheme.primary,
            modifier = Modifier
                .padding(top = Dimens.space1)
                .size(Dimens.iconMd)
        )
        Spacer(modifier = Modifier.width(Dimens.space3))
        Text(
            text = text,
            style = MaterialTheme.typography.bodyLarge
        )
    }
}
