package com.synapsr.komz.data.feedback

import com.synapsr.komz.audio.AudioResampler
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.MultipartBody
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.asRequestBody
import java.io.File
import java.io.IOException

/**
 * HTTP client for the Komz Feedback API:
 * - `POST {FEEDBACK_URL}/v1/feedback` (`multipart/form-data`, `Idempotency-Key`, `audio` WAV, `metadata` JSON)
 * - `GET {FEEDBACK_URL}/v1/health` -> `200 {"ok": true}`
 */
class FeedbackApiClient(
    private val httpClient: OkHttpClient
) {
    private val json = Json { ignoreUnknownKeys = true }

    suspend fun checkHealth(baseUrl: String): Boolean = withContext(Dispatchers.IO) {
        val cleanBase = baseUrl.trim().trimEnd('/')
        if (cleanBase.isEmpty()) return@withContext false
        runCatching {
            val request = Request.Builder()
                .url("$cleanBase/v1/health")
                .get()
                .build()
            httpClient.newCall(request).execute().use { response ->
                if (!response.isSuccessful) return@use false
                val body = response.body?.string().orEmpty()
                json.decodeFromString<HealthResponse>(body).ok
            }
        }.getOrDefault(false)
    }

    suspend fun uploadFeedback(
        baseUrl: String,
        idempotencyKey: String,
        audioFile: File,
        metadataJson: String
    ): FeedbackSendOutcome = withContext(Dispatchers.IO) {
        val cleanBase = baseUrl.trim().trimEnd('/')
        if (cleanBase.isEmpty()) {
            return@withContext FeedbackSendOutcome.RetryableError(
                httpCode = null,
                retryAfterMs = null,
                message = "Feedback server URL not configured"
            )
        }
        if (!audioFile.isFile || audioFile.length() <= 0L) {
            return@withContext FeedbackSendOutcome.PermanentError(
                httpCode = 400,
                message = "Audio file missing or empty"
            )
        }
        if (audioFile.length() > AudioResampler.MAX_FEEDBACK_WAV_BYTES) {
            return@withContext FeedbackSendOutcome.PermanentError(
                httpCode = 413,
                message = "Audio file exceeds 25 MB feedback limit (${audioFile.length()} bytes)"
            )
        }

        // Extra defense-in-depth: never send unless consent.accepted == true in metadata
        val parsedMetadata = runCatching { FeedbackMetadata.deserialize(metadataJson) }.getOrNull()
        if (parsedMetadata == null || !parsedMetadata.consent.accepted) {
            return@withContext FeedbackSendOutcome.PermanentError(
                httpCode = 400,
                message = "Consent is required before sending feedback"
            )
        }

        val multipartBody = MultipartBody.Builder()
            .setType(MultipartBody.FORM)
            .addFormDataPart(
                name = "audio",
                filename = "recording.wav",
                body = audioFile.asRequestBody("audio/wav".toMediaType())
            )
            .addFormDataPart("metadata", metadataJson)
            .build()

        val request = Request.Builder()
            .url("$cleanBase/v1/feedback")
            .header("Idempotency-Key", idempotencyKey)
            .post(multipartBody)
            .build()

        try {
            httpClient.newCall(request).execute().use { response ->
                val code = response.code
                val responseBody = response.body?.string().orEmpty()
                when (code) {
                    200, 201 -> {
                        val serverId = runCatching {
                            json.decodeFromString<FeedbackUploadResponse>(responseBody).id
                        }.getOrDefault(idempotencyKey)
                        FeedbackSendOutcome.Success(serverId)
                    }
                    400, 413 -> FeedbackSendOutcome.PermanentError(
                        httpCode = code,
                        message = "Server rejected feedback (HTTP $code): $responseBody"
                    )
                    429 -> {
                        val retryAfterSeconds = response.header("Retry-After")?.trim()?.toLongOrNull()
                        val retryAfterMs = retryAfterSeconds?.coerceAtLeast(1L)?.times(1000L)
                        FeedbackSendOutcome.RetryableError(
                            httpCode = code,
                            retryAfterMs = retryAfterMs,
                            message = "Rate limited (HTTP 429)"
                        )
                    }
                    in 500..599 -> FeedbackSendOutcome.RetryableError(
                        httpCode = code,
                        retryAfterMs = null,
                        message = "Server error (HTTP $code)"
                    )
                    else -> FeedbackSendOutcome.RetryableError(
                        httpCode = code,
                        retryAfterMs = null,
                        message = "Unexpected HTTP $code"
                    )
                }
            }
        } catch (e: IOException) {
            FeedbackSendOutcome.RetryableError(
                httpCode = null,
                retryAfterMs = null,
                message = e.message ?: "Network error"
            )
        }
    }
}
