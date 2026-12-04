package com.synapsr.komz.data.history

import android.content.Context
import androidx.room.Dao
import androidx.room.Database
import androidx.room.Entity
import androidx.room.Insert
import androidx.room.OnConflictStrategy
import androidx.room.PrimaryKey
import androidx.room.Query
import androidx.room.Room
import androidx.room.RoomDatabase
import kotlinx.coroutines.flow.Flow

@Entity(tableName = "transcriptions")
data class TranscriptionEntity(
    @PrimaryKey val id: String,
    val text: String,
    val createdAtEpochMs: Long,
    val durationMs: Long,
    val modelId: String,
    val modelVersion: String?,
    val source: String, // "mic" | "import"
    val audioFilePath: String?,
    val localRating: String? = null, // "good" | "bad" | null
    val feedbackSubmitted: Boolean = false
)

@Entity(tableName = "feedback_queue")
data class FeedbackQueueEntity(
    @PrimaryKey val idempotencyKey: String,
    val transcriptionId: String?,
    val audioFilePath: String,
    val metadataJson: String,
    val status: String, // "PENDING" | "FAILED_PERMANENT"
    val attemptCount: Int = 0,
    val nextRetryAtEpochMs: Long = 0L,
    val lastError: String? = null,
    val createdAtEpochMs: Long
) {
    companion object {
        const val STATUS_PENDING = "PENDING"
        const val STATUS_FAILED_PERMANENT = "FAILED_PERMANENT"
    }
}

@Dao
interface TranscriptionDao {
    @Query("SELECT * FROM transcriptions ORDER BY createdAtEpochMs DESC")
    fun observeAll(): Flow<List<TranscriptionEntity>>

    @Query("SELECT * FROM transcriptions WHERE id = :id")
    suspend fun getById(id: String): TranscriptionEntity?

    @Query("SELECT * FROM transcriptions ORDER BY createdAtEpochMs DESC")
    suspend fun getAll(): List<TranscriptionEntity>

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun upsert(entity: TranscriptionEntity)

    @Query("UPDATE transcriptions SET localRating = :rating, feedbackSubmitted = :submitted WHERE id = :id")
    suspend fun updateFeedbackState(id: String, rating: String?, submitted: Boolean)

    @Query("UPDATE transcriptions SET audioFilePath = NULL WHERE id = :id")
    suspend fun clearAudioPath(id: String)

    @Query("DELETE FROM transcriptions WHERE id = :id")
    suspend fun deleteById(id: String)

    @Query("DELETE FROM transcriptions")
    suspend fun deleteAll()
}

@Dao
interface FeedbackQueueDao {
    @Query("SELECT * FROM feedback_queue WHERE status = 'PENDING' ORDER BY createdAtEpochMs ASC")
    suspend fun getPending(): List<FeedbackQueueEntity>

    @Query("SELECT COUNT(*) FROM feedback_queue WHERE status = 'PENDING'")
    fun observePendingCount(): Flow<Int>

    @Query("SELECT COUNT(*) FROM feedback_queue WHERE status = 'PENDING'")
    suspend fun getPendingCount(): Int

    @Query("SELECT audioFilePath FROM feedback_queue WHERE status = 'PENDING'")
    suspend fun getPendingAudioPaths(): List<String>

    @Query("SELECT * FROM feedback_queue WHERE transcriptionId = :transcriptionId AND status = 'PENDING' ORDER BY createdAtEpochMs DESC LIMIT 1")
    suspend fun findPendingByTranscriptionId(transcriptionId: String): FeedbackQueueEntity?

    @Query("UPDATE feedback_queue SET metadataJson = :metadataJson WHERE idempotencyKey = :idempotencyKey")
    suspend fun updateMetadata(idempotencyKey: String, metadataJson: String)

    @Insert(onConflict = OnConflictStrategy.REPLACE)
    suspend fun insert(entity: FeedbackQueueEntity)

    @Query(
        """
        UPDATE feedback_queue
        SET status = :status,
            attemptCount = :attemptCount,
            nextRetryAtEpochMs = :nextRetryAtEpochMs,
            lastError = :lastError
        WHERE idempotencyKey = :idempotencyKey
        """
    )
    suspend fun updateAttempt(
        idempotencyKey: String,
        status: String,
        attemptCount: Int,
        nextRetryAtEpochMs: Long,
        lastError: String?
    )

    @Query("DELETE FROM feedback_queue WHERE idempotencyKey = :idempotencyKey")
    suspend fun deleteByKey(idempotencyKey: String)

    @Query("DELETE FROM feedback_queue")
    suspend fun deleteAll()
}

@Database(
    entities = [TranscriptionEntity::class, FeedbackQueueEntity::class],
    version = 1,
    exportSchema = false
)
abstract class KomzDatabase : RoomDatabase() {
    abstract fun transcriptionDao(): TranscriptionDao
    abstract fun feedbackQueueDao(): FeedbackQueueDao

    companion object {
        fun create(context: Context): KomzDatabase =
            Room.databaseBuilder(
                context.applicationContext,
                KomzDatabase::class.java,
                "komz.db"
            ).build()
    }
}
