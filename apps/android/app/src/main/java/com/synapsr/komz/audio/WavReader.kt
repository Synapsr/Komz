package com.synapsr.komz.audio

import kotlinx.coroutines.ensureActive
import java.io.EOFException
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.coroutines.coroutineContext

/**
 * Pure-Kotlin RIFF/WAVE reader supporting PCM (8/16/24/32-bit) and IEEE float (32-bit),
 * any channel count and sample rate, returning or streaming 16 kHz mono float32 samples in [-1.0, 1.0].
 */
object WavReader {
    data class WavHeader(
        val audioFormat: Int,
        val channels: Int,
        val sampleRate: Int,
        val bitsPerSample: Int,
        val dataSizeBytes: Long
    ) {
        val bytesPerFrame: Int
            get() = channels * (bitsPerSample / 8)
    }

    data class DecodedWav(
        val samples16kMono: FloatArray,
        val originalSampleRate: Int,
        val originalChannels: Int,
        val durationMs: Long
    )

    fun readFile(file: File): DecodedWav = file.inputStream().buffered().use { read(it) }

    /**
     * Reads a small WAV stream in full (primarily for test fixtures).
     * For user-imported files of arbitrary length, use [streamTo16kMono].
     */
    fun read(input: InputStream): DecodedWav {
        val header = parseHeaderUntilData(input)
        val dataBytes = readUpTo(input, header.dataSizeBytes.coerceAtMost(Int.MAX_VALUE.toLong()).toInt())
        val interleavedFloat = decodeSamplesToFloat(
            bytes = dataBytes,
            offset = 0,
            size = dataBytes.size,
            audioFormat = header.audioFormat,
            bitsPerSample = header.bitsPerSample
        )
        val mono = AudioResampler.downmixToMono(interleavedFloat, header.channels)
        val resampled = AudioResampler.resample(mono, header.sampleRate, AudioResampler.TARGET_SAMPLE_RATE)
        val durationMs = (resampled.size * 1000L) / AudioResampler.TARGET_SAMPLE_RATE

        return DecodedWav(
            samples16kMono = resampled,
            originalSampleRate = header.sampleRate,
            originalChannels = header.channels,
            durationMs = durationMs
        )
    }

    /**
     * Incrementally streams a RIFF/WAVE [input] in constant memory without materializing the full
     * recording on the heap. Parses headers sequentially, then reads PCM frames in fixed chunks,
     * downmixes to mono, resamples to 16 kHz, and emits each chunk with progress in [0f, 1f].
     */
    suspend fun streamTo16kMono(
        input: InputStream,
        framesPerChunk: Int = 8_192,
        onChunk: suspend (samples16kMono: FloatArray, progress: Float) -> Unit
    ): WavHeader {
        val header = parseHeaderUntilData(input)
        val bytesPerFrame = header.bytesPerFrame
        if (bytesPerFrame <= 0) {
            throw IOException("Invalid WAV frame size: $bytesPerFrame")
        }

        val chunkBytes = framesPerChunk * bytesPerFrame
        val buffer = ByteArray(chunkBytes)
        var bytesRemaining = header.dataSizeBytes
        var bytesProcessed = 0L

        while (bytesRemaining > 0L) {
            coroutineContext.ensureActive()
            val toRead = minOf(chunkBytes.toLong(), bytesRemaining).toInt()
            // Align read size to whole audio frames
            val alignedToRead = (toRead / bytesPerFrame) * bytesPerFrame
            if (alignedToRead <= 0) break

            val actuallyRead = readFullyUpTo(input, buffer, alignedToRead)
            if (actuallyRead <= 0) break

            val usableBytes = (actuallyRead / bytesPerFrame) * bytesPerFrame
            if (usableBytes > 0) {
                val interleavedFloat = decodeSamplesToFloat(
                    bytes = buffer,
                    offset = 0,
                    size = usableBytes,
                    audioFormat = header.audioFormat,
                    bitsPerSample = header.bitsPerSample
                )
                val mono = AudioResampler.downmixToMono(interleavedFloat, header.channels)
                val resampled = AudioResampler.resample(
                    samples = mono,
                    inputSampleRate = header.sampleRate,
                    targetSampleRate = AudioResampler.TARGET_SAMPLE_RATE
                )
                bytesProcessed += usableBytes
                val progress = if (header.dataSizeBytes > 0L) {
                    (bytesProcessed.toFloat() / header.dataSizeBytes.toFloat()).coerceIn(0f, 1f)
                } else {
                    0f
                }
                if (resampled.isNotEmpty()) {
                    onChunk(resampled, progress)
                }
            }
            bytesRemaining -= actuallyRead
            if (actuallyRead < alignedToRead) break
        }
        return header
    }

    private fun parseHeaderUntilData(input: InputStream): WavHeader {
        val riffHeader = readExact(input, 12)
        val riff = String(riffHeader, 0, 4, Charsets.US_ASCII)
        val wave = String(riffHeader, 8, 4, Charsets.US_ASCII)
        if (riff != "RIFF" || wave != "WAVE") {
            throw IOException("Not a RIFF/WAVE file (header: $riff/$wave)")
        }

        var audioFormat = -1
        var channels = -1
        var sampleRate = -1
        var bitsPerSample = -1
        var dataSize = -1L

        val chunkHeader = ByteArray(8)
        while (true) {
            val read = readFullyUpTo(input, chunkHeader, 8)
            if (read < 8) break
            val chunkId = String(chunkHeader, 0, 4, Charsets.US_ASCII)
            val chunkSize = ByteBuffer.wrap(chunkHeader, 4, 4)
                .order(ByteOrder.LITTLE_ENDIAN)
                .int
                .toLong() and 0xFFFFFFFFL

            when (chunkId) {
                "fmt " -> {
                    if (chunkSize < 16L) throw IOException("Truncated fmt chunk ($chunkSize bytes)")
                    val fmtBytes = readExact(input, 16)
                    val bb = ByteBuffer.wrap(fmtBytes).order(ByteOrder.LITTLE_ENDIAN)
                    audioFormat = bb.getShort(0).toInt() and 0xFFFF
                    channels = bb.getShort(2).toInt() and 0xFFFF
                    sampleRate = bb.getInt(4)
                    bitsPerSample = bb.getShort(14).toInt() and 0xFFFF
                    val extra = (chunkSize - 16L) + (chunkSize and 1L)
                    skipExact(input, extra)
                }
                "data" -> {
                    dataSize = chunkSize
                    break
                }
                else -> {
                    skipExact(input, chunkSize + (chunkSize and 1L))
                }
            }
        }

        if (channels <= 0 || sampleRate <= 0 || bitsPerSample <= 0 || dataSize < 0L) {
            throw IOException("Incomplete WAV headers (fmt/data chunk missing)")
        }
        validateFormatSupported(audioFormat, bitsPerSample)

        return WavHeader(
            audioFormat = audioFormat,
            channels = channels,
            sampleRate = sampleRate,
            bitsPerSample = bitsPerSample,
            dataSizeBytes = dataSize
        )
    }

    private fun validateFormatSupported(audioFormat: Int, bitsPerSample: Int) {
        val supported = (audioFormat == 1 && bitsPerSample in setOf(8, 16, 24, 32)) ||
            (audioFormat == 3 && bitsPerSample == 32)
        if (!supported) {
            throw IOException(
                "Unsupported WAV format: audioFormat=$audioFormat, bitsPerSample=$bitsPerSample"
            )
        }
    }

    private fun decodeSamplesToFloat(
        bytes: ByteArray,
        offset: Int,
        size: Int,
        audioFormat: Int,
        bitsPerSample: Int
    ): FloatArray {
        val bb = ByteBuffer.wrap(bytes, offset, size).order(ByteOrder.LITTLE_ENDIAN)
        return when {
            audioFormat == 1 && bitsPerSample == 16 -> {
                val count = size / 2
                FloatArray(count) { (bb.short / 32768.0f).coerceIn(-1.0f, 1.0f) }
            }
            audioFormat == 1 && bitsPerSample == 8 -> {
                FloatArray(size) { i ->
                    val unsigned = bytes[offset + i].toInt() and 0xFF
                    ((unsigned - 128) / 128.0f).coerceIn(-1.0f, 1.0f)
                }
            }
            audioFormat == 1 && bitsPerSample == 24 -> {
                val count = size / 3
                FloatArray(count) { i ->
                    val base = offset + i * 3
                    val b0 = bytes[base].toInt() and 0xFF
                    val b1 = bytes[base + 1].toInt() and 0xFF
                    val b2 = bytes[base + 2].toInt()
                    val value = (b2 shl 16) or (b1 shl 8) or b0
                    (value / 8388608.0f).coerceIn(-1.0f, 1.0f)
                }
            }
            audioFormat == 1 && bitsPerSample == 32 -> {
                val count = size / 4
                FloatArray(count) { (bb.int / 2147483648.0f).coerceIn(-1.0f, 1.0f) }
            }
            audioFormat == 3 && bitsPerSample == 32 -> {
                val count = size / 4
                FloatArray(count) { bb.float.coerceIn(-1.0f, 1.0f) }
            }
            else -> throw IOException(
                "Unsupported WAV format: audioFormat=$audioFormat, bitsPerSample=$bitsPerSample"
            )
        }
    }

    private fun readExact(input: InputStream, count: Int): ByteArray {
        val buf = ByteArray(count)
        val read = readFullyUpTo(input, buf, count)
        if (read < count) throw EOFException("Unexpected end of WAV stream")
        return buf
    }

    private fun readUpTo(input: InputStream, maxBytes: Int): ByteArray {
        val buf = ByteArray(maxBytes)
        val read = readFullyUpTo(input, buf, maxBytes)
        return if (read == maxBytes) buf else buf.copyOf(read)
    }

    private fun readFullyUpTo(input: InputStream, buffer: ByteArray, length: Int): Int {
        var total = 0
        while (total < length) {
            val n = input.read(buffer, total, length - total)
            if (n < 0) break
            total += n
        }
        return total
    }

    private fun skipExact(input: InputStream, bytesToSkip: Long) {
        var remaining = bytesToSkip
        val discard = ByteArray(4096)
        while (remaining > 0L) {
            val skipped = input.skip(remaining)
            if (skipped > 0L) {
                remaining -= skipped
            } else {
                val n = input.read(discard, 0, minOf(discard.size.toLong(), remaining).toInt())
                if (n < 0) throw EOFException("Unexpected end of WAV stream while skipping chunk")
                remaining -= n
            }
        }
    }
}
