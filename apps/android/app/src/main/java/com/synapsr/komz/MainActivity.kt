package com.synapsr.komz

import android.os.Bundle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.appcompat.app.AppCompatActivity
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.ui.KomzViewModel
import com.synapsr.komz.ui.screens.HistoryScreen
import com.synapsr.komz.ui.screens.MainScreen
import com.synapsr.komz.ui.screens.OnboardingScreen
import com.synapsr.komz.ui.screens.SettingsScreen
import io.synapsr.komz.design.KomzTheme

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
private fun KomzAppNav(viewModel: KomzViewModel) {
    val navController = rememberNavController()
    val snackbarHostState = remember { SnackbarHostState() }

    val captureState by viewModel.captureState.collectAsStateWithLifecycle()
    val modelsState by viewModel.modelsState.collectAsStateWithLifecycle()
    val settingsState by viewModel.settingsState.collectAsStateWithLifecycle()
    val historyItems by viewModel.historyItems.collectAsStateWithLifecycle()
    val pendingFeedbackCount by viewModel.pendingFeedbackCount.collectAsStateWithLifecycle()

    LaunchedEffect(Unit) {
        viewModel.snackbarMessages.collect { message ->
            snackbarHostState.showSnackbar(message)
        }
    }

    val startDestination = remember {
        if (viewModel.shouldShowOnboarding()) KomzRoutes.ONBOARDING else KomzRoutes.MAIN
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
                onOpenHistory = { navController.navigate(KomzRoutes.HISTORY) },
                onOpenSettings = { navController.navigate(KomzRoutes.SETTINGS) }
            )
        }

        composable(KomzRoutes.HISTORY) {
            HistoryScreen(
                items = historyItems,
                onBack = { navController.popBackStack() },
                onDeleteItem = viewModel::deleteHistoryItem,
                onDeleteAll = viewModel::deleteAllHistory
            )
        }

        composable(KomzRoutes.SETTINGS) {
            SettingsScreen(
                modelsState = modelsState,
                settingsState = settingsState,
                pendingFeedbackCount = pendingFeedbackCount,
                snackbarHostState = snackbarHostState,
                onBack = { navController.popBackStack() },
                onDownloadPack = viewModel::startPackDownload,
                onCancelDownload = viewModel::cancelPackDownload,
                onSetActivePack = viewModel::setActivePack,
                onDeletePack = viewModel::deletePack,
                onImportModelFolder = viewModel::importCustomModelFolder,
                onRefreshCatalog = { viewModel.refreshCatalog(silent = false) },
                onSaveAdvancedUrls = viewModel::saveAdvancedUrls,
                onRetryFeedback = viewModel::retryPendingFeedbackNow,
                onSelectLanguage = viewModel::setAppLanguage,
                onSelectAppearance = viewModel::setAppearanceMode
            )
        }
    }
}
