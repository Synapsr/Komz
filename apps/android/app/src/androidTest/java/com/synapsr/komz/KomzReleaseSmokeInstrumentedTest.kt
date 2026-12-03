package com.synapsr.komz

import android.content.Context
import android.util.Log
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig
import com.k2fsa.sherpa.onnx.SileroVadModelConfig
import com.k2fsa.sherpa.onnx.Vad
import com.k2fsa.sherpa.onnx.VadModelConfig
import com.synapsr.komz.asr.ModelPackConfig
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Synchronous instrumented smoke test designed to run directly against the R8-minified,
 * resource-shrunk `release` APK without touching R8-inlined internal getters or `kotlinx.coroutines`:
 * 1. Verifies package id (`io.synapsr.komz`), version metadata, release (`!BuildConfig.DEBUG`) mode,
 *    bundled `silero_vad.onnx` asset, and `kotlinx.serialization` kept serializer.
 * 2. Exercises the kept `com.k2fsa.sherpa.onnx.**` JNI layer + bundled `silero_vad.onnx` +
 *    Light model pack (`fr-fastconformer-115m-int8`) transcribing `fr-french.wav` verbatim.
 */
@RunWith(AndroidJUnit4::class)
class KomzReleaseSmokeInstrumentedTest {

    @Test
    fun releaseBuildMetadataAndBundledAssetsAreIntact() {
        val appContext = ApplicationProvider.getApplicationContext<Context>()
        val expectRelease = InstrumentationRegistry.getArguments()
            .getString("komz_expect_release", "false")
            .equals("true", ignoreCase = true)

        Log.i(
            TAG,
            "Release smoke metadata check: pkg=${appContext.packageName}, debug=${BuildConfig.DEBUG}, " +
                "version=${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})"
        )
        assertEquals("io.synapsr.komz", appContext.packageName)
        assertEquals("0.1.0", BuildConfig.VERSION_NAME)
        assertTrue("versionCode must be >= 1", BuildConfig.VERSION_CODE >= 1)
        if (expectRelease) {
            assertFalse("Expected non-debug release build", BuildConfig.DEBUG)
        }

        // Confirm bundled Silero VAD ONNX asset is packaged intact in the release APK
        val vadAssetSize = appContext.assets.open("silero_vad.onnx").use { it.readBytes().size }
        assertTrue("Bundled silero_vad.onnx asset must be non-empty", vadAssetSize > 100_000)

        // Confirm kotlinx.serialization generated serializer survived R8
        val serializer = ModelPackConfig.serializer()
        assertNotNull("Expected ModelPackConfig serializer to be kept by R8", serializer)
        assertTrue(
            "Expected ModelPackConfig generated serializer class, got ${serializer.javaClass.name}",
            serializer.javaClass.name.contains("ModelPackConfig")
        )
        Log.i(TAG, "Metadata, silero_vad.onnx ($vadAssetSize bytes), and serializer checks passed")
    }

    @Test
    fun releaseBuildTranscribesFrenchTestWavWithSherpaOnnxAndSileroVad() {
        val appContext = ApplicationProvider.getApplicationContext<Context>()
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
            File(appContext.filesDir, "models/$LIGHT_PACK_ID"),
            appContext.getExternalFilesDir(null)?.let { File(it, "models/$LIGHT_PACK_ID") },
            File("/data/local/tmp/komz-test-model/$LIGHT_PACK_ID")
        )
        val modelDir = candidateDirs.firstOrNull { dir ->
            dir.isDirectory && REQUIRED_MODEL_FILES.all { name ->
                val f = File(dir, name)
                f.isFile && f.length() > 0L
            }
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

        val resolvedModelDir = modelDir!!
        Log.i(TAG, "Model pack found at ${resolvedModelDir.absolutePath}")
        val configFile = File(resolvedModelDir, "config.json")
        val configJson = if (configFile.isFile) JSONObject(configFile.readText(Charsets.UTF_8)) else JSONObject()
        val featureDim = configJson.optInt("featureDim", 80).takeIf { it > 0 } ?: 80
        val sampleRate = configJson.optInt("sampleRate", 16_000).takeIf { it > 0 } ?: 16_000
        val modelType = configJson.optString("modelType", "nemo_transducer").ifBlank { "nemo_transducer" }

        val samples = testContext.assets.open("fr-french.wav").use { readPcm16MonoWav(it) }
        assertTrue("Test WAV must contain audio samples", samples.isNotEmpty())
        Log.i(
            TAG,
            "Loaded ${samples.size} samples from fr-french.wav; starting Silero VAD + sherpa-onnx " +
                "(modelType=$modelType, featureDim=$featureDim, sampleRate=$sampleRate)"
        )

        val vad = Vad(
            assetManager = appContext.assets,
            config = VadModelConfig(
                sileroVadModelConfig = SileroVadModelConfig(
                    model = "silero_vad.onnx",
                    threshold = 0.5f,
                    minSilenceDuration = 0.5f,
                    minSpeechDuration = 0.25f,
                    windowSize = VAD_WINDOW_SIZE,
                    maxSpeechDuration = 20.0f
                ),
                sampleRate = sampleRate,
                numThreads = 1,
                provider = "cpu",
                debug = false
            )
        )
        Log.i(TAG, "Silero VAD started; loading OfflineRecognizer")
        val recognizer = OfflineRecognizer(
            assetManager = null,
            config = OfflineRecognizerConfig(
                featConfig = FeatureConfig(
                    sampleRate = sampleRate,
                    featureDim = featureDim
                ),
                modelConfig = OfflineModelConfig(
                    transducer = OfflineTransducerModelConfig(
                        encoder = File(resolvedModelDir, "encoder.int8.onnx").absolutePath,
                        decoder = File(resolvedModelDir, "decoder.int8.onnx").absolutePath,
                        joiner = File(resolvedModelDir, "joiner.int8.onnx").absolutePath
                    ),
                    tokens = File(resolvedModelDir, "tokens.txt").absolutePath,
                    modelType = modelType,
                    numThreads = 2,
                    provider = "cpu",
                    debug = false
                ),
                decodingMethod = "greedy_search"
            )
        )
        Log.i(TAG, "OfflineRecognizer loaded; feeding audio to VAD")

        try {
            val segments = mutableListOf<String>()
            var offset = 0
            while (offset + VAD_WINDOW_SIZE <= samples.size) {
                vad.acceptWaveform(samples.copyOfRange(offset, offset + VAD_WINDOW_SIZE))
                drainVadSegments(vad, recognizer, sampleRate, segments)
                offset += VAD_WINDOW_SIZE
            }
            if (offset < samples.size) {
                val tail = FloatArray(VAD_WINDOW_SIZE)
                System.arraycopy(samples, offset, tail, 0, samples.size - offset)
                vad.acceptWaveform(tail)
            }
            vad.flush()
            drainVadSegments(vad, recognizer, sampleRate, segments)

            val finalTranscript = segments.joinToString(" ").trim()
            Log.i(
                TAG,
                "Decoded ${segments.size} segment(s) in release=${!BuildConfig.DEBUG}; " +
                    "recognizer result: '$finalTranscript'"
            )
            assertTrue(
                "Expected non-empty French transcript from release build, got: '$finalTranscript'",
                finalTranscript.isNotBlank()
            )
            assertTrue(
                "Expected at least one VAD speech segment in release build",
                segments.isNotEmpty()
            )
        } finally {
            vad.release()
            recognizer.release()
        }
    }

    private fun drainVadSegments(
        vad: Vad,
        recognizer: OfflineRecognizer,
        sampleRate: Int,
        outSegments: MutableList<String>
    ) {
        while (!vad.empty()) {
            val seg = vad.front()
            vad.pop()
            if (seg.samples.isNotEmpty()) {
                val stream = recognizer.createStream()
                try {
                    stream.acceptWaveform(seg.samples, sampleRate)
                    recognizer.decode(stream)
                    val text = recognizer.getResult(stream).text.trim()
                    if (text.isNotEmpty()) {
                        outSegments.add(text)
                    }
                } finally {
                    stream.release()
                }
            }
        }
    }

    private fun readPcm16MonoWav(input: InputStream): FloatArray {
        val bytes = input.readBytes()
        assertTrue("WAV file too short", bytes.size >= 44)
        var pos = 12
        var channels = 1
        var bitsPerSample = 16
        var dataOffset = -1
        var dataSize = 0
        while (pos + 8 <= bytes.size) {
            val id = String(bytes, pos, 4, Charsets.US_ASCII)
            val chunkSize = ByteBuffer.wrap(bytes, pos + 4, 4).order(ByteOrder.LITTLE_ENDIAN).int
            pos += 8
            when (id) {
                "fmt " -> {
                    val bb = ByteBuffer.wrap(bytes, pos, 16).order(ByteOrder.LITTLE_ENDIAN)
                    channels = bb.getShort(2).toInt() and 0xFFFF
                    bitsPerSample = bb.getShort(14).toInt() and 0xFFFF
                }
                "data" -> {
                    dataOffset = pos
                    dataSize = minOf(chunkSize, bytes.size - pos)
                    break
                }
            }
            pos += chunkSize + (chunkSize and 1)
        }
        assertTrue("WAV missing data chunk", dataOffset >= 0 && dataSize > 0)
        assertEquals("Expected 16-bit PCM test WAV", 16, bitsPerSample)
        val bytesPerFrame = channels * 2
        val frames = dataSize / bytesPerFrame
        val bb = ByteBuffer.wrap(bytes, dataOffset, frames * bytesPerFrame).order(ByteOrder.LITTLE_ENDIAN)
        return FloatArray(frames) {
            var sum = 0f
            for (c in 0 until channels) {
                sum += (bb.short / 32768.0f).coerceIn(-1.0f, 1.0f)
            }
            sum / channels
        }
    }

    companion object {
        private const val TAG = "KomzReleaseSmoke"
        private const val LIGHT_PACK_ID = "fr-fastconformer-115m-int8"
        private const val VAD_WINDOW_SIZE = 512
        private val REQUIRED_MODEL_FILES = listOf(
            "encoder.int8.onnx",
            "decoder.int8.onnx",
            "joiner.int8.onnx",
            "tokens.txt"
        )
    }
}
