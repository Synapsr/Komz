package com.synapsr.komz.asr

import android.content.res.AssetManager
import com.k2fsa.sherpa.onnx.FeatureConfig
import com.k2fsa.sherpa.onnx.OfflineModelConfig
import com.k2fsa.sherpa.onnx.OfflineRecognizer
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig
import com.k2fsa.sherpa.onnx.SileroVadModelConfig
import com.k2fsa.sherpa.onnx.Vad
import com.k2fsa.sherpa.onnx.VadModelConfig
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.util.concurrent.locks.ReentrantLock
import kotlin.concurrent.withLock

/**
 * Real sherpa-onnx v2.0.3 OfflineRecognizer wrapper strictly following the Komz ASR contract:
 * - OfflineRecognizer + OfflineTransducerModelConfig + modelType = "nemo_transducer"
 * - featureDim and sampleRate loaded from config.json (defaults: 80, 16000)
 * - decodingMethod = "greedy_search"
 * - Loaded off UI thread, created once and reused across transcriptions; switching pack recreates it.
 * - All native lifecycle & decode calls are serialized under one [ReentrantLock] so [close] or
 *   [unload] can never free native memory while an in-flight `decode()` is still executing.
 */
@OptIn(ExperimentalCoroutinesApi::class)
class SherpaOfflineRecognizerEngine(
    private val asrDispatcher: CoroutineDispatcher = Dispatchers.Default.limitedParallelism(1)
) : SpeechRecognizerEngine {
    private val nativeLock = ReentrantLock()
    private var recognizer: OfflineRecognizer? = null
    private var loadedConfigModifiedMs: Long = -1L
    private var loadedEncoderModifiedMs: Long = -1L

    @Volatile
    override var loadedModelDir: File? = null
        private set

    @Volatile
    override var loadedConfig: ModelPackConfig? = null
        private set

    override suspend fun ensureLoaded(modelDir: File) = withContext(asrDispatcher) {
        nativeLock.withLock {
            val configFile = File(modelDir, ModelPackConfig.CONFIG_FILE_NAME)
            val encoderFile = File(modelDir, "encoder.int8.onnx")
            val configModified = configFile.lastModified()
            val encoderModified = encoderFile.lastModified()
            if (recognizer != null &&
                loadedModelDir?.canonicalPath == modelDir.canonicalPath &&
                loadedConfigModifiedMs == configModified &&
                loadedEncoderModifiedMs == encoderModified
            ) {
                return@withLock
            }
            releaseLocked()

            val missing = ModelPackConfig.validateModelDirectory(modelDir)
            if (missing.isNotEmpty()) {
                throw IOException("Model pack at ${modelDir.absolutePath} is missing: ${missing.joinToString()}")
            }

            val config = ModelPackConfig.loadFromDirectory(modelDir)
            val threads = resolveNumThreads(config.numThreads)

            val sherpaConfig = OfflineRecognizerConfig(
                featConfig = FeatureConfig(
                    sampleRate = config.sampleRate,
                    featureDim = config.featureDim
                ),
                modelConfig = OfflineModelConfig(
                    transducer = OfflineTransducerModelConfig(
                        encoder = encoderFile.absolutePath,
                        decoder = File(modelDir, "decoder.int8.onnx").absolutePath,
                        joiner = File(modelDir, "joiner.int8.onnx").absolutePath
                    ),
                    tokens = File(modelDir, "tokens.txt").absolutePath,
                    modelType = config.modelType,
                    numThreads = threads,
                    provider = "cpu",
                    debug = false
                ),
                decodingMethod = "greedy_search"
            )

            // Passing null AssetManager loads model files directly from filesystem paths.
            recognizer = OfflineRecognizer(assetManager = null, config = sherpaConfig)
            loadedModelDir = modelDir
            loadedConfig = config
            loadedConfigModifiedMs = configModified
            loadedEncoderModifiedMs = encoderModified
        }
    }

    override suspend fun transcribeSegment(samples: FloatArray, sampleRate: Int): String =
        withContext(asrDispatcher) {
            if (samples.isEmpty()) return@withContext ""
            nativeLock.withLock {
                val activeRecognizer = recognizer
                    ?: throw IllegalStateException("Recognizer is not loaded")
                val stream = activeRecognizer.createStream()
                try {
                    stream.acceptWaveform(samples, sampleRate)
                    activeRecognizer.decode(stream)
                    activeRecognizer.getResult(stream).text
                } finally {
                    stream.release()
                }
            }
        }

    override suspend fun unload() = withContext(asrDispatcher) {
        nativeLock.withLock {
            releaseLocked()
        }
    }

    override fun close() {
        nativeLock.withLock {
            releaseLocked()
        }
    }

    private fun releaseLocked() {
        recognizer?.release()
        recognizer = null
        loadedModelDir = null
        loadedConfig = null
        loadedConfigModifiedMs = -1L
        loadedEncoderModifiedMs = -1L
    }

    companion object {
        fun resolveNumThreads(
            configured: Int?,
            availableCores: Int = Runtime.getRuntime().availableProcessors()
        ): Int {
            if (configured != null && configured > 0) {
                return configured.coerceIn(1, 4)
            }
            return if (availableCores >= 6) {
                (availableCores - 2).coerceIn(2, 4)
            } else {
                2
            }
        }
    }
}

/**
 * Real sherpa-onnx v2.0.3 Silero VAD wrapper using the bundled `silero_vad.onnx` asset.
 * Contract settings: threshold 0.5, minSpeech 0.25s, minSilence 0.5s, maxSpeech 20s, windowSize 512.
 */
class SherpaSileroVad(
    assetManager: AssetManager?,
    modelPath: String = DEFAULT_ASSET_NAME,
    threshold: Float = DEFAULT_THRESHOLD,
    minSilenceDuration: Float = DEFAULT_MIN_SILENCE_S,
    minSpeechDuration: Float = DEFAULT_MIN_SPEECH_S,
    maxSpeechDuration: Float = DEFAULT_MAX_SPEECH_S,
    override val windowSize: Int = DEFAULT_WINDOW_SIZE,
    sampleRate: Int = ModelPackConfig.DEFAULT_SAMPLE_RATE
) : VoiceActivityDetector {

    private val vad: Vad

    init {
        val config = VadModelConfig(
            sileroVadModelConfig = SileroVadModelConfig(
                model = modelPath,
                threshold = threshold,
                minSilenceDuration = minSilenceDuration,
                minSpeechDuration = minSpeechDuration,
                windowSize = windowSize,
                maxSpeechDuration = maxSpeechDuration
            ),
            sampleRate = sampleRate,
            numThreads = 1,
            provider = "cpu",
            debug = false
        )
        vad = Vad(assetManager = assetManager, config = config)
    }

    override fun acceptWaveform(samples: FloatArray) {
        if (samples.isNotEmpty()) {
            vad.acceptWaveform(samples)
        }
    }

    override fun flush() {
        vad.flush()
    }

    override fun reset() {
        vad.reset()
    }

    override fun drainSegments(): List<VadSpeechSegment> {
        val result = mutableListOf<VadSpeechSegment>()
        while (!vad.empty()) {
            val seg = vad.front()
            vad.pop()
            if (seg.samples.isNotEmpty()) {
                result.add(VadSpeechSegment(startSample = seg.start, samples = seg.samples))
            }
        }
        return result
    }

    override fun isSpeechDetected(): Boolean = vad.isSpeechDetected()

    override fun close() {
        vad.release()
    }

    companion object {
        const val DEFAULT_ASSET_NAME = "silero_vad.onnx"
        const val DEFAULT_THRESHOLD = 0.5f
        const val DEFAULT_MIN_SPEECH_S = 0.25f
        const val DEFAULT_MIN_SILENCE_S = 0.5f
        const val DEFAULT_MAX_SPEECH_S = 20.0f
        const val LIVE_MIN_SILENCE_S = 0.4f
        const val LIVE_MAX_SPEECH_S = 10.0f
        const val DEFAULT_WINDOW_SIZE = 512
    }
}
