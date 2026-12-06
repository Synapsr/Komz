package com.synapsr.komz.data.model

import android.Manifest
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.app.NotificationCompat
import androidx.core.content.ContextCompat
import androidx.work.BackoffPolicy
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.Data
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkInfo
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import com.synapsr.komz.KomzApplication
import com.synapsr.komz.R
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.io.FileOutputStream
import java.io.IOException
import java.util.Collections
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.TimeUnit
import kotlin.coroutines.coroutineContext

enum class DownloadPhase {
    IDLE,
    DOWNLOADING,
    EXTRACTING,
    COMPLETED,
    FAILED,
    CANCELLED
}

data class ModelDownloadProgress(
    val packId: String,
    val phase: DownloadPhase,
    val downloadedBytes: Long = 0L,
    val totalBytes: Long = 0L,
    val errorMessage: String? = null
) {
    val fraction: Float
        get() = when {
            phase == DownloadPhase.COMPLETED -> 1f
            totalBytes <= 0L -> 0f
            else -> (downloadedBytes.toFloat() / totalBytes.toFloat()).coerceIn(0f, 1f)
        }
}

/**
 * In-process observable state for active model downloads, kept in sync by [ModelDownloadWorker].
 */
object ModelDownloadTracker {
    private val _downloads = MutableStateFlow<Map<String, ModelDownloadProgress>>(emptyMap())
    val downloads: StateFlow<Map<String, ModelDownloadProgress>> = _downloads.asStateFlow()

    fun update(progress: ModelDownloadProgress) {
        _downloads.update { it + (progress.packId to progress) }
    }

    fun clear(packId: String) {
        _downloads.update { it - packId }
    }
}

class DownloadChunkYieldException : IOException("Yielding download chunk for WorkManager continuation")

/**
 * Resumable HTTP Range downloader helper, separated for direct JVM unit testing with MockWebServer.
 */
object ResumableFileDownloader {
    suspend fun downloadFileResumable(
        httpClient: OkHttpClient,
        url: String,
        targetFile: File,
        shouldYieldChunk: () -> Boolean = { false },
        onBytesAdvanced: suspend (totalFileBytes: Long, expectedFileTotal: Long?) -> Unit
    ): Long = withContext(Dispatchers.IO) {
        targetFile.parentFile?.mkdirs()
        val existingBytes = if (targetFile.isFile) targetFile.length() else 0L

        val requestBuilder = Request.Builder().url(url).get()
        if (existingBytes > 0L) {
            requestBuilder.header("Range", "bytes=$existingBytes-")
        }

        httpClient.newCall(requestBuilder.build()).execute().use { response ->
            // 416 Range Not Satisfiable can mean file is already completely downloaded.
            if (response.code == 416 && existingBytes > 0L) {
                onBytesAdvanced(existingBytes, existingBytes)
                return@withContext existingBytes
            }

            if (!response.isSuccessful && response.code != 206) {
                throw IOException("HTTP ${response.code} downloading $url")
            }

            val append = response.code == 206 && existingBytes > 0L
            val contentLength = response.body?.contentLength()?.takeIf { it > 0L }
            val expectedTotal = when {
                append && contentLength != null -> existingBytes + contentLength
                !append && contentLength != null -> contentLength
                else -> null
            }

            val body = response.body ?: throw IOException("Empty response body for $url")
            var writtenTotal = if (append) existingBytes else 0L
            var lastReportedBytes = writtenTotal

            FileOutputStream(targetFile, append).use { output ->
                body.byteStream().use { input ->
                    val buffer = ByteArray(64 * 1024)
                    while (true) {
                        coroutineContext.ensureActive()
                        if (shouldYieldChunk()) {
                            output.flush()
                            onBytesAdvanced(writtenTotal, expectedTotal)
                            throw DownloadChunkYieldException()
                        }
                        val read = input.read(buffer)
                        if (read <= 0) break
                        output.write(buffer, 0, read)
                        writtenTotal += read
                        if (writtenTotal - lastReportedBytes >= 256 * 1024) {
                            lastReportedBytes = writtenTotal
                            onBytesAdvanced(writtenTotal, expectedTotal)
                        }
                    }
                    output.flush()
                }
            }
            onBytesAdvanced(writtenTotal, expectedTotal)
            writtenTotal
        }
    }
}

/**
 * Standard WorkManager worker that downloads and atomically installs a model pack
 * with HTTP Range resumption and optional progress notifications (without a foreground service).
 */
class ModelDownloadWorker(
    appContext: Context,
    workerParams: WorkerParameters
) : CoroutineWorker(appContext, workerParams) {

    override suspend fun doWork(): Result {
        val packJson = inputData.getString(KEY_PACK_JSON)
            ?: return Result.failure(Data.Builder().putString(KEY_ERROR, "Missing pack definition").build())

        val pack = runCatching { json.decodeFromString<ModelPack>(packJson) }.getOrElse { e ->
            return Result.failure(Data.Builder().putString(KEY_ERROR, e.message).build())
        }

        val container = (applicationContext as KomzApplication).container
        val packManager = container.modelPackManager
        val httpClient = container.httpClient

        val totalSize = when {
            pack.downloadSize > 0L -> pack.downloadSize
            !pack.files.isNullOrEmpty() -> pack.files.sumOf { it.size }
            else -> 0L
        }

        val displayName = pack.localizedName()
        val notifId = notificationId(pack.id)
        val chunkDeadlineMs = System.currentTimeMillis() + MAX_CHUNK_DURATION_MS
        val shouldYieldChunk: () -> Boolean = { System.currentTimeMillis() >= chunkDeadlineMs }
        explicitlyCancelledPacks.remove(pack.id)
        val downloadStartedAtNanos = downloadStartNanos.computeIfAbsent(pack.id) { System.nanoTime() }
        fun elapsedDownloadMs(): Long =
            ((System.nanoTime() - downloadStartedAtNanos) / 1_000_000L).coerceAtLeast(0L)

        ensureNotificationChannel()

        val workDir = File(packManager.downloadsDir, ModelPackManager.sanitizePackId(pack.id)).apply {
            mkdirs()
        }
        val initialDownloadedBytes = computeExistingDownloadedBytes(pack, workDir)

        ModelDownloadTracker.update(
            ModelDownloadProgress(
                packId = pack.id,
                phase = DownloadPhase.DOWNLOADING,
                downloadedBytes = initialDownloadedBytes,
                totalBytes = totalSize
            )
        )

        var keepNotificationForContinuation = false
        return try {
            val initialPct = if (totalSize > 0L) {
                ((initialDownloadedBytes * 100L) / totalSize).toInt().coerceIn(0, 100)
            } else {
                0
            }
            updateNotificationSafe(
                notifId = notifId,
                title = applicationContext.getString(R.string.packs_download_notification_title, displayName),
                percent = initialPct,
                indeterminate = totalSize <= 0L
            )

            packManager.checkDiskSpace(pack)

            if (pack.isArchivePack) {
                val archive = pack.archive!!
                val partFile = File(workDir, "archive.tar.bz2.part")
                var lastNotifiedPercent = -1

                ResumableFileDownloader.downloadFileResumable(
                    httpClient = httpClient,
                    url = archive.url,
                    targetFile = partFile,
                    shouldYieldChunk = shouldYieldChunk
                ) { downloaded, expected ->
                    val denom = totalSize.takeIf { it > 0L } ?: expected ?: 0L
                    ModelDownloadTracker.update(
                        ModelDownloadProgress(
                            packId = pack.id,
                            phase = DownloadPhase.DOWNLOADING,
                            downloadedBytes = downloaded,
                            totalBytes = denom
                        )
                    )
                    val pct = if (denom > 0L) ((downloaded * 100L) / denom).toInt().coerceIn(0, 100) else 0
                    if (pct != lastNotifiedPercent) {
                        lastNotifiedPercent = pct
                        updateNotificationSafe(
                            notifId = notifId,
                            title = applicationContext.getString(R.string.packs_download_notification_title, displayName),
                            percent = pct,
                            indeterminate = denom <= 0L
                        )
                    }
                }

                ModelDownloadTracker.update(
                    ModelDownloadProgress(
                        packId = pack.id,
                        phase = DownloadPhase.EXTRACTING,
                        downloadedBytes = totalSize,
                        totalBytes = totalSize
                    )
                )
                updateNotificationSafe(
                    notifId = notifId,
                    title = applicationContext.getString(R.string.packs_download_notification_installing, displayName),
                    percent = 100,
                    indeterminate = true
                )

                packManager.installFromTarBz2Archive(pack, partFile)
                partFile.delete()
                workDir.deleteRecursively()
            } else if (pack.isPerFilePack) {
                val files = pack.files!!
                var completedPreviousFilesBytes = 0L
                var lastNotifiedPercent = -1

                for (fileSpec in files) {
                    val destFile = File(workDir, fileSpec.name)
                    if (destFile.isFile && fileSpec.size > 0L && destFile.length() == fileSpec.size) {
                        val shaOk = fileSpec.sha256.isNullOrBlank() ||
                            ModelPackManager.computeSha256Hex(destFile)
                                .equals(fileSpec.sha256.trim(), ignoreCase = true)
                        if (shaOk) {
                            completedPreviousFilesBytes += fileSpec.size
                            continue
                        } else {
                            destFile.delete()
                        }
                    }
                    ResumableFileDownloader.downloadFileResumable(
                        httpClient = httpClient,
                        url = fileSpec.url,
                        targetFile = destFile,
                        shouldYieldChunk = shouldYieldChunk
                    ) { fileDownloaded, _ ->
                        val aggregate = completedPreviousFilesBytes + fileDownloaded
                        ModelDownloadTracker.update(
                            ModelDownloadProgress(
                                packId = pack.id,
                                phase = DownloadPhase.DOWNLOADING,
                                downloadedBytes = aggregate,
                                totalBytes = totalSize
                            )
                        )
                        val pct = if (totalSize > 0L) {
                            ((aggregate * 100L) / totalSize).toInt().coerceIn(0, 100)
                        } else {
                            0
                        }
                        if (pct != lastNotifiedPercent) {
                            lastNotifiedPercent = pct
                            updateNotificationSafe(
                                notifId = notifId,
                                title = applicationContext.getString(R.string.packs_download_notification_title, displayName),
                                percent = pct,
                                indeterminate = totalSize <= 0L
                            )
                        }
                    }
                    completedPreviousFilesBytes += destFile.length()
                }

                ModelDownloadTracker.update(
                    ModelDownloadProgress(
                        packId = pack.id,
                        phase = DownloadPhase.EXTRACTING,
                        downloadedBytes = totalSize,
                        totalBytes = totalSize
                    )
                )
                updateNotificationSafe(
                    notifId = notifId,
                    title = applicationContext.getString(R.string.packs_download_notification_installing, displayName),
                    percent = 100,
                    indeterminate = true
                )
                packManager.installFromPerFileDirectory(pack, workDir)
                workDir.deleteRecursively()
            } else {
                throw IOException("Unsupported model pack format for ${pack.id}")
            }

            // Activate automatically if no active pack is set yet, if migrating from an unknown legacy pack,
            // or if this pack upgrades the active pack's tier (e.g. komz-mini-v3 -> komz-mini-v4).
            val currentActiveId = container.preferences.activeModelPackId
            val currentTier = currentActiveId?.let { ModelCatalogRepository.inferTier(null, it) }
            val downloadedTier = ModelCatalogRepository.inferTier(pack.tier, pack.id)
            val currentIsLegacy = currentActiveId != null &&
                ModelCatalogRepository.isLegacyPackId(currentActiveId) &&
                currentTier == null
            val shouldAutoActivate = currentActiveId.isNullOrBlank() ||
                currentIsLegacy ||
                (currentTier != null && currentTier == downloadedTier)
            if (shouldAutoActivate) {
                container.preferences.activeModelPackId = pack.id
            }
            container.preferences.onboardingCompleted = true

            ModelDownloadTracker.update(
                ModelDownloadProgress(
                    packId = pack.id,
                    phase = DownloadPhase.COMPLETED,
                    downloadedBytes = totalSize,
                    totalBytes = totalSize
                )
            )
            downloadStartNanos.remove(pack.id)
            container.telemetryClient.trackModelDownload(
                modelId = pack.id,
                modelVersion = pack.version,
                success = true,
                durationMs = elapsedDownloadMs()
            )
            Result.success()
        } catch (_: DownloadChunkYieldException) {
            // Bounded chunk completed safely before WorkManager's 10-minute execution cap;
            // keep partial files on disk and ask WorkManager to resume via HTTP Range.
            keepNotificationForContinuation = true
            Result.retry()
        } catch (e: CancellationException) {
            val isExplicitUserCancel = explicitlyCancelledPacks.remove(pack.id) ||
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
                    stopReason == WorkInfo.STOP_REASON_CANCELLED_BY_APP)
            if (isExplicitUserCancel) {
                downloadStartNanos.remove(pack.id)
                ModelDownloadTracker.update(
                    ModelDownloadProgress(
                        packId = pack.id,
                        phase = DownloadPhase.CANCELLED
                    )
                )
                Result.failure()
            } else {
                // Preempted by OS / JobScheduler (e.g. constraint change or execution quota):
                // keep partial files on disk and propagate cancellation so WorkManager reschedules.
                throw e
            }
        } catch (e: InsufficientDiskSpaceException) {
            val req = android.text.format.Formatter.formatShortFileSize(applicationContext, e.requiredBytes)
            val avail = android.text.format.Formatter.formatShortFileSize(applicationContext, e.availableBytes)
            val msg = applicationContext.getString(R.string.errors_storage_full_body, req, avail)
            ModelDownloadTracker.update(
                ModelDownloadProgress(
                    packId = pack.id,
                    phase = DownloadPhase.FAILED,
                    errorMessage = msg
                )
            )
            downloadStartNanos.remove(pack.id)
            container.telemetryClient.trackModelDownload(
                modelId = pack.id,
                modelVersion = pack.version,
                success = false,
                durationMs = elapsedDownloadMs()
            )
            Result.failure(Data.Builder().putString(KEY_ERROR, msg).build())
        } catch (e: ModelVerificationException) {
            workDir.deleteRecursively()
            val msg = e.message ?: applicationContext.getString(R.string.errors_download_failed_body)
            ModelDownloadTracker.update(
                ModelDownloadProgress(
                    packId = pack.id,
                    phase = DownloadPhase.FAILED,
                    errorMessage = msg
                )
            )
            downloadStartNanos.remove(pack.id)
            container.telemetryClient.trackModelDownload(
                modelId = pack.id,
                modelVersion = pack.version,
                success = false,
                durationMs = elapsedDownloadMs()
            )
            Result.failure(Data.Builder().putString(KEY_ERROR, msg).build())
        } catch (e: Exception) {
            val msg = e.message ?: applicationContext.getString(R.string.errors_download_failed_body)
            ModelDownloadTracker.update(
                ModelDownloadProgress(
                    packId = pack.id,
                    phase = DownloadPhase.FAILED,
                    errorMessage = msg
                )
            )
            downloadStartNanos.remove(pack.id)
            container.telemetryClient.trackModelDownload(
                modelId = pack.id,
                modelVersion = pack.version,
                success = false,
                durationMs = elapsedDownloadMs()
            )
            Result.failure(Data.Builder().putString(KEY_ERROR, msg).build())
        } finally {
            if (!keepNotificationForContinuation) {
                cancelNotificationSafe(notifId)
            }
        }
    }

    private fun computeExistingDownloadedBytes(pack: ModelPack, workDir: File): Long = when {
        pack.isArchivePack -> File(workDir, "archive.tar.bz2.part").takeIf { it.isFile }?.length() ?: 0L
        pack.isPerFilePack -> pack.files.orEmpty().sumOf { spec ->
            File(workDir, spec.name).takeIf { it.isFile }?.length() ?: 0L
        }
        else -> 0L
    }

    private fun updateNotificationSafe(
        notifId: Int,
        title: String,
        percent: Int,
        indeterminate: Boolean
    ) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(
                applicationContext,
                Manifest.permission.POST_NOTIFICATIONS
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            return
        }
        val manager = applicationContext.getSystemService(NotificationManager::class.java) ?: return
        val notification = NotificationCompat.Builder(applicationContext, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.stat_sys_download)
            .setContentTitle(title)
            .setContentText(if (indeterminate) null else "$percent%")
            .setProgress(100, percent, indeterminate)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build()
        runCatching { manager.notify(notifId, notification) }
    }

    private fun cancelNotificationSafe(notifId: Int) {
        val manager = applicationContext.getSystemService(NotificationManager::class.java) ?: return
        runCatching { manager.cancel(notifId) }
    }

    private fun ensureNotificationChannel() {
        val manager = applicationContext.getSystemService(NotificationManager::class.java) ?: return
        val channel = NotificationChannel(
            CHANNEL_ID,
            applicationContext.getString(R.string.packs_download_channel_name),
            NotificationManager.IMPORTANCE_LOW
        )
        manager.createNotificationChannel(channel)
    }

    companion object {
        const val KEY_PACK_JSON = "pack_json"
        const val KEY_ERROR = "error"
        private const val CHANNEL_ID = "komz_model_downloads"
        private const val NOTIFICATION_ID_BASE = 4100
        // Yield cleanly before WorkManager's 10-minute standard worker execution limit
        // so large downloads on slow links continue seamlessly via HTTP Range resumption.
        private const val MAX_CHUNK_DURATION_MS = 8L * 60L * 1000L

        private val json = Json { encodeDefaults = true; ignoreUnknownKeys = true }
        private val explicitlyCancelledPacks: MutableSet<String> =
            Collections.newSetFromMap(ConcurrentHashMap())
        private val downloadStartNanos: ConcurrentHashMap<String, Long> = ConcurrentHashMap()

        private fun notificationId(packId: String): Int =
            NOTIFICATION_ID_BASE + (packId.hashCode() and 0x0FFF)

        fun workName(packId: String): String = "model_download_$packId"

        fun enqueue(context: Context, pack: ModelPack) {
            explicitlyCancelledPacks.remove(pack.id)
            downloadStartNanos[pack.id] = System.nanoTime()
            val input = Data.Builder()
                .putString(KEY_PACK_JSON, json.encodeToString(ModelPack.serializer(), pack))
                .build()
            val constraints = Constraints.Builder()
                .setRequiredNetworkType(NetworkType.CONNECTED)
                .build()
            val request = OneTimeWorkRequestBuilder<ModelDownloadWorker>()
                .setInputData(input)
                .setConstraints(constraints)
                .setBackoffCriteria(BackoffPolicy.LINEAR, 10, TimeUnit.SECONDS)
                .build()
            WorkManager.getInstance(context).enqueueUniqueWork(
                workName(pack.id),
                ExistingWorkPolicy.REPLACE,
                request
            )
        }

        fun cancel(context: Context, packId: String) {
            explicitlyCancelledPacks.add(packId)
            downloadStartNanos.remove(packId)
            WorkManager.getInstance(context).cancelUniqueWork(workName(packId))
            runCatching {
                context.getSystemService(NotificationManager::class.java)
                    ?.cancel(notificationId(packId))
            }
            ModelDownloadTracker.update(
                ModelDownloadProgress(packId = packId, phase = DownloadPhase.CANCELLED)
            )
        }
    }
}
