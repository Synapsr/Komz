package com.synapsr.komz.audio

import java.io.Closeable
import java.io.File
import java.io.RandomAccessFile
import kotlin.math.floor
import kotlin.math.min
import kotlin.math.sqrt

/**
 * Pure-Kotlin audio conversion, downmixing, resampling, RMS level metering,
 * and 16 kHz mono 16-bit PCM WAV writing utilities.
 */
object AudioResampler {
    const val TARGET_SAMPLE_RATE = 16_000
    const val WAV_HEADER_SIZE = 44
    const val MAX_FEEDBACK_WAV_BYTES = 25 * 1024 * 1024 // 25 MB (~13 min at 16 kHz mono 16-bit)

    /**
     * Converts 16-bit signed PCM samples into float32 in [-1.0, 1.0].
     */
    fun pcm16ToFloat(pcm: ShortArray, count: Int = pcm.size): FloatArray {
        val len = count.coerceIn(0, pcm.size)
        val out = FloatArray(len)
        for (i in 0 until len) {
            out[i] = (pcm[i] / 32768.0f).coerceIn(-1.0f, 1.0f)
        }
        return out
    }

    /**
     * Converts little-endian 16-bit signed PCM bytes into float32 in [-1.0, 1.0].
     */
    fun pcm16BytesToFloat(bytes: ByteArray, length: Int = bytes.size): FloatArray {
        val sampleCount = (length.coerceIn(0, bytes.size)) / 2
        val out = FloatArray(sampleCount)
        for (i in 0 until sampleCount) {
            val lo = bytes[i * 2].toInt() and 0xFF
            val hi = bytes[i * 2 + 1].toInt()
            val sample = ((hi shl 8) or lo).toShort()
            out[i] = (sample / 32768.0f).coerceIn(-1.0f, 1.0f)
        }
        return out
    }

    /**
     * Converts float32 samples in [-1.0, 1.0] into little-endian 16-bit signed PCM bytes.
     */
    fun floatToPcm16Bytes(samples: FloatArray): ByteArray {
        val out = ByteArray(samples.size * 2)
        for (i in samples.indices) {
            val clamped = samples[i].coerceIn(-1.0f, 1.0f)
            val scaled = (clamped * 32767.0f).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
            out[i * 2] = (scaled and 0xFF).toByte()
            out[i * 2 + 1] = ((scaled shr 8) and 0xFF).toByte()
        }
        return out
    }

    /**
     * Downmixes interleaved multi-channel float samples to mono by averaging channels.
     */
    fun downmixToMono(interleaved: FloatArray, channelCount: Int): FloatArray {
        require(channelCount >= 1) { "channelCount must be >= 1, was $channelCount" }
        if (channelCount == 1) return interleaved
        val frameCount = interleaved.size / channelCount
        val mono = FloatArray(frameCount)
        val invChannels = 1.0f / channelCount
        for (frame in 0 until frameCount) {
            var sum = 0.0f
            val base = frame * channelCount
            for (ch in 0 until channelCount) {
                sum += interleaved[base + ch]
            }
            mono[frame] = (sum * invChannels).coerceIn(-1.0f, 1.0f)
        }
        return mono
    }

    /**
     * Resamples mono float32 audio from [inputSampleRate] to [targetSampleRate] using
     * linear interpolation with anti-aliasing box averaging when downsampling.
     */
    fun resample(
        samples: FloatArray,
        inputSampleRate: Int,
        targetSampleRate: Int = TARGET_SAMPLE_RATE
    ): FloatArray {
        require(inputSampleRate > 0) { "inputSampleRate must be > 0, was $inputSampleRate" }
        require(targetSampleRate > 0) { "targetSampleRate must be > 0, was $targetSampleRate" }
        if (samples.isEmpty() || inputSampleRate == targetSampleRate) {
            return samples.copyOf()
        }

        val ratio = inputSampleRate.toDouble() / targetSampleRate.toDouble()
        val outLength = ((samples.size.toDouble()) / ratio).toInt().coerceAtLeast(1)
        val out = FloatArray(outLength)

        if (ratio > 1.0) {
            // Downsampling: average over the source window centered on srcPos to reduce aliasing.
            val halfWindow = ratio * 0.5
            for (i in 0 until outLength) {
                val center = i * ratio
                val start = floor(center - halfWindow).toInt().coerceIn(0, samples.lastIndex)
                val end = min(samples.lastIndex, floor(center + halfWindow).toInt())
                if (start == end) {
                    out[i] = samples[start]
                } else {
                    var acc = 0.0
                    var count = 0
                    for (j in start..end) {
                        acc += samples[j]
                        count++
                    }
                    out[i] = (acc / count).toFloat().coerceIn(-1.0f, 1.0f)
                }
            }
        } else {
            // Upsampling: linear interpolation.
            for (i in 0 until outLength) {
                val srcPos = i * ratio
                val idx0 = floor(srcPos).toInt().coerceIn(0, samples.lastIndex)
                val idx1 = (idx0 + 1).coerceAtMost(samples.lastIndex)
                val frac = (srcPos - idx0).toFloat()
                out[i] = (samples[idx0] * (1.0f - frac) + samples[idx1] * frac).coerceIn(-1.0f, 1.0f)
            }
        }
        return out
    }

    /**
     * Computes a smooth normalized RMS audio level in [0.0, 1.0] suitable for a live level meter.
     */
    fun computeRmsLevel(samples: FloatArray): Float {
        if (samples.isEmpty()) return 0f
        var sumSq = 0.0
        for (sample in samples) {
            sumSq += sample * sample
        }
        val rms = sqrt(sumSq / samples.size).toFloat()
        // Speech typically peaks around 0.1-0.3 RMS; scale gently for readability.
        return (rms * 3.5f).coerceIn(0f, 1f)
    }

    /**
     * Writes float32 samples directly as a 16 kHz mono 16-bit PCM WAV file.
     */
    fun writeWav16kMono(samples: FloatArray, outputFile: File) {
        StreamingWavWriter(outputFile, TARGET_SAMPLE_RATE).use { writer ->
            writer.writeFloatSamples(samples)
        }
    }

    fun buildWavHeader(dataSizeBytes: Int, sampleRate: Int = TARGET_SAMPLE_RATE): ByteArray {
        val channels = 1
        val bitsPerSample = 16
        val byteRate = sampleRate * channels * bitsPerSample / 8
        val blockAlign = channels * bitsPerSample / 8
        val chunkSize = 36 + dataSizeBytes

        val header = ByteArray(WAV_HEADER_SIZE)
        // "RIFF"
        header[0] = 'R'.code.toByte()
        header[1] = 'I'.code.toByte()
        header[2] = 'F'.code.toByte()
        header[3] = 'F'.code.toByte()
        writeIntLE(header, 4, chunkSize)
        // "WAVE"
        header[8] = 'W'.code.toByte()
        header[9] = 'A'.code.toByte()
        header[10] = 'V'.code.toByte()
        header[11] = 'E'.code.toByte()
        // "fmt "
        header[12] = 'f'.code.toByte()
        header[13] = 'm'.code.toByte()
        header[14] = 't'.code.toByte()
        header[15] = ' '.code.toByte()
        writeIntLE(header, 16, 16) // PCM subchunk size
        writeShortLE(header, 20, 1) // AudioFormat = PCM
        writeShortLE(header, 22, channels)
        writeIntLE(header, 24, sampleRate)
        writeIntLE(header, 28, byteRate)
        writeShortLE(header, 32, blockAlign)
        writeShortLE(header, 34, bitsPerSample)
        // "data"
        header[36] = 'd'.code.toByte()
        header[37] = 'a'.code.toByte()
        header[38] = 't'.code.toByte()
        header[39] = 'a'.code.toByte()
        writeIntLE(header, 40, dataSizeBytes)
        return header
    }

    private fun writeIntLE(buf: ByteArray, offset: Int, value: Int) {
        buf[offset] = (value and 0xFF).toByte()
        buf[offset + 1] = ((value shr 8) and 0xFF).toByte()
        buf[offset + 2] = ((value shr 16) and 0xFF).toByte()
        buf[offset + 3] = ((value shr 24) and 0xFF).toByte()
    }

    private fun writeShortLE(buf: ByteArray, offset: Int, value: Int) {
        buf[offset] = (value and 0xFF).toByte()
        buf[offset + 1] = ((value shr 8) and 0xFF).toByte()
    }
}

/**
 * Streams 16 kHz mono 16-bit PCM samples directly to a WAV file on disk,
 * updating the RIFF/data sizes cleanly on [close].
 */
class StreamingWavWriter(
    private val file: File,
    private val sampleRate: Int = AudioResampler.TARGET_SAMPLE_RATE
) : Closeable {
    private val raf: RandomAccessFile
    private var totalDataBytes: Int = 0
    private var closed = false

    init {
        file.parentFile?.mkdirs()
        raf = RandomAccessFile(file, "rw")
        raf.setLength(0)
        raf.write(AudioResampler.buildWavHeader(0, sampleRate))
    }

    fun writePcm16Shorts(samples: ShortArray, count: Int = samples.size) {
        if (closed || count <= 0) return
        val len = count.coerceAtMost(samples.size)
        val bytes = ByteArray(len * 2)
        for (i in 0 until len) {
            val s = samples[i].toInt()
            bytes[i * 2] = (s and 0xFF).toByte()
            bytes[i * 2 + 1] = ((s shr 8) and 0xFF).toByte()
        }
        raf.write(bytes)
        totalDataBytes += bytes.size
    }

    fun writeFloatSamples(samples: FloatArray) {
        if (closed || samples.isEmpty()) return
        val bytes = AudioResampler.floatToPcm16Bytes(samples)
        raf.write(bytes)
        totalDataBytes += bytes.size
    }

    val durationMs: Long
        get() {
            val sampleCount = totalDataBytes / 2L
            return (sampleCount * 1000L) / sampleRate
        }

    val totalBytes: Long
        get() = AudioResampler.WAV_HEADER_SIZE.toLong() + totalDataBytes.toLong()

    override fun close() {
        if (closed) return
        closed = true
        raf.seek(0)
        raf.write(AudioResampler.buildWavHeader(totalDataBytes, sampleRate))
        raf.close()
    }
}
