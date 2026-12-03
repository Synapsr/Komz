package com.synapsr.komz

import android.content.Intent
import android.net.Uri
import android.util.Log
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.asr.TranscriptionPipeline
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.model.ModelCatalogRepository
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File

/**
 * Instrumented smoke test designed to verify the R8-minified, resource-shrunk release build
 * (without relying on `debugImplementation` test manifests or `BootstrapActivity`):
 * 1. Confirms package id (`io.synapsr.komz`), exercises kotlinx.serialization catalog/config
 *    parsing and Room persistence under R8, and launches [MainActivity] directly via
 *    [android.app.Instrumentation.startActivitySync].
 * 2. Runs real sherpa-onnx v2.0.3 + bundled Silero VAD transcription of `fr-french.wav` through
 *    the production `AudioFileDecoder` + `TranscriptionPipeline` path.
 */
@RunWith(AndroidJUnit4::class)
class KomzReleaseSmokeInstrumentedTest {

    @Test
    fun releaseBuildLaunchesMainActivityAndExercisesSerializationAndRoom() {
        runBlocking {
        val instrumentation = InstrumentationRegistry.getInstrumentation()
        val app = ApplicationProvider.getApplicationContext<KomzApplication>()
        val expectRelease = InstrumentationRegistry.getArguments()
            .getString("komz_expect_release", "false")
            .equals("true", ignoreCase = true)

        Log.i(TAG, "Starting release smoke launch test (pkg=${app.packageName}, debug=${BuildConfig.DEBUG})")
        assertEquals("io.synapsr.komz", app.packageName)
        assertEquals("0.1.0", BuildConfig.VERSION_NAME)
        assertTrue("versionCode must be >= 1", BuildConfig.VERSION_CODE >= 1)
        if (expectRelease) {
            assertFalse("Expected non-debug release build", BuildConfig.DEBUG)
        }

        // Verify kotlinx.serialization catalog & config round-trip under R8
        val catalog = ModelCatalogRepository.embeddedCatalog()
        assertTrue(
            "Embedded catalog must contain Light pack",
            catalog.packs.any { it.id == ModelCatalogRepository.LIGHT_PACK_ID }
        )
        val roundTripped = ModelPackConfig.parse(
            ModelPackConfig.serialize(
                ModelPackConfig(
                    id = ModelCatalogRepository.LIGHT_PACK_ID,
                    name = "Light — temporary French model",
                    names = mapOf(
                        "fr" to "Léger — modèle français temporaire",
                        "en" to "Light — temporary French model"
                    ),
                    language = "fr",
                    featureDim = 80,
                    sampleRate = 16_000,
                    modelType = "nemo_transducer"
                )
            )
        )
        assertEquals(ModelCatalogRepository.LIGHT_PACK_ID, roundTripped.id)
        assertEquals(80, roundTripped.featureDim)
        Log.i(TAG, "Serialization check passed (${catalog.packs.size} catalog packs)")

        // Verify Room database persistence under R8
        val saved = app.container.historyRepository.saveTranscription(
            text = "Smoke test Komz",
            durationMs = 1_000L,
            modelId = ModelCatalogRepository.LIGHT_PACK_ID,
            modelVersion = "1.0",
            source = FeedbackMetadata.SOURCE_MIC,
            audioFilePath = null
        )
        try {
            val loaded = app.container.historyRepository.getById(saved.id)
            assertNotNull("Expected Room to return saved transcription", loaded)
            assertEquals("Smoke test Komz", loaded!!.text)
        } finally {
            app.container.historyRepository.deleteItem(saved.id)
        }
        Log.i(TAG, "Room persistence check passed")

        // Launch MainActivity directly via Instrumentation (no BootstrapActivity / ui-test-manifest required)
        val launchIntent = Intent(app, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        val activity = instrumentation.startActivitySync(launchIntent)
        try {
            assertNotNull("Expected MainActivity instance from startActivitySync", activity)
            var decorAttached = false
            var finishing = true
            instrumentation.runOnMainSync {
                finishing = activity.isFinishing
                decorAttached = activity.window?.decorView != null
            }
            assertFalse("MainActivity should remain active after launch", finishing)
            assertTrue("MainActivity window decorView must be initialized", decorAttached)
        } finally {
            instrumentation.runOnMainSync {
                if (!activity.isFinishing) {
                    activity.finish()
                }
            }
        }
        Log.i(
            TAG,
            "Release smoke launch passed: pkg=${app.packageName}, debug=${BuildConfig.DEBUG}, " +
                "version=${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})"
        )
        }
    }

    @Test
    fun releaseBuildTranscribesFrenchTestWavWithSherpaOnnxAndSileroVad() {
        runBlocking {
        val app = ApplicationProvider.getApplicationContext<KomzApplication>()
        val testContext = InstrumentationRegistry.getInstrumentation().context
        val args = InstrumentationRegistry.getArguments()
        val requireAsrTest = args.getString("komz_require_asr_test", "false")
            .equals("true", ignoreCase = true)
        val expectRelease = args.getString("komz_expect_release", "false")
            .equals("true", ignoreCase = true)

        if (expectRelease) {
            assertFalse("Expected non-debug release build for ASR smoke test", BuildConfig.DEBUG)
        }

        val candidateDirs = listOfNotNull(
            File(app.filesDir, "models/${ModelCatalogRepository.LIGHT_PACK_ID}"),
            app.getExternalFilesDir(null)?.let {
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
                "Skipping release ASR smoke test: Light model pack not present in ${candidateDirs.joinToString()}",
                modelDir != null
            )
        }

        val inputWav = File(app.cacheDir, "release_smoke_input.wav")
        val decodedWav = File(app.cacheDir, "release_smoke_decoded.wav")
        testContext.assets.open("fr-french.wav").use { input ->
            inputWav.outputStream().use { output -> input.copyTo(output) }
        }

        Log.i(TAG, "Loading Silero VAD + Light model pack from ${modelDir!!.absolutePath}")
        val vad = app.container.createVad()
        try {
            app.container.recognizerEngine.ensureLoaded(modelDir)
            val pipeline = TranscriptionPipeline(
                vad = vad,
                recognizer = app.container.recognizerEngine
            )
            val progressiveUpdates = mutableListOf<String>()

            app.container.audioFileDecoder.decodeTo16kMono(
                uri = Uri.fromFile(inputWav),
                outputWavFile = decodedWav
            ) { chunk, _ ->
                pipeline.processChunk(chunk) { text ->
                    progressiveUpdates.add(text)
                }
            }
            val finalTranscript = pipeline.finish { text ->
                progressiveUpdates.add(text)
            }

            Log.i(
                TAG,
                "Transcribed fr-french.wav in release=${!BuildConfig.DEBUG}: '$finalTranscript'"
            )
            assertTrue(
                "Expected non-empty French transcript from release build, got: '$finalTranscript'",
                finalTranscript.isNotBlank()
            )
            assertTrue(
                "Expected at least one progressive update in release build",
                progressiveUpdates.isNotEmpty()
            )
            assertEquals(finalTranscript, progressiveUpdates.last())
        } finally {
            vad.close()
            app.container.recognizerEngine.unload()
            inputWav.delete()
            decodedWav.delete()
        }
        }
    }

    companion object {
        private const val TAG = "KomzReleaseSmoke"
    }
}
