package com.synapsr.komz.data.telemetry

import com.synapsr.komz.BuildConfig
import com.synapsr.komz.data.settings.TelemetryConfigProvider
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import java.util.concurrent.TimeUnit

/**
 * Strictly anonymous usage event sent when a model pack download finishes (success or failure).
 * Never contains audio, transcript text, clientId, Android ID, or any personal identifier.
 */
@Serializable
data class ModelDownloadTelemetryPayload(
    val event: String = TelemetryClient.EVENT_MODEL_DOWNLOAD,
    val modelId: String,
    val modelVersion: String? = null,
    val platform: String = TelemetryClient.PLATFORM_ANDROID,
    val appVersion: String,
    val success: Boolean,
    val durationMs: Long
)

/**
 * Strictly anonymous usage event sent when a transcription completes (mic dictation or file import).
 * Never contains audio, transcript text, clientId, Android ID, or any personal identifier.
 */
@Serializable
data class TranscriptionTelemetryPayload(
    val event: String = TelemetryClient.EVENT_TRANSCRIPTION,
    val modelId: String,
    val modelVersion: String? = null,
    val platform: String = TelemetryClient.PLATFORM_ANDROID,
    val appVersion: String,
    val source: String, // "mic" | "import"
    val audioDurationMs: Long,
    val inferenceDurationMs: Long
)

/**
 * Best-effort, fire-and-forget anonymous telemetry client targeting `POST ${feedbackUrl}/v1/telemetry`.
 *
 * Guarantees:
 * - 100% anonymous: never accesses `clientId`, audio, transcripts, or device identifiers.
 * - Immediately respects opt-out (`telemetryEnabled == false` sends zero requests).
 * - Non-blocking with short timeouts (~6-8 s); all network/HTTP errors are silently ignored.
 */
class TelemetryClient(
    httpClient: OkHttpClient,
    private val configProvider: TelemetryConfigProvider,
    private val appVersion: String = BuildConfig.VERSION_NAME,
    private val ioDispatcher: CoroutineDispatcher = Dispatchers.IO,
    private val scope: CoroutineScope = CoroutineScope(SupervisorJob() + ioDispatcher)
) {
    private val telemetryHttpClient: OkHttpClient = httpClient.newBuilder()
        .connectTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .readTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .writeTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .callTimeout(CALL_TIMEOUT_SECONDS, TimeUnit.SECONDS)
        .build()

    fun trackModelDownload(
        modelId: String,
        modelVersion: String?,
        success: Boolean,
        durationMs: Long
    ) {
        if (!configProvider.telemetryEnabled) return
        scope.launch {
            runCatching {
                sendModelDownload(
                    modelId = modelId,
                    modelVersion = modelVersion,
                    success = success,
                    durationMs = durationMs
                )
            }
        }
    }

    fun trackTranscription(
        modelId: String,
        modelVersion: String?,
        source: String,
        audioDurationMs: Long,
        inferenceDurationMs: Long
    ) {
        if (!configProvider.telemetryEnabled) return
        scope.launch {
            runCatching {
                sendTranscription(
                    modelId = modelId,
                    modelVersion = modelVersion,
                    source = source,
                    audioDurationMs = audioDurationMs,
                    inferenceDurationMs = inferenceDurationMs
                )
            }
        }
    }

    suspend fun sendModelDownload(
        modelId: String,
        modelVersion: String?,
        success: Boolean,
        durationMs: Long
    ): Boolean {
        if (!configProvider.telemetryEnabled) return false
        val cleanModelId = modelId.trim()
        if (cleanModelId.isEmpty()) return false

        val payload = ModelDownloadTelemetryPayload(
            modelId = cleanModelId,
            modelVersion = modelVersion?.trim()?.takeIf { it.isNotEmpty() },
            appVersion = appVersion,
            success = success,
            durationMs = durationMs.coerceAtLeast(0L)
        )
        return postJson(serializeModelDownload(payload))
    }

    suspend fun sendTranscription(
        modelId: String,
        modelVersion: String?,
        source: String,
        audioDurationMs: Long,
        inferenceDurationMs: Long
    ): Boolean {
        if (!configProvider.telemetryEnabled) return false
        val cleanModelId = modelId.trim()
        if (cleanModelId.isEmpty()) return false
        if (source != SOURCE_MIC && source != SOURCE_IMPORT) return false

        val payload = TranscriptionTelemetryPayload(
            modelId = cleanModelId,
            modelVersion = modelVersion?.trim()?.takeIf { it.isNotEmpty() },
            appVersion = appVersion,
            source = source,
            audioDurationMs = audioDurationMs.coerceAtLeast(0L),
            inferenceDurationMs = inferenceDurationMs.coerceAtLeast(0L)
        )
        return postJson(serializeTranscription(payload))
    }

    private suspend fun postJson(payloadJson: String): Boolean = withContext(ioDispatcher) {
        if (!configProvider.telemetryEnabled) return@withContext false
        val cleanBase = configProvider.effectiveFeedbackServerUrl.trim().trimEnd('/')
        if (cleanBase.isEmpty()) return@withContext false

        try {
            val request = Request.Builder()
                .url("$cleanBase/v1/telemetry")
                .post(payloadJson.toRequestBody(JSON_MEDIA_TYPE))
                .build()
            telemetryHttpClient.newCall(request).execute().use { response ->
                response.isSuccessful
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            false
        }
    }

    companion object {
        const val EVENT_MODEL_DOWNLOAD = "model_download"
        const val EVENT_TRANSCRIPTION = "transcription"
        const val PLATFORM_ANDROID = "android"
        const val SOURCE_MIC = "mic"
        const val SOURCE_IMPORT = "import"

        private const val TIMEOUT_SECONDS = 6L
        private const val CALL_TIMEOUT_SECONDS = 8L
        private val JSON_MEDIA_TYPE = "application/json; charset=utf-8".toMediaType()

        private val json = Json {
            encodeDefaults = true
            explicitNulls = false
            ignoreUnknownKeys = true
        }

        fun serializeModelDownload(payload: ModelDownloadTelemetryPayload): String =
            json.encodeToString(ModelDownloadTelemetryPayload.serializer(), payload)

        fun serializeTranscription(payload: TranscriptionTelemetryPayload): String =
            json.encodeToString(TranscriptionTelemetryPayload.serializer(), payload)
    }
}
