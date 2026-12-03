package com.synapsr.komz

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Column
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.History
import androidx.compose.material.icons.filled.Mic
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.res.stringResource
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
import com.synapsr.komz.ui.screens.MainScreen
import com.synapsr.komz.ui.screens.OnboardingScreen
import com.synapsr.komz.ui.screens.SettingsScreen
import io.synapsr.komz.design.KomzTheme
import io.synapsr.komz.design.KomzThemeTokens

class MainActivity : AppCompatActivity() {

    private val viewModel: KomzViewModel by viewModels()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            val settingsState by viewModel.settingsState.collectAsStateWithLifecycle()
            val darkTheme = when (settingsState.appearanceMode) {
                AppPreferences.APPEARANCE_LIGHT -> false
                AppPreferences.APPEARANCE_DARK -> true
                else -> isSystemInDarkTheme()
            }
            KomzTheme(darkTheme = darkTheme) {
                KomzAppNav(viewModel = viewModel)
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

private object KomzRoutes {
    const val ONBOARDING = "onboarding"
    const val MAIN = "main"
    const val HISTORY = "history"
    const val SETTINGS = "settings"
}

@Composable
private fun KomzBottomBar(
    navController: NavHostController,
    currentRoute: String?
) {
    fun navigateTab(route: String) {
        navController.navigate(route) {
            popUpTo(navController.graph.findStartDestination().id) {
                saveState = true
            }
            launchSingleTop = true
            restoreState = true
        }
    }

    Column {
        HorizontalDivider(color = KomzThemeTokens.colors.border)
        NavigationBar(
            containerColor = MaterialTheme.colorScheme.surface,
            tonalElevation = 0.dp
        ) {
            NavigationBarItem(
                selected = currentRoute == KomzRoutes.MAIN,
                onClick = { navigateTab(KomzRoutes.MAIN) },
                icon = { Icon(Icons.Default.Mic, contentDescription = null) },
                label = { Text(stringResource(R.string.main_nav_record)) }
            )
            NavigationBarItem(
                selected = currentRoute == KomzRoutes.HISTORY,
                onClick = { navigateTab(KomzRoutes.HISTORY) },
                icon = { Icon(Icons.Default.History, contentDescription = null) },
                label = { Text(stringResource(R.string.main_nav_history)) }
            )
            NavigationBarItem(
                selected = currentRoute == KomzRoutes.SETTINGS,
                onClick = { navigateTab(KomzRoutes.SETTINGS) },
                icon = { Icon(Icons.Default.Settings, contentDescription = null) },
                label = { Text(stringResource(R.string.main_nav_settings)) }
            )
        }
    }
}

@Composable
private fun KomzAppNav(viewModel: KomzViewModel) {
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

    val sharedBottomBar: @Composable () -> Unit = {
        KomzBottomBar(navController = navController, currentRoute = currentRoute)
    }

    NavHost(
        navController = navController,
        startDestination = startDestination
    ) {
        composable(KomzRoutes.ONBOARDING) {
            OnboardingScreen(
                modelsState = modelsState,
                onDownloadPack = viewModel::startPackDownload,
                onCancelDownload = viewModel::cancelPackDownload,
                onSetActivePack = viewModel::setActivePack,
                onFinishOnboarding = {
                    viewModel.completeOnboarding()
                    navController.navigate(KomzRoutes.MAIN) {
                        popUpTo(KomzRoutes.ONBOARDING) { inclusive = true }
                    }
                }
            )
        }

        composable(KomzRoutes.MAIN) {
            MainScreen(
                captureState = captureState,
                modelsState = modelsState,
                feedbackServerConfigured = settingsState.effectiveFeedbackServerUrl.isNotBlank(),
                snackbarHostState = snackbarHostState,
                onStartRecording = viewModel::startRecording,
                onStopRecording = viewModel::stopRecording,
                onImportAudioUri = viewModel::importAudioFile,
                onCancelImport = viewModel::cancelImport,
                onResetForNewRecording = viewModel::startNewRecordingReset,
                onSubmitFeedback = viewModel::submitFeedback,
                onOpenSettings = {
                    navController.navigate(KomzRoutes.SETTINGS) {
                        launchSingleTop = true
                    }
                },
                bottomBar = sharedBottomBar
            )
        }

        composable(KomzRoutes.HISTORY) {
            HistoryScreen(
                items = historyItems,
                onStartRecordingTab = {
                    navController.navigate(KomzRoutes.MAIN) {
                        launchSingleTop = true
                    }
                },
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
                snackbarHostState = snackbarHostState,
                onDownloadPack = viewModel::startPackDownload,
                onCancelDownload = viewModel::cancelPackDownload,
                onSetActivePack = viewModel::setActivePack,
                onDeletePack = viewModel::deletePack,
                onImportModelFolder = viewModel::importCustomModelFolder,
                onRefreshCatalog = { viewModel.refreshCatalog(silent = false) },
                onSaveAdvancedUrls = viewModel::saveAdvancedUrls,
                onRetryFeedback = viewModel::retryPendingFeedbackNow,
                onSelectLanguage = viewModel::setAppLanguage,
                onSelectAppearance = viewModel::setAppearanceMode,
                bottomBar = sharedBottomBar
            )
        }
    }
}
