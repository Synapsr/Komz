package com.synapsr.komz.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.synapsr.komz.R
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.data.settings.AppLanguageResolver
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.data.settings.SettingsSnapshot
import com.synapsr.komz.keyboard.KeyboardSetupStatus
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens
import kotlinx.coroutines.launch

/**
 * Clean, grand-public Settings screen:
 * 1. Voix bretonne (Mini / Pro, 1-tap download or OTA update, discrete `ⓘ` details)
 * 2. Partage des retours vocaux (clear consent toggle + discrete anonymous GDPR ID)
 * 3. Préférences (Appearance & Language)
 * 4. Confidentialité & À propos (Komz, open source by Synapsr & Lumy)
 *
 * Zero technical URLs, zero custom model folder import, zero jargon.
 */
@Composable
fun SettingsScreen(
    modelsState: ModelsUiState,
    settingsState: SettingsSnapshot,
    pendingFeedbackCount: Int,
    onDownloadPack: (ModelPack) -> Unit,
    onCancelDownload: (String) -> Unit,
    onSetActivePack: (String) -> Unit,
    onDeletePack: (String) -> Unit,
    onSetFeedbackConsent: (Boolean) -> Unit,
    onSetTelemetryEnabled: (Boolean) -> Unit = {},
    onRetryFeedbackUploads: () -> Unit,
    onSelectLanguage: (String) -> Unit,
    onSelectAppearance: (String) -> Unit,
    keyboardStatus: KeyboardSetupStatus = KeyboardSetupStatus(hasInstalledVoice = modelsState.activePack != null),
    onOpenKeyboardSetup: () -> Unit = {},
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    bottomBar: @Composable () -> Unit = {},
    initialShowPacksManager: Boolean = false
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val extraColors = KomzThemeTokens.colors
    val uiLanguage = UiFormatters.currentLanguage(context)
    val gdprCopiedToast = stringResource(R.string.settings_gdpr_id_copied)
    val copyGdprA11y = stringResource(R.string.a11y_copy_gdpr_id)

    var showPacksManager by rememberSaveable { mutableStateOf(initialShowPacksManager) }
    var showPrivacy by rememberSaveable { mutableStateOf(false) }
    var showAbout by rememberSaveable { mutableStateOf(false) }
    var packPendingDelete by rememberSaveable { mutableStateOf<Triple<String, String, Long>?>(null) }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        contentWindowInsets = WindowInsets(0, 0, 0, 0),
        bottomBar = bottomBar,
        snackbarHost = { KomzPillSnackbarHost(snackbarHostState) }
    ) { innerPadding ->
        if (showPacksManager) {
            PacksManagerContent(
                modelsState = modelsState,
                onDownloadPack = onDownloadPack,
                onCancelDownload = onCancelDownload,
                onSetActivePack = onSetActivePack,
                onRequestDeletePack = { id, name, bytes ->
                    packPendingDelete = Triple(id, name, bytes)
                },
                onBack = { showPacksManager = false },
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            )
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                KomzBrandTopBar()

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth()
                        .verticalScroll(rememberScrollState())
                        .padding(horizontal = Dimens.space6)
                        .padding(top = Dimens.space1, bottom = Dimens.space8),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space5)
                ) {
                    Text(
                        text = stringResource(R.string.settings_title),
                        style = komzTitleStyle(),
                        color = MaterialTheme.colorScheme.onBackground
                    )

                    // 1. Voix bretonne (Mini / Pro + 1-tap OTA update)
                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                        SettingsSectionLabel(stringResource(R.string.voice_section_title))
                        val activePack = modelsState.activePack
                        val activePackTitle = if (activePack != null) {
                            voiceDisplayName(activePack)
                        } else {
                            stringResource(R.string.packs_none_installed)
                        }
                        val activePackSubtitle = if (activePack != null) {
                            "${UiFormatters.formatApproxBytes(context, activePack.diskSizeBytes)} · ${stringResource(R.string.main_offline_badge)}"
                        } else {
                            stringResource(R.string.packs_none_installed_cta)
                        }

                        Surface(
                            shape = RoundedCornerShape(Dimens.radiusMd),
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(Dimens.radiusMd))
                                .clickable(role = Role.Button) { showPacksManager = true }
                                .testTag("settings_voice_row")
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(Dimens.cardPadding),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
                            ) {
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(Dimens.space1)
                                ) {
                                    Text(
                                        text = activePackTitle,
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                                        color = MaterialTheme.colorScheme.onSurface,
                                        maxLines = 1,
                                        softWrap = false,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = activePackSubtitle,
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.8f)
                                    )
                                    if (modelsState.availableUpdate != null) {
                                        Spacer(modifier = Modifier.height(2.dp))
                                        KomzStatusPill(
                                            text = stringResource(R.string.voice_update_available_badge),
                                            tone = KomzPillTone.Warning
                                        )
                                    }
                                }
                                if (modelsState.availableUpdate == null && activePack != null) {
                                    KomzStatusPill(
                                        text = stringResource(R.string.packs_status_active),
                                        tone = KomzPillTone.Success
                                    )
                                }
                                Icon(
                                    painter = painterResource(R.drawable.ic_ph_caret_right),
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }

                        val updatePack = modelsState.availableUpdate
                        if (updatePack != null) {
                            Surface(
                                shape = RoundedCornerShape(Dimens.radiusMd),
                                color = extraColors.warningSubtle,
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Column(
                                    modifier = Modifier
                                        .fillMaxWidth()
                                        .padding(Dimens.cardPadding),
                                    verticalArrangement = Arrangement.spacedBy(Dimens.space3)
                                ) {
                                    Column(
                                        verticalArrangement = Arrangement.spacedBy(Dimens.space1)
                                    ) {
                                        Text(
                                            text = stringResource(
                                                R.string.voice_update_banner_title,
                                                updatePack.generationLabel
                                            ),
                                            style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                            color = extraColors.onWarningSubtle
                                        )
                                        Text(
                                            text = stringResource(R.string.voice_update_banner_body),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = extraColors.onWarningSubtle
                                        )
                                    }
                                    KomzPrimaryPillButton(
                                        text = stringResource(R.string.voice_update_cta),
                                        leadingIconRes = R.drawable.ic_ph_download_simple,
                                        onClick = { onDownloadPack(updatePack) },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .testTag("settings_update_voice_cta")
                                    )
                                }
                            }
                        }
                    }

                    // 2. Clavier vocal Komz (live status + guided setup)
                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                        SettingsSectionLabel(stringResource(R.string.settings_keyboard_section_title))
                        Surface(
                            shape = RoundedCornerShape(Dimens.radiusMd),
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(Dimens.radiusMd))
                                .clickable(role = Role.Button, onClick = onOpenKeyboardSetup)
                                .testTag("settings_keyboard_row")
                        ) {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(Dimens.cardPadding),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
                            ) {
                                Column(
                                    modifier = Modifier.weight(1f),
                                    verticalArrangement = Arrangement.spacedBy(Dimens.space1)
                                ) {
                                    Text(
                                        text = stringResource(R.string.settings_keyboard_row_title),
                                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold),
                                        color = MaterialTheme.colorScheme.onSurface,
                                        maxLines = 1,
                                        softWrap = false,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = stringResource(R.string.settings_keyboard_row_subtitle),
                                        style = MaterialTheme.typography.labelSmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.8f)
                                    )
                                }
                                if (keyboardStatus.isReady) {
                                    KomzStatusPill(
                                        text = stringResource(R.string.settings_keyboard_status_ready),
                                        tone = KomzPillTone.Success,
                                        leadingIconRes = R.drawable.ic_ph_check
                                    )
                                } else {
                                    val remaining = keyboardStatus.remainingSteps.coerceAtLeast(1)
                                    KomzStatusPill(
                                        text = pluralStringResource(
                                            R.plurals.settings_keyboard_status_to_enable,
                                            remaining,
                                            remaining
                                        ),
                                        tone = KomzPillTone.Warning
                                    )
                                }
                                Icon(
                                    painter = painterResource(R.drawable.ic_ph_caret_right),
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(18.dp)
                                )
                            }
                        }
                    }

                    // 3. Partage des retours vocaux (consent toggle + discrete anonymous GDPR ID)
                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                        SettingsSectionLabel(stringResource(R.string.settings_feedback_section_title))
                        Surface(
                            shape = RoundedCornerShape(Dimens.radiusMd),
                            color = MaterialTheme.colorScheme.surfaceVariant,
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
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
                                ) {
                                    Column(
                                        modifier = Modifier.weight(1f),
                                        verticalArrangement = Arrangement.spacedBy(Dimens.space1)
                                    ) {
                                        Text(
                                            text = stringResource(R.string.settings_feedback_consent_title),
                                            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                            color = MaterialTheme.colorScheme.onSurface
                                        )
                                        Text(
                                            text = stringResource(R.string.settings_feedback_consent_body),
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Switch(
                                        checked = settingsState.feedbackConsentGranted,
                                        onCheckedChange = onSetFeedbackConsent,
                                        colors = SwitchDefaults.colors(
                                            checkedThumbColor = MaterialTheme.colorScheme.onPrimary,
                                            checkedTrackColor = MaterialTheme.colorScheme.primary
                                        ),
                                        modifier = Modifier.testTag("settings_feedback_consent_switch")
                                    )
                                }

                                if (pendingFeedbackCount > 0) {
                                    Column(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                                    ) {
                                        KomzStatusPill(
                                            text = pluralStringResource(
                                                R.plurals.feedback_queue_pending,
                                                pendingFeedbackCount,
                                                pendingFeedbackCount
                                            ),
                                            tone = KomzPillTone.Warning
                                        )
                                        KomzSecondaryPillButton(
                                            text = stringResource(R.string.settings_feedback_retry_now),
                                            onClick = onRetryFeedbackUploads,
                                            containerColor = MaterialTheme.colorScheme.background
                                        )
                                    }
                                }

                                if (settingsState.clientId.isNotBlank()) {
                                    HorizontalDivider(thickness = 1.dp, color = extraColors.border)
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
                                    ) {
                                        Column(
                                            modifier = Modifier.weight(1f),
                                            verticalArrangement = Arrangement.spacedBy(2.dp)
                                        ) {
                                            Text(
                                                text = stringResource(R.string.settings_gdpr_id_label),
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.onSurfaceVariant
                                            )
                                            Text(
                                                text = settingsState.clientId,
                                                style = MaterialTheme.typography.labelSmall.copy(
                                                    fontFamily = FontFamily.Monospace
                                                ),
                                                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.78f),
                                                maxLines = 1,
                                                overflow = TextOverflow.Ellipsis
                                            )
                                        }
                                        KomzCircleIconButton(
                                            iconRes = R.drawable.ic_ph_copy,
                                            contentDescriptionText = copyGdprA11y,
                                            onClick = {
                                                UiFormatters.copyToClipboard(context, settingsState.clientId) {
                                                    scope.launch {
                                                        snackbarHostState.currentSnackbarData?.dismiss()
                                                        snackbarHostState.showSnackbar(
                                                            message = gdprCopiedToast,
                                                            duration = SnackbarDuration.Short
                                                        )
                                                    }
                                                }
                                            },
                                            size = 38.dp,
                                            iconSize = 18.dp,
                                            containerColor = MaterialTheme.colorScheme.background,
                                            modifier = Modifier.testTag("settings_copy_gdpr_id")
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Anonymous usage telemetry (100% anonymous, opt-out anytime)
                    Surface(
                        shape = RoundedCornerShape(Dimens.radiusMd),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(Dimens.cardPadding),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
                        ) {
                            Column(
                                modifier = Modifier.weight(1f),
                                verticalArrangement = Arrangement.spacedBy(Dimens.space1)
                            ) {
                                Text(
                                    text = stringResource(R.string.settings_telemetry_title),
                                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                                    color = MaterialTheme.colorScheme.onSurface
                                )
                                Text(
                                    text = stringResource(R.string.settings_telemetry_body),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            Switch(
                                checked = settingsState.telemetryEnabled,
                                onCheckedChange = onSetTelemetryEnabled,
                                colors = SwitchDefaults.colors(
                                    checkedThumbColor = MaterialTheme.colorScheme.onPrimary,
                                    checkedTrackColor = MaterialTheme.colorScheme.primary
                                ),
                                modifier = Modifier.testTag("settings_telemetry_switch")
                            )
                        }
                    }

                    // 3. Preferences (Appearance & Language segmented pills)
                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                        SettingsSectionLabel(stringResource(R.string.settings_section_preferences))
                        Surface(
                            shape = RoundedCornerShape(Dimens.radiusMd),
                            color = MaterialTheme.colorScheme.surfaceVariant,
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Column(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(Dimens.cardPadding),
                                verticalArrangement = Arrangement.spacedBy(Dimens.space4)
                            ) {
                                Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                                    Text(
                                        text = stringResource(R.string.settings_appearance_label),
                                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    KomzSegmentedControl(
                                        options = listOf(
                                            AppPreferences.APPEARANCE_SYSTEM to stringResource(R.string.settings_appearance_system),
                                            AppPreferences.APPEARANCE_LIGHT to stringResource(R.string.settings_appearance_light),
                                            AppPreferences.APPEARANCE_DARK to stringResource(R.string.settings_appearance_dark)
                                        ),
                                        selected = settingsState.appearanceMode,
                                        onSelect = onSelectAppearance
                                    )
                                }

                                Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                                    Text(
                                        text = stringResource(R.string.settings_language_label),
                                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    val selectedLang = AppLanguageResolver.resolveSelectedLanguage(
                                        savedLanguage = settingsState.appLanguage,
                                        currentUiLanguage = uiLanguage
                                    )
                                    KomzSegmentedControl(
                                        options = listOf(
                                            AppLanguageResolver.LANG_FR to stringResource(R.string.settings_language_fr),
                                            AppLanguageResolver.LANG_BR to stringResource(R.string.settings_language_br),
                                            AppLanguageResolver.LANG_EN to stringResource(R.string.settings_language_en)
                                        ),
                                        selected = selectedLang,
                                        onSelect = onSelectLanguage,
                                        modifier = Modifier.testTag("settings_language_selector")
                                    )
                                }
                            }
                        }
                    }

                    // 4. Privacy & About grouped block
                    Surface(
                        shape = RoundedCornerShape(Dimens.radiusMd),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.fillMaxWidth()) {
                            SettingsLinkRow(
                                label = stringResource(R.string.settings_privacy_link),
                                onClick = { showPrivacy = true }
                            )
                            HorizontalDivider(
                                thickness = 1.dp,
                                color = extraColors.border,
                                modifier = Modifier.padding(horizontal = Dimens.cardPadding)
                            )
                            SettingsLinkRow(
                                label = "${stringResource(R.string.settings_about_title)} · ${stringResource(R.string.settings_licenses_link)}",
                                onClick = { showAbout = true }
                            )
                        }
                    }
                }
            }
        }
    }

    if (showPrivacy) {
        PrivacyDialog(onDismiss = { showPrivacy = false })
    }

    if (showAbout) {
        AboutDialog(onDismiss = { showAbout = false })
    }

    val pendingDelete = packPendingDelete
    if (pendingDelete != null) {
        val (packId, packName, sizeBytes) = pendingDelete
        KomzActionDialog(
            title = stringResource(R.string.voice_delete_confirm_title, packName),
            body = stringResource(
                R.string.packs_delete_confirm_body,
                UiFormatters.formatBytes(context, sizeBytes)
            ),
            primaryLabel = stringResource(R.string.packs_delete_confirm_cta),
            onPrimaryClick = {
                packPendingDelete = null
                onDeletePack(packId)
            },
            secondaryLabel = stringResource(R.string.packs_delete_cancel),
            onSecondaryClick = { packPendingDelete = null },
            onDismissRequest = { packPendingDelete = null },
            primaryDestructive = true,
            iconRes = R.drawable.ic_ph_trash
        )
    }
}

@Composable
private fun PacksManagerContent(
    modelsState: ModelsUiState,
    onDownloadPack: (ModelPack) -> Unit,
    onCancelDownload: (String) -> Unit,
    onSetActivePack: (String) -> Unit,
    onRequestDeletePack: (id: String, name: String, bytes: Long) -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val backA11y = stringResource(R.string.a11y_back)
    var infoPackId by rememberSaveable { mutableStateOf<String?>(null) }

    Column(modifier = modifier) {
        KomzBrandTopBar(
            trailing = {
                KomzCircleIconButton(
                    iconRes = R.drawable.ic_ph_arrow_left,
                    contentDescriptionText = backA11y,
                    onClick = onBack,
                    size = Dimens.minTouchTarget,
                    iconSize = 20.dp,
                    containerColor = MaterialTheme.colorScheme.surfaceVariant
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
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                Text(
                    text = stringResource(R.string.voice_section_title),
                    style = komzTitleStyle(),
                    color = MaterialTheme.colorScheme.onBackground,
                    modifier = Modifier.testTag("voice_manager_title")
                )
                Text(
                    text = stringResource(R.string.voice_manager_subtitle),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            for (pack in modelsState.catalog.packs) {
                val installed = modelsState.installedPacks.firstOrNull { it.id == pack.id }
                val hasUpdate = ModelCatalogRepository.hasUpdateForPack(pack, installed) ||
                    modelsState.availableUpdate?.id == pack.id
                val friendlyName = voiceDisplayName(pack)
                ModelPackCard(
                    pack = pack,
                    installed = installed,
                    isActive = modelsState.activePack?.id == pack.id,
                    hasUpdate = hasUpdate,
                    downloadProgress = modelsState.downloads[pack.id],
                    onDownload = { onDownloadPack(pack) },
                    onCancelDownload = { onCancelDownload(pack.id) },
                    onSetActive = { onSetActivePack(pack.id) },
                    onDelete = installed?.let {
                        {
                            onRequestDeletePack(
                                pack.id,
                                friendlyName,
                                it.diskSizeBytes
                            )
                        }
                    },
                    onShowInfo = { infoPackId = pack.id }
                )
            }

            val catalogIds = modelsState.catalog.packs.map { it.id }.toSet()
            val olderInstalledPacks = modelsState.installedPacks.filter { it.id !in catalogIds }
            for (older in olderInstalledPacks) {
                val friendlyName = voiceDisplayName(older)
                OlderInstalledPackCard(
                    pack = older,
                    isActive = modelsState.activePack?.id == older.id,
                    onSetActive = { onSetActivePack(older.id) },
                    onDelete = {
                        onRequestDeletePack(
                            older.id,
                            friendlyName,
                            older.diskSizeBytes
                        )
                    }
                )
            }

            Spacer(modifier = Modifier.height(Dimens.space2))
        }
    }

    val infoPack = infoPackId?.let { id ->
        modelsState.catalog.packs.firstOrNull { it.id == id }
    }
    if (infoPack != null) {
        val installedSize = modelsState.installedPacks.firstOrNull { it.id == infoPack.id }?.diskSizeBytes
        ModelInfoDialog(
            pack = infoPack,
            installedSizeBytes = installedSize,
            onDismiss = { infoPackId = null }
        )
    }
}

@Composable
private fun SettingsSectionLabel(title: String) {
    Text(
        text = title,
        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium),
        color = MaterialTheme.colorScheme.onSurfaceVariant,
        modifier = Modifier.padding(start = Dimens.space1)
    )
}

@Composable
private fun SettingsLinkRow(
    label: String,
    onClick: () -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(role = Role.Button, onClick = onClick)
            .padding(horizontal = Dimens.cardPadding, vertical = Dimens.space4),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Text(
            text = label,
            style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium),
            color = MaterialTheme.colorScheme.onSurface,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f)
        )
        Icon(
            painter = painterResource(R.drawable.ic_ph_caret_right),
            contentDescription = null,
            tint = MaterialTheme.colorScheme.onSurfaceVariant,
            modifier = Modifier.size(18.dp)
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun OlderInstalledPackCard(
    pack: InstalledModelPack,
    isActive: Boolean,
    onSetActive: () -> Unit,
    onDelete: () -> Unit
) {
    val context = LocalContext.current
    val friendlyName = voiceDisplayName(pack)
    val approxSize = UiFormatters.formatApproxBytes(context, pack.diskSizeBytes)

    Surface(
        shape = RoundedCornerShape(Dimens.radiusMd),
        color = MaterialTheme.colorScheme.surfaceVariant,
        border = if (isActive) BorderStroke(2.dp, MaterialTheme.colorScheme.primary) else null,
        modifier = Modifier
            .fillMaxWidth()
            .testTag("older_installed_pack_card_${pack.id}")
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Dimens.cardPadding),
            verticalArrangement = Arrangement.spacedBy(Dimens.space2)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Dimens.space2),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = friendlyName,
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f)
                )
                if (isActive) {
                    KomzStatusPill(
                        text = stringResource(R.string.packs_status_active),
                        tone = KomzPillTone.Success,
                        leadingIconRes = R.drawable.ic_ph_check
                    )
                } else {
                    KomzStatusPill(
                        text = stringResource(R.string.voice_older_version_badge),
                        tone = KomzPillTone.Surface
                    )
                }
            }

            Text(
                text = approxSize,
                style = MaterialTheme.typography.labelSmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant.copy(alpha = 0.72f)
            )

            Spacer(modifier = Modifier.height(Dimens.space1))

            FlowRow(
                horizontalArrangement = Arrangement.spacedBy(Dimens.space3),
                verticalArrangement = Arrangement.spacedBy(Dimens.space2),
                modifier = Modifier.fillMaxWidth()
            ) {
                if (!isActive) {
                    KomzPrimaryPillButton(
                        text = stringResource(R.string.packs_action_set_active),
                        onClick = onSetActive
                    )
                }
                KomzSoftDangerPillButton(
                    text = stringResource(R.string.packs_action_delete),
                    onClick = onDelete
                )
            }
        }
    }
}
