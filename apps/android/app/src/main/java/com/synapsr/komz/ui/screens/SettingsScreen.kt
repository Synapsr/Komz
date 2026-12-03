package com.synapsr.komz.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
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
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.synapsr.komz.R
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.data.settings.SettingsSnapshot
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

/**
 * Komz Design v2 Settings (`settings-packs`, `settings-packs-manager`, `settings-packs-downloading`,
 * `settings-privacy`, `settings-about`): plain grouped borderless `surfaceVariant` blocks (`radius: 18dp`),
 * dedicated Packs Manager sub-view, pill segmented controls for Appearance & Language, and clean
 * borderless Privacy/About sheets.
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
    onImportModelFolder: (Uri) -> Unit,
    onRefreshCatalog: () -> Unit,
    onSaveCatalogUrl: (String) -> Unit,
    onSaveFeedbackUrl: (String) -> Unit,
    onRetryFeedbackUploads: () -> Unit,
    onSelectLanguage: (String) -> Unit,
    onSelectAppearance: (String) -> Unit,
    snackbarHostState: SnackbarHostState = remember { SnackbarHostState() },
    bottomBar: @Composable () -> Unit = {},
    initialShowPacksManager: Boolean = false
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    val uiLanguage = UiFormatters.currentLanguage(context)

    var showPacksManager by rememberSaveable { mutableStateOf(initialShowPacksManager) }
    var feedbackUrlInput by rememberSaveable(settingsState.feedbackServerUrlOverride) {
        mutableStateOf(settingsState.feedbackServerUrlOverride)
    }
    var catalogUrlInput by rememberSaveable(settingsState.remoteCatalogUrlOverride) {
        mutableStateOf(settingsState.remoteCatalogUrlOverride)
    }
    var showPrivacy by rememberSaveable { mutableStateOf(false) }
    var showAbout by rememberSaveable { mutableStateOf(false) }
    var packPendingDelete by rememberSaveable { mutableStateOf<Triple<String, String, Long>?>(null) }

    val folderPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { uri ->
        if (uri != null) {
            onImportModelFolder(uri)
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = bottomBar,
        snackbarHost = { KomzPillSnackbarHost(snackbarHostState) }
    ) { innerPadding ->
        if (showPacksManager) {
            PacksManagerContent(
                modelsState = modelsState,
                catalogUrlInput = catalogUrlInput,
                onCatalogUrlChange = { catalogUrlInput = it },
                onSaveCatalogUrl = { onSaveCatalogUrl(catalogUrlInput) },
                onRefreshCatalog = onRefreshCatalog,
                onDownloadPack = onDownloadPack,
                onCancelDownload = onCancelDownload,
                onSetActivePack = onSetActivePack,
                onRequestDeletePack = { id, name, bytes ->
                    packPendingDelete = Triple(id, name, bytes)
                },
                onImportFolder = { folderPickerLauncher.launch(null) },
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
                        style = MaterialTheme.typography.displaySmall.copy(
                            fontSize = 28.sp,
                            lineHeight = 34.sp,
                            fontWeight = FontWeight.Bold
                        ),
                        color = MaterialTheme.colorScheme.onBackground
                    )

                    // 1. Voice Models summary row -> dedicated Packs Manager
                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                        SettingsSectionLabel(stringResource(R.string.settings_section_models))
                        val activePack = modelsState.activePack
                        val activePackTitle = activePack?.config?.localizedName(uiLanguage)
                            ?: stringResource(R.string.packs_none_installed)
                        val activePackSubtitle = if (activePack != null) {
                            "${UiFormatters.formatBytes(context, activePack.diskSizeBytes)} · ${stringResource(R.string.main_offline_badge)}"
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
                                        color = MaterialTheme.colorScheme.onSurface
                                    )
                                    Text(
                                        text = activePackSubtitle,
                                        style = MaterialTheme.typography.bodyMedium,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                if (activePack != null) {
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
                    }

                    // 2. Preferences (Appearance & Language segmented pills)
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
                                    val selectedLang = when {
                                        settingsState.appLanguage == "en" -> "en"
                                        settingsState.appLanguage == "fr" -> "fr"
                                        uiLanguage.equals("en", ignoreCase = true) -> "en"
                                        else -> "fr"
                                    }
                                    KomzSegmentedControl(
                                        options = listOf(
                                            "fr" to stringResource(R.string.settings_language_fr),
                                            "en" to stringResource(R.string.settings_language_en)
                                        ),
                                        selected = selectedLang,
                                        onSelect = onSelectLanguage
                                    )
                                }
                            }
                        }
                    }

                    // 3. Feedback server configuration
                    Column(verticalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                        SettingsSectionLabel(stringResource(R.string.settings_section_feedback))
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
                                Text(
                                    text = stringResource(R.string.settings_feedback_url_label),
                                    style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                OutlinedTextField(
                                    value = feedbackUrlInput,
                                    onValueChange = { feedbackUrlInput = it },
                                    placeholder = {
                                        Text(
                                            text = stringResource(R.string.settings_feedback_url_placeholder),
                                            style = MaterialTheme.typography.bodyLarge
                                        )
                                    },
                                    singleLine = true,
                                    textStyle = MaterialTheme.typography.bodyLarge,
                                    shape = RoundedCornerShape(Dimens.radiusMd),
                                    colors = OutlinedTextFieldDefaults.colors(
                                        focusedContainerColor = MaterialTheme.colorScheme.background,
                                        unfocusedContainerColor = MaterialTheme.colorScheme.background,
                                        focusedBorderColor = MaterialTheme.colorScheme.primary,
                                        unfocusedBorderColor = extraColors.controlBorder
                                    ),
                                    modifier = Modifier.fillMaxWidth()
                                )
                                Text(
                                    text = stringResource(R.string.settings_feedback_url_helper),
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                                if (feedbackUrlInput != settingsState.feedbackServerUrlOverride) {
                                    KomzPrimaryPillButton(
                                        text = stringResource(R.string.settings_feedback_url_save),
                                        onClick = { onSaveFeedbackUrl(feedbackUrlInput) }
                                    )
                                }
                                if (pendingFeedbackCount > 0) {
                                    Row(
                                        modifier = Modifier.fillMaxWidth(),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.SpaceBetween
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
            title = stringResource(R.string.packs_delete_confirm_title, packName),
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
    catalogUrlInput: String,
    onCatalogUrlChange: (String) -> Unit,
    onSaveCatalogUrl: () -> Unit,
    onRefreshCatalog: () -> Unit,
    onDownloadPack: (ModelPack) -> Unit,
    onCancelDownload: (String) -> Unit,
    onSetActivePack: (String) -> Unit,
    onRequestDeletePack: (id: String, name: String, bytes: Long) -> Unit,
    onImportFolder: () -> Unit,
    onBack: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val uiLanguage = UiFormatters.currentLanguage(context)
    val extraColors = KomzThemeTokens.colors
    val backA11y = stringResource(R.string.a11y_back)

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
                    text = stringResource(R.string.packs_title),
                    style = MaterialTheme.typography.displaySmall.copy(
                        fontSize = 28.sp,
                        lineHeight = 34.sp,
                        fontWeight = FontWeight.Bold
                    ),
                    color = MaterialTheme.colorScheme.onBackground
                )
                Text(
                    text = stringResource(R.string.packs_temp_banner),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            for (pack in modelsState.catalog.packs) {
                val installed = modelsState.installedPacks.firstOrNull { it.id == pack.id }
                ModelPackCard(
                    pack = pack,
                    installed = installed,
                    isActive = modelsState.activePack?.id == pack.id,
                    downloadProgress = modelsState.downloads[pack.id],
                    onDownload = { onDownloadPack(pack) },
                    onCancelDownload = { onCancelDownload(pack.id) },
                    onSetActive = { onSetActivePack(pack.id) },
                    onDelete = installed?.let {
                        {
                            onRequestDeletePack(
                                pack.id,
                                pack.localizedName(uiLanguage),
                                it.diskSizeBytes
                            )
                        }
                    }
                )
            }

            // Custom / developer imported model packs
            val catalogIds = modelsState.catalog.packs.map { it.id }.toSet()
            val customPacks = modelsState.installedPacks.filter { it.id !in catalogIds }
            for (custom in customPacks) {
                CustomInstalledPackCard(
                    pack = custom,
                    isActive = modelsState.activePack?.id == custom.id,
                    onSetActive = { onSetActivePack(custom.id) },
                    onDelete = {
                        onRequestDeletePack(
                            custom.id,
                            custom.config.localizedName(uiLanguage),
                            custom.diskSizeBytes
                        )
                    }
                )
            }

            // Import custom model folder card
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
                    Text(
                        text = stringResource(R.string.packs_import_folder_title),
                        style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onSurface
                    )
                    Text(
                        text = stringResource(R.string.packs_import_folder_description),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    KomzSecondaryPillButton(
                        text = stringResource(R.string.packs_import_folder_cta),
                        leadingIconRes = R.drawable.ic_ph_folder_open,
                        onClick = onImportFolder,
                        containerColor = MaterialTheme.colorScheme.background
                    )
                }
            }

            // Optional remote catalog override for power users / future Breton swap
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
                    Text(
                        text = stringResource(R.string.settings_catalog_url_label),
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedTextField(
                        value = catalogUrlInput,
                        onValueChange = onCatalogUrlChange,
                        placeholder = { Text(stringResource(R.string.settings_catalog_url_placeholder)) },
                        singleLine = true,
                        shape = RoundedCornerShape(Dimens.radiusMd),
                        colors = OutlinedTextFieldDefaults.colors(
                            focusedContainerColor = MaterialTheme.colorScheme.background,
                            unfocusedContainerColor = MaterialTheme.colorScheme.background,
                            focusedBorderColor = MaterialTheme.colorScheme.primary,
                            unfocusedBorderColor = extraColors.controlBorder
                        ),
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(Dimens.space2)) {
                        KomzSecondaryPillButton(
                            text = stringResource(R.string.settings_feedback_url_save),
                            onClick = onSaveCatalogUrl,
                            containerColor = MaterialTheme.colorScheme.background
                        )
                        KomzSecondaryPillButton(
                            text = stringResource(R.string.settings_catalog_refresh),
                            onClick = onRefreshCatalog,
                            containerColor = MaterialTheme.colorScheme.background
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(Dimens.space2))
        }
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

@Composable
private fun CustomInstalledPackCard(
    pack: InstalledModelPack,
    isActive: Boolean,
    onSetActive: () -> Unit,
    onDelete: () -> Unit
) {
    val context = LocalContext.current
    val uiLanguage = UiFormatters.currentLanguage(context)
    val sizeLabel = UiFormatters.formatBytes(context, pack.diskSizeBytes)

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
                    text = "${pack.config.localizedName(uiLanguage)} · $sizeLabel",
                    style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold),
                    color = MaterialTheme.colorScheme.onSurface,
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
                        text = stringResource(R.string.packs_status_installed),
                        tone = KomzPillTone.Surface
                    )
                }
            }

            if (!isActive) {
                Row(
                    horizontalArrangement = Arrangement.spacedBy(Dimens.space3),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    KomzPrimaryPillButton(
                        text = stringResource(R.string.packs_action_set_active),
                        onClick = onSetActive
                    )
                    KomzSoftDangerPillButton(
                        text = stringResource(R.string.packs_action_delete),
                        onClick = onDelete
                    )
                }
            }
        }
    }
}
