package com.synapsr.komz

import android.content.Intent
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.keyboard.KeyboardStatusChecker
import com.synapsr.komz.ui.KomzViewModel
import com.synapsr.komz.ui.screens.HistoryScreen
import com.synapsr.komz.ui.screens.KeyboardSetupScreen
import com.synapsr.komz.ui.screens.KomzAlloFontFamily
import com.synapsr.komz.ui.screens.MainScreen
import com.synapsr.komz.ui.screens.OnboardingScreen
import com.synapsr.komz.ui.screens.SettingsScreen
import com.synapsr.komz.ui.screens.applyKomzEdgeToEdge
import io.synapsr.komz.design.Dimens
import io.synapsr.komz.design.KomzTheme
import io.synapsr.komz.design.KomzThemeTokens
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

class MainActivity : AppCompatActivity() {

    private val viewModel: KomzViewModel by viewModels()
    private val _keyboardSetupRequests = MutableStateFlow(0)
    private val keyboardSetupRequests: StateFlow<Int> = _keyboardSetupRequests.asStateFlow()

    override fun onCreate(savedInstanceState: Bundle?) {
        val savedLanguage = (application as? KomzApplication)
            ?.container
            ?.preferences
            ?.appLanguage
            .orEmpty()
        val currentAppLocales = AppCompatDelegate.getApplicationLocales()
        val currentPrimaryTag = currentAppLocales.toLanguageTags()
            .split(',')
            .firstOrNull()
            ?.trim()
            ?.lowercase()
            .orEmpty()
        if (currentPrimaryTag == "br" || currentPrimaryTag.startsWith("br-") || currentPrimaryTag.startsWith("br_")) {
            val targetTag = savedLanguage.ifBlank { com.synapsr.komz.data.settings.AppLanguageResolver.LANG_FR }
            AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(targetTag))
        } else if (savedLanguage.isNotBlank() && currentAppLocales.isEmpty) {
            AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags(savedLanguage))
        }
        super.onCreate(savedInstanceState)
        if (shouldOpenKeyboardSetup(intent)) {
            _keyboardSetupRequests.value += 1
        }
        enableEdgeToEdge()
        setContent {
            val settingsState by viewModel.settingsState.collectAsStateWithLifecycle()
            val keyboardSetupSignal by keyboardSetupRequests.collectAsStateWithLifecycle()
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
                KomzAppNav(
                    viewModel = viewModel,
                    darkTheme = darkTheme,
                    keyboardSetupSignal = keyboardSetupSignal
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        if (shouldOpenKeyboardSetup(intent)) {
            _keyboardSetupRequests.value += 1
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

    private fun shouldOpenKeyboardSetup(intent: Intent?): Boolean {
        if (intent == null) return false
        return intent.action == ACTION_OPEN_KEYBOARD_SETUP ||
            intent.getBooleanExtra(EXTRA_OPEN_KEYBOARD_SETUP, false)
    }

    companion object {
        const val ACTION_OPEN_KEYBOARD_SETUP = "com.synapsr.komz.action.OPEN_KEYBOARD_SETUP"
        const val EXTRA_OPEN_KEYBOARD_SETUP = "open_keyboard_setup"
    }
}

object KomzRoutes {
    const val ONBOARDING = "onboarding"
    const val MAIN = "main"
    const val HISTORY = "history"
    const val SETTINGS = "settings"
    const val KEYBOARD_SETUP = "keyboard_setup"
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
private fun KomzAppNav(
    viewModel: KomzViewModel,
    darkTheme: Boolean,
    keyboardSetupSignal: Int = 0
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val navController = rememberNavController()
    val snackbarHostState = remember { SnackbarHostState() }

    val captureState by viewModel.captureState.collectAsStateWithLifecycle()
    val modelsState by viewModel.modelsState.collectAsStateWithLifecycle()
    val settingsState by viewModel.settingsState.collectAsStateWithLifecycle()
    val historyItems by viewModel.historyItems.collectAsStateWithLifecycle()
    val pendingFeedbackCount by viewModel.pendingFeedbackCount.collectAsStateWithLifecycle()

    var keyboardStatus by remember {
        mutableStateOf(
            KeyboardStatusChecker.check(
                context = context,
                hasInstalledVoice = modelsState.activePack != null,
                hasTriedKeyboard = settingsState.keyboardTried
            )
        )
    }

    fun refreshKeyboardStatus() {
        keyboardStatus = KeyboardStatusChecker.check(
            context = context,
            hasInstalledVoice = modelsState.activePack != null,
            hasTriedKeyboard = settingsState.keyboardTried
        )
    }

    DisposableEffect(lifecycleOwner, modelsState.activePack?.id, settingsState.keyboardTried) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                refreshKeyboardStatus()
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(modelsState.activePack?.id, settingsState.keyboardTried) {
        refreshKeyboardStatus()
    }

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    LaunchedEffect(Unit) {
        viewModel.snackbarMessages.collect { message ->
            snackbarHostState.showSnackbar(message)
        }
    }

    LaunchedEffect(keyboardSetupSignal) {
        if (keyboardSetupSignal > 0) {
            navController.navigate(KomzRoutes.KEYBOARD_SETUP) {
                launchSingleTop = true
            }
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
                showKeyboardPromo = modelsState.activePack != null &&
                    !keyboardStatus.isKeyboardEnabled &&
                    !settingsState.keyboardBannerDismissed,
                onOpenKeyboardSetup = {
                    navController.navigate(KomzRoutes.KEYBOARD_SETUP) {
                        launchSingleTop = true
                    }
                },
                onDismissKeyboardPromo = viewModel::dismissKeyboardBanner,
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
                keyboardStatus = keyboardStatus,
                onOpenKeyboardSetup = {
                    navController.navigate(KomzRoutes.KEYBOARD_SETUP) {
                        launchSingleTop = true
                    }
                },
                snackbarHostState = snackbarHostState,
                bottomBar = sharedBottomBar
            )
        }

        composable(KomzRoutes.KEYBOARD_SETUP) {
            KeyboardSetupScreen(
                modelsState = modelsState,
                keyboardStatus = keyboardStatus,
                onRefreshStatus = ::refreshKeyboardStatus,
                onMarkKeyboardTried = viewModel::markKeyboardTried,
                onDownloadPack = viewModel::startPackDownload,
                onOpenVoiceSettings = { navigateTab(KomzRoutes.SETTINGS) },
                onBack = {
                    if (!navController.popBackStack()) {
                        navigateTab(KomzRoutes.MAIN)
                    }
                },
                snackbarHostState = snackbarHostState
            )
        }
    }
}
