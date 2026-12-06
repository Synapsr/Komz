package com.synapsr.komz

import com.synapsr.komz.asr.LivePreviewConfig
import com.synapsr.komz.asr.LiveTranscriptState
import com.synapsr.komz.asr.LiveTranscriptionPipeline
import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.asr.SherpaOfflineRecognizerEngine
import com.synapsr.komz.asr.SherpaSileroVad
import com.synapsr.komz.asr.SpeechRecognizerEngine
import com.synapsr.komz.asr.TranscriptionPipeline
import com.synapsr.komz.asr.VadSpeechSegment
import com.synapsr.komz.asr.VoiceActivityDetector
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.StandardTestDispatcher
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File
import java.util.concurrent.atomic.AtomicInteger

@OptIn(ExperimentalCoroutinesApi::class)
class TranscriptionPipelineTest {

    private class FakeVad(
        override val windowSize: Int = 512,
        private val emitEveryNWindows: Int = 2
    ) : VoiceActivityDetector {
        val receivedWindowSizes = mutableListOf<Int>()
        private val pending = ArrayDeque<VadSpeechSegment>()
        private var windowCount = 0
        private var flushed = false

        override fun acceptWaveform(samples: FloatArray) {
            receivedWindowSizes.add(samples.size)
            windowCount++
            // Treat non-zero waveform as speech
            if (samples.any { it != 0f } && windowCount % emitEveryNWindows == 0) {
                pending.addLast(VadSpeechSegment(startSample = windowCount.toLong() * windowSize, samples = samples))
            }
        }

        override fun flush() {
            flushed = true
            if (windowCount % emitEveryNWindows != 0 && receivedWindowSizes.isNotEmpty()) {
                pending.addLast(VadSpeechSegment(startSample = windowCount.toLong() * windowSize, samples = FloatArray(windowSize) { 0.1f }))
            }
        }

        override fun reset() {
            pending.clear()
            windowCount = 0
            flushed = false
        }

        override fun drainSegments(): List<VadSpeechSegment> {
            val out = pending.toList()
            pending.clear()
            return out
        }

        override fun isSpeechDetected(): Boolean = false
        override fun close() {}
    }

    /**
     * Programmable fake Silero VAD for live pipeline unit tests:
     * - Tracks active speech windows via [speechActive].
     * - Emits finalized segments on demand via [queueFinalizedSegment] (delivered on next acceptWaveform)
     *   or automatically when [flush] is called and [pendingFlushSegment] is configured.
     */
    private class ScriptedLiveVad(
        override val windowSize: Int = 512
    ) : VoiceActivityDetector {
        val receivedWindowSizes = mutableListOf<Int>()
        var speechActive: Boolean = false
        var flushCount: Int = 0
        var pendingFlushSegment: FloatArray? = null
        var onFlush: (() -> Unit)? = null

        private val queuedSegments = ArrayDeque<VadSpeechSegment>()
        private var sampleCursor = 0L

        fun queueFinalizedSegment(samples: FloatArray, speechAfter: Boolean = false) {
            queuedSegments.addLast(VadSpeechSegment(startSample = sampleCursor, samples = samples))
            speechActive = speechAfter
        }

        override fun acceptWaveform(samples: FloatArray) {
            receivedWindowSizes.add(samples.size)
            sampleCursor += samples.size
        }

        override fun flush() {
            flushCount++
            onFlush?.invoke()
            val tail = pendingFlushSegment
            if (tail != null) {
                pendingFlushSegment = null
                queuedSegments.addLast(VadSpeechSegment(startSample = sampleCursor, samples = tail))
            }
            speechActive = false
        }

        override fun reset() {
            receivedWindowSizes.clear()
            queuedSegments.clear()
            speechActive = false
            flushCount = 0
            pendingFlushSegment = null
            sampleCursor = 0L
        }

        override fun drainSegments(): List<VadSpeechSegment> {
            val out = queuedSegments.toList()
            queuedSegments.clear()
            return out
        }

        override fun isSpeechDetected(): Boolean = speechActive
        override fun close() {}
    }

    private class FakeRecognizer(private val responses: List<String>) : SpeechRecognizerEngine {
        override val loadedModelDir: File? = null
        override val loadedConfig: ModelPackConfig? = null
        var callCount = 0

        override suspend fun ensureLoaded(modelDir: File) {}
        override suspend fun transcribeSegment(samples: FloatArray, sampleRate: Int): String {
            val idx = callCount++
            return responses.getOrElse(idx) { "" }
        }
        override suspend fun unload() {}
        override fun close() {}
    }

    private class ScriptedRecognizer(
        private val onDecode: suspend (callIndex: Int, samples: FloatArray, sampleRate: Int) -> String
    ) : SpeechRecognizerEngine {
        override val loadedModelDir: File? = null
        override val loadedConfig: ModelPackConfig? = null

        private val activeCount = AtomicInteger(0)
        private val maxConcurrent = AtomicInteger(0)
        val decodedSamples = mutableListOf<FloatArray>()
        var callCount = 0
            private set

        val maxConcurrentCalls: Int
            get() = maxConcurrent.get()

        override suspend fun ensureLoaded(modelDir: File) {}

        override suspend fun transcribeSegment(samples: FloatArray, sampleRate: Int): String {
            val current = activeCount.incrementAndGet()
            maxConcurrent.updateAndGet { prev -> maxOf(prev, current) }
            val idx = callCount++
            decodedSamples.add(samples.copyOf())
            return try {
                onDecode(idx, samples, sampleRate)
            } finally {
                activeCount.decrementAndGet()
            }
        }

        override suspend fun unload() {}
        override fun close() {}
    }

    @Test
    fun buffersArbitraryChunkSizesIntoExactVadWindowsAndPreservesExactText() = runTest {
        val vad = FakeVad(windowSize = 512, emitEveryNWindows = 2)
        // Include Breton & French diacritics, apostrophes for c'h, capitals, punctuation!
        val recognizer = FakeRecognizer(
            listOf(
                "Demat d'an holl, c'hwi a zo e Brest !",
                "Ma ñ, ù, ê, é, è, à — C'est Parfait."
            )
        )

        val pipeline = TranscriptionPipeline(vad = vad, recognizer = recognizer)
        val updates = mutableListOf<String>()

        // Feed irregular chunk sizes totaling 1600 samples (= 3 full 512 windows + 64 trailing samples)
        pipeline.processChunk(FloatArray(300) { 0.2f }) { updates.add(it) }
        pipeline.processChunk(FloatArray(724) { 0.2f }) { updates.add(it) } // hits 1024 = 2 windows -> segment 1!
        assertEquals(1, updates.size)
        assertEquals("Demat d'an holl, c'hwi a zo e Brest !", updates[0])

        pipeline.processChunk(FloatArray(576) { 0.2f }) { updates.add(it) }
        val finalText = pipeline.finish { updates.add(it) }

        // All windows passed to VAD must be exact size 512 (including padded tail)
        assertTrue(vad.receivedWindowSizes.all { it == 512 })
        assertEquals(4, vad.receivedWindowSizes.size)

        // Exact output preserved without lowercasing, normalization, or altering inner chars
        assertEquals(
            "Demat d'an holl, c'hwi a zo e Brest ! Ma ñ, ù, ê, é, è, à — C'est Parfait.",
            finalText
        )
        assertEquals(2, updates.size)
        assertTrue(pipeline.totalInferenceDurationMs >= 0L)
    }

    @Test
    fun silenceOnlyProducesEmptyTranscriptWithoutCallingRecognizer() = runTest {
        val vad = FakeVad(windowSize = 512, emitEveryNWindows = 2)
        val recognizer = FakeRecognizer(listOf("should not be called"))
        val pipeline = TranscriptionPipeline(vad = vad, recognizer = recognizer)

        pipeline.processChunk(FloatArray(1024) { 0f }) {}
        val result = pipeline.finish {}

        assertEquals("", result)
        assertEquals(0, recognizer.callCount)
    }

    @Test
    fun liveCaptureIngestionNeverBlocksOnSlowAsrInference() = runTest {
        val dispatcher = StandardTestDispatcher(testScheduler)
        val vad = ScriptedLiveVad()
        val firstDecodeStarted = CompletableDeferred<Unit>()
        val releaseFirstDecode = CompletableDeferred<Unit>()

        val recognizer = ScriptedRecognizer { callIdx, _, _ ->
            if (callIdx == 0) {
                firstDecodeStarted.complete(Unit)
                releaseFirstDecode.await()
                "Aperçu bloqué"
            } else {
                "Texte final c'hwi ñ ù !"
            }
        }

        val pipeline = LiveTranscriptionPipeline(
            vad = vad,
            recognizer = recognizer,
            asrDispatcher = dispatcher,
            clockMs = { testScheduler.currentTime }
        )
        pipeline.start(this)

        // Feed ~0.96 s of active speech (30 windows * 512 = 15_360 samples)
        vad.speechActive = true
        pipeline.ingestChunk(FloatArray(30 * 512) { 0.25f })
        runCurrent()
        assertTrue("Expected first preview decode to be in flight", firstDecodeStarted.isCompleted)

        // While ASR inference is still blocked, capture ingestion must stay 100% non-blocking.
        val windowsBefore = vad.receivedWindowSizes.size
        repeat(10) {
            pipeline.ingestChunk(FloatArray(512) { 0.3f })
        }
        assertEquals(windowsBefore + 10, vad.receivedWindowSizes.size)
        assertEquals(1, recognizer.callCount)

        // Now finalize segment via flush and unblock inference.
        vad.pendingFlushSegment = FloatArray(16_000) { 0.4f }
        releaseFirstDecode.complete(Unit)
        runCurrent()

        val finalText = pipeline.finish()
        assertEquals("Texte final c'hwi ñ ù !", finalText)
        assertEquals("", pipeline.currentState.provisionalTranscript)
        assertEquals(1, recognizer.maxConcurrentCalls)
    }

    @Test
    fun liveAdaptivePreviewCadenceRespectsBackoffAndPreventsPileUp() = runTest {
        val config = LivePreviewConfig()
        assertEquals(700L, config.computePreviewIntervalMs(0L))
        assertEquals(700L, config.computePreviewIntervalMs(200L))
        assertEquals(900L, config.computePreviewIntervalMs(600L))
        assertEquals(1_500L, config.computePreviewIntervalMs(1_000L))
        assertEquals(2_500L, config.computePreviewIntervalMs(2_000L))
        assertEquals(2_500L, config.computePreviewIntervalMs(5_000L))

        val dispatcher = StandardTestDispatcher(testScheduler)
        val vad = ScriptedLiveVad()
        val recognizer = ScriptedRecognizer { callIdx, _, _ ->
            when (callIdx) {
                0 -> {
                    delay(1_000L) // Slow decode -> adaptive cooldown = 1500 ms
                    "Demat d'an"
                }
                1 -> {
                    delay(200L) // Fast decode -> adaptive cooldown = 700 ms
                    "Demat d'an holl"
                }
                else -> {
                    delay(100L)
                    "Demat d'an holl, c'hwi"
                }
            }
        }

        val pipeline = LiveTranscriptionPipeline(
            vad = vad,
            recognizer = recognizer,
            config = config,
            asrDispatcher = dispatcher,
            clockMs = { testScheduler.currentTime }
        )
        pipeline.start(this)

        // 1. Below 0.9 s threshold (20 * 512 = 10_240 samples = 0.64 s): no preview yet.
        vad.speechActive = true
        pipeline.ingestChunk(FloatArray(20 * 512) { 0.2f })
        runCurrent()
        assertEquals(0, recognizer.callCount)

        // 2. Reach ~0.96 s (30 * 512 = 15_360 samples): first preview fires immediately.
        pipeline.ingestChunk(FloatArray(10 * 512) { 0.2f })
        runCurrent()
        assertEquals(1, recognizer.callCount)

        // 3. While Preview #1 runs (1000 ms), feed many audio chunks (1.6 s) — must NOT pile up previews!
        repeat(5) {
            advanceTimeBy(180L)
            pipeline.ingestChunk(FloatArray(10 * 512) { 0.25f })
            runCurrent()
        }
        assertEquals(1, recognizer.callCount)

        // Complete Preview #1 at t = 1000 ms
        advanceTimeBy(100L)
        runCurrent()
        assertEquals("Demat d'an", pipeline.currentState.provisionalTranscript)
        assertEquals(1, recognizer.callCount)

        // 4. Adaptive cooldown after 1000 ms decode is 1500 ms: at +1400 ms still no second preview.
        advanceTimeBy(1_400L)
        runCurrent()
        assertEquals(1, recognizer.callCount)

        // At +1500 ms cooldown expires and >= 350 ms new audio is already buffered -> Preview #2 fires!
        advanceTimeBy(100L)
        runCurrent()
        assertEquals(2, recognizer.callCount)

        // Complete Preview #2 (takes 200 ms -> next cooldown = 700 ms).
        advanceTimeBy(200L)
        runCurrent()
        assertEquals("Demat d'an holl", pipeline.currentState.provisionalTranscript)

        // 5. Feed only 0.16 s (< 350 ms minNewAudioMs) and wait past cooldown -> must NOT decode!
        pipeline.ingestChunk(FloatArray(5 * 512) { 0.2f })
        advanceTimeBy(1_000L)
        runCurrent()
        assertEquals(2, recognizer.callCount)

        // 6. Feed 0.256 s more (total >= 350 ms new audio) -> Preview #3 fires!
        pipeline.ingestChunk(FloatArray(8 * 512) { 0.2f })
        runCurrent()
        assertEquals(3, recognizer.callCount)

        advanceTimeBy(100L)
        runCurrent()
        assertEquals("Demat d'an holl, c'hwi", pipeline.currentState.provisionalTranscript)
        assertEquals(1, recognizer.maxConcurrentCalls)
        assertEquals(1_300L, pipeline.totalInferenceDurationMs)

        pipeline.finish()
    }

    @Test
    fun finalizedVadSegmentsAlwaysTakePriorityOverProvisionalPreviews() = runTest {
        val dispatcher = StandardTestDispatcher(testScheduler)
        val vad = ScriptedLiveVad()
        val firstPreviewStarted = CompletableDeferred<Unit>()
        val decodeOrder = mutableListOf<String>()

        val recognizer = ScriptedRecognizer { callIdx, samples, _ ->
            val marker = samples.firstOrNull() ?: 0f
            when {
                callIdx == 0 -> {
                    decodeOrder.add("preview-epoch-0")
                    firstPreviewStarted.complete(Unit)
                    // Suspend long enough to be preempted when VAD finalizes epoch 0
                    delay(5_000L)
                    "stale preview"
                }
                marker in 0.45f..0.55f -> {
                    decodeOrder.add("final-epoch-0")
                    "Segment finalisé un."
                }
                else -> {
                    decodeOrder.add("preview-epoch-1")
                    "Nouvelle phrase en cours"
                }
            }
        }

        val pipeline = LiveTranscriptionPipeline(
            vad = vad,
            recognizer = recognizer,
            asrDispatcher = dispatcher,
            clockMs = { testScheduler.currentTime }
        )
        pipeline.start(this)

        // Trigger Preview #1 on epoch 0 (amplitude 0.2f)
        vad.speechActive = true
        pipeline.ingestChunk(FloatArray(30 * 512) { 0.2f })
        runCurrent()
        assertTrue(firstPreviewStarted.isCompleted)

        // While Preview #1 is running, VAD finalizes epoch 0 (amplitude 0.5f) AND user immediately
        // starts speaking 1.0 s of epoch 1 (amplitude 0.8f) which would also qualify for a preview.
        vad.queueFinalizedSegment(FloatArray(8_000) { 0.5f }, speechAfter = true)
        pipeline.ingestChunk(FloatArray(512) { 0.5f }) // drains finalized segment
        pipeline.ingestChunk(FloatArray(30 * 512) { 0.8f }) // accumulates >= 0.9 s for epoch 1

        runCurrent()

        // Finalized segment MUST execute before epoch 1's provisional preview!
        assertEquals(
            listOf("preview-epoch-0", "final-epoch-0", "preview-epoch-1"),
            decodeOrder
        )
        assertEquals("Segment finalisé un.", pipeline.currentState.committedTranscript)
        assertEquals("Nouvelle phrase en cours", pipeline.currentState.provisionalTranscript)
        assertEquals(1, recognizer.maxConcurrentCalls)

        val finalText = pipeline.finish()
        assertEquals("Segment finalisé un.", finalText)
        assertEquals("", pipeline.currentState.provisionalTranscript)
    }

    @Test
    fun atomicHandoffClearsProvisionalWithoutFlickerAndPreservesVerbatimUtf8() = runTest {
        val dispatcher = StandardTestDispatcher(testScheduler)
        val vad = ScriptedLiveVad()
        val emissions = mutableListOf<LiveTranscriptState>()

        val responses = listOf(
            "  Kenavo, c'hwi  ",                  // Preview #1 (epoch 0)
            "   ",                                // Preview #2 (epoch 0) -> empty, must NOT erase preview #1!
            "Kenavo, c'hwi a zo e Kemper !",      // Finalized segment #1
            "Ma ñ, ù",                            // Preview #1 (epoch 1)
            "Ma ñ, ù, ê, é, è, à — Ur barzhoneg." // Finalized segment #2
        )
        val recognizer = ScriptedRecognizer { idx, _, _ ->
            responses.getOrElse(idx) { "" }
        }

        val pipeline = LiveTranscriptionPipeline(
            vad = vad,
            recognizer = recognizer,
            asrDispatcher = dispatcher,
            clockMs = { testScheduler.currentTime }
        )
        pipeline.start(this) { emissions.add(it) }

        // Epoch 0: accumulate >= 0.9 s -> Preview #1 emits provisional
        vad.speechActive = true
        pipeline.ingestChunk(FloatArray(30 * 512) { 0.2f })
        runCurrent()
        assertEquals(
            LiveTranscriptState(committedTranscript = "", provisionalTranscript = "Kenavo, c'hwi"),
            pipeline.currentState
        )

        // Epoch 0: accumulate >= 0.35 s new audio and pass cooldown -> Preview #2 returns blank -> MUST NOT clear preview!
        advanceTimeBy(800L)
        pipeline.ingestChunk(FloatArray(12 * 512) { 0.2f })
        runCurrent()
        assertEquals(
            LiveTranscriptState(committedTranscript = "", provisionalTranscript = "Kenavo, c'hwi"),
            pipeline.currentState
        )

        // Epoch 0: VAD finalizes Segment #1 -> atomic handoff (committed grows & provisional clears in ONE update)
        vad.queueFinalizedSegment(FloatArray(12_000) { 0.25f }, speechAfter = false)
        pipeline.ingestChunk(FloatArray(512) { 0f })
        runCurrent()

        // Epoch 1: start speaking again -> Preview emits alongside committed Segment #1
        advanceTimeBy(1_000L)
        vad.speechActive = true
        pipeline.ingestChunk(FloatArray(30 * 512) { 0.3f })
        runCurrent()

        // Epoch 1: VAD finalizes Segment #2 -> atomic handoff
        vad.queueFinalizedSegment(FloatArray(12_000) { 0.35f }, speechAfter = false)
        pipeline.ingestChunk(FloatArray(512) { 0f })
        runCurrent()

        val finalText = pipeline.finish()

        // Verify exact sequence of emissions with ZERO flicker frame where provisional vanishes before commit.
        assertEquals(
            listOf(
                LiveTranscriptState(
                    committedTranscript = "",
                    provisionalTranscript = "Kenavo, c'hwi"
                ),
                LiveTranscriptState(
                    committedTranscript = "Kenavo, c'hwi a zo e Kemper !",
                    provisionalTranscript = ""
                ),
                LiveTranscriptState(
                    committedTranscript = "Kenavo, c'hwi a zo e Kemper !",
                    provisionalTranscript = "Ma ñ, ù"
                ),
                LiveTranscriptState(
                    committedTranscript = "Kenavo, c'hwi a zo e Kemper ! Ma ñ, ù, ê, é, è, à — Ur barzhoneg.",
                    provisionalTranscript = ""
                )
            ),
            emissions
        )

        // Verify exact verbatim UTF-8 preservation (case, apostrophe c'h, ñ, ù, diacritics, punctuation)
        assertEquals(
            "Kenavo, c'hwi a zo e Kemper ! Ma ñ, ù, ê, é, è, à — Ur barzhoneg.",
            finalText
        )
    }

    @Test
    fun finishCancelsInFlightPreviewFlushesVadOnceAndReturnsFinalText() = runTest {
        val dispatcher = StandardTestDispatcher(testScheduler)
        val vad = ScriptedLiveVad()
        val secondPreviewStarted = CompletableDeferred<Unit>()
        var secondPreviewCancelled = false
        var finalDecodeCount = 0

        val recognizer = ScriptedRecognizer { idx, samples, _ ->
            when {
                idx == 0 -> "Demat"
                samples.firstOrNull() == 0.9f -> {
                    finalDecodeCount++
                    "Demat c'hwi ! Ñ, ù, é."
                }
                else -> {
                    secondPreviewStarted.complete(Unit)
                    try {
                        delay(10_000L)
                        "SHOULD BE CANCELLED"
                    } finally {
                        secondPreviewCancelled = true
                    }
                }
            }
        }

        val pipeline = LiveTranscriptionPipeline(
            vad = vad,
            recognizer = recognizer,
            asrDispatcher = dispatcher,
            clockMs = { testScheduler.currentTime }
        )
        pipeline.start(this)

        // Preview #1 completes
        vad.speechActive = true
        pipeline.ingestChunk(FloatArray(30 * 512) { 0.2f })
        runCurrent()
        assertEquals("Demat", pipeline.currentState.provisionalTranscript)

        // Trigger Preview #2 which will hang waiting to be cancelled by finish()
        advanceTimeBy(800L)
        pipeline.ingestChunk(FloatArray(12 * 512) { 0.2f })
        runCurrent()
        assertTrue(secondPreviewStarted.isCompleted)

        // Configure trailing VAD tail segment returned by vad.flush()
        vad.pendingFlushSegment = FloatArray(10_000) { 0.9f }

        val finishDeferred = async { pipeline.finish() }
        runCurrent()
        val finalText = finishDeferred.await()

        assertTrue("Expected in-flight preview to be cancelled by finish()", secondPreviewCancelled)
        assertEquals(1, vad.flushCount)
        assertEquals(1, finalDecodeCount)
        assertEquals("Demat c'hwi ! Ñ, ù, é.", finalText)
        assertEquals("", pipeline.currentState.provisionalTranscript)
        assertEquals("Demat c'hwi ! Ñ, ù, é.", pipeline.currentState.committedTranscript)
        assertFalse(finalText.contains("SHOULD BE CANCELLED"))
    }

    @Test
    fun finishNeverDropsFlushedTailWhenWorkerResumesBeforeVadFlushCompletes() = runBlocking {
        // Real multi-threaded dispatcher to exercise the exact race where cancelling the active
        // preview resumes the ASR worker thread before vad.flush() returns trailing segments.
        val vad = ScriptedLiveVad()
        val previewStarted = CompletableDeferred<Unit>()
        val previewCancelled = CompletableDeferred<Unit>()

        val recognizer = ScriptedRecognizer { _, samples, _ ->
            if (samples.firstOrNull() == 0.9f) {
                "Reliquat sauvegardé c'hwi ñ !"
            } else {
                previewStarted.complete(Unit)
                try {
                    delay(10_000L)
                    "stale"
                } finally {
                    previewCancelled.complete(Unit)
                }
            }
        }

        val pipeline = LiveTranscriptionPipeline(
            vad = vad,
            recognizer = recognizer,
            asrDispatcher = Dispatchers.Default.limitedParallelism(1)
        )
        pipeline.start(this)

        vad.speechActive = true
        pipeline.ingestChunk(FloatArray(30 * 512) { 0.2f })
        previewStarted.await()

        // Force vad.flush() to wait until AFTER the cancelled preview has already resumed the
        // worker thread, reproducing the premature-exit window.
        vad.pendingFlushSegment = FloatArray(8_000) { 0.9f }
        vad.onFlush = {
            runBlocking { previewCancelled.await() }
            Thread.sleep(25L)
        }

        val finalText = pipeline.finish()
        assertEquals("Reliquat sauvegardé c'hwi ñ !", finalText)
        assertEquals("", pipeline.currentState.provisionalTranscript)
        assertEquals("Reliquat sauvegardé c'hwi ñ !", pipeline.currentState.committedTranscript)
    }

    @Test
    fun resolveNumThreadsAndLiveVadSettingsFollowContract() {
        // Modest devices (< 6 cores) -> 2 threads
        assertEquals(2, SherpaOfflineRecognizerEngine.resolveNumThreads(null, availableCores = 2))
        assertEquals(2, SherpaOfflineRecognizerEngine.resolveNumThreads(null, availableCores = 4))
        assertEquals(2, SherpaOfflineRecognizerEngine.resolveNumThreads(null, availableCores = 5))

        // Modern devices (>= 6 cores) -> min(4, max(2, cores - 2)) == 4
        assertEquals(4, SherpaOfflineRecognizerEngine.resolveNumThreads(null, availableCores = 6))
        assertEquals(4, SherpaOfflineRecognizerEngine.resolveNumThreads(null, availableCores = 8))
        assertEquals(4, SherpaOfflineRecognizerEngine.resolveNumThreads(null, availableCores = 12))

        // Explicit config.json numThreads stays clamped to 1..4
        assertEquals(1, SherpaOfflineRecognizerEngine.resolveNumThreads(1, availableCores = 8))
        assertEquals(3, SherpaOfflineRecognizerEngine.resolveNumThreads(3, availableCores = 8))
        assertEquals(4, SherpaOfflineRecognizerEngine.resolveNumThreads(8, availableCores = 8))

        // Live VAD tuning constants
        assertEquals(0.5f, SherpaSileroVad.DEFAULT_THRESHOLD, 0.0001f)
        assertEquals(0.25f, SherpaSileroVad.DEFAULT_MIN_SPEECH_S, 0.0001f)
        assertEquals(0.4f, SherpaSileroVad.LIVE_MIN_SILENCE_S, 0.0001f)
        assertEquals(10.0f, SherpaSileroVad.LIVE_MAX_SPEECH_S, 0.0001f)
    }
}
