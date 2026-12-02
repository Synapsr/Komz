package com.synapsr.komz

import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.asr.SpeechRecognizerEngine
import com.synapsr.komz.asr.TranscriptionPipeline
import com.synapsr.komz.asr.VadSpeechSegment
import com.synapsr.komz.asr.VoiceActivityDetector
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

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
}
