package com.synapsr.komz

import android.content.ClipboardManager
import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTextClearance
import androidx.compose.ui.test.performTextInput
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.asr.SherpaOfflineRecognizerEngine
import com.synapsr.komz.asr.SherpaSileroVad
import com.synapsr.komz.asr.TranscriptionPipeline
import com.synapsr.komz.audio.AudioResampler
import com.synapsr.komz.audio.WavReader
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.feedback.FeedbackRepository
import com.synapsr.komz.data.history.TranscriptionEntity
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.ui.CapturePhase
import com.synapsr.komz.ui.CaptureUiState
import com.synapsr.komz.ui.ModelsUiState
import com.synapsr.komz.ui.screens.KomzAlloFontFamily
import com.synapsr.komz.ui.screens.MainScreen
import io.synapsr.komz.design.KomzTheme
import kotlinx.coroutines.runBlocking
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.net.InetAddress
import java.util.concurrent.TimeUnit

@RunWith(AndroidJUnit4::class)
class KomzEndToEndInstrumentedTest {

    @get:Rule
    val composeRule = createComposeRule()

    /**
     * Real on-device / emulator integration test using sherpa-onnx v2.0.3 + bundled Silero VAD
     * + the Komz Mini v3 Breton model pack (`komz-mini-v3`) transcribing `fr-french.wav`.
     *
     * Skips gracefully via [assumeTrue] if the model pack is not installed on the device.
     */
    @Test
    fun transcribesFrenchTestWavProgressivelyWithSherpaOnnxAndSileroVad() = runBlocking {
        val appContext = ApplicationProvider.getApplicationContext<Context>()
        val testContext = InstrumentationRegistry.getInstrumentation().context

        val requireAsrTest = InstrumentationRegistry.getArguments()
            .getString("komz_require_asr_test", "false")
            .equals("true", ignoreCase = true)

        val candidateDirs = listOfNotNull(
            File(appContext.filesDir, "models/${ModelCatalogRepository.LIGHT_PACK_ID}"),
            appContext.getExternalFilesDir(null)?.let {
                File(it, "models/${ModelCatalogRepository.LIGHT_PACK_ID}")
            },
            File("/data/local/tmp/komz-test-model/${ModelCatalogRepository.LIGHT_PACK_ID}")
        )
        val modelDir = candidateDirs.firstOrNull {
            it.isDirectory && ModelPackConfig.validateModelDirectory(it).isEmpty()
        }
        if (requireAsrTest) {
            assertNotNull(
                "Light model pack is required in CI but not found in ${candidateDirs.joinToString()}",
                modelDir
            )
        } else {
            assumeTrue(
                "Skipping ASR integration test: Light model pack not present in ${candidateDirs.joinToString()}",
                modelDir != null
            )
        }

        val decodedWav = testContext.assets.open("fr-french.wav").use { WavReader.read(it) }
        assertTrue("Test WAV must contain audio samples", decodedWav.samples16kMono.isNotEmpty())

        val recognizer = SherpaOfflineRecognizerEngine()
        val vad = SherpaSileroVad(assetManager = appContext.assets)
        try {
            recognizer.ensureLoaded(modelDir!!)
            val pipeline = TranscriptionPipeline(vad = vad, recognizer = recognizer)
            val progressiveUpdates = mutableListOf<String>()

            // Feed in realistic 1024-sample chunks (64 ms) to verify progressive transcription
            val samples = decodedWav.samples16kMono
            var offset = 0
            while (offset < samples.size) {
                val end = minOf(offset + 1024, samples.size)
                pipeline.processChunk(samples.copyOfRange(offset, end)) { text ->
                    progressiveUpdates.add(text)
                }
                offset = end
            }
            val finalTranscript = pipeline.finish { text ->
                progressiveUpdates.add(text)
            }

            android.util.Log.i("KomzE2E", "Transcribed fr-french.wav: '$finalTranscript'")

            assertTrue(
                "Expected non-empty French transcript, got: '$finalTranscript'",
                finalTranscript.isNotBlank()
            )
            assertTrue(
                "Expected at least one progressive update",
                progressiveUpdates.isNotEmpty()
            )
            assertEquals(finalTranscript, progressiveUpdates.last())
        } finally {
            vad.close()
            recognizer.close()
        }
    }

    /**
     * Verifies transcript display, Copy to clipboard, Feedback sheet default unchecked consent,
     * editable correction, consent gating, and multipart Feedback API submission against MockWebServer.
     */
    @Test
    fun copyAndFeedbackSheetConsentAndQueueWorkEndToEnd() = runBlocking {
        val app = ApplicationProvider.getApplicationContext<KomzApplication>()
        val container = app.container

        val mockServer = MockWebServer()
        mockServer.start(InetAddress.getByName("127.0.0.1"), 0)
        try {
            val baseUrl = mockServer.url("/").toString().trimEnd('/')
            container.preferences.feedbackServerUrlOverride = baseUrl
            container.database.feedbackQueueDao().deleteAll()

            // Pass context = null so FeedbackUploadWorker does not race with processQueueOnce().
            val feedbackRepository = FeedbackRepository(
                context = null,
                feedbackQueueDao = container.database.feedbackQueueDao(),
                historyRepository = container.historyRepository,
                preferences = container.preferences,
                apiClient = container.feedbackApiClient,
                feedbackAudioDir = File(app.cacheDir, "test_feedback_audio")
            )

            val wavFile = File(app.cacheDir, "ui_test_sample.wav")
            AudioResampler.writeWav16kMono(FloatArray(8_000) { 0.1f }, wavFile)

            val transcriptText = "Bonjour de Brest, c'hwi a zo mat !"
            val savedItem = container.historyRepository.saveTranscription(
                text = transcriptText,
                durationMs = 500L,
                modelId = ModelCatalogRepository.LIGHT_PACK_ID,
                modelVersion = "3.0",
                source = FeedbackMetadata.SOURCE_MIC,
                audioFilePath = wavFile.absolutePath
            )

            val fakeInstalledPack = InstalledModelPack(
                id = ModelCatalogRepository.LIGHT_PACK_ID,
                directory = app.filesDir,
                config = ModelPackConfig(
                    id = ModelCatalogRepository.LIGHT_PACK_ID,
                    name = "Komz Mini v3 — Breton (Recommended)",
                    language = "br",
                    tier = "mini",
                    version = "3.0"
                ),
                diskSizeBytes = 136_487_451L
            )

            var consentGranted by mutableStateOf(false)
            val submissions = mutableListOf<Triple<String, String?, Boolean>>()
            var activityContext: Context? = null

            composeRule.setContent {
                activityContext = LocalContext.current
                KomzTheme(fontFamily = KomzAlloFontFamily) {
                    MainScreen(
                        captureState = CaptureUiState(
                            phase = CapturePhase.IDLE,
                            transcript = transcriptText,
                            activeResult = savedItem
                        ),
                        modelsState = ModelsUiState(
                            installedPacks = listOf(fakeInstalledPack),
                            activePack = fakeInstalledPack
                        ),
                        darkTheme = false,
                        feedbackConsentGranted = consentGranted,
                        onSetFeedbackConsent = { granted -> consentGranted = granted },
                        snackbarHostState = androidx.compose.material3.SnackbarHostState(),
                        onStartRecording = {},
                        onStopRecording = {},
                        onImportAudioUri = {},
                        onCancelImport = {},
                        onResetForNewRecording = {},
                        onSubmitFeedback = { item, rating, corrected, consent ->
                            submissions.add(Triple(rating, corrected, consent))
                            runBlocking {
                                feedbackRepository.submitFeedback(
                                    transcriptionId = item.id,
                                    rating = rating,
                                    transcript = item.text,
                                    correctedText = corrected,
                                    modelId = item.modelId,
                                    modelVersion = item.modelVersion,
                                    source = item.source,
                                    durationMs = item.durationMs,
                                    sourceAudioFilePath = item.audioFilePath,
                                    consentAccepted = consent
                                )
                            }
                        },
                        onOpenSettings = {},
                        staticSkyOverride = true
                    )
                }
            }

            // Ensure no system dialog steals window focus before verifying clipboard access
            runCatching {
                InstrumentationRegistry.getInstrumentation().uiAutomation
                    .executeShellCommand("am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS")
                    .close()
            }

            // 1. Transcript is displayed and Copy copies exact text to Android clipboard
            composeRule.onNodeWithTag("transcript_text").assertIsDisplayed()
            composeRule.onNodeWithTag("copy_transcript_button").assertIsDisplayed().performClick()
            composeRule.waitForIdle()

            var copied: String? = null
            composeRule.waitUntil(timeoutMillis = 5_000) {
                composeRule.runOnIdle {
                    val clipboard = (activityContext ?: app).getSystemService(ClipboardManager::class.java)
                    copied = clipboard?.primaryClip?.getItemAt(0)?.text?.toString()
                }
                copied == transcriptText
            }
            assertEquals(transcriptText, copied)

            // 2. First tap on thumbs-down opens one-time consent sheet; tapping "Not now" sends NOTHING
            composeRule.onNodeWithTag("feedback_thumb_down").assertIsDisplayed().performClick()
            composeRule.waitForIdle()
            composeRule.onNodeWithTag("feedback_consent_later").performScrollTo().performClick()
            composeRule.waitForIdle()
            assertFalse(consentGranted)
            assertTrue(submissions.isEmpty())

            // 3. Tap thumbs-down again and accept one-time consent -> negative feedback sends IMMEDIATELY
            composeRule.onNodeWithTag("feedback_thumb_down").assertIsDisplayed().performClick()
            composeRule.waitForIdle()
            composeRule.onNodeWithTag("feedback_consent_accept").performScrollTo().performClick()
            composeRule.waitForIdle()

            assertTrue(consentGranted)
            assertEquals(1, submissions.size)
            assertEquals(FeedbackMetadata.RATING_BAD, submissions[0].first)
            assertEquals(null, submissions[0].second)
            assertEquals(true, submissions[0].third)

            // 4. Optional non-blocking correction prompt appears -> open, edit, send correction
            composeRule.onNodeWithTag("feedback_negative_followup_card").assertIsDisplayed()
            composeRule.onNodeWithTag("feedback_open_correction_button").assertIsDisplayed().performClick()
            composeRule.waitForIdle()
            composeRule.onNodeWithTag("feedback_corrected_field").performScrollTo().performTextClearance()
            composeRule.onNodeWithTag("feedback_corrected_field")
                .performTextInput("Bonjour de Brest, c'hwi a zo mat.")
            composeRule.onNodeWithTag("feedback_correction_submit").performScrollTo().performClick()
            composeRule.waitForIdle()

            assertEquals(2, submissions.size)
            assertEquals(FeedbackMetadata.RATING_BAD, submissions[1].first)
            assertEquals("Bonjour de Brest, c'hwi a zo mat.", submissions[1].second)
            assertEquals(true, submissions[1].third)

            // 5. Verify both queued feedback entries upload to MockWebServer per the API contract
            mockServer.enqueue(MockResponse().setResponseCode(201).setBody("""{"id":"fb-e2e-1"}"""))
            mockServer.enqueue(MockResponse().setResponseCode(201).setBody("""{"id":"fb-e2e-2"}"""))
            val stillNeedsRetry = feedbackRepository.processQueueOnce()
            val pendingAfter = container.database.feedbackQueueDao().getPending()
            assertFalse(
                "Expected feedback queue to drain cleanly, remaining=${pendingAfter.map { "${it.status}:${it.lastError}" }}",
                stillNeedsRetry
            )

            val firstReq = mockServer.takeRequest(5, TimeUnit.SECONDS)
            assertNotNull("Expected first POST /v1/feedback request on MockWebServer", firstReq)
            assertEquals("/v1/feedback", firstReq!!.path)
            assertNotNull(firstReq.getHeader("Idempotency-Key"))
            val firstBody = firstReq.body.readUtf8()
            assertTrue(firstBody.contains("\"rating\":\"bad\""))
            assertTrue(firstBody.contains("\"accepted\":true"))

            val secondReq = mockServer.takeRequest(5, TimeUnit.SECONDS)
            assertNotNull("Expected correction POST /v1/feedback request on MockWebServer", secondReq)
            assertEquals("/v1/feedback", secondReq!!.path)
            val secondBody = secondReq.body.readUtf8()
            assertTrue(secondBody.contains("\"rating\":\"bad\""))
            assertTrue(secondBody.contains("\"accepted\":true"))
            assertTrue(secondBody.contains("Bonjour de Brest, c'hwi a zo mat."))
        } finally {
            container.preferences.feedbackServerUrlOverride = ""
            mockServer.shutdown()
        }
    }
}
