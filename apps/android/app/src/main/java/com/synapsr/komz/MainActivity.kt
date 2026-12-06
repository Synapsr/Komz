package com.synapsr.komz

import android.graphics.Color as AndroidColor
import android.os.Bundle
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.ui.KomzViewModel
import com.synapsr.komz.ui.screens.HistoryScreen
import com.synapsr.komz.ui.screens.KomzAlloFontFamily
import com.synapsr.komz.ui.screens.MainScreen
import com.synapsr.komz.ui.screens.OnboardingScreen
import com.synapsr.komz.ui.screens.SettingsScreen
import com.synapsr.komz.ui.screens.applyKomzEdgeToEdge
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzTheme
import io.synapsr.komz.design.KomzThemeTokens

class MainActivity : AppCompatActivity() {

    private val viewModel: KomzViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        val savedLanguage = (application as? KomzApplication)
            ?.container
            ?.preferences
            ?.appLanguage
            .orEmpty()
        if (savedLanguage.isNotBlank() && AppCompatDelegate.getApplicationLocales().isEmpty) {
            AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(savedLanguage))
        }
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val settingsState by viewModel.settingsState.collectAsStateWithLifecycle()
            val darkTheme = when (settingsState.appearanceMode) {
                AppPreferences.APPEARANCE_LIGHT -> false
                AppPreferences.APPEARANCE_DARK -> true
                else -> isSystemInDarkTheme()
            }

            DisposableEffect(darkTheme) {
                enableEdgeToEdge(
                    statusBarStyle = if (darkTheme) {
                        SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                    },
                    navigationBarStyle = if (darkTheme) {
                        SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                    }
                )
                applyKomzEdgeToEdge(darkTheme)
                onDispose {}
            }

            KomzTheme(
                darkTheme = darkTheme,
                fontFamily = KomzAlloFontFamily
            ) {
                KomzAppNav(viewModel = viewModel, darkTheme = darkTheme)
            }
        }
    }

    override fun onStop() {
        super.onStop()
        // Keep active recording running seamlessly across screen rotation,
        // but stop cleanly when the user leaves the app to the background.
        if (!isChangingConfigurations) {
            viewModel.onAppBackgrounded()
        }
    }
}

object KomzRoutes {
    const val ONBOARDING = "onboarding"
    const val MAIN = "main"
    const val HISTORY = "history"
    const val SETTINGS = "settings"
}

/**
 * Monochrome v2 3-tab bottom bar matching the phone mockups in `design/mockups/png/`:
 * pure `background` fill, `1dp` whisper hairline on top, Phosphor Regular (resting) and
 * Filled (active) icons, zero pill background behind icons.
 */
@Composable
fun KomzBottomBar(
    currentRoute: String?,
    onSelectRoute: (String) -> Unit
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .background(MaterialTheme.colorScheme.background)
            .navigationBarsPadding()
    ) {
        HorizontalDivider(thickness = 1.dp, color = KomzThemeTokens.colors.border)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(64.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            KomzBottomBarTab(
                label = stringResource(R.string.main_nav_record),
                selected = currentRoute == KomzRoutes.MAIN,
                restingIconRes = R.drawable.ic_ph_microphone,
                activeIconRes = R.drawable.ic_ph_microphone_fill,
                onClick = { onSelectRoute(KomzRoutes.MAIN) },
                modifier = Modifier.weight(1f)
            )
            KomzBottomBarTab(
                label = stringResource(R.string.main_nav_history),
                selected = currentRoute == KomzRoutes.HISTORY,
                restingIconRes = R.drawable.ic_ph_clock_counter_clockwise,
                activeIconRes = R.drawable.ic_ph_clock_counter_clockwise_fill,
                onClick = { onSelectRoute(KomzRoutes.HISTORY) },
                modifier = Modifier.weight(1f)
            )
            KomzBottomBarTab(
                label = stringResource(R.string.main_nav_settings),
                selected = currentRoute == KomzRoutes.SETTINGS,
                restingIconRes = R.drawable.ic_ph_gear_six,
                activeIconRes = R.drawable.ic_ph_gear_six_fill,
                onClick = { onSelectRoute(KomzRoutes.SETTINGS) },
                modifier = Modifier.weight(1f)
            )
        }
    }
}

@Composable
private fun KomzBottomBarTab(
    label: String,
    selected: Boolean,
    restingIconRes: Int,
    activeIconRes: Int,
    onClick: () -> Unit,
    modifier: Modifier = Modifier
) {
    val tint = if (selected) {
        MaterialTheme.colorScheme.onBackground
    } else {
        MaterialTheme.colorScheme.onSurfaceVariant
    }
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(Dimens.space1, Alignment.CenterVertically),
        modifier = modifier
            .height(64.dp)
            .clickable(
                role = Role.Tab,
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick
            )
            .semantics { this.selected = selected }
    ) {
        Icon(
            painter = painterResource(if (selected) activeIconRes else restingIconRes),
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(Dimens.iconMd)
        )
        Text(
            text = label,
            style = MaterialTheme.typography.labelMedium.copy(
                fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Normal
            ),
            color = tint,
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.padding(horizontal = 4.dp)
        )
    }
}

@Composable
private fun KomzAppNav(viewModel: KomzViewModel, darkTheme: Boolean) {
    val navController = rememberNavController()
    val snackbarHostState = remember { SnackbarHostState() }

    val captureState by viewModel.captureState.collectAsStateWithLifecycle()
    val modelsState by viewModel.modelsState.collectAsStateWithLifecycle()
    val settingsState by viewModel.settingsState.collectAsStateWithLifecycle()
    val historyItems by viewModel.historyItems.collectAsStateWithLifecycle()
    val pendingFeedbackCount by viewModel.pendingFeedbackCount.collectAsStateWithLifecycle()

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    LaunchedEffect(Unit) {
        viewModel.snackbarMessages.collect { message ->
            snackbarHostState.showSnackbar(message)
        }
    }

    val startDestination = remember {
        if (viewModel.shouldShowOnboarding()) KomzRoutes.ONBOARDING else KomzRoutes.MAIN
    }

    fun navigateTab(route: String) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    val sharedBottomBar: @Composable () -> Unit = {
        KomzBottomBar(
            currentRoute = currentRoute,
            onSelectRoute = ::navigateTab
        )
    }

    NavHost(
        navController = navController,
        startDestination = startDestination
    ) {
        composable(KomzRoutes.ONBOARDING) {
            OnboardingScreen(
                modelsState = modelsState,
                darkTheme = darkTheme,
                onDownloadPack = viewModel::startPackDownload,
                onCancelDownload = viewModel::cancelPackDownload,
                onDismissDownload = viewModel::dismissPackDownload,
                onSetActivePack = viewModel::setActivePack,
                onFinishOnboarding = {
                    viewModel.completeOnboarding()
                    navController.navigate(KomzRoutes.MAIN) {
                        popUpTo(KomzRoutes.ONBOARDING) { inclusive = true }
                    }
                },
                snackbarHostState = snackbarHostState
            )
        }

        composable(KomzRoutes.MAIN) {
            MainScreen(
                captureState = captureState,
                modelsState = modelsState,
                darkTheme = darkTheme,
                feedbackConsentGranted = settingsState.feedbackConsentGranted,
                onSetFeedbackConsent = viewModel::setFeedbackConsent,
                snackbarHostState = snackbarHostState,
                onStartRecording = viewModel::startRecording,
                onStopRecording = viewModel::stopRecording,
                onImportAudioUri = viewModel::importAudioFile,
                onCancelImport = viewModel::cancelImport,
                onResetForNewRecording = viewModel::startNewRecordingReset,
                onSubmitFeedback = viewModel::submitFeedback,
                onFlushPendingFeedback = viewModel::retryPendingFeedbackNow,
                onOpenSettings = { navigateTab(KomzRoutes.SETTINGS) },
                bottomBar = sharedBottomBar
            )
        }

        composable(KomzRoutes.HISTORY) {
            HistoryScreen(
                items = historyItems,
                onStartRecordingTab = { navigateTab(KomzRoutes.MAIN) },
                onDeleteItem = viewModel::deleteHistoryItem,
                onDeleteAll = viewModel::deleteAllHistory,
                bottomBar = sharedBottomBar
            )
        }

        composable(KomzRoutes.SETTINGS) {
            SettingsScreen(
                modelsState = modelsState,
                settingsState = settingsState,
                pendingFeedbackCount = pendingFeedbackCount,
                onDownloadPack = viewModel::startPackDownload,
                onCancelDownload = viewModel::cancelPackDownload,
                onSetActivePack = viewModel::setActivePack,
                onDeletePack = viewModel::deletePack,
                onSetFeedbackConsent = viewModel::setFeedbackConsent,
                onSetTelemetryEnabled = viewModel::setTelemetryEnabled,
                onRetryFeedbackUploads = viewModel::retryPendingFeedbackNow,
                onSelectLanguage = viewModel::setAppLanguage,
                onSelectAppearance = viewModel::setAppearanceMode,
                snackbarHostState = snackbarHostState,
                bottomBar = sharedBottomBar
            )
        }
    }
}
