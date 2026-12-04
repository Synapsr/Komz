package com.synapsr.komz.data.feedback

import android.content.Context
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.synapsr.komz.BuildConfig
import com.synapsr.komz.KomzApplication
import com.synapsr.komz.data.history.FeedbackQueueDao
import com.synapsr.komz.data.history.FeedbackQueueEntity
import com.synapsr.komz.data.history.HistoryRepository
import com.synapsr.komz.data.settings.FeedbackConfigProvider
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import java.io.File
import java.util.Locale
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlin.math.min

sealed class FeedbackSubmissionResult {
    data object SavedLocallyOnly : FeedbackSubmissionResult()
    data class QueuedForUpload(val serverConfigured: Boolean, val idempotencyKey: String) :
        FeedbackSubmissionResult()
    data class Error(val message: String) : FeedbackSubmissionResult()
}

/**
 * Coordinates local feedback rating persistence, strict consent gating, persistent Room queue,
 * and WorkManager background upload with exponential backoff.
 */
class FeedbackRepository(
    private val context: Context?,
    private val feedbackQueueDao: FeedbackQueueDao,
    private val historyRepository: HistoryRepository,
    private val preferences: FeedbackConfigProvider,
    private val apiClient: FeedbackApiClient,
    private val feedbackAudioDir: File,
    private val appVersion: String = BuildConfig.VERSION_NAME
) {
    init {
        feedbackAudioDir.mkdirs()
    }

    fun observePendingCount(): Flow<Int> = feedbackQueueDao.observePendingCount()

    suspend fun getPendingCount(): Int = feedbackQueueDao.getPendingCount()

    /**
     * Submits user feedback for a transcription.
     *
     * STRICT PRIVACY RULE:
     * - If [consentAccepted] is `false`: ONLY saves the local rating on the transcription record.
     *   NOTHING is written to the upload queue and NOTHING leaves the device.
     * - If [consentAccepted] is `true`: copies the 16 kHz mono WAV into the dedicated feedback
     *   queue folder, persists the queue entry in Room, and schedules WorkManager upload.
     */
    suspend fun submitFeedback(
        transcriptionId: String?,
        rating: String,
        transcript: String,
        correctedText: String?,
        modelId: String,
        modelVersion: String?,
        source: String,
        durationMs: Long,
        sourceAudioFilePath: String?,
        consentAccepted: Boolean,
        consentAcceptedAt: String? = null,
        localeTag: String = Locale.getDefault().toLanguageTag()
    ): FeedbackSubmissionResult = withContext(Dispatchers.IO) {
        if (rating != FeedbackMetadata.RATING_GOOD && rating != FeedbackMetadata.RATING_BAD) {
            return@withContext FeedbackSubmissionResult.Error("Invalid rating: $rating")
        }

        if (!consentAccepted) {
            if (!transcriptionId.isNullOrBlank()) {
                historyRepository.recordLocalRating(
                    transcriptionId = transcriptionId,
                    rating = rating,
                    submitted = false
                )
            }
            return@withContext FeedbackSubmissionResult.SavedLocallyOnly
        }

        val cleanedCorrection = correctedText?.takeIf { it != transcript && it.isNotEmpty() }

        // If an optional correction arrives while the initial 👎 feedback for this transcription is
        // still pending upload, update that pending item in-place so the dataset never gets duplicates.
        if (rating == FeedbackMetadata.RATING_BAD &&
            cleanedCorrection != null &&
            !transcriptionId.isNullOrBlank()
        ) {
            val existingPending = feedbackQueueDao.findPendingByTranscriptionId(transcriptionId)
            if (existingPending != null) {
                val updatedMeta = runCatching {
                    FeedbackMetadata.deserialize(existingPending.metadataJson)
                        .copy(correctedText = cleanedCorrection)
                }.getOrNull()
                if (updatedMeta != null) {
                    feedbackQueueDao.updateMetadata(
                        idempotencyKey = existingPending.idempotencyKey,
                        metadataJson = FeedbackMetadata.serialize(updatedMeta)
                    )
                    val serverConfigured = preferences.effectiveFeedbackServerUrl.isNotBlank()
                    if (serverConfigured && context != null) {
                        FeedbackUploadWorker.enqueue(
                            context = context,
                            replaceExisting = true,
                            initialDelaySeconds = 0L
                        )
                    }
                    return@withContext FeedbackSubmissionResult.QueuedForUpload(
                        serverConfigured = serverConfigured,
                        idempotencyKey = existingPending.idempotencyKey
                    )
                }
            }
        }

        val sourceFile = sourceAudioFilePath?.let { File(it) }
        if (sourceFile == null || !sourceFile.isFile || sourceFile.length() <= 0L) {
            return@withContext FeedbackSubmissionResult.Error("Recording audio is no longer available")
        }

        val idempotencyKey = UUID.randomUUID().toString()
        val queuedAudioFile = File(feedbackAudioDir, "fb_$idempotencyKey.wav")
        sourceFile.copyTo(queuedAudioFile, overwrite = true)

        val metadata = FeedbackMetadata(
            clientId = preferences.clientId,
            rating = rating,
            transcript = transcript,
            correctedText = cleanedCorrection,
            modelId = modelId,
            modelVersion = modelVersion,
            source = source,
            durationMs = durationMs,
            locale = localeTag.ifBlank { "fr-FR" },
            app = FeedbackAppInfo(platform = "android", version = appVersion),
            consent = FeedbackConsentInfo(
                accepted = true,
                version = FeedbackConsentInfo.CONSENT_VERSION,
                acceptedAt = consentAcceptedAt?.takeIf { it.isNotBlank() }
                    ?: FeedbackMetadata.nowIso8601()
            )
        )

        val entity = FeedbackQueueEntity(
            idempotencyKey = idempotencyKey,
            transcriptionId = transcriptionId,
            audioFilePath = queuedAudioFile.absolutePath,
            metadataJson = FeedbackMetadata.serialize(metadata),
            status = FeedbackQueueEntity.STATUS_PENDING,
            attemptCount = 0,
            nextRetryAtEpochMs = 0L,
            lastError = null,
            createdAtEpochMs = System.currentTimeMillis()
        )
        feedbackQueueDao.insert(entity)

        if (!transcriptionId.isNullOrBlank()) {
            historyRepository.recordLocalRating(
                transcriptionId = transcriptionId,
                rating = rating,
                submitted = true
            )
        }

        val serverConfigured = preferences.effectiveFeedbackServerUrl.isNotBlank()
        if (serverConfigured && context != null) {
            val graceDelaySeconds = if (rating == FeedbackMetadata.RATING_BAD && cleanedCorrection == null) {
                NEGATIVE_CORRECTION_GRACE_SECONDS
            } else {
                0L
            }
            FeedbackUploadWorker.enqueue(
                context = context,
                replaceExisting = graceDelaySeconds == 0L,
                initialDelaySeconds = graceDelaySeconds
            )
        }

        FeedbackSubmissionResult.QueuedForUpload(
            serverConfigured = serverConfigured,
            idempotencyKey = idempotencyKey
        )
    }

    /**
     * Drains all due pending items in the feedback queue.
     * Returns `true` if any retryable failures remain (so WorkManager should retry with backoff).
     */
    suspend fun processQueueOnce(nowEpochMs: Long = System.currentTimeMillis()): Boolean =
        withContext(Dispatchers.IO) {
            val baseUrl = preferences.effectiveFeedbackServerUrl
            if (baseUrl.isBlank()) {
                return@withContext false
            }

            val pending = feedbackQueueDao.getPending()
            var needsRetry = false

            for (item in pending) {
                if (item.nextRetryAtEpochMs > nowEpochMs) {
                    needsRetry = true
                    continue
                }

                val audioFile = File(item.audioFilePath)
                val outcome = apiClient.uploadFeedback(
                    baseUrl = baseUrl,
                    idempotencyKey = item.idempotencyKey,
                    audioFile = audioFile,
                    metadataJson = item.metadataJson
                )

                when (outcome) {
                    is FeedbackSendOutcome.Success -> {
                        feedbackQueueDao.deleteByKey(item.idempotencyKey)
                        audioFile.delete()
                    }
                    is FeedbackSendOutcome.PermanentError -> {
                        feedbackQueueDao.updateAttempt(
                            idempotencyKey = item.idempotencyKey,
                            status = FeedbackQueueEntity.STATUS_FAILED_PERMANENT,
                            attemptCount = item.attemptCount + 1,
                            nextRetryAtEpochMs = Long.MAX_VALUE,
                            lastError = outcome.message
                        )
                        audioFile.delete()
                    }
                    is FeedbackSendOutcome.RetryableError -> {
                        val nextAttempt = item.attemptCount + 1
                        val backoffMs = outcome.retryAfterMs ?: computeBackoffMs(nextAttempt)
                        feedbackQueueDao.updateAttempt(
                            idempotencyKey = item.idempotencyKey,
                            status = FeedbackQueueEntity.STATUS_PENDING,
                            attemptCount = nextAttempt,
                            nextRetryAtEpochMs = nowEpochMs + backoffMs,
                            lastError = outcome.message
                        )
                        needsRetry = true
                    }
                }
            }
            needsRetry
        }

    fun triggerUploadNow() {
        val ctx = context ?: return
        if (preferences.effectiveFeedbackServerUrl.isNotBlank()) {
            FeedbackUploadWorker.enqueue(ctx, replaceExisting = true)
        }
    }

    companion object {
        const val NEGATIVE_CORRECTION_GRACE_SECONDS = 45L

        fun computeBackoffMs(attempt: Int): Long {
            val clamped = attempt.coerceIn(1, 10)
            val baseSeconds = 30L * (1L shl (clamped - 1))
            val maxSeconds = 6L * 3600L // cap at 6 hours
            return min(baseSeconds, maxSeconds) * 1000L
        }
    }
}

class FeedbackUploadWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val container = (applicationContext as KomzApplication).container
        val needsRetry = container.feedbackRepository.processQueueOnce()
        return if (needsRetry) Result.retry() else Result.success()
    }

    companion object {
        private const val UNIQUE_WORK_NAME = "komz_feedback_upload"

        fun enqueue(
            context: Context,
            replaceExisting: Boolean = false,
            initialDelaySeconds: Long = 0L
        ) {
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val builder = OneTimeWorkRequestBuilder<FeedbackUploadWorker>()
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.EXPONENTIAL, 30, TimeUnit.SECONDS)
            if (initialDelaySeconds > 0L) {
                builder.setInitialDelay(initialDelaySeconds, TimeUnit.SECONDS)
            }
            WorkManager.getInstance(context).enqueueUniqueWork(
                UNIQUE_WORK_NAME,
                if (replaceExisting) ExistingWorkPolicy.REPLACE else ExistingWorkPolicy.KEEP,
                builder.build()
            )
        }
    }
}
