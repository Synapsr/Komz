package com.synapsr.komz.asr

import com.synapsr.komz.audio.AudioResampler

/**
 * Stateful VAD-to-ASR pipeline used identically for live microphone recording and
 * imported audio files.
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
    private val sampleRate: Int = AudioResampler.TARGET_SAMPLE_RATE
) {
    private val pendingBuffer = FloatArray(vad.windowSize)
    private var pendingCount = 0
    private val segmentsText = mutableListOf<String>()

    val currentTranscript: String
        get() = joinSegments(segmentsText)

    fun reset() {
        pendingCount = 0
        segmentsText.clear()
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
            val raw = recognizer.transcribeSegment(segment.samples, sampleRate)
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
