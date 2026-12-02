package com.synapsr.komz

import com.synapsr.komz.audio.AudioResampler
import com.synapsr.komz.audio.StreamingWavWriter
import com.synapsr.komz.audio.WavReader
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.sin

class AudioResamplerAndWavTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun pcm16ToFloatScalesAndClampsProperly() {
        val pcm = shortArrayOf(0, 16384, -16384, Short.MAX_VALUE, Short.MIN_VALUE)
        val floats = AudioResampler.pcm16ToFloat(pcm)
        assertEquals(0f, floats[0], 1e-5f)
        assertEquals(0.5f, floats[1], 1e-4f)
        assertEquals(-0.5f, floats[2], 1e-4f)
        assertTrue(floats[3] in 0.99f..1.0f)
        assertEquals(-1.0f, floats[4], 1e-5f)
    }

    @Test
    fun downmixToMonoAveragesStereoChannels() {
        val stereo = floatArrayOf(1.0f, -1.0f, 0.5f, 0.5f, 0.8f, 0.2f)
        val mono = AudioResampler.downmixToMono(stereo, channelCount = 2)
        assertEquals(3, mono.size)
        assertEquals(0.0f, mono[0], 1e-5f)
        assertEquals(0.5f, mono[1], 1e-5f)
        assertEquals(0.5f, mono[2], 1e-5f)
    }

    @Test
    fun resample48kAnd8kTo16kProducesExpectedLengthAndPreservesWave() {
        // 1 second of 440 Hz sine at 48 kHz -> should resample to 16,000 samples
        val input48k = FloatArray(48_000) { i ->
            sin(2.0 * PI * 440.0 * i / 48_000.0).toFloat() * 0.5f
        }
        val down = AudioResampler.resample(input48k, inputSampleRate = 48_000, targetSampleRate = 16_000)
        assertEquals(16_000, down.size)
        assertTrue(down.all { it in -1.0f..1.0f })
        // Check sine wave amplitude wasn't crushed
        assertTrue(down.maxOf { abs(it) } > 0.4f)

        // 0.5 second at 8 kHz -> should upsample to 8,000 samples
        val input8k = FloatArray(4_000) { i ->
            sin(2.0 * PI * 300.0 * i / 8_000.0).toFloat() * 0.5f
        }
        val up = AudioResampler.resample(input8k, inputSampleRate = 8_000, targetSampleRate = 16_000)
        assertEquals(8_000, up.size)
        assertTrue(up.maxOf { abs(it) } > 0.4f)

        // Identity 16 kHz -> 16 kHz preserves exact values
        val same = AudioResampler.resample(down, inputSampleRate = 16_000, targetSampleRate = 16_000)
        assertEquals(down.size, same.size)
        assertEquals(down[123], same[123], 0f)
    }

    @Test
    fun streamingWavWriterAndWavReaderRoundTrip() {
        val wavFile = File(tempFolder.root, "roundtrip.wav")
        val input = FloatArray(16_000) { i ->
            sin(2.0 * PI * 500.0 * i / 16_000.0).toFloat() * 0.6f
        }

        StreamingWavWriter(wavFile, AudioResampler.TARGET_SAMPLE_RATE).use { writer ->
            writer.writeFloatSamples(input.copyOfRange(0, 8_000))
            writer.writeFloatSamples(input.copyOfRange(8_000, 16_000))
            assertEquals(1000L, writer.durationMs)
        }

        assertEquals(44L + 16_000L * 2L, wavFile.length())

        val decoded = WavReader.readFile(wavFile)
        assertEquals(16_000, decoded.originalSampleRate)
        assertEquals(1, decoded.originalChannels)
        assertEquals(1000L, decoded.durationMs)
        assertEquals(16_000, decoded.samples16kMono.size)
        // Quantization error from float32 <-> int16 is < 1e-3
        for (idx in listOf(0, 100, 4000, 15999)) {
            assertEquals(input[idx], decoded.samples16kMono[idx], 1e-3f)
        }
    }

    @Test
    fun wavReaderStreamsIncrementallyInMultipleChunks() = runTest {
        val wavFile = File(tempFolder.root, "streamed.wav")
        val totalSamples = 32_000 // 2 seconds at 16 kHz
        val input = FloatArray(totalSamples) { i ->
            sin(2.0 * PI * 440.0 * i / 16_000.0).toFloat() * 0.5f
        }
        AudioResampler.writeWav16kMono(input, wavFile)

        var chunkCount = 0
        var receivedSamples = 0
        var lastProgress = 0f
        wavFile.inputStream().buffered().use { stream ->
            WavReader.streamTo16kMono(stream, framesPerChunk = 4_000) { chunk, progress ->
                chunkCount++
                receivedSamples += chunk.size
                assertTrue(progress >= lastProgress)
                lastProgress = progress
            }
        }

        assertEquals(8, chunkCount)
        assertEquals(totalSamples, receivedSamples)
        assertEquals(1.0f, lastProgress, 1e-4f)
    }

    @Test
    fun rmsLevelIsZeroForSilenceAndPositiveForSpeech() {
        assertEquals(0f, AudioResampler.computeRmsLevel(FloatArray(512)), 1e-6f)
        val loud = FloatArray(512) { 0.25f }
        val level = AudioResampler.computeRmsLevel(loud)
        assertTrue(level in 0.5f..1.0f)
    }
}
