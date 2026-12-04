package com.synapsr.komz

import com.synapsr.komz.audio.AudioResampler
import com.synapsr.komz.data.feedback.FeedbackApiClient
import com.synapsr.komz.data.feedback.FeedbackAppInfo
import com.synapsr.komz.data.feedback.FeedbackConsentInfo
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.feedback.FeedbackRepository
import com.synapsr.komz.data.feedback.FeedbackSendOutcome
import com.synapsr.komz.data.feedback.FeedbackSubmissionResult
import com.synapsr.komz.data.history.FeedbackQueueDao
import com.synapsr.komz.data.history.FeedbackQueueEntity
import com.synapsr.komz.data.history.HistoryRepository
import com.synapsr.komz.data.history.TranscriptionDao
import com.synapsr.komz.data.history.TranscriptionEntity
import com.synapsr.komz.data.model.ModelPackManager
import com.synapsr.komz.data.settings.FeedbackConfigProvider
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.map
import kotlinx.coroutines.test.runTest
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class FeedbackQueueAndApiTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    private lateinit var transcriptionDao: InMemoryTranscriptionDao
    private lateinit var feedbackQueueDao: InMemoryFeedbackQueueDao
    private lateinit var historyRepo: HistoryRepository
    private lateinit var configProvider: FakeFeedbackConfigProvider
    private lateinit var server: MockWebServer

    @Before
    fun setUp() {
        transcriptionDao = InMemoryTranscriptionDao()
        feedbackQueueDao = InMemoryFeedbackQueueDao()
        historyRepo = HistoryRepository(
            transcriptionDao = transcriptionDao,
            feedbackQueueDao = feedbackQueueDao,
            audioDir = tempFolder.newFolder("recordings")
        )
        configProvider = FakeFeedbackConfigProvider()
        server = MockWebServer()
        server.start()
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun buildConfigFeedbackUrlDefaultsToKomzProductionEndpoint() {
        assertEquals("https://feedback.komz.synapsr.io", BuildConfig.FEEDBACK_URL)
    }

    @Test
    fun unreachableFeedbackServerKeepsItemQueuedWithBackoff() = runTest {
        // Point to a closed local port so OkHttp fails locally with IOException (zero external traffic).
        val closedServer = MockWebServer()
        closedServer.start()
        val deadUrl = closedServer.url("/").toString().trimEnd('/')
        closedServer.shutdown()

        configProvider.effectiveFeedbackServerUrl = deadUrl
        val wavFile = File(tempFolder.root, "offline_clip.wav")
        AudioResampler.writeWav16kMono(FloatArray(3200) { 0.1f }, wavFile)

        val saved = historyRepo.saveTranscription(
            text = "Kenavo",
            durationMs = 200L,
            modelId = "komz-mini-v3",
            modelVersion = "3.0",
            source = "mic",
            audioFilePath = wavFile.absolutePath
        )

        val fbAudioDir = tempFolder.newFolder("fb_offline_audio")
        val feedbackRepo = FeedbackRepository(
            context = null,
            feedbackQueueDao = feedbackQueueDao,
            historyRepository = historyRepo,
            preferences = configProvider,
            apiClient = FeedbackApiClient(OkHttpClient()),
            feedbackAudioDir = fbAudioDir,
            appVersion = "0.1.0"
        )

        val submitResult = feedbackRepo.submitFeedback(
            transcriptionId = saved.id,
            rating = FeedbackMetadata.RATING_GOOD,
            transcript = saved.text,
            correctedText = null,
            modelId = saved.modelId,
            modelVersion = saved.modelVersion,
            source = saved.source,
            durationMs = saved.durationMs,
            sourceAudioFilePath = saved.audioFilePath,
            consentAccepted = true
        )
        assertTrue(submitResult is FeedbackSubmissionResult.QueuedForUpload)
        assertEquals(1, feedbackRepo.getPendingCount())

        val now = 2_000_000L
        assertTrue(feedbackRepo.processQueueOnce(nowEpochMs = now))
        val pending = feedbackQueueDao.getPending()
        assertEquals(1, pending.size)
        assertEquals(1, pending.first().attemptCount)
        assertTrue(pending.first().nextRetryAtEpochMs >= now + 30_000L)
        assertTrue(File(pending.first().audioFilePath).isFile)
    }

    @Test
    fun metadataSerializationMatchesFeedbackApiContract() {
        val meta = FeedbackMetadata(
            clientId = "11111111-2222-3333-4444-555555555555",
            rating = FeedbackMetadata.RATING_BAD,
            transcript = "Demat Brest",
            correctedText = "Demat Brest !",
            modelId = "komz-mini-v3",
            modelVersion = null,
            source = FeedbackMetadata.SOURCE_MIC,
            durationMs = 4321L,
            locale = "fr-FR",
            app = FeedbackAppInfo(platform = "android", version = "0.1.0"),
            consent = FeedbackConsentInfo(
                accepted = true,
                version = "2026-12-01",
                acceptedAt = "2026-12-02T20:00:00Z"
            )
        )

        val json = FeedbackMetadata.serialize(meta)
        assertTrue(json.contains("\"platform\":\"android\""))
        assertTrue(json.contains("\"accepted\":true"))
        assertTrue(json.contains("\"modelVersion\":null"))
        val roundTrip = FeedbackMetadata.deserialize(json)
        assertEquals(meta, roundTrip)
    }

    @Test
    fun withoutConsentNothingIsQueuedOrSent() = runTest {
        configProvider.effectiveFeedbackServerUrl = server.url("/").toString().trimEnd('/')
        val wavFile = File(tempFolder.root, "sample.wav")
        AudioResampler.writeWav16kMono(FloatArray(1600) { 0.1f }, wavFile)

        val saved = historyRepo.saveTranscription(
            text = "Bonjour",
            durationMs = 100L,
            modelId = "komz-mini-v3",
            modelVersion = "3.0",
            source = "mic",
            audioFilePath = wavFile.absolutePath
        )

        val feedbackRepo = FeedbackRepository(
            context = null,
            feedbackQueueDao = feedbackQueueDao,
            historyRepository = historyRepo,
            preferences = configProvider,
            apiClient = FeedbackApiClient(OkHttpClient()),
            feedbackAudioDir = tempFolder.newFolder("fb_audio"),
            appVersion = "0.1.0"
        )

        val result = feedbackRepo.submitFeedback(
            transcriptionId = saved.id,
            rating = FeedbackMetadata.RATING_BAD,
            transcript = saved.text,
            correctedText = "Bonjour !",
            modelId = saved.modelId,
            modelVersion = null,
            source = saved.source,
            durationMs = saved.durationMs,
            sourceAudioFilePath = saved.audioFilePath,
            consentAccepted = false
        )

        assertTrue(result is FeedbackSubmissionResult.SavedLocallyOnly)
        assertEquals(0, feedbackRepo.getPendingCount())
        assertEquals(0, server.requestCount)

        val updated = historyRepo.getById(saved.id)!!
        assertEquals(FeedbackMetadata.RATING_BAD, updated.localRating)
        assertFalse(updated.feedbackSubmitted)
    }

    @Test
    fun withConsentPersistsQueueUploadsMultipartAndHandlesRetries() = runTest {
        configProvider.effectiveFeedbackServerUrl = server.url("/").toString().trimEnd('/')
        val wavFile = File(tempFolder.root, "speech.wav")
        AudioResampler.writeWav16kMono(FloatArray(8000) { 0.15f }, wavFile)

        val saved = historyRepo.saveTranscription(
            text = "Demat Brest",
            durationMs = 500L,
            modelId = "komz-mini-v3",
            modelVersion = "3.0",
            source = "mic",
            audioFilePath = wavFile.absolutePath
        )

        val fbAudioDir = tempFolder.newFolder("fb_queue_audio")
        val apiClient = FeedbackApiClient(OkHttpClient())
        val feedbackRepo = FeedbackRepository(
            context = null,
            feedbackQueueDao = feedbackQueueDao,
            historyRepository = historyRepo,
            preferences = configProvider,
            apiClient = apiClient,
            feedbackAudioDir = fbAudioDir,
            appVersion = "0.1.0"
        )

        val submitResult = feedbackRepo.submitFeedback(
            transcriptionId = saved.id,
            rating = FeedbackMetadata.RATING_GOOD,
            transcript = saved.text,
            correctedText = saved.text, // unchanged -> serialized as null
            modelId = saved.modelId,
            modelVersion = saved.modelVersion,
            source = saved.source,
            durationMs = saved.durationMs,
            sourceAudioFilePath = saved.audioFilePath,
            consentAccepted = true,
            localeTag = "fr-FR"
        )

        assertTrue(submitResult is FeedbackSubmissionResult.QueuedForUpload)
        val queued = submitResult as FeedbackSubmissionResult.QueuedForUpload
        assertTrue(queued.serverConfigured)
        assertEquals(1, feedbackRepo.getPendingCount())

        // First attempt returns 503 -> item stays pending with exponential backoff
        server.enqueue(MockResponse().setResponseCode(503))
        val t0 = 1_000_000L
        assertTrue(feedbackRepo.processQueueOnce(nowEpochMs = t0))
        assertEquals(1, feedbackRepo.getPendingCount())

        // Second attempt after backoff returns 201 -> item deleted and temp audio cleaned up
        server.enqueue(MockResponse().setResponseCode(201).setBody("""{"id":"srv-42"}"""))
        val t1 = t0 + 120_000L
        assertFalse(feedbackRepo.processQueueOnce(nowEpochMs = t1))
        assertEquals(0, feedbackRepo.getPendingCount())

        val req1 = server.takeRequest()
        assertEquals("/v1/feedback", req1.path)
        assertEquals(queued.idempotencyKey, req1.getHeader("Idempotency-Key"))
        val req2 = server.takeRequest()
        assertEquals(queued.idempotencyKey, req2.getHeader("Idempotency-Key"))
        val bodyStr = req2.body.readUtf8()
        assertTrue(bodyStr.contains("name=\"audio\""))
        assertTrue(bodyStr.contains("name=\"metadata\""))
        assertTrue(bodyStr.contains("\"accepted\":true"))
        assertTrue(bodyStr.contains("\"correctedText\":null"))

        // Queued temp audio file must be cleaned up after successful upload
        assertTrue(fbAudioDir.listFiles().orEmpty().isEmpty())
    }

    @Test
    fun oneTapNegativeFeedbackSendsImmediatelyAndOptionalCorrectionFollowsUp() = runTest {
        configProvider.effectiveFeedbackServerUrl = server.url("/").toString().trimEnd('/')
        val wavFile = File(tempFolder.root, "breton_clip.wav")
        AudioResampler.writeWav16kMono(FloatArray(4000) { 0.12f }, wavFile)

        val saved = historyRepo.saveTranscription(
            text = "Demat deoc'h",
            durationMs = 250L,
            modelId = "komz-mini-v3",
            modelVersion = "3.0",
            source = "mic",
            audioFilePath = wavFile.absolutePath
        )

        val fbAudioDir = tempFolder.newFolder("fb_negative_followup")
        val feedbackRepo = FeedbackRepository(
            context = null,
            feedbackQueueDao = feedbackQueueDao,
            historyRepository = historyRepo,
            preferences = configProvider,
            apiClient = FeedbackApiClient(OkHttpClient()),
            feedbackAudioDir = fbAudioDir,
            appVersion = "0.1.0"
        )

        val persistedConsentTimestamp = "2026-12-04T15:00:00Z"

        // Step 1: Immediate 1-tap negative feedback (without waiting for text correction)
        val firstResult = feedbackRepo.submitFeedback(
            transcriptionId = saved.id,
            rating = FeedbackMetadata.RATING_BAD,
            transcript = saved.text,
            correctedText = null,
            modelId = saved.modelId,
            modelVersion = saved.modelVersion,
            source = saved.source,
            durationMs = saved.durationMs,
            sourceAudioFilePath = saved.audioFilePath,
            consentAccepted = true,
            consentAcceptedAt = persistedConsentTimestamp
        )
        assertTrue(firstResult is FeedbackSubmissionResult.QueuedForUpload)
        assertEquals(1, feedbackRepo.getPendingCount())

        // Step 2: Optional follow-up text correction updates the pending item in-place (no duplicate!)
        val correctionResult = feedbackRepo.submitFeedback(
            transcriptionId = saved.id,
            rating = FeedbackMetadata.RATING_BAD,
            transcript = saved.text,
            correctedText = "Demat deoc'h holl !",
            modelId = saved.modelId,
            modelVersion = saved.modelVersion,
            source = saved.source,
            durationMs = saved.durationMs,
            sourceAudioFilePath = saved.audioFilePath,
            consentAccepted = true,
            consentAcceptedAt = persistedConsentTimestamp
        )
        assertTrue(correctionResult is FeedbackSubmissionResult.QueuedForUpload)
        assertEquals(
            (firstResult as FeedbackSubmissionResult.QueuedForUpload).idempotencyKey,
            (correctionResult as FeedbackSubmissionResult.QueuedForUpload).idempotencyKey
        )
        assertEquals(1, feedbackRepo.getPendingCount())

        server.enqueue(MockResponse().setResponseCode(201).setBody("""{"id":"fb-neg-merged"}"""))
        assertFalse(feedbackRepo.processQueueOnce())
        assertEquals(0, feedbackRepo.getPendingCount())
        assertEquals(1, server.requestCount)

        val reqBody = server.takeRequest().body.readUtf8()
        assertTrue(reqBody.contains("\"rating\":\"bad\""))
        assertTrue(reqBody.contains("\"correctedText\":\"Demat deoc'h holl !\""))
        assertTrue(reqBody.contains("\"acceptedAt\":\"$persistedConsentTimestamp\""))
    }

    @Test
    fun apiClientHandlesHealthAndStatusCodes() = runTest {
        val apiClient = FeedbackApiClient(OkHttpClient())
        val baseUrl = server.url("/").toString().trimEnd('/')

        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"ok":true}"""))
        assertTrue(apiClient.checkHealth(baseUrl))

        val wavFile = File(tempFolder.root, "tiny.wav")
        AudioResampler.writeWav16kMono(FloatArray(320) { 0.05f }, wavFile)
        val validMeta = FeedbackMetadata.serialize(
            FeedbackMetadata(
                clientId = "cid",
                rating = "good",
                transcript = "ok",
                modelId = "m1",
                source = "mic",
                durationMs = 20L,
                locale = "fr-FR",
                app = FeedbackAppInfo("android", "0.1.0"),
                consent = FeedbackConsentInfo(true, "2026-12-01", "2026-12-02T20:00:00Z")
            )
        )

        // 429 with Retry-After
        server.enqueue(MockResponse().setResponseCode(429).addHeader("Retry-After", "45"))
        val r429 = apiClient.uploadFeedback(baseUrl, "k1", wavFile, validMeta)
        assertTrue(r429 is FeedbackSendOutcome.RetryableError)
        assertEquals(45_000L, (r429 as FeedbackSendOutcome.RetryableError).retryAfterMs)

        // 400 permanent error
        server.enqueue(MockResponse().setResponseCode(400).setBody("invalid"))
        val r400 = apiClient.uploadFeedback(baseUrl, "k2", wavFile, validMeta)
        assertTrue(r400 is FeedbackSendOutcome.PermanentError)

        // 200 idempotent replay -> success
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"id":"existing-id"}"""))
        val r200 = apiClient.uploadFeedback(baseUrl, "k3", wavFile, validMeta)
        assertTrue(r200 is FeedbackSendOutcome.Success)
        assertEquals("existing-id", (r200 as FeedbackSendOutcome.Success).serverId)
    }

    @Test
    fun backoffIncreasesExponentiallyAndCapsAtSixHours() {
        assertEquals(30_000L, FeedbackRepository.computeBackoffMs(1))
        assertEquals(60_000L, FeedbackRepository.computeBackoffMs(2))
        assertEquals(120_000L, FeedbackRepository.computeBackoffMs(3))
        assertTrue(FeedbackRepository.computeBackoffMs(20) <= 6L * 3600L * 1000L)
    }

    @Test
    fun bundledSileroVadAssetMatchesExpectedSizeAndChecksum() {
        val vadFile = File("src/main/assets/silero_vad.onnx")
        assertTrue("Expected bundled silero_vad.onnx at ${vadFile.absolutePath}", vadFile.isFile)
        assertEquals(643_854L, vadFile.length())
        assertEquals(
            "9e2449e1087496d8d4caba907f23e0bd3f78d91fa552479bb9c23ac09cbb1fd6",
            ModelPackManager.computeSha256Hex(vadFile)
        )
    }

    private class FakeFeedbackConfigProvider : FeedbackConfigProvider {
        override var clientId: String = "00000000-0000-4000-8000-000000000001"
        override var effectiveFeedbackServerUrl: String = ""
    }

    private class InMemoryTranscriptionDao : TranscriptionDao {
        private val items = MutableStateFlow<Map<String, TranscriptionEntity>>(emptyMap())

        override fun observeAll(): Flow<List<TranscriptionEntity>> =
            items.map { it.values.sortedByDescending { e -> e.createdAtEpochMs } }

        override suspend fun getById(id: String): TranscriptionEntity? = items.value[id]

        override suspend fun getAll(): List<TranscriptionEntity> =
            items.value.values.sortedByDescending { it.createdAtEpochMs }

        override suspend fun upsert(entity: TranscriptionEntity) {
            items.value = items.value + (entity.id to entity)
        }

        override suspend fun updateFeedbackState(id: String, rating: String?, submitted: Boolean) {
            val current = items.value[id] ?: return
            items.value = items.value + (id to current.copy(localRating = rating, feedbackSubmitted = submitted))
        }

        override suspend fun clearAudioPath(id: String) {
            val current = items.value[id] ?: return
            items.value = items.value + (id to current.copy(audioFilePath = null))
        }

        override suspend fun deleteById(id: String) {
            items.value = items.value - id
        }

        override suspend fun deleteAll() {
            items.value = emptyMap()
        }
    }

    private class InMemoryFeedbackQueueDao : FeedbackQueueDao {
        private val items = MutableStateFlow<Map<String, FeedbackQueueEntity>>(emptyMap())

        override suspend fun getPending(): List<FeedbackQueueEntity> =
            items.value.values
                .filter { it.status == FeedbackQueueEntity.STATUS_PENDING }
                .sortedBy { it.createdAtEpochMs }

        override fun observePendingCount(): Flow<Int> =
            items.map { map -> map.values.count { it.status == FeedbackQueueEntity.STATUS_PENDING } }

        override suspend fun getPendingCount(): Int =
            items.value.values.count { it.status == FeedbackQueueEntity.STATUS_PENDING }

        override suspend fun getPendingAudioPaths(): List<String> =
            getPending().map { it.audioFilePath }

        override suspend fun findPendingByTranscriptionId(transcriptionId: String): FeedbackQueueEntity? =
            items.value.values
                .filter { it.transcriptionId == transcriptionId && it.status == FeedbackQueueEntity.STATUS_PENDING }
                .maxByOrNull { it.createdAtEpochMs }

        override suspend fun updateMetadata(idempotencyKey: String, metadataJson: String) {
            val current = items.value[idempotencyKey] ?: return
            items.value = items.value + (idempotencyKey to current.copy(metadataJson = metadataJson))
        }

        override suspend fun insert(entity: FeedbackQueueEntity) {
            items.value = items.value + (entity.idempotencyKey to entity)
        }

        override suspend fun updateAttempt(
            idempotencyKey: String,
            status: String,
            attemptCount: Int,
            nextRetryAtEpochMs: Long,
            lastError: String?
        ) {
            val current = items.value[idempotencyKey] ?: return
            items.value = items.value + (
                idempotencyKey to current.copy(
                    status = status,
                    attemptCount = attemptCount,
                    nextRetryAtEpochMs = nextRetryAtEpochMs,
                    lastError = lastError
                )
            )
        }

        override suspend fun deleteByKey(idempotencyKey: String) {
            items.value = items.value - idempotencyKey
        }

        override suspend fun deleteAll() {
            items.value = emptyMap()
        }
    }
}
