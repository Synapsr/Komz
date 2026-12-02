package com.synapsr.komz.audio

import java.io.EOFException
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder

/**
 * Pure-Kotlin RIFF/WAVE reader supporting PCM (8/16/24/32-bit) and IEEE float (32-bit),
 * any channel count and sample rate, returning 16 kHz mono float32 samples in [-1.0, 1.0].
 */
object WavReader {
    data class DecodedWav(
        val samples16kMono: FloatArray,
        val originalSampleRate: Int,
        val originalChannels: Int,
        val durationMs: Long
    )

    fun readFile(file: File): DecodedWav = file.inputStream().buffered().use { read(it) }

    fun read(input: InputStream): DecodedWav {
        val bytes = input.readBytes()
        if (bytes.size < 44) throw IOException("File too small to be a valid WAV")

        val buf = ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN)
        val riff = readAscii(bytes, 0, 4)
        val wave = readAscii(bytes, 8, 4)
        if (riff != "RIFF" || wave != "WAVE") {
            throw IOException("Not a RIFF/WAVE file (header: $riff/$wave)")
        }

        var audioFormat = -1
        var channels = -1
        var sampleRate = -1
        var bitsPerSample = -1
        var dataOffset = -1
        var dataSize = -1

        var pos = 12
        while (pos + 8 <= bytes.size) {
            val chunkId = readAscii(bytes, pos, 4)
            val chunkSize = buf.getInt(pos + 4)
            val chunkDataStart = pos + 8
            if (chunkSize < 0) throw IOException("Invalid WAV chunk size: $chunkSize")

            when (chunkId) {
                "fmt " -> {
                    if (chunkDataStart + 16 > bytes.size) throw EOFException("Truncated fmt chunk")
                    audioFormat = buf.getShort(chunkDataStart).toInt() and 0xFFFF
                    channels = buf.getShort(chunkDataStart + 2).toInt() and 0xFFFF
                    sampleRate = buf.getInt(chunkDataStart + 4)
                    bitsPerSample = buf.getShort(chunkDataStart + 14).toInt() and 0xFFFF
                }
                "data" -> {
                    dataOffset = chunkDataStart
                    dataSize = minOf(chunkSize, bytes.size - chunkDataStart)
                    break
                }
            }
            // Chunks are word-aligned (padded to even byte boundary)
            pos = chunkDataStart + chunkSize + (chunkSize and 1)
        }

        if (channels <= 0 || sampleRate <= 0 || bitsPerSample <= 0 || dataOffset < 0) {
            throw IOException("Incomplete WAV headers (fmt/data chunk missing)")
        }

        val interleavedFloat = decodeSamplesToFloat(
            bytes = bytes,
            offset = dataOffset,
            size = dataSize,
            audioFormat = audioFormat,
            bitsPerSample = bitsPerSample
        )

        val mono = AudioResampler.downmixToMono(interleavedFloat, channels)
        val resampled = AudioResampler.resample(mono, sampleRate, AudioResampler.TARGET_SAMPLE_RATE)
        val durationMs = (resampled.size * 1000L) / AudioResampler.TARGET_SAMPLE_RATE

        return DecodedWav(
            samples16kMono = resampled,
            originalSampleRate = sampleRate,
            originalChannels = channels,
            durationMs = durationMs
        )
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

    private fun readAscii(bytes: ByteArray, offset: Int, length: Int): String =
        String(bytes, offset, length, Charsets.US_ASCII)
}
