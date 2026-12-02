package com.synapsr.komz.audio

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.os.Build
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import java.nio.ByteOrder
import kotlin.coroutines.coroutineContext

/**
 * Decodes audio files selected via Storage Access Framework (audio MIME types) using
 * Android's [MediaExtractor] + [MediaCodec], downmixing and resampling to 16 kHz mono float32.
 * Falls back to [WavReader] for uncompressed WAV streams when MediaExtractor doesn't handle them.
 */
class AudioFileDecoder(private val context: Context) {

    data class DecodedAudioResult(
        val durationMs: Long,
        val outputWavFile: File
    )

    /**
     * Decodes [uri] to 16 kHz mono float32 chunks, invoking [onChunk] with each resampled chunk
     * and an estimated decode progress in [0f, 1f], while simultaneously writing the exact
     * 16 kHz mono 16-bit PCM WAV to [outputWavFile].
     */
    suspend fun decodeTo16kMono(
        uri: Uri,
        outputWavFile: File,
        onChunk: suspend (samples: FloatArray, progress: Float) -> Unit
    ): DecodedAudioResult = withContext(Dispatchers.IO) {
        // Fast path: check if it's a standard RIFF/WAVE file that WavReader can decode cleanly.
        val isRiffWave = runCatching {
            context.contentResolver.openInputStream(uri)?.use { stream ->
                val header = ByteArray(12)
                val read = stream.read(header)
                read == 12 &&
                    String(header, 0, 4, Charsets.US_ASCII) == "RIFF" &&
                    String(header, 8, 4, Charsets.US_ASCII) == "WAVE"
            } ?: false
        }.getOrDefault(false)

        if (isRiffWave) {
            val wavResult = runCatching {
                context.contentResolver.openInputStream(uri)?.use { stream ->
                    WavReader.read(stream)
                }
            }.getOrNull()

            if (wavResult != null) {
                StreamingWavWriter(outputWavFile, AudioResampler.TARGET_SAMPLE_RATE).use { writer ->
                    val chunkSize = 16_000 // 1 second per chunk for smooth progressive updates
                    val total = wavResult.samples16kMono.size
                    var offset = 0
                    while (offset < total) {
                        coroutineContext.ensureActive()
                        val end = minOf(offset + chunkSize, total)
                        val chunk = wavResult.samples16kMono.copyOfRange(offset, end)
                        writer.writeFloatSamples(chunk)
                        onChunk(chunk, end.toFloat() / total.coerceAtLeast(1))
                        offset = end
                    }
                    return@withContext DecodedAudioResult(
                        durationMs = writer.durationMs,
                        outputWavFile = outputWavFile
                    )
                }
            }
        }

        decodeWithMediaCodec(uri, outputWavFile, onChunk)
    }

    private suspend fun decodeWithMediaCodec(
        uri: Uri,
        outputWavFile: File,
        onChunk: suspend (samples: FloatArray, progress: Float) -> Unit
    ): DecodedAudioResult {
        val extractor = MediaExtractor()
        var codec: MediaCodec? = null
        try {
            extractor.setDataSource(context, uri, null)

            var audioTrackIndex = -1
            var inputFormat: MediaFormat? = null
            for (i in 0 until extractor.trackCount) {
                val format = extractor.getTrackFormat(i)
                val mime = format.getString(MediaFormat.KEY_MIME) ?: continue
                if (mime.startsWith("audio/")) {
                    audioTrackIndex = i
                    inputFormat = format
                    break
                }
            }

            if (audioTrackIndex < 0 || inputFormat == null) {
                throw IOException("No audio track found in selected file")
            }

            extractor.selectTrack(audioTrackIndex)
            val mime = inputFormat.getString(MediaFormat.KEY_MIME)
                ?: throw IOException("Audio track missing MIME type")
            val durationUs = if (inputFormat.containsKey(MediaFormat.KEY_DURATION)) {
                inputFormat.getLong(MediaFormat.KEY_DURATION)
            } else {
                0L
            }

            var currentSampleRate = inputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            var currentChannels = inputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            var currentPcmEncoding = if (
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.N &&
                inputFormat.containsKey(MediaFormat.KEY_PCM_ENCODING)
            ) {
                inputFormat.getInteger(MediaFormat.KEY_PCM_ENCODING)
            } else {
                AudioFormat.ENCODING_PCM_16BIT
            }

            codec = MediaCodec.createDecoderByType(mime)
            codec.configure(inputFormat, null, null, 0)
            codec.start()

            val bufferInfo = MediaCodec.BufferInfo()
            var inputDone = false
            var outputDone = false

            StreamingWavWriter(outputWavFile, AudioResampler.TARGET_SAMPLE_RATE).use { writer ->
                while (!outputDone) {
                    coroutineContext.ensureActive()

                    if (!inputDone) {
                        val inIndex = codec.dequeueInputBuffer(10_000)
                        if (inIndex >= 0) {
                            val inputBuffer = codec.getInputBuffer(inIndex)
                            if (inputBuffer != null) {
                                val sampleSize = extractor.readSampleData(inputBuffer, 0)
                                if (sampleSize < 0) {
                                    codec.queueInputBuffer(
                                        inIndex,
                                        0,
                                        0,
                                        0L,
                                        MediaCodec.BUFFER_FLAG_END_OF_STREAM
                                    )
                                    inputDone = true
                                } else {
                                    val presentationTimeUs = extractor.sampleTime
                                    codec.queueInputBuffer(
                                        inIndex,
                                        0,
                                        sampleSize,
                                        presentationTimeUs,
                                        0
                                    )
                                    extractor.advance()
                                }
                            }
                        }
                    }

                    val outIndex = codec.dequeueOutputBuffer(bufferInfo, 10_000)
                    when {
                        outIndex >= 0 -> {
                            val outputBuffer = codec.getOutputBuffer(outIndex)
                            if (outputBuffer != null && bufferInfo.size > 0) {
                                outputBuffer.position(bufferInfo.offset)
                                outputBuffer.limit(bufferInfo.offset + bufferInfo.size)
                                val rawBytes = ByteArray(bufferInfo.size)
                                outputBuffer.get(rawBytes)

                                val floatInterleaved = decodeCodecOutputToFloat(
                                    rawBytes = rawBytes,
                                    pcmEncoding = currentPcmEncoding
                                )
                                val mono = AudioResampler.downmixToMono(floatInterleaved, currentChannels)
                                val resampled = AudioResampler.resample(
                                    samples = mono,
                                    inputSampleRate = currentSampleRate,
                                    targetSampleRate = AudioResampler.TARGET_SAMPLE_RATE
                                )

                                if (resampled.isNotEmpty()) {
                                    writer.writeFloatSamples(resampled)
                                    val progress = if (durationUs > 0L && bufferInfo.presentationTimeUs >= 0L) {
                                        (bufferInfo.presentationTimeUs.toFloat() / durationUs.toFloat())
                                            .coerceIn(0f, 0.99f)
                                    } else {
                                        0f
                                    }
                                    onChunk(resampled, progress)
                                }
                            }
                            codec.releaseOutputBuffer(outIndex, false)
                            if ((bufferInfo.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) {
                                outputDone = true
                            }
                        }
                        outIndex == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                            val newFormat = codec.outputFormat
                            if (newFormat.containsKey(MediaFormat.KEY_SAMPLE_RATE)) {
                                currentSampleRate = newFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                            }
                            if (newFormat.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) {
                                currentChannels = newFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                            }
                            if (
                                Build.VERSION.SDK_INT >= Build.VERSION_CODES.N &&
                                newFormat.containsKey(MediaFormat.KEY_PCM_ENCODING)
                            ) {
                                currentPcmEncoding = newFormat.getInteger(MediaFormat.KEY_PCM_ENCODING)
                            }
                        }
                    }
                }

                return DecodedAudioResult(
                    durationMs = writer.durationMs,
                    outputWavFile = outputWavFile
                )
            }
        } catch (ce: CancellationException) {
            outputWavFile.delete()
            throw ce
        } finally {
            runCatching { codec?.stop() }
            runCatching { codec?.release() }
            runCatching { extractor.release() }
        }
    }

    private fun decodeCodecOutputToFloat(rawBytes: ByteArray, pcmEncoding: Int): FloatArray {
        return when (pcmEncoding) {
            AudioFormat.ENCODING_PCM_FLOAT -> {
                val bb = java.nio.ByteBuffer.wrap(rawBytes).order(ByteOrder.nativeOrder())
                val count = rawBytes.size / 4
                FloatArray(count) { bb.float.coerceIn(-1.0f, 1.0f) }
            }
            AudioFormat.ENCODING_PCM_8BIT -> {
                FloatArray(rawBytes.size) { i ->
                    val unsigned = rawBytes[i].toInt() and 0xFF
                    ((unsigned - 128) / 128.0f).coerceIn(-1.0f, 1.0f)
                }
            }
            else -> AudioResampler.pcm16BytesToFloat(rawBytes)
        }
    }
}
