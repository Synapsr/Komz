package com.synapsr.komz.asr

import com.synapsr.komz.audio.AudioResampler
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.CoroutineStart
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/**
 * Stateful batch VAD-to-ASR pipeline used for imported audio files (no provisional previews).
 *
 * - Buffers incoming 16 kHz mono float32 samples into exact VAD window sizes (512 samples = 32 ms)
 *   so Silero VAD receives uniform windows regardless of AudioRecord / MediaCodec chunk boundaries.
 * - Transcribes each detected speech segment immediately upon completion, emitting progressive updates.
 * - Preserves model output EXACTLY: never lowercases, normalizes, filters, or modifies inner characters.
 *   Consecutive non-empty segments are joined with a single space `" "`.
 */
class TranscriptionPipeline(
    private val vad: VoiceActivityDetector,
    private val recognizer: SpeechRecognizerEngine,
    private val sampleRate: Int = AudioResampler.TARGET_SAMPLE_RATE,
    private val clockMs: () -> Long = { System.nanoTime() / 1_000_000L }
) {
    private val pendingBuffer = FloatArray(vad.windowSize)
    private var pendingCount = 0
    private val segmentsText = mutableListOf<String>()

    var totalInferenceDurationMs: Long = 0L
        private set

    val currentTranscript: String
        get() = joinSegments(segmentsText)

    fun reset() {
        pendingCount = 0
        segmentsText.clear()
        totalInferenceDurationMs = 0L
        vad.reset()
    }

    /**
     * Feeds a chunk of 16 kHz mono float32 samples through VAD and transcribes any completed
     * speech segments. Invokes [onTranscriptUpdated] whenever the transcript grows.
     */
    suspend fun processChunk(
        samples: FloatArray,
        onTranscriptUpdated: suspend (String) -> Unit
    ) {
        if (samples.isEmpty()) return

        var offset = 0
        val winSize = vad.windowSize

        while (offset < samples.size) {
            val needed = winSize - pendingCount
            val toCopy = minOf(needed, samples.size - offset)
            samples.copyInto(
                destination = pendingBuffer,
                destinationOffset = pendingCount,
                startIndex = offset,
                endIndex = offset + toCopy
            )
            pendingCount += toCopy
            offset += toCopy

            if (pendingCount == winSize) {
                vad.acceptWaveform(pendingBuffer.copyOf())
                pendingCount = 0
                transcribeAvailableSegments(onTranscriptUpdated)
            }
        }
    }

    /**
     * Flushes any trailing samples and pending VAD speech segment at the end of a recording
     * or imported file, returning the final transcript.
     */
    suspend fun finish(onTranscriptUpdated: suspend (String) -> Unit): String {
        if (pendingCount > 0) {
            // Pad final partial window with trailing silence to exact windowSize for Silero VAD.
            val padded = FloatArray(vad.windowSize)
            pendingBuffer.copyInto(padded, 0, 0, pendingCount)
            pendingCount = 0
            vad.acceptWaveform(padded)
        }
        vad.flush()
        transcribeAvailableSegments(onTranscriptUpdated)
        return currentTranscript
    }

    private suspend fun transcribeAvailableSegments(
        onTranscriptUpdated: suspend (String) -> Unit
    ) {
        val segments = vad.drainSegments()
        for (segment in segments) {
            val startMs = clockMs()
            val raw = recognizer.transcribeSegment(segment.samples, sampleRate)
            totalInferenceDurationMs += (clockMs() - startMs).coerceAtLeast(0L)
            // Only strip outer boundary whitespace so consecutive segments join with a single space;
            // never modify case, punctuation, diacritics, apostrophes, or inner characters.
            val segmentText = trimBoundaryWhitespace(raw)
            if (segmentText.isNotEmpty()) {
                segmentsText.add(segmentText)
                onTranscriptUpdated(currentTranscript)
            }
        }
    }

    companion object {
        internal fun trimBoundaryWhitespace(text: String): String = text.trim()

        internal fun joinSegments(segments: List<String>): String =
            segments.filter { it.isNotEmpty() }.joinToString(separator = " ")
    }
}

/**
 * Immutable two-tier live transcript snapshot:
 * - [committedTranscript]: finalized Silero VAD segments joined by a single space `" "`, verbatim UTF-8.
 * - [provisionalTranscript]: adaptive live preview of the currently active utterance, verbatim UTF-8.
 */
data class LiveTranscriptState(
    val committedTranscript: String = "",
    val provisionalTranscript: String = ""
) {
    val combinedTranscript: String
        get() = when {
            committedTranscript.isEmpty() -> provisionalTranscript
            provisionalTranscript.isEmpty() -> committedTranscript
            else -> "$committedTranscript $provisionalTranscript"
        }
}

/**
 * Adaptive anti-saturation scheduling parameters for live provisional previews.
 */
data class LivePreviewConfig(
    val minInitialSpeechMs: Long = 900L,
    val minNewAudioMs: Long = 350L,
    val minPreviewIntervalMs: Long = 700L,
    val maxPreviewIntervalMs: Long = 2_500L,
    val decodeBackoffMultiplier: Double = 1.5,
    val preRollMs: Long = 320L,
    val maxBufferedSpeechMs: Long = 12_000L
) {
    fun computePreviewIntervalMs(lastDecodeMs: Long): Long {
        val scaled = (lastDecodeMs.coerceAtLeast(0L) * decodeBackoffMultiplier).toLong()
        return scaled.coerceIn(minPreviewIntervalMs, maxPreviewIntervalMs)
    }
}

/**
 * Decoupled two-tier live dictation pipeline:
 *
 * 1. **Ingestion (`ingestChunk`)** runs fast VAD windowing and active speech buffering without ever
 *    blocking on ASR inference.
 * 2. **Serialized ASR worker** runs on a dedicated single-lane background dispatcher so at most one
 *    `OfflineRecognizer` decode executes at any instant (no queued preview pile-up).
 * 3. **Strict priority & zero-flicker handoff**: finalized VAD segments always preempt previews;
 *    committing a finalized segment appends to [LiveTranscriptState.committedTranscript] and clears
 *    [LiveTranscriptState.provisionalTranscript] in the exact same atomic state update.
 * 4. **Adaptive provisional cadence**: emits a first preview around ~0.9 s of active speech, then
 *    waits at least `max(700 ms, min(2500 ms, lastDecodeMs * 1.5))` and at least `350 ms` of new
 *    audio before refreshing. Empty intermediate preview decodes never erase a non-empty preview.
 * 5. **Verbatim UTF-8**: preserves case, punctuation, diacritics, and apostrophes (`c'h`, `ñ`, `ù`, etc.).
 */
@OptIn(ExperimentalCoroutinesApi::class)
class LiveTranscriptionPipeline(
    private val vad: VoiceActivityDetector,
    private val recognizer: SpeechRecognizerEngine,
    private val sampleRate: Int = AudioResampler.TARGET_SAMPLE_RATE,
    private val config: LivePreviewConfig = LivePreviewConfig(),
    private val asrDispatcher: CoroutineDispatcher = Dispatchers.Default.limitedParallelism(1),
    private val clockMs: () -> Long = { System.nanoTime() / 1_000_000L }
) {
    private data class QueuedFinalSegment(
        val samples: FloatArray,
        val epoch: Long
    )

    private sealed interface WorkerAction {
        data class TranscribeFinal(val segment: QueuedFinalSegment) : WorkerAction
        data class TranscribePreview(
            val samples: FloatArray,
            val epoch: Long,
            val sampleCountInEpoch: Int
        ) : WorkerAction
        data class WaitForCooldown(val delayMs: Long) : WorkerAction
        data object WaitForSignal : WorkerAction
        data object Done : WorkerAction
    }

    private val minInitialSpeechSamples = ((config.minInitialSpeechMs * sampleRate) / 1_000L).toInt().coerceAtLeast(1)
    private val minNewAudioSamples = ((config.minNewAudioMs * sampleRate) / 1_000L).toInt().coerceAtLeast(1)
    private val preRollMaxSamples = ((config.preRollMs * sampleRate) / 1_000L).toInt().coerceAtLeast(0)
    private val maxBufferedSpeechSamples = ((config.maxBufferedSpeechMs * sampleRate) / 1_000L)
        .toInt()
        .coerceAtLeast(minInitialSpeechSamples)

    // VAD framing buffer (only touched sequentially by ingestChunk / finish / reset).
    private val pendingVadBuffer = FloatArray(vad.windowSize)
    private var pendingVadCount = 0

    // Shared coordination state between fast ingestion and the serialized ASR worker.
    private val stateLock = Any()
    private val preRollBuffer = CircularFloatBuffer(preRollMaxSamples)
    private val activeSpeechBuffer = BoundedFloatBuffer(maxBufferedSpeechSamples)
    private val pendingFinalSegments = ArrayDeque<QueuedFinalSegment>()
    private val committedSegments = mutableListOf<String>()

    private var inActiveSpeech = false
    private var speechEpoch = 0L
    private var activeSpeechSamplesInEpoch = 0
    private var lastPreviewedEpoch = -1L
    private var lastPreviewedSampleCount = 0
    private var lastPreviewCompletedAtMs: Long? = null
    private var lastDecodeMs = 0L
    private var cumulativeInferenceMs = 0L
    private var currentProvisional = ""
    private var finishing = false
    private var flushCompleted = false
    private var cancelled = false

    private var workerJob: Job? = null
    private var activePreviewJob: Job? = null
    private var sessionCallback: ((LiveTranscriptState) -> Unit)? = null

    private val wakeSignal = Channel<Unit>(capacity = Channel.CONFLATED)

    private val _state = MutableStateFlow(LiveTranscriptState())
    val state: StateFlow<LiveTranscriptState> = _state.asStateFlow()

    val currentState: LiveTranscriptState
        get() = _state.value

    val totalInferenceDurationMs: Long
        get() = synchronized(stateLock) { cumulativeInferenceMs }

    /**
     * Starts the serialized background ASR worker on [asrDispatcher] inside [scope].
     */
    fun start(
        scope: CoroutineScope,
        onStateUpdated: ((LiveTranscriptState) -> Unit)? = null
    ) {
        synchronized(stateLock) {
            if (workerJob != null) return
            sessionCallback = onStateUpdated
            workerJob = scope.launch(asrDispatcher) {
                runAsrWorker(onStateUpdated)
            }
        }
    }

    /**
     * Feeds 16 kHz mono float32 samples into Silero VAD and the active speech preview buffer.
     * Never blocks on ASR inference.
     */
    fun ingestChunk(samples: FloatArray) {
        if (samples.isEmpty()) return
        val winSize = vad.windowSize
        var offset = 0

        while (offset < samples.size) {
            val needed = winSize - pendingVadCount
            val toCopy = minOf(needed, samples.size - offset)
            samples.copyInto(
                destination = pendingVadBuffer,
                destinationOffset = pendingVadCount,
                startIndex = offset,
                endIndex = offset + toCopy
            )
            pendingVadCount += toCopy
            offset += toCopy

            if (pendingVadCount == winSize) {
                val window = pendingVadBuffer.copyOf()
                pendingVadCount = 0
                processVadWindow(window)
            }
        }
    }

    /**
     * Cancels any pending or in-flight preview, flushes remaining audio through VAD, transcribes
     * any trailing speech segment exactly once, clears provisional text, and returns the final
     * verbatim transcript.
     */
    suspend fun finish(onStateUpdated: ((LiveTranscriptState) -> Unit)? = null): String {
        val effectiveCallback = onStateUpdated ?: sessionCallback
        val jobToJoin: Job?

        synchronized(stateLock) {
            finishing = true
            activePreviewJob?.cancel()
            activeSpeechBuffer.clear()
            activeSpeechSamplesInEpoch = 0
            preRollBuffer.clear()
            inActiveSpeech = false
        }

        try {
            if (pendingVadCount > 0) {
                val padded = FloatArray(vad.windowSize)
                pendingVadBuffer.copyInto(padded, 0, 0, pendingVadCount)
                pendingVadCount = 0
                vad.acceptWaveform(padded)
            }
            vad.flush()
            val trailingSegments = vad.drainSegments()

            synchronized(stateLock) {
                for (segment in trailingSegments) {
                    if (segment.samples.isNotEmpty()) {
                        pendingFinalSegments.addLast(
                            QueuedFinalSegment(
                                samples = segment.samples,
                                epoch = speechEpoch
                            )
                        )
                        speechEpoch++
                    }
                }
                flushCompleted = true
                jobToJoin = workerJob
            }
        } catch (t: Throwable) {
            synchronized(stateLock) {
                flushCompleted = true
            }
            wakeSignal.trySend(Unit)
            throw t
        }

        wakeSignal.trySend(Unit)

        if (jobToJoin != null) {
            jobToJoin.join()
        } else {
            runAsrWorker(effectiveCallback)
        }

        var cleanupState: LiveTranscriptState? = null
        val finalCommitted: String
        synchronized(stateLock) {
            finalCommitted = TranscriptionPipeline.joinSegments(committedSegments)
            if (currentProvisional.isNotEmpty()) {
                currentProvisional = ""
                cleanupState = LiveTranscriptState(
                    committedTranscript = finalCommitted,
                    provisionalTranscript = ""
                )
            }
        }
        cleanupState?.let { publishState(it, effectiveCallback) }

        return finalCommitted
    }

    /**
     * Aborts the live session immediately (e.g., on recording cancellation or error).
     */
    fun cancel() {
        val previewToCancel: Job?
        val workerToCancel: Job?
        synchronized(stateLock) {
            cancelled = true
            finishing = true
            flushCompleted = true
            previewToCancel = activePreviewJob
            workerToCancel = workerJob
            activeSpeechBuffer.clear()
            activeSpeechSamplesInEpoch = 0
            preRollBuffer.clear()
            pendingFinalSegments.clear()
            inActiveSpeech = false
        }
        previewToCancel?.cancel()
        workerToCancel?.cancel()
        wakeSignal.trySend(Unit)
    }

    fun reset() {
        cancel()
        pendingVadCount = 0
        vad.reset()
        synchronized(stateLock) {
            committedSegments.clear()
            currentProvisional = ""
            speechEpoch = 0L
            lastPreviewedEpoch = -1L
            lastPreviewedSampleCount = 0
            lastPreviewCompletedAtMs = null
            lastDecodeMs = 0L
            cumulativeInferenceMs = 0L
            finishing = false
            flushCompleted = false
            cancelled = false
            workerJob = null
            activePreviewJob = null
            sessionCallback = null
        }
        _state.value = LiveTranscriptState()
    }

    private fun processVadWindow(window: FloatArray) {
        vad.acceptWaveform(window)
        val finalized = vad.drainSegments()
        val speechNow = vad.isSpeechDetected()

        var shouldWake = false
        var previewToCancel: Job? = null

        synchronized(stateLock) {
            if (finishing || cancelled) return

            if (finalized.isNotEmpty()) {
                for (segment in finalized) {
                    if (segment.samples.isNotEmpty()) {
                        pendingFinalSegments.addLast(
                            QueuedFinalSegment(
                                samples = segment.samples,
                                epoch = speechEpoch
                            )
                        )
                        speechEpoch++
                    }
                }
                activeSpeechBuffer.clear()
                activeSpeechSamplesInEpoch = 0
                preRollBuffer.clear()
                inActiveSpeech = speechNow
                // Preempt any obsolete preview for the epoch that just finalized.
                previewToCancel = activePreviewJob
                shouldWake = true
            } else if (speechNow) {
                if (!inActiveSpeech) {
                    inActiveSpeech = true
                    val preRoll = preRollBuffer.drainToArray()
                    if (preRoll.isNotEmpty()) {
                        activeSpeechBuffer.append(preRoll)
                        activeSpeechSamplesInEpoch += preRoll.size
                    }
                }
                activeSpeechBuffer.append(window)
                activeSpeechSamplesInEpoch += window.size
                if (hasEnoughAudioForPreviewLocked()) {
                    shouldWake = true
                }
            } else {
                inActiveSpeech = false
                preRollBuffer.append(window)
            }
        }

        previewToCancel?.cancel()
        if (shouldWake) {
            wakeSignal.trySend(Unit)
        }
    }

    private fun hasEnoughAudioForPreviewLocked(): Boolean {
        if (activeSpeechBuffer.size < minInitialSpeechSamples) return false
        if (lastPreviewedEpoch != speechEpoch) return true
        return (activeSpeechSamplesInEpoch - lastPreviewedSampleCount) >= minNewAudioSamples
    }

    private fun nextActionLocked(nowMs: Long): WorkerAction {
        val finalSegment = pendingFinalSegments.removeFirstOrNull()
        if (finalSegment != null) {
            return WorkerAction.TranscribeFinal(finalSegment)
        }

        if (cancelled || flushCompleted) {
            return WorkerAction.Done
        }

        // Stop starting new previews once finish() has begun, but keep the worker alive until
        // finish() has flushed VAD and enqueued any trailing segments (flushCompleted = true).
        if (finishing) {
            return WorkerAction.WaitForSignal
        }

        if (!hasEnoughAudioForPreviewLocked()) {
            return WorkerAction.WaitForSignal
        }

        val lastCompleted = lastPreviewCompletedAtMs
        if (lastCompleted != null) {
            val requiredIntervalMs = config.computePreviewIntervalMs(lastDecodeMs)
            val elapsedMs = (nowMs - lastCompleted).coerceAtLeast(0L)
            if (elapsedMs < requiredIntervalMs) {
                return WorkerAction.WaitForCooldown(requiredIntervalMs - elapsedMs)
            }
        }

        return WorkerAction.TranscribePreview(
            samples = activeSpeechBuffer.snapshot(),
            epoch = speechEpoch,
            sampleCountInEpoch = activeSpeechSamplesInEpoch
        )
    }

    private suspend fun runAsrWorker(onStateUpdated: ((LiveTranscriptState) -> Unit)?) {
        while (true) {
            // Drain any coalesced wakeup before inspecting shared state to avoid stale wakes
            // without ever missing a signal posted after state inspection.
            wakeSignal.tryReceive()

            val action = synchronized(stateLock) {
                nextActionLocked(clockMs())
            }

            when (action) {
                is WorkerAction.Done -> return

                is WorkerAction.WaitForSignal -> {
                    wakeSignal.receive()
                }

                is WorkerAction.WaitForCooldown -> {
                    withTimeoutOrNull(action.delayMs) {
                        wakeSignal.receive()
                    }
                }

                is WorkerAction.TranscribeFinal -> {
                    val startMs = clockMs()
                    val raw = recognizer.transcribeSegment(action.segment.samples, sampleRate)
                    val decodeMs = (clockMs() - startMs).coerceAtLeast(0L)
                    val segmentText = TranscriptionPipeline.trimBoundaryWhitespace(raw)

                    var emitted: LiveTranscriptState? = null
                    synchronized(stateLock) {
                        cumulativeInferenceMs += decodeMs
                        if (lastDecodeMs == 0L) {
                            lastDecodeMs = decodeMs
                        }
                        if (segmentText.isNotEmpty()) {
                            committedSegments.add(segmentText)
                        }
                        val hadProvisional = currentProvisional.isNotEmpty()
                        currentProvisional = ""
                        if (segmentText.isNotEmpty() || hadProvisional) {
                            emitted = LiveTranscriptState(
                                committedTranscript = TranscriptionPipeline.joinSegments(committedSegments),
                                provisionalTranscript = ""
                            )
                        }
                    }
                    emitted?.let { publishState(it, onStateUpdated) }
                }

                is WorkerAction.TranscribePreview -> {
                    runPreviewAction(action, onStateUpdated)
                }
            }
        }
    }

    private suspend fun runPreviewAction(
        action: WorkerAction.TranscribePreview,
        onStateUpdated: ((LiveTranscriptState) -> Unit)?
    ) {
        coroutineScope {
            val previewJob = launch(start = CoroutineStart.LAZY) {
                val startMs = clockMs()
                val raw = recognizer.transcribeSegment(action.samples, sampleRate)
                val endMs = clockMs()
                val decodeMs = (endMs - startMs).coerceAtLeast(0L)
                val previewText = TranscriptionPipeline.trimBoundaryWhitespace(raw)

                var emitted: LiveTranscriptState? = null
                synchronized(stateLock) {
                    cumulativeInferenceMs += decodeMs
                    lastDecodeMs = decodeMs
                    lastPreviewCompletedAtMs = endMs
                    lastPreviewedEpoch = action.epoch
                    lastPreviewedSampleCount = action.sampleCountInEpoch

                    val isStale = finishing ||
                        cancelled ||
                        action.epoch != speechEpoch ||
                        pendingFinalSegments.isNotEmpty()

                    // Never clear a non-empty provisional preview if an intermediate decode returns empty.
                    if (!isStale && previewText.isNotEmpty() && previewText != currentProvisional) {
                        currentProvisional = previewText
                        emitted = LiveTranscriptState(
                            committedTranscript = TranscriptionPipeline.joinSegments(committedSegments),
                            provisionalTranscript = currentProvisional
                        )
                    }
                }
                emitted?.let { publishState(it, onStateUpdated) }
            }

            synchronized(stateLock) {
                activePreviewJob = previewJob
                if (finishing || cancelled || action.epoch != speechEpoch || pendingFinalSegments.isNotEmpty()) {
                    previewJob.cancel()
                }
            }

            try {
                previewJob.join()
            } catch (ce: CancellationException) {
                previewJob.cancel()
                throw ce
            } finally {
                synchronized(stateLock) {
                    if (activePreviewJob === previewJob) {
                        activePreviewJob = null
                    }
                }
            }
        }
    }

    private fun publishState(
        newState: LiveTranscriptState,
        callback: ((LiveTranscriptState) -> Unit)?
    ) {
        _state.value = newState
        callback?.invoke(newState)
    }
}

/**
 * Fixed-capacity circular float ring buffer used to keep a short pre-roll before VAD triggers.
 */
internal class CircularFloatBuffer(private val capacity: Int) {
    private val data = FloatArray(capacity.coerceAtLeast(0))
    private var writePos = 0
    private var count = 0

    fun append(samples: FloatArray) {
        if (capacity <= 0 || samples.isEmpty()) return
        if (samples.size >= capacity) {
            samples.copyInto(
                destination = data,
                destinationOffset = 0,
                startIndex = samples.size - capacity,
                endIndex = samples.size
            )
            writePos = 0
            count = capacity
            return
        }

        val firstPart = minOf(samples.size, capacity - writePos)
        samples.copyInto(data, writePos, 0, firstPart)
        val remaining = samples.size - firstPart
        if (remaining > 0) {
            samples.copyInto(data, 0, firstPart, samples.size)
        }
        writePos = (writePos + samples.size) % capacity
        count = minOf(capacity, count + samples.size)
    }

    fun drainToArray(): FloatArray {
        if (count == 0) return FloatArray(0)
        val out = FloatArray(count)
        val start = (writePos - count + capacity) % capacity
        val firstPart = minOf(count, capacity - start)
        data.copyInto(out, 0, start, start + firstPart)
        val remaining = count - firstPart
        if (remaining > 0) {
            data.copyInto(out, firstPart, 0, remaining)
        }
        clear()
        return out
    }

    fun clear() {
        writePos = 0
        count = 0
    }
}

/**
 * Dynamically growing float buffer capped at [maxCapacity] samples (retaining the latest audio).
 */
internal class BoundedFloatBuffer(private val maxCapacity: Int) {
    private var data = FloatArray(minOf(maxCapacity, 16_000).coerceAtLeast(0))
    var size: Int = 0
        private set

    fun append(samples: FloatArray) {
        if (maxCapacity <= 0 || samples.isEmpty()) return
        if (samples.size >= maxCapacity) {
            ensureCapacity(maxCapacity)
            samples.copyInto(
                destination = data,
                destinationOffset = 0,
                startIndex = samples.size - maxCapacity,
                endIndex = samples.size
            )
            size = maxCapacity
            return
        }

        val newSize = size + samples.size
        if (newSize <= maxCapacity) {
            ensureCapacity(newSize)
            samples.copyInto(data, size)
            size = newSize
        } else {
            val keepOld = maxCapacity - samples.size
            val dropOld = size - keepOld
            ensureCapacity(maxCapacity)
            if (keepOld > 0) {
                data.copyInto(data, destinationOffset = 0, startIndex = dropOld, endIndex = size)
            }
            samples.copyInto(data, destinationOffset = keepOld)
            size = maxCapacity
        }
    }

    fun snapshot(): FloatArray = data.copyOf(size)

    fun clear() {
        size = 0
    }

    private fun ensureCapacity(required: Int) {
        if (data.size >= required) return
        var newCap = data.size.coerceAtLeast(1024)
        while (newCap < required) {
            newCap = minOf(maxCapacity, newCap * 2)
        }
        data = data.copyOf(newCap)
    }
}
