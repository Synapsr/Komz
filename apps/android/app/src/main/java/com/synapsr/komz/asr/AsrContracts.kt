package com.synapsr.komz.asr

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.io.Closeable
import java.io.File
import java.util.Locale

/**
 * Contract schema for optional `config.json` inside a model pack folder.
 * Missing file or missing keys fall back to the Komz ASR contract defaults:
 * featureDim = 80, sampleRate = 16000, modelType = "nemo_transducer".
 */
@Serializable
data class ModelPackConfig(
    val id: String = "",
    val name: String = "",
    val names: Map<String, String>? = null,
    val language: String = "br",
    val tier: String? = null,
    val version: String? = null,
    val featureDim: Int = DEFAULT_FEATURE_DIM,
    val sampleRate: Int = DEFAULT_SAMPLE_RATE,
    val modelType: String = DEFAULT_MODEL_TYPE,
    val numThreads: Int? = null
) {
    fun localizedName(languageTag: String = Locale.getDefault().language): String {
        if (names.isNullOrEmpty()) return name
        val normalized = languageTag.lowercase(Locale.ROOT)
        val baseLang = normalized.substringBefore('-').substringBefore('_')
        return names[normalized]?.takeIf { it.isNotBlank() }
            ?: names[baseLang]?.takeIf { it.isNotBlank() }
            ?: names["en"]?.takeIf { it.isNotBlank() }
            ?: name
    }
    companion object {
        const val DEFAULT_FEATURE_DIM = 80
        const val DEFAULT_SAMPLE_RATE = 16_000
        const val DEFAULT_MODEL_TYPE = "nemo_transducer"
        const val CONFIG_FILE_NAME = "config.json"

        val REQUIRED_FILES = listOf(
            "encoder.int8.onnx",
            "decoder.int8.onnx",
            "joiner.int8.onnx",
            "tokens.txt"
        )

        private val json = Json {
            ignoreUnknownKeys = true
            encodeDefaults = true
            prettyPrint = true
        }

        /**
         * Reads `config.json` from [modelDir], returning contract defaults when absent
         * or when individual fields are omitted.
         */
        fun loadFromDirectory(modelDir: File): ModelPackConfig {
            val configFile = File(modelDir, CONFIG_FILE_NAME)
            if (!configFile.isFile) {
                return ModelPackConfig(
                    id = modelDir.name,
                    name = modelDir.name
                )
            }
            return parse(configFile.readText(Charsets.UTF_8), fallbackId = modelDir.name)
        }

        fun parse(rawJson: String, fallbackId: String = ""): ModelPackConfig {
            val parsed = json.decodeFromString<ModelPackConfig>(rawJson)
            return parsed.copy(
                id = parsed.id.ifBlank { fallbackId },
                name = parsed.name.ifBlank { parsed.id.ifBlank { fallbackId } },
                featureDim = if (parsed.featureDim > 0) parsed.featureDim else DEFAULT_FEATURE_DIM,
                sampleRate = if (parsed.sampleRate > 0) parsed.sampleRate else DEFAULT_SAMPLE_RATE,
                modelType = parsed.modelType.ifBlank { DEFAULT_MODEL_TYPE }
            )
        }

        fun serialize(config: ModelPackConfig): String = json.encodeToString(serializer(), config)

        fun validateModelDirectory(modelDir: File): List<String> {
            if (!modelDir.isDirectory) return REQUIRED_FILES
            return REQUIRED_FILES.filter { name ->
                val f = File(modelDir, name)
                !f.isFile || f.length() <= 0L
            }
        }
    }
}

data class VadSpeechSegment(
    val startSample: Long,
    val samples: FloatArray
) {
    override fun equals(other: Any?): Boolean {
        if (this === other) return true
        if (other !is VadSpeechSegment) return false
        return startSample == other.startSample && samples.contentEquals(other.samples)
    }

    override fun hashCode(): Int {
        var result = startSample.hashCode()
        result = 31 * result + samples.contentHashCode()
        return result
    }
}

/**
 * Abstraction over Silero VAD so segmentation glue can be unit-tested on JVM without JNI.
 */
interface VoiceActivityDetector : Closeable {
    val windowSize: Int
    fun acceptWaveform(samples: FloatArray)
    fun flush()
    fun reset()
    fun drainSegments(): List<VadSpeechSegment>
    fun isSpeechDetected(): Boolean
}

/**
 * Abstraction over OfflineRecognizer so transcription pipelines can be unit-tested on JVM.
 */
interface SpeechRecognizerEngine : Closeable {
    val loadedModelDir: File?
    val loadedConfig: ModelPackConfig?
    suspend fun ensureLoaded(modelDir: File)
    suspend fun transcribeSegment(samples: FloatArray, sampleRate: Int): String
    suspend fun unload()
}
