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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.CheckCircle
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.FolderOpen
import androidx.compose.material.icons.filled.Info
import androidx.compose.material.icons.filled.PrivacyTip
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.AssistChip
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ListItem
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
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
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.synapsr.komz.R
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.data.settings.SettingsSnapshot
import com.synapsr.komz.ui.ModelsUiState
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SettingsScreen(
    modelsState: ModelsUiState,
    settingsState: SettingsSnapshot,
    pendingFeedbackCount: Int,
    snackbarHostState: SnackbarHostState,
    onBack: () -> Unit,
    onDownloadPack: (ModelPack) -> Unit,
    onCancelDownload: (String) -> Unit,
    onSetActivePack: (String) -> Unit,
    onDeletePack: (String) -> Unit,
    onImportModelFolder: (Uri) -> Unit,
    onRefreshCatalog: () -> Unit,
    onSaveAdvancedUrls: (feedbackUrl: String, catalogUrl: String) -> Unit,
    onRetryFeedback: () -> Unit,
    onSelectLanguage: (String) -> Unit,
    onSelectAppearance: (String) -> Unit
) {
    val context = LocalContext.current

    var feedbackUrlInput by rememberSaveable(settingsState.feedbackServerUrlOverride) {
        mutableStateOf(settingsState.feedbackServerUrlOverride)
    }
    var catalogUrlInput by rememberSaveable(settingsState.remoteCatalogUrlOverride) {
        mutableStateOf(settingsState.remoteCatalogUrlOverride)
    }
    var packPendingDelete by rememberSaveable { mutableStateOf<Triple<String, String, Long>?>(null) }
    var showPrivacy by rememberSaveable { mutableStateOf(false) }
    var showAbout by rememberSaveable { mutableStateOf(false) }

    val folderPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocumentTree()
    ) { treeUri ->
        if (treeUri != null) {
            onImportModelFolder(treeUri)
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.settings_title)) },
                navigationIcon = {
                    IconButton(onClick = onBack) {
                        Icon(
                            imageVector = Icons.AutoMirrored.Filled.ArrowBack,
                            contentDescription = stringResource(R.string.a11y_back)
                        )
                    }
                }
            )
        },
        snackbarHost = { SnackbarHost(snackbarHostState) }
    ) { innerPadding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
                .verticalScroll(rememberScrollState())
                .padding(horizontal = Dimens.space5, vertical = Dimens.space4),
            verticalArrangement = Arrangement.spacedBy(Dimens.space4)
        ) {
            // Section 1: Model Packs
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = stringResource(R.string.settings_section_models),
                    style = MaterialTheme.typography.titleMedium,
                    color = MaterialTheme.colorScheme.primary
                )
                TextButton(
                    onClick = onRefreshCatalog,
                    enabled = !modelsState.isRefreshingCatalog
                ) {
                    Icon(Icons.Default.Refresh, contentDescription = null, modifier = Modifier.size(Dimens.iconSm))
                    Spacer(modifier = Modifier.width(Dimens.space1))
                    Text(stringResource(R.string.settings_catalog_refresh))
                }
            }

            Surface(
                shape = MaterialTheme.shapes.medium,
                color = MaterialTheme.colorScheme.surfaceVariant,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(
                    text = stringResource(R.string.packs_temp_banner),
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    modifier = Modifier.padding(Dimens.space3)
                )
            }

            Text(
                text = stringResource(
                    R.string.packs_disk_available,
                    UiFormatters.formatBytes(context, modelsState.availableDiskBytes)
                ),
                style = MaterialTheme.typography.bodyMedium,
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
                    onSetActive = { onSetActivePack(pack.id) },
                    onDelete = installed?.let {
                        { packPendingDelete = Triple(pack.id, pack.localizedName(), it.diskSizeBytes) }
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
                        packPendingDelete = Triple(custom.id, custom.config.localizedName(), custom.diskSizeBytes)
                    }
                )
            }

            OutlinedButton(
                onClick = { folderPickerLauncher.launch(null) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(Dimens.minTouchTarget)
            ) {
                Icon(Icons.Default.FolderOpen, contentDescription = null, modifier = Modifier.size(Dimens.iconSm))
                Spacer(modifier = Modifier.width(Dimens.space2))
                Text(stringResource(R.string.packs_import_folder_title))
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = Dimens.space1))

            // Section 2: Preferences (Language + Appearance)
            Text(
                text = stringResource(R.string.settings_section_preferences),
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary
            )

            Text(
                text = stringResource(R.string.settings_language_label),
                style = MaterialTheme.typography.labelLarge
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Dimens.space2)
            ) {
                FilterChip(
                    selected = settingsState.appLanguage.isBlank(),
                    onClick = { onSelectLanguage("") },
                    label = { Text(stringResource(R.string.settings_language_system)) }
                )
                FilterChip(
                    selected = settingsState.appLanguage == "fr",
                    onClick = { onSelectLanguage("fr") },
                    label = { Text(stringResource(R.string.settings_language_fr)) }
                )
                FilterChip(
                    selected = settingsState.appLanguage == "en",
                    onClick = { onSelectLanguage("en") },
                    label = { Text(stringResource(R.string.settings_language_en)) }
                )
            }

            Text(
                text = stringResource(R.string.settings_appearance_label),
                style = MaterialTheme.typography.labelLarge
            )
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(Dimens.space2)
            ) {
                FilterChip(
                    selected = settingsState.appearanceMode == AppPreferences.APPEARANCE_SYSTEM,
                    onClick = { onSelectAppearance(AppPreferences.APPEARANCE_SYSTEM) },
                    label = { Text(stringResource(R.string.settings_appearance_system)) }
                )
                FilterChip(
                    selected = settingsState.appearanceMode == AppPreferences.APPEARANCE_LIGHT,
                    onClick = { onSelectAppearance(AppPreferences.APPEARANCE_LIGHT) },
                    label = { Text(stringResource(R.string.settings_appearance_light)) }
                )
                FilterChip(
                    selected = settingsState.appearanceMode == AppPreferences.APPEARANCE_DARK,
                    onClick = { onSelectAppearance(AppPreferences.APPEARANCE_DARK) },
                    label = { Text(stringResource(R.string.settings_appearance_dark)) }
                )
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = Dimens.space1))

            // Section 3: Feedback & Advanced URLs
            Text(
                text = stringResource(R.string.settings_section_feedback),
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary
            )

            OutlinedTextField(
                value = feedbackUrlInput,
                onValueChange = { feedbackUrlInput = it },
                label = { Text(stringResource(R.string.settings_feedback_url_label)) },
                placeholder = { Text(stringResource(R.string.settings_feedback_url_placeholder)) },
                supportingText = { Text(stringResource(R.string.settings_feedback_url_helper)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            OutlinedTextField(
                value = catalogUrlInput,
                onValueChange = { catalogUrlInput = it },
                label = { Text(stringResource(R.string.settings_catalog_url_label)) },
                placeholder = { Text(stringResource(R.string.settings_catalog_url_placeholder)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )

            FilledTonalButton(
                onClick = { onSaveAdvancedUrls(feedbackUrlInput, catalogUrlInput) },
                modifier = Modifier
                    .fillMaxWidth()
                    .height(Dimens.minTouchTarget)
            ) {
                Text(stringResource(R.string.settings_feedback_url_save))
            }

            if (pendingFeedbackCount > 0) {
                Card(
                    colors = CardDefaults.cardColors(
                        containerColor = MaterialTheme.colorScheme.surface
                    ),
                    border = BorderStroke(1.dp, KomzThemeTokens.colors.border),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(Dimens.space4),
                        verticalArrangement = Arrangement.spacedBy(Dimens.space2)
                    ) {
                        Text(
                            text = pluralStringResource(
                                R.plurals.feedback_queue_pending,
                                pendingFeedbackCount,
                                pendingFeedbackCount
                            ),
                            style = MaterialTheme.typography.bodyMedium
                        )
                        OutlinedButton(onClick = onRetryFeedback) {
                            Text(stringResource(R.string.settings_feedback_retry_now))
                        }
                    }
                }
            }

            HorizontalDivider(modifier = Modifier.padding(vertical = Dimens.space1))

            // Section 4: Privacy & About
            Text(
                text = stringResource(R.string.settings_section_privacy_about),
                style = MaterialTheme.typography.titleMedium,
                color = MaterialTheme.colorScheme.primary
            )

            ListItem(
                headlineContent = { Text(stringResource(R.string.settings_privacy_link)) },
                leadingContent = { Icon(Icons.Default.PrivacyTip, contentDescription = null) },
                modifier = Modifier.clickable { showPrivacy = true }
            )
            ListItem(
                headlineContent = { Text(stringResource(R.string.settings_licenses_link)) },
                leadingContent = { Icon(Icons.Default.Info, contentDescription = null) },
                modifier = Modifier.clickable { showAbout = true }
            )

            Spacer(modifier = Modifier.height(Dimens.space6))
        }
    }

    val deleteTarget = packPendingDelete
    if (deleteTarget != null) {
        AlertDialog(
            onDismissRequest = { packPendingDelete = null },
            title = { Text(stringResource(R.string.packs_delete_confirm_title, deleteTarget.second)) },
            text = {
                Text(
                    stringResource(
                        R.string.packs_delete_confirm_body,
                        UiFormatters.formatBytes(context, deleteTarget.third)
                    )
                )
            },
            confirmButton = {
                Button(
                    onClick = {
                        packPendingDelete = null
                        onDeletePack(deleteTarget.first)
                    }
                ) {
                    Text(stringResource(R.string.packs_delete_confirm_cta))
                }
            },
            dismissButton = {
                TextButton(onClick = { packPendingDelete = null }) {
                    Text(stringResource(R.string.packs_delete_cancel))
                }
            }
        )
    }

    if (showPrivacy) {
        PrivacyDialog(onDismiss = { showPrivacy = false })
    }
    if (showAbout) {
        AboutDialog(onDismiss = { showAbout = false })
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
    val extraColors = KomzThemeTokens.colors
    Card(
        modifier = Modifier.fillMaxWidth(),
        shape = MaterialTheme.shapes.large,
        colors = CardDefaults.cardColors(
            containerColor = MaterialTheme.colorScheme.surface
        ),
        border = BorderStroke(
            width = if (isActive) 1.5.dp else 1.dp,
            color = if (isActive) MaterialTheme.colorScheme.primary else extraColors.border
        )
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Dimens.space4),
            verticalArrangement = Arrangement.spacedBy(Dimens.space2)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = pack.config.localizedName(),
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    Text(
                        text = "${stringResource(R.string.packs_custom_badge)} · ${UiFormatters.formatBytes(context, pack.diskSizeBytes)}",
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
                    Spacer(modifier = Modifier.weight(1f))
                }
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
}
