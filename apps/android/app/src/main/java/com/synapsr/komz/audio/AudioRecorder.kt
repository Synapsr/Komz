package com.synapsr.komz.audio

import android.annotation.SuppressLint
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaRecorder
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.isActive
import kotlinx.coroutines.withContext
import java.io.File
import java.io.IOException
import kotlin.coroutines.coroutineContext

/**
 * Captures 16 kHz mono PCM audio from the device microphone using [AudioRecord]
 * with [MediaRecorder.AudioSource.VOICE_RECOGNITION], converts chunks to float32,
 * streams them to a callback for real-time VAD + transcription, and persists the
 * exact 16 kHz mono 16-bit WAV audio to disk for optional consented feedback.
 */
class AudioRecorder {

    data class RecordingSummary(
        val wavFile: File,
        val durationMs: Long
    )

    @SuppressLint("MissingPermission")
    suspend fun recordUntilCancelled(
        outputWavFile: File,
        onChunk: suspend (samples: FloatArray, rmsLevel: Float, elapsedMs: Long) -> Unit
    ): RecordingSummary = withContext(Dispatchers.IO) {
        val sampleRate = AudioResampler.TARGET_SAMPLE_RATE
        val channelConfig = AudioFormat.CHANNEL_IN_MONO
        val audioFormat = AudioFormat.ENCODING_PCM_16BIT

        val minBufferBytes = AudioRecord.getMinBufferSize(sampleRate, channelConfig, audioFormat)
        if (minBufferBytes <= 0) {
            throw IOException("Unsupported AudioRecord configuration (code=$minBufferBytes)")
        }

        // Read in 32 ms chunks (512 samples = 1 exact Silero VAD window = ~31 fps level meter updates)
        val chunkSamples = 512
        val bufferBytes = maxOf(minBufferBytes * 2, 1024 * 2 * 4)

        val audioRecord = AudioRecord(
            MediaRecorder.AudioSource.VOICE_RECOGNITION,
            sampleRate,
            channelConfig,
            audioFormat,
            bufferBytes
        )

        if (audioRecord.state != AudioRecord.STATE_INITIALIZED) {
            audioRecord.release()
            throw IOException("Failed to initialize AudioRecord")
        }

        val readBuffer = ShortArray(chunkSamples)
        val wavWriter = StreamingWavWriter(outputWavFile, sampleRate)
        var totalSamples = 0L

        try {
            audioRecord.startRecording()
            while (coroutineContext.isActive) {
                val read = audioRecord.read(readBuffer, 0, readBuffer.size, AudioRecord.READ_BLOCKING)
                if (read > 0) {
                    wavWriter.writePcm16Shorts(readBuffer, read)
                    val floats = AudioResampler.pcm16ToFloat(readBuffer, read)
                    totalSamples += read
                    val elapsedMs = (totalSamples * 1000L) / sampleRate
                    val rms = AudioResampler.computeRmsLevel(floats)
                    onChunk(floats, rms, elapsedMs)
                } else if (read < 0) {
                    throw IOException("AudioRecord.read failed with error code $read")
                }
            }
        } catch (_: CancellationException) {
            // Normal termination when user taps Stop or lifecycle stops recording.
        } finally {
            runCatching {
                if (audioRecord.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                    audioRecord.stop()
                }
            }
            runCatching { audioRecord.release() }
            runCatching { wavWriter.close() }
        }

        RecordingSummary(
            wavFile = outputWavFile,
            durationMs = (totalSamples * 1000L) / sampleRate
        )
    }

    /**
     * Streams 16 kHz mono float32 microphone audio directly to [onChunk] without writing any
     * audio file to disk. Used by the Komz voice keyboard and system [android.speech.RecognitionService].
     *
     * @return total captured audio duration in milliseconds.
     */
    @SuppressLint("MissingPermission")
    suspend fun recordStreamUntilCancelled(
        onChunk: suspend (samples: FloatArray, rmsLevel: Float, elapsedMs: Long) -> Unit
    ): Long = withContext(Dispatchers.IO) {
        val sampleRate = AudioResampler.TARGET_SAMPLE_RATE
        val channelConfig = AudioFormat.CHANNEL_IN_MONO
        val audioFormat = AudioFormat.ENCODING_PCM_16BIT

        val minBufferBytes = AudioRecord.getMinBufferSize(sampleRate, channelConfig, audioFormat)
        if (minBufferBytes <= 0) {
            throw IOException("Unsupported AudioRecord configuration (code=$minBufferBytes)")
        }

        val chunkSamples = 512
        val bufferBytes = maxOf(minBufferBytes * 2, 1024 * 2 * 4)

        val audioRecord = AudioRecord(
            MediaRecorder.AudioSource.VOICE_RECOGNITION,
            sampleRate,
            channelConfig,
            audioFormat,
            bufferBytes
        )

        if (audioRecord.state != AudioRecord.STATE_INITIALIZED) {
            audioRecord.release()
            throw IOException("Failed to initialize AudioRecord")
        }

        val readBuffer = ShortArray(chunkSamples)
        var totalSamples = 0L

        try {
            audioRecord.startRecording()
            while (coroutineContext.isActive) {
                val read = audioRecord.read(readBuffer, 0, readBuffer.size, AudioRecord.READ_BLOCKING)
                if (read > 0) {
                    val floats = AudioResampler.pcm16ToFloat(readBuffer, read)
                    totalSamples += read
                    val elapsedMs = (totalSamples * 1000L) / sampleRate
                    val rms = AudioResampler.computeRmsLevel(floats)
                    onChunk(floats, rms, elapsedMs)
                } else if (read < 0) {
                    throw IOException("AudioRecord.read failed with error code $read")
                }
            }
        } catch (_: CancellationException) {
            // Normal termination when caller stops or cancels dictation.
        } finally {
            runCatching {
                if (audioRecord.recordingState == AudioRecord.RECORDSTATE_RECORDING) {
                    audioRecord.stop()
                }
            }
            runCatching { audioRecord.release() }
        }

        (totalSamples * 1000L) / sampleRate
    }
}
