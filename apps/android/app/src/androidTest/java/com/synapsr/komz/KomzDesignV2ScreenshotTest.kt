package com.synapsr.komz

import android.graphics.Bitmap
import android.graphics.Color as AndroidColor
import android.os.SystemClock
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithTag
import androidx.compose.ui.test.onAllNodesWithText
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.history.TranscriptionEntity
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.data.settings.SettingsSnapshot
import com.synapsr.komz.ui.CapturePhase
import com.synapsr.komz.ui.CaptureUiState
import com.synapsr.komz.ui.ModelsUiState
import com.synapsr.komz.ui.screens.HistoryScreen
import com.synapsr.komz.ui.screens.KomzAlloFontFamily
import com.synapsr.komz.ui.screens.MainScreen
import com.synapsr.komz.ui.screens.OnboardingScreen
import com.synapsr.komz.ui.screens.SettingsScreen
import com.synapsr.komz.ui.screens.applyKomzEdgeToEdge
import io.synapsr.komz.design.KomzTheme
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream

/**
 * Deterministic emulator screenshot harness for Komz Design v2.
 * Renders all key screens in light and dark modes with real Allo typography, Phosphor icons,
 * and the AGSL Komz Sky RuntimeShader, saving PNGs into `filesDir/v2_screenshots/` for CI upload
 * and side-by-side comparison with `design/mockups/png/`.
 */
@RunWith(AndroidJUnit4::class)
class KomzDesignV2ScreenshotTest {

    @get:Rule
    val composeRule = createAndroidComposeRule<ComponentActivity>()

    private enum class ScreenCase(val slug: String) {
        ONBOARDING("onboarding-choose-pack"),
        ONBOARDING_OTHER_MODEL("onboarding-other-model"),
        MAIN_IDLE("main-idle"),
        RECORDING_ACTIVE("recording-active"),
        RESULT("result"),
        FEEDBACK_UNCHECKED("feedback-unchecked"),
        HISTORY_LIST("history-list"),
        SETTINGS("settings-packs"),
        SETTINGS_PACKS_MANAGER("settings-packs-manager")
    }

    @Test
    fun captureAllV2ScreensLightAndDark() {
        val app = ApplicationProvider.getApplicationContext<KomzApplication>()
        val args = InstrumentationRegistry.getArguments()
        val langTag = args.getString("komz_capture_lang")?.ifBlank { "fr" } ?: "fr"
        val onlyBasicEn = langTag == "en"

        val outDir = File(app.filesDir, "v2_screenshots").apply { mkdirs() }
        val catalog = ModelCatalogRepository.parseCatalog(ModelCatalogRepository.DEFAULT_CATALOG_JSON)

        val lightInstalled = InstalledModelPack(
            id = ModelCatalogRepository.LIGHT_PACK_ID,
            directory = app.filesDir,
            config = ModelPackConfig(
                id = ModelCatalogRepository.LIGHT_PACK_ID,
                name = "Light — temporary French model",
                names = mapOf(
                    "fr" to "Léger — modèle français temporaire",
                    "en" to "Light — temporary French model"
                )
            ),
            diskSizeBytes = 106_902_947L
        )

        val customPreviewInstalled = InstalledModelPack(
            id = "br-dev-preview",
            directory = app.filesDir,
            config = ModelPackConfig(
                id = "br-dev-preview",
                name = "br-dev-preview",
                names = mapOf("fr" to "br-dev-preview", "en" to "br-dev-preview"),
                language = "br"
            ),
            diskSizeBytes = 118_000_000L
        )

        val modelsIdle = ModelsUiState(
            catalog = catalog,
            installedPacks = listOf(lightInstalled),
            activePack = lightInstalled,
            availableDiskBytes = 5_300_000_000L
        )

        val modelsOnboarding = ModelsUiState(
            catalog = catalog,
            installedPacks = emptyList(),
            activePack = null,
            availableDiskBytes = 5_300_000_000L
        )

        val modelsManager = ModelsUiState(
            catalog = catalog,
            installedPacks = listOf(lightInstalled, customPreviewInstalled),
            activePack = lightInstalled,
            availableDiskBytes = 5_300_000_000L
        )

        val now = System.currentTimeMillis()
        val sampleResult = TranscriptionEntity(
            id = "sample-1",
            text = if (langTag == "en") {
                "Hello, I just arrived at Brest harbour. The weather is calm this morning, and recording works smoothly offline."
            } else {
                "Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin, et l’enregistrement fonctionne très bien sans connexion Internet."
            },
            createdAtEpochMs = now,
            durationMs = 18_000L,
            modelId = ModelCatalogRepository.LIGHT_PACK_ID,
            modelVersion = "1.0",
            source = FeedbackMetadata.SOURCE_MIC,
            audioFilePath = "/tmp/sample.wav",
            feedbackSubmitted = true
        )

        val historySample = listOf(
            sampleResult,
            TranscriptionEntity(
                id = "sample-2",
                text = if (langTag == "en") {
                    "Cultural association meeting: remember to confirm the room for Thursday evening."
                } else {
                    "Réunion de l’association culturelle : penser à confirmer la salle pour jeudi soir."
                },
                createdAtEpochMs = now - 86_400_000L,
                durationMs = 154_000L,
                modelId = ModelCatalogRepository.LIGHT_PACK_ID,
                modelVersion = "1.0",
                source = FeedbackMetadata.SOURCE_IMPORT,
                audioFilePath = null,
                feedbackSubmitted = false
            ),
            TranscriptionEntity(
                id = "sample-3",
                text = if (langTag == "en") {
                    "Saturday market list: buckwheat bread, salted butter, cider from Fouesnant."
                } else {
                    "Liste pour le marché de samedi : pain au sarrasin, beurre demi-sel, cidre de Fouesnant."
                },
                createdAtEpochMs = now - 3 * 86_400_000L,
                durationMs = 41_000L,
                modelId = ModelCatalogRepository.LIGHT_PACK_ID,
                modelVersion = "1.0",
                source = FeedbackMetadata.SOURCE_MIC,
                audioFilePath = null,
                feedbackSubmitted = false
            )
        )

        val sampleSettings = SettingsSnapshot(
            activeModelPackId = ModelCatalogRepository.LIGHT_PACK_ID,
            onboardingCompleted = true,
            feedbackServerUrlOverride = "",
            effectiveFeedbackServerUrl = "",
            remoteCatalogUrlOverride = "",
            effectiveRemoteCatalogUrl = "",
            appLanguage = langTag,
            appearanceMode = AppPreferences.APPEARANCE_SYSTEM
        )

        var activeCase by mutableStateOf(ScreenCase.ONBOARDING)
        var isDark by mutableStateOf(false)

        composeRule.setContent {
            KomzTheme(darkTheme = isDark, fontFamily = KomzAlloFontFamily) {
                key(activeCase, isDark) {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .testTag("v2_case_${activeCase.slug}_${if (isDark) "dark" else "light"}")
                    ) {
                when (activeCase) {
                    ScreenCase.ONBOARDING -> OnboardingScreen(
                        modelsState = modelsOnboarding,
                        darkTheme = isDark,
                        onDownloadPack = {},
                        onCancelDownload = {},
                        onSetActivePack = {},
                        onFinishOnboarding = {},
                        initialShowOtherModelSheet = false,
                        staticSkyOverride = true
                    )

                    ScreenCase.ONBOARDING_OTHER_MODEL -> OnboardingScreen(
                        modelsState = modelsOnboarding,
                        darkTheme = isDark,
                        onDownloadPack = {},
                        onCancelDownload = {},
                        onSetActivePack = {},
                        onFinishOnboarding = {},
                        initialShowOtherModelSheet = true,
                        staticSkyOverride = true
                    )

                    ScreenCase.MAIN_IDLE -> MainScreen(
                        captureState = CaptureUiState(phase = CapturePhase.IDLE),
                        modelsState = modelsIdle,
                        darkTheme = isDark,
                        feedbackServerConfigured = false,
                        snackbarHostState = SnackbarHostState(),
                        onStartRecording = {},
                        onStopRecording = {},
                        onImportAudioUri = {},
                        onCancelImport = {},
                        onResetForNewRecording = {},
                        onSubmitFeedback = { _, _, _, _ -> },
                        onOpenSettings = {},
                        bottomBar = { KomzBottomBar(KomzRoutes.MAIN) {} },
                        staticSkyOverride = true
                    )

                    ScreenCase.RECORDING_ACTIVE -> MainScreen(
                        captureState = CaptureUiState(
                            phase = CapturePhase.RECORDING,
                            elapsedMs = 24_000L,
                            liveLevel = 0.72f,
                            transcript = if (langTag == "en") {
                                "Hello, I just arrived at Brest harbour. The weather is calm this morning"
                            } else {
                                "Bonjour, je viens d’arriver au port de Brest. Le temps est calme ce matin"
                            }
                        ),
                        modelsState = modelsIdle,
                        darkTheme = isDark,
                        feedbackServerConfigured = false,
                        snackbarHostState = SnackbarHostState(),
                        onStartRecording = {},
                        onStopRecording = {},
                        onImportAudioUri = {},
                        onCancelImport = {},
                        onResetForNewRecording = {},
                        onSubmitFeedback = { _, _, _, _ -> },
                        onOpenSettings = {},
                        bottomBar = { KomzBottomBar(KomzRoutes.MAIN) {} },
                        staticSkyOverride = true
                    )

                    ScreenCase.RESULT -> MainScreen(
                        captureState = CaptureUiState(
                            phase = CapturePhase.IDLE,
                            elapsedMs = 18_000L,
                            transcript = sampleResult.text,
                            activeResult = sampleResult
                        ),
                        modelsState = modelsIdle,
                        darkTheme = isDark,
                        feedbackServerConfigured = false,
                        snackbarHostState = SnackbarHostState(),
                        onStartRecording = {},
                        onStopRecording = {},
                        onImportAudioUri = {},
                        onCancelImport = {},
                        onResetForNewRecording = {},
                        onSubmitFeedback = { _, _, _, _ -> },
                        onOpenSettings = {},
                        bottomBar = { KomzBottomBar(KomzRoutes.MAIN) {} },
                        staticSkyOverride = true
                    )

                    ScreenCase.FEEDBACK_UNCHECKED -> MainScreen(
                        captureState = CaptureUiState(
                            phase = CapturePhase.IDLE,
                            elapsedMs = 18_000L,
                            transcript = sampleResult.text,
                            activeResult = sampleResult
                        ),
                        modelsState = modelsIdle,
                        darkTheme = isDark,
                        feedbackServerConfigured = false,
                        snackbarHostState = SnackbarHostState(),
                        onStartRecording = {},
                        onStopRecording = {},
                        onImportAudioUri = {},
                        onCancelImport = {},
                        onResetForNewRecording = {},
                        onSubmitFeedback = { _, _, _, _ -> },
                        onOpenSettings = {},
                        bottomBar = { KomzBottomBar(KomzRoutes.MAIN) {} },
                        initialFeedbackRating = FeedbackMetadata.RATING_BAD,
                        staticSkyOverride = true
                    )

                    ScreenCase.HISTORY_LIST -> HistoryScreen(
                        items = historySample,
                        onStartRecordingTab = {},
                        onDeleteItem = {},
                        onDeleteAll = {},
                        bottomBar = { KomzBottomBar(KomzRoutes.HISTORY) {} }
                    )

                    ScreenCase.SETTINGS -> SettingsScreen(
                        modelsState = modelsIdle,
                        settingsState = sampleSettings,
                        pendingFeedbackCount = 0,
                        onDownloadPack = {},
                        onCancelDownload = {},
                        onSetActivePack = {},
                        onDeletePack = {},
                        onImportModelFolder = {},
                        onRefreshCatalog = {},
                        onSaveCatalogUrl = {},
                        onSaveFeedbackUrl = {},
                        onRetryFeedbackUploads = {},
                        onSelectLanguage = {},
                        onSelectAppearance = {},
                        bottomBar = { KomzBottomBar(KomzRoutes.SETTINGS) {} },
                        initialShowPacksManager = false
                    )

                    ScreenCase.SETTINGS_PACKS_MANAGER -> SettingsScreen(
                        modelsState = modelsManager,
                        settingsState = sampleSettings,
                        pendingFeedbackCount = 0,
                        onDownloadPack = {},
                        onCancelDownload = {},
                        onSetActivePack = {},
                        onDeletePack = {},
                        onImportModelFolder = {},
                        onRefreshCatalog = {},
                        onSaveCatalogUrl = {},
                        onSaveFeedbackUrl = {},
                        onRetryFeedbackUploads = {},
                        onSelectLanguage = {},
                        onSelectAppearance = {},
                        bottomBar = { KomzBottomBar(KomzRoutes.SETTINGS) {} },
                        initialShowPacksManager = true
                    )
                }
                    }
                }
            }
        }

        val cases = if (onlyBasicEn) {
            listOf(ScreenCase.ONBOARDING, ScreenCase.MAIN_IDLE, ScreenCase.RESULT)
        } else {
            ScreenCase.entries
        }
        val themes = if (onlyBasicEn) listOf(false) else listOf(false, true)

        val uiAutomation = InstrumentationRegistry.getInstrumentation().uiAutomation
        for (dark in themes) {
            val themeName = if (dark) "dark" else "light"
            composeRule.runOnUiThread {
                composeRule.activity.enableEdgeToEdge(
                    statusBarStyle = if (dark) {
                        SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                    },
                    navigationBarStyle = if (dark) {
                        SystemBarStyle.dark(AndroidColor.TRANSPARENT)
                    } else {
                        SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
                    }
                )
                composeRule.activity.applyKomzEdgeToEdge(dark)
            }
            var previousBytes: ByteArray? = null
            for (screen in cases) {
                val expectedTag = "v2_case_${screen.slug}_$themeName"
                composeRule.runOnIdle {
                    isDark = dark
                    activeCase = screen
                }
                composeRule.waitUntil(timeoutMillis = 5_000L) {
                    composeRule.onAllNodesWithTag(expectedTag).fetchSemanticsNodes().isNotEmpty()
                }
                when (screen) {
                    ScreenCase.ONBOARDING_OTHER_MODEL -> composeRule.waitUntil(timeoutMillis = 5_000L) {
                        composeRule.onAllNodesWithText(
                            composeRule.activity.getString(R.string.onboarding_skip),
                            useUnmergedTree = true
                        ).fetchSemanticsNodes().isNotEmpty()
                    }
                    ScreenCase.MAIN_IDLE -> composeRule.waitUntil(timeoutMillis = 5_000L) {
                        composeRule.onAllNodesWithTag("record_toggle_button").fetchSemanticsNodes().isNotEmpty()
                    }
                    ScreenCase.RECORDING_ACTIVE -> composeRule.waitUntil(timeoutMillis = 5_000L) {
                        composeRule.onAllNodesWithTag("recording_timer").fetchSemanticsNodes().isNotEmpty()
                    }
                    ScreenCase.RESULT -> composeRule.waitUntil(timeoutMillis = 5_000L) {
                        composeRule.onAllNodesWithTag("copy_transcript_button").fetchSemanticsNodes().isNotEmpty()
                    }
                    ScreenCase.FEEDBACK_UNCHECKED -> composeRule.waitUntil(timeoutMillis = 5_000L) {
                        composeRule.onAllNodesWithTag("feedback_submit_button").fetchSemanticsNodes().isNotEmpty()
                    }
                    ScreenCase.SETTINGS_PACKS_MANAGER -> composeRule.waitUntil(timeoutMillis = 5_000L) {
                        composeRule.onAllNodesWithText(
                            composeRule.activity.getString(R.string.packs_import_folder_title),
                            useUnmergedTree = true
                        ).fetchSemanticsNodes().isNotEmpty()
                    }
                    else -> Unit
                }
                composeRule.waitForIdle()
                // Let ModalBottomSheet / AGSL shader / system bar appearance commit to SurfaceFlinger
                var pngBytes = ByteArray(0)
                for (attempt in 1..4) {
                    SystemClock.sleep(if (attempt == 1) 700L else 500L)
                    composeRule.waitForIdle()
                    val bitmap = uiAutomation.takeScreenshot()
                    assertTrue("Failed to capture screenshot for ${screen.slug}-$langTag-$themeName", bitmap != null)
                    val baos = ByteArrayOutputStream()
                    bitmap.compress(Bitmap.CompressFormat.PNG, 100, baos)
                    bitmap.recycle()
                    pngBytes = baos.toByteArray()
                    if (previousBytes == null || !pngBytes.contentEquals(previousBytes)) {
                        break
                    }
                }
                assertFalse(
                    "Screenshot for ${screen.slug}-$langTag-$themeName matched previous screen frame",
                    previousBytes != null && pngBytes.contentEquals(previousBytes)
                )
                previousBytes = pngBytes

                val outFile = File(outDir, "${screen.slug}-$langTag-$themeName.png")
                FileOutputStream(outFile).use { stream ->
                    stream.write(pngBytes)
                }
                assertTrue(outFile.isFile && outFile.length() > 1_000L)
            }
        }
    }
}
