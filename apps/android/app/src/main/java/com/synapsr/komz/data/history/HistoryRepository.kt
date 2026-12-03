package com.synapsr.komz.data.history

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID

/**
 * Manages local transcription history and keeps audio storage small by deleting
 * temporary WAV files that are no longer needed for the active result or pending feedback.
 */
class HistoryRepository(
    private val transcriptionDao: TranscriptionDao,
    private val feedbackQueueDao: FeedbackQueueDao,
    private val audioDir: File
) {
    init {
        audioDir.mkdirs()
    }

    fun observeHistory(): Flow<List<TranscriptionEntity>> = transcriptionDao.observeAll()

    suspend fun getById(id: String): TranscriptionEntity? = transcriptionDao.getById(id)

    fun createRecordingAudioFile(): File {
        audioDir.mkdirs()
        return File(audioDir, "rec_${UUID.randomUUID()}.wav")
    }

    suspend fun saveTranscription(
        text: String,
        durationMs: Long,
        modelId: String,
        modelVersion: String?,
        source: String,
        audioFilePath: String?
    ): TranscriptionEntity = withContext(Dispatchers.IO) {
        val entity = TranscriptionEntity(
            id = UUID.randomUUID().toString(),
            text = text,
            createdAtEpochMs = System.currentTimeMillis(),
            durationMs = durationMs,
            modelId = modelId,
            modelVersion = modelVersion,
            source = source,
            audioFilePath = audioFilePath
        )
        transcriptionDao.upsert(entity)
        pruneUnreferencedAudio(keepAudioPath = audioFilePath)
        entity
    }

    suspend fun recordLocalRating(transcriptionId: String, rating: String, submitted: Boolean) {
        transcriptionDao.updateFeedbackState(
            id = transcriptionId,
            rating = rating,
            submitted = submitted
        )
    }

    suspend fun deleteItem(id: String) = withContext(Dispatchers.IO) {
        val item = transcriptionDao.getById(id)
        transcriptionDao.deleteById(id)
        val audioPath = item?.audioFilePath
        if (!audioPath.isNullOrBlank()) {
            val pendingPaths = feedbackQueueDao.getPendingAudioPaths().toSet()
            if (audioPath !in pendingPaths) {
                File(audioPath).delete()
            }
        }
    }

    suspend fun deleteAll() = withContext(Dispatchers.IO) {
        transcriptionDao.deleteAll()
        pruneUnreferencedAudio(keepAudioPath = null)
    }

    /**
     * Deletes audio files of older transcriptions that are not referenced by pending feedback
     * and are not the active [keepAudioPath], keeping on-device audio storage minimal.
     */
    suspend fun pruneUnreferencedAudio(keepAudioPath: String?) = withContext(Dispatchers.IO) {
        val pendingPaths = feedbackQueueDao.getPendingAudioPaths().toSet()
        val allItems = transcriptionDao.getAll()

        for (item in allItems) {
            val path = item.audioFilePath ?: continue
            if (path == keepAudioPath || path in pendingPaths) continue
            File(path).delete()
            transcriptionDao.clearAudioPath(item.id)
        }

        // Also remove any orphaned WAV files in audioDir
        val retained = pendingPaths + listOfNotNull(keepAudioPath)
        audioDir.listFiles()?.forEach { file ->
            if (file.isFile && file.absolutePath !in retained) {
                file.delete()
            }
        }
    }
}
