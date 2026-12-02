package com.synapsr.komz.ui.screens

import androidx.compose.foundation.BorderStroke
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.ContentCopy
import androidx.compose.material.icons.filled.Delete
import androidx.compose.material.icons.filled.DeleteSweep
import androidx.compose.material.icons.filled.Share
import androidx.compose.material.icons.filled.ThumbDown
import androidx.compose.material.icons.filled.ThumbUp
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Scaffold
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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.synapsr.komz.R
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.history.TranscriptionEntity
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzThemeTokens

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HistoryScreen(
    items: List<TranscriptionEntity>,
    onStartRecordingTab: () -> Unit,
    onDeleteItem: (String) -> Unit,
    onDeleteAll: () -> Unit,
    bottomBar: @Composable () -> Unit = {}
) {
    val context = LocalContext.current
    val extraColors = KomzThemeTokens.colors
    var selectedItemId by rememberSaveable { mutableStateOf<String?>(null) }
    var showDeleteAllConfirm by rememberSaveable { mutableStateOf(false) }

    val selectedItem = items.firstOrNull { it.id == selectedItemId }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text(stringResource(R.string.history_title)) },
                actions = {
                    if (items.isNotEmpty()) {
                        IconButton(onClick = { showDeleteAllConfirm = true }) {
                            Icon(
                                imageVector = Icons.Default.DeleteSweep,
                                contentDescription = stringResource(R.string.history_delete_all)
                            )
                        }
                    }
                }
            )
        },
        bottomBar = bottomBar
    ) { innerPadding ->
        if (items.isEmpty()) {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
                    .padding(Dimens.space8),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(Dimens.space3)
                ) {
                    Text(
                        text = stringResource(R.string.history_empty_title),
                        style = MaterialTheme.typography.titleLarge
                    )
                    Text(
                        text = stringResource(R.string.history_empty_body),
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(Dimens.space2))
                    Button(
                        onClick = onStartRecordingTab,
                        modifier = Modifier.height(Dimens.buttonHeight)
                    ) {
                        Text(stringResource(R.string.history_empty_cta))
                    }
                }
            }
        } else {
            LazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding),
                contentPadding = PaddingValues(horizontal = Dimens.space4, vertical = Dimens.space3),
                verticalArrangement = Arrangement.spacedBy(Dimens.space3)
            ) {
                items(items, key = { it.id }) { item ->
                    val sourceLabel = if (item.source == FeedbackMetadata.SOURCE_IMPORT) {
                        stringResource(R.string.history_source_import)
                    } else {
                        stringResource(R.string.history_source_mic)
                    }
                    Card(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clickable { selectedItemId = item.id },
                        shape = MaterialTheme.shapes.large,
                        colors = CardDefaults.cardColors(
                            containerColor = MaterialTheme.colorScheme.surface
                        ),
                        border = BorderStroke(1.dp, extraColors.border)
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
                                Text(
                                    text = "${UiFormatters.formatTimestamp(context, item.createdAtEpochMs)} · $sourceLabel · ${UiFormatters.formatDuration(item.durationMs)}",
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.weight(1f)
                                )
                                when (item.localRating) {
                                    FeedbackMetadata.RATING_GOOD -> Icon(
                                        imageVector = Icons.Default.ThumbUp,
                                        contentDescription = null,
                                        tint = extraColors.success,
                                        modifier = Modifier.size(Dimens.iconSm)
                                    )
                                    FeedbackMetadata.RATING_BAD -> Icon(
                                        imageVector = Icons.Default.ThumbDown,
                                        contentDescription = null,
                                        tint = MaterialTheme.colorScheme.error,
                                        modifier = Modifier.size(Dimens.iconSm)
                                    )
                                }
                            }

                            Text(
                                text = item.text,
                                style = MaterialTheme.typography.bodyLarge,
                                maxLines = 3,
                                overflow = TextOverflow.Ellipsis
                            )

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End
                            ) {
                                IconButton(onClick = { UiFormatters.copyToClipboard(context, item.text) }) {
                                    Icon(
                                        imageVector = Icons.Default.ContentCopy,
                                        contentDescription = stringResource(R.string.a11y_copy_transcript)
                                    )
                                }
                                IconButton(onClick = { UiFormatters.shareText(context, item.text) }) {
                                    Icon(
                                        imageVector = Icons.Default.Share,
                                        contentDescription = stringResource(R.string.a11y_share_transcript)
                                    )
                                }
                                IconButton(onClick = { onDeleteItem(item.id) }) {
                                    Icon(
                                        imageVector = Icons.Default.Delete,
                                        contentDescription = stringResource(R.string.a11y_delete_item),
                                        tint = MaterialTheme.colorScheme.error
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (selectedItem != null) {
        AlertDialog(
            onDismissRequest = { selectedItemId = null },
            title = { Text(UiFormatters.formatTimestamp(context, selectedItem.createdAtEpochMs)) },
            text = {
                Column(modifier = Modifier.verticalScroll(rememberScrollState())) {
                    SelectionContainer {
                        Text(
                            text = selectedItem.text,
                            style = MaterialTheme.typography.bodyLarge
                        )
                    }
                    Spacer(modifier = Modifier.height(Dimens.space4))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(Dimens.space2)
                    ) {
                        Button(
                            onClick = { UiFormatters.copyToClipboard(context, selectedItem.text) },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.ContentCopy, contentDescription = null, modifier = Modifier.size(Dimens.iconSm))
                            Spacer(modifier = Modifier.width(Dimens.space2))
                            Text(stringResource(R.string.history_action_copy))
                        }
                        FilledTonalButton(
                            onClick = { UiFormatters.shareText(context, selectedItem.text) },
                            modifier = Modifier.weight(1f)
                        ) {
                            Icon(Icons.Default.Share, contentDescription = null, modifier = Modifier.size(Dimens.iconSm))
                            Spacer(modifier = Modifier.width(Dimens.space2))
                            Text(stringResource(R.string.result_share))
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { selectedItemId = null }) {
                    Text(stringResource(R.string.privacy_close))
                }
            },
            dismissButton = {
                TextButton(
                    onClick = {
                        val idToDelete = selectedItem.id
                        selectedItemId = null
                        onDeleteItem(idToDelete)
                    }
                ) {
                    Text(
                        text = stringResource(R.string.history_action_delete),
                        color = MaterialTheme.colorScheme.error
                    )
                }
            }
        )
    }

    if (showDeleteAllConfirm) {
        AlertDialog(
            onDismissRequest = { showDeleteAllConfirm = false },
            title = { Text(stringResource(R.string.history_delete_all_confirm_title)) },
            text = { Text(stringResource(R.string.history_delete_all_confirm_body)) },
            confirmButton = {
                Button(
                    onClick = {
                        showDeleteAllConfirm = false
                        onDeleteAll()
                    }
                ) {
                    Text(stringResource(R.string.history_delete_all_confirm_cta))
                }
            },
            dismissButton = {
                TextButton(onClick = { showDeleteAllConfirm = false }) {
                    Text(stringResource(R.string.history_delete_all_cancel))
                }
            }
        )
    }
}
