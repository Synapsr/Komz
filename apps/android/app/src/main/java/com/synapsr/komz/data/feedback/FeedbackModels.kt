package com.synapsr.komz.data.feedback

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import java.time.Instant

@Serializable
data class FeedbackAppInfo(
    val platform: String = "android",
    val version: String
)

@Serializable
data class FeedbackConsentInfo(
    val accepted: Boolean,
    val version: String = CONSENT_VERSION,
    val acceptedAt: String
) {
    companion object {
        const val CONSENT_VERSION = "2026-12-01"
    }
}

/**
 * Exact metadata JSON contract for `POST {FEEDBACK_URL}/v1/feedback`.
 */
@Serializable
data class FeedbackMetadata(
    val clientId: String,
    val rating: String, // "good" | "bad"
    val transcript: String,
    val correctedText: String? = null,
    val modelId: String,
    val modelVersion: String? = null,
    val source: String, // "mic" | "import"
    val durationMs: Long,
    val locale: String,
    val app: FeedbackAppInfo,
    val consent: FeedbackConsentInfo
) {
    companion object {
        const val RATING_GOOD = "good"
        const val RATING_BAD = "bad"
        const val SOURCE_MIC = "mic"
        const val SOURCE_IMPORT = "import"

        private val json = Json {
            encodeDefaults = true
            explicitNulls = true
            ignoreUnknownKeys = true
        }

        fun serialize(metadata: FeedbackMetadata): String =
            json.encodeToString(serializer(), metadata)

        fun deserialize(raw: String): FeedbackMetadata =
            json.decodeFromString(serializer(), raw)

        fun nowIso8601(): String = Instant.now().toString()
    }
}

@Serializable
data class FeedbackUploadResponse(
    val id: String
)

@Serializable
data class HealthResponse(
    val ok: Boolean = false
)

sealed class FeedbackSendOutcome {
    data class Success(val serverId: String) : FeedbackSendOutcome()
    data class RetryableError(val httpCode: Int?, val retryAfterMs: Long?, val message: String) :
        FeedbackSendOutcome()
    data class PermanentError(val httpCode: Int, val message: String) : FeedbackSendOutcome()
}
