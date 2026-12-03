package com.synapsr.komz.ui.screens

import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarDuration
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.pluralStringResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.synapsr.komz.R
import com.synapsr.komz.data.history.TranscriptionEntity
import io.synapsr.komz.design.Dimens
import kotlinx.coroutines.launch

/**
 * Komz Design v2 History screen (`history-list`, `history-empty`, `history-detail`,
 * `history-delete-confirm`): plain borderless `surfaceVariant` rows with quiet circular Copy
 * buttons, clean Result-style detail view, and danger-pill delete confirmations.
 */
@Composable
fun HistoryScreen(
    items: List<TranscriptionEntity>,
    onStartRecordingTab: () -> Unit,
    onDeleteItem: (String) -> Unit,
    onDeleteAll: () -> Unit,
    bottomBar: @Composable () -> Unit = {}
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val snackbarHostState = remember { SnackbarHostState() }
    val copiedToast = stringResource(R.string.result_copied_toast)

    var selectedId by rememberSaveable { mutableStateOf<String?>(null) }
    var confirmDeleteAll by rememberSaveable { mutableStateOf(false) }
    var pendingDeleteOneId by rememberSaveable { mutableStateOf<String?>(null) }

    val selectedItem = items.firstOrNull { it.id == selectedId }

    fun copyWithPillToast(text: String) {
        UiFormatters.copyToClipboard(context, text) {
            scope.launch {
                snackbarHostState.currentSnackbarData?.dismiss()
                snackbarHostState.showSnackbar(copiedToast, duration = SnackbarDuration.Short)
            }
        }
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        bottomBar = bottomBar,
        snackbarHost = {
            SnackbarHost(hostState = snackbarHostState) { data ->
                Box(
                    contentAlignment = Alignment.Center,
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(bottom = Dimens.space4)
                ) {
                    Surface(
                        shape = RoundedCornerShape(Dimens.radiusFull),
                        color = MaterialTheme.colorScheme.primary,
                        contentColor = MaterialTheme.colorScheme.onPrimary,
                        shadowElevation = 6.dp
                    ) {
                        Text(
                            text = data.visuals.message,
                            style = MaterialTheme.typography.labelLarge.copy(fontWeight = FontWeight.SemiBold),
                            modifier = Modifier.padding(horizontal = Dimens.space5, vertical = Dimens.space2)
                        )
                    }
                }
            }
        }
    ) { innerPadding ->
        if (selectedItem != null) {
            HistoryDetailView(
                item = selectedItem,
                onBack = { selectedId = null },
                onCopy = { copyWithPillToast(selectedItem.text) },
                onShare = { UiFormatters.shareText(context, selectedItem.text) },
                onRequestDelete = { pendingDeleteOneId = selectedItem.id },
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            )
        } else if (items.isEmpty()) {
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
                        .padding(horizontal = Dimens.space6),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        painter = painterResource(R.drawable.ic_ph_clock_counter_clockwise),
                        contentDescription = null,
                        tint = MaterialTheme.colorScheme.onSurfaceVariant,
                        modifier = Modifier.size(44.dp)
                    )
                    Spacer(modifier = Modifier.height(Dimens.space4))
                    Text(
                        text = stringResource(R.string.history_empty_title),
                        style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.Bold),
                        color = MaterialTheme.colorScheme.onBackground,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(Dimens.space2))
                    Text(
                        text = stringResource(R.string.history_empty_body),
                        style = MaterialTheme.typography.bodyLarge,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                        textAlign = TextAlign.Center
                    )
                    Spacer(modifier = Modifier.height(Dimens.space6))
                    KomzPrimaryPillButton(
                        text = stringResource(R.string.history_empty_cta),
                        leadingIconRes = R.drawable.ic_ph_microphone_fill,
                        onClick = onStartRecordingTab
                    )
                }
            }
        } else {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                KomzBrandTopBar()

                LazyColumn(
                    modifier = Modifier.fillMaxSize(),
                    contentPadding = PaddingValues(
                        start = Dimens.space6,
                        end = Dimens.space6,
                        top = Dimens.space2,
                        bottom = Dimens.space6
                    ),
                    verticalArrangement = Arrangement.spacedBy(Dimens.space3)
                ) {
                    item(key = "history_header") {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = Dimens.space2),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                                Text(
                                    text = stringResource(R.string.history_title),
                                    style = MaterialTheme.typography.displaySmall.copy(
                                        fontSize = 28.sp,
                                        lineHeight = 34.sp,
                                        fontWeight = FontWeight.Bold
                                    ),
                                    color = MaterialTheme.colorScheme.onBackground
                                )
                                Text(
                                    text = pluralStringResource(
                                        R.plurals.history_count,
                                        items.size,
                                        items.size
                                    ),
                                    style = MaterialTheme.typography.bodyMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            TextButton(onClick = { confirmDeleteAll = true }) {
                                Text(
                                    text = stringResource(R.string.history_delete_all),
                                    style = MaterialTheme.typography.labelLarge,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }

                    items(items, key = { it.id }) { item ->
                        HistoryRowCard(
                            item = item,
                            onOpen = { selectedId = item.id },
                            onCopy = { copyWithPillToast(item.text) }
                        )
                    }
                }
            }
        }
    }

    if (confirmDeleteAll) {
        KomzActionDialog(
            title = stringResource(R.string.history_delete_all_confirm_title),
            body = stringResource(R.string.history_delete_all_confirm_body),
            primaryLabel = stringResource(R.string.history_delete_all_confirm_cta),
            onPrimaryClick = {
                confirmDeleteAll = false
                selectedId = null
                onDeleteAll()
            },
            secondaryLabel = stringResource(R.string.history_delete_all_cancel),
            onSecondaryClick = { confirmDeleteAll = false },
            onDismissRequest = { confirmDeleteAll = false },
            primaryDestructive = true,
            iconRes = R.drawable.ic_ph_trash
        )
    }

    val deleteId = pendingDeleteOneId
    if (deleteId != null) {
        KomzActionDialog(
            title = stringResource(R.string.history_delete_one_confirm_title),
            body = stringResource(R.string.history_delete_one_confirm_body),
            primaryLabel = stringResource(R.string.history_action_delete),
            onPrimaryClick = {
                pendingDeleteOneId = null
                if (selectedId == deleteId) selectedId = null
                onDeleteItem(deleteId)
            },
            secondaryLabel = stringResource(R.string.history_delete_all_cancel),
            onSecondaryClick = { pendingDeleteOneId = null },
            onDismissRequest = { pendingDeleteOneId = null },
            primaryDestructive = true,
            iconRes = R.drawable.ic_ph_trash
        )
    }
}

@Composable
private fun HistoryRowCard(
    item: TranscriptionEntity,
    onOpen: () -> Unit,
    onCopy: () -> Unit
) {
    val context = LocalContext.current
    val copyA11y = stringResource(R.string.a11y_copy_transcript)
    val metaLine = UiFormatters.formatHistoryMeta(
        context = context,
        epochMs = item.createdAtEpochMs,
        durationMs = item.durationMs,
        source = item.source
    )

    Surface(
        shape = RoundedCornerShape(Dimens.radiusMd),
        color = MaterialTheme.colorScheme.surfaceVariant,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(Dimens.radiusMd))
            .clickable(role = Role.Button, onClick = onOpen)
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(Dimens.cardPadding),
            verticalAlignment = Alignment.Top,
            horizontalArrangement = Arrangement.spacedBy(Dimens.space3)
        ) {
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(Dimens.space2)
            ) {
                Text(
                    text = metaLine,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )

                if (item.feedbackSubmitted) {
                    KomzStatusPill(
                        text = stringResource(R.string.history_pending_feedback),
                        tone = KomzPillTone.Warning
                    )
                }

                Text(
                    text = item.text,
                    style = MaterialTheme.typography.bodyLarge,
                    color = MaterialTheme.colorScheme.onSurface,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis
                )
            }

            KomzCircleIconButton(
                iconRes = R.drawable.ic_ph_copy,
                contentDescriptionText = copyA11y,
                onClick = onCopy,
                size = Dimens.minTouchTarget,
                iconSize = 20.dp,
                containerColor = MaterialTheme.colorScheme.background,
                shadowElevation = 2.dp
            )
        }
    }
}

@Composable
private fun HistoryDetailView(
    item: TranscriptionEntity,
    onBack: () -> Unit,
    onCopy: () -> Unit,
    onShare: () -> Unit,
    onRequestDelete: () -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val backA11y = stringResource(R.string.a11y_back)
    val shareA11y = stringResource(R.string.a11y_share_transcript)
    val deleteA11y = stringResource(R.string.a11y_delete_item)
    val metaLine = UiFormatters.formatHistoryMeta(
        context = context,
        epochMs = item.createdAtEpochMs,
        durationMs = item.durationMs,
        source = item.source
    )

    Column(
        modifier = modifier
            .statusBarsPadding()
            .padding(horizontal = Dimens.space6)
            .padding(top = Dimens.space3, bottom = Dimens.space4)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            KomzCircleIconButton(
                iconRes = R.drawable.ic_ph_arrow_left,
                contentDescriptionText = backA11y,
                onClick = onBack,
                size = Dimens.minTouchTarget,
                iconSize = 20.dp,
                containerColor = MaterialTheme.colorScheme.surfaceVariant
            )
            Text(
                text = metaLine,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(horizontal = Dimens.space3)
            )
            KomzCircleIconButton(
                iconRes = R.drawable.ic_ph_trash,
                contentDescriptionText = deleteA11y,
                onClick = onRequestDelete,
                size = Dimens.minTouchTarget,
                iconSize = 20.dp,
                containerColor = MaterialTheme.colorScheme.errorContainer,
                contentColor = MaterialTheme.colorScheme.onErrorContainer
            )
        }

        Spacer(modifier = Modifier.height(Dimens.space5))

        Column(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth()
                .verticalScroll(rememberScrollState())
        ) {
            SelectionContainer {
                Text(
                    text = item.text,
                    style = KomzTranscriptTextStyle,
                    color = MaterialTheme.colorScheme.onBackground,
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        Spacer(modifier = Modifier.height(Dimens.space4))

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(Dimens.space3),
            verticalAlignment = Alignment.CenterVertically
        ) {
            KomzPrimaryPillButton(
                text = stringResource(R.string.result_copy),
                leadingIconRes = R.drawable.ic_ph_copy,
                onClick = onCopy,
                modifier = Modifier.weight(1f)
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
    }
}
