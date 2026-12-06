package com.synapsr.komz.keyboard

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.os.RemoteException
import android.speech.RecognitionService
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import androidx.core.content.ContextCompat
import com.synapsr.komz.KomzApplication
import com.synapsr.komz.asr.LiveTranscriptionPipeline
import com.synapsr.komz.asr.VoiceActivityDetector
import com.synapsr.komz.data.telemetry.TelemetryClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.ArrayList
import kotlin.math.log10

/**
 * Android system [RecognitionService] backed by Komz's 100 % offline `sherpa-onnx` engine.
 *
 * Allows open-source keyboards (HeliBoard, FUTO Keyboard, OpenBoard…) and any Android app using
 * [SpeechRecognizer] to invoke Komz Breton speech recognition natively without an Internet connection.
 */
class KomzRecognitionService : RecognitionService() {

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private var activeCallback: Callback? = null
    private var recognitionJob: Job? = null
    private var audioCaptureJob: Job? = null
    private var idleUnloadJob: Job? = null

    @Volatile
    private var stopRequested: Boolean = false

    @Volatile
    private var cancelRequested: Boolean = false

    private val container
        get() = (application as KomzApplication).container

    override fun onStartListening(recognizerIntent: Intent, listener: Callback) {
        if (ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.RECORD_AUDIO
            ) != PackageManager.PERMISSION_GRANTED
        ) {
            safeCallback { listener.error(SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) }
            return
        }

        val activePack = container.resolveActiveModelPack()
        if (activePack == null) {
            val errorCode = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE
            } else {
                SpeechRecognizer.ERROR_CLIENT
            }
            safeCallback { listener.error(errorCode) }
            return
        }

        // Cancel any previous in-flight session cleanly before starting the new one.
        cancelActiveSession()
        cancelIdleUnloadTimer()

        activeCallback = listener
        stopRequested = false
        cancelRequested = false

        val wantPartialResults = recognizerIntent.getBooleanExtra(
            RecognizerIntent.EXTRA_PARTIAL_RESULTS,
            true
        )
        val silenceEndpointMs = recognizerIntent.getLongExtra(
            RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS,
            DEFAULT_SILENCE_ENDPOINT_MS
        ).coerceIn(MIN_SILENCE_ENDPOINT_MS, MAX_SILENCE_ENDPOINT_MS)

        val noSpeechTimeoutMs = recognizerIntent.getLongExtra(
            RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS,
            DEFAULT_NO_SPEECH_TIMEOUT_MS
        ).coerceAtLeast(DEFAULT_NO_SPEECH_TIMEOUT_MS)

        recognitionJob = serviceScope.launch {
            container.beginAsrSession()
            var vad: VoiceActivityDetector? = null
            var livePipeline: LiveTranscriptionPipeline? = null

            try {
                container.recognizerEngine.ensureLoaded(activePack.directory)
                if (cancelRequested) return@launch

                vad = withContext(Dispatchers.Default) { container.createLiveVad() }
                val pipeline = LiveTranscriptionPipeline(
                    vad = vad,
                    recognizer = container.recognizerEngine,
                    sampleRate = activePack.config.sampleRate
                )
                livePipeline = pipeline

                safeCallback { listener.readyForSpeech(Bundle()) }

                var recordedDurationMs = 0L
                var speechEverDetected = false
                var lastSpeechAtMs = 0L

                val finalText = coroutineScope {
                    pipeline.start(this) { snapshot ->
                        if (wantPartialResults && !cancelRequested && !stopRequested) {
                            val partial = snapshot.combinedTranscript
                            if (partial.isNotEmpty()) {
                                val partialBundle = Bundle().apply {
                                    putStringArrayList(
                                        SpeechRecognizer.RESULTS_RECOGNITION,
                                        arrayListOf(partial)
                                    )
                                }
                                serviceScope.launch {
                                    if (!cancelRequested && !stopRequested) {
                                        safeCallback { listener.partialResults(partialBundle) }
                                    }
                                }
                            }
                        }
                    }

                    val audioChannel = Channel<FloatArray>(capacity = Channel.UNLIMITED)

                    val vadConsumer = launch(Dispatchers.Default) {
                        for (chunk in audioChannel) {
                            pipeline.ingestChunk(chunk)
                            val currentlySpeaking = vad.isSpeechDetected()
                            if (currentlySpeaking) {
                                if (!speechEverDetected) {
                                    speechEverDetected = true
                                    serviceScope.launch {
                                        if (!cancelRequested) {
                                            safeCallback { listener.beginningOfSpeech() }
                                        }
                                    }
                                }
                                lastSpeechAtMs = recordedDurationMs
                            } else if (speechEverDetected &&
                                (recordedDurationMs - lastSpeechAtMs) >= silenceEndpointMs
                            ) {
                                stopRequested = true
                                audioCaptureJob?.cancel()
                            } else if (!speechEverDetected && recordedDurationMs >= noSpeechTimeoutMs) {
                                stopRequested = true
                                audioCaptureJob?.cancel()
                            }
                        }
                    }

                    val capture = launch(Dispatchers.IO) {
                        try {
                            if (!stopRequested && !cancelRequested) {
                                recordedDurationMs = container.audioRecorder.recordStreamUntilCancelled { samples, rms, elapsedMs ->
                                    recordedDurationMs = elapsedMs
                                    audioChannel.trySend(samples)
                                    val rmsDb = rmsToAndroidDb(rms)
                                    serviceScope.launch {
                                        if (!cancelRequested && !stopRequested) {
                                            safeCallback { listener.rmsChanged(rmsDb) }
                                        }
                                    }
                                }
                            }
                        } finally {
                            audioChannel.close()
                        }
                    }
                    audioCaptureJob = capture
                    if (stopRequested || cancelRequested) {
                        capture.cancel()
                    }

                    try {
                        capture.join()
                        if (cancelRequested) {
                            pipeline.cancel()
                            vadConsumer.cancel()
                            return@coroutineScope ""
                        }
                        safeCallback { listener.endOfSpeech() }
                        vadConsumer.join()
                        withContext(Dispatchers.Default) {
                            pipeline.finish()
                        }
                    } catch (t: Throwable) {
                        pipeline.cancel()
                        vadConsumer.cancel()
                        runCatching { vadConsumer.join() }
                        throw t
                    }
                }

                if (!cancelRequested) {
                    val trimmed = finalText.trim()
                    if (trimmed.isEmpty()) {
                        safeCallback { listener.error(SpeechRecognizer.ERROR_NO_MATCH) }
                    } else {
                        container.telemetryClient.trackTranscription(
                            modelId = activePack.config.id,
                            modelVersion = activePack.config.version,
                            source = TelemetryClient.SOURCE_MIC,
                            audioDurationMs = recordedDurationMs,
                            inferenceDurationMs = pipeline.totalInferenceDurationMs
                        )
                        val resultBundle = Bundle().apply {
                            putStringArrayList(
                                SpeechRecognizer.RESULTS_RECOGNITION,
                                ArrayList(listOf(trimmed))
                            )
                            putFloatArray(
                                SpeechRecognizer.CONFIDENCE_SCORES,
                                floatArrayOf(1.0f)
                            )
                        }
                        safeCallback { listener.results(resultBundle) }
                    }
                }
            } catch (_: CancellationException) {
                livePipeline?.cancel()
            } catch (_: Exception) {
                livePipeline?.cancel()
                if (!cancelRequested) {
                    safeCallback { listener.error(SpeechRecognizer.ERROR_AUDIO) }
                }
            } finally {
                livePipeline?.cancel()
                audioCaptureJob = null
                recognitionJob = null
                if (activeCallback === listener) {
                    activeCallback = null
                }
                stopRequested = false
                cancelRequested = false
                runCatching { vad?.close() }
                container.endAsrSession()
                scheduleIdleUnloadTimer()
            }
        }
    }

    override fun onStopListening(listener: Callback) {
        if (activeCallback === listener || activeCallback == null) {
            stopRequested = true
            audioCaptureJob?.cancel()
        }
    }

    override fun onCancel(listener: Callback) {
        if (activeCallback === listener || activeCallback == null) {
            cancelActiveSession()
        }
    }

    override fun onDestroy() {
        cancelActiveSession()
        idleUnloadJob?.cancel()
        val appContainer = runCatching { container }.getOrNull()
        serviceScope.cancel()
        if (appContainer != null) {
            CoroutineScope(Dispatchers.Default).launch {
                runCatching { appContainer.unloadRecognizerIfIdle() }
            }
        }
        super.onDestroy()
    }

    private fun cancelActiveSession() {
        cancelRequested = true
        stopRequested = true
        audioCaptureJob?.cancel()
        recognitionJob?.cancel()
        activeCallback = null
    }

    private fun scheduleIdleUnloadTimer() {
        idleUnloadJob?.cancel()
        idleUnloadJob = serviceScope.launch {
            delay(IDLE_UNLOAD_DELAY_MS)
            if (recognitionJob?.isActive != true) {
                withContext(Dispatchers.Default) {
                    runCatching { container.unloadRecognizerIfIdle() }
                }
            }
        }
    }

    private fun cancelIdleUnloadTimer() {
        idleUnloadJob?.cancel()
        idleUnloadJob = null
    }

    private inline fun safeCallback(block: () -> Unit) {
        try {
            block()
        } catch (_: RemoteException) {
            // Client process disconnected; ignore cleanly.
        }
    }

    companion object {
        private const val DEFAULT_SILENCE_ENDPOINT_MS = 1_600L
        private const val MIN_SILENCE_ENDPOINT_MS = 800L
        private const val MAX_SILENCE_ENDPOINT_MS = 6_000L
        private const val DEFAULT_NO_SPEECH_TIMEOUT_MS = 7_000L
        private const val IDLE_UNLOAD_DELAY_MS = 60_000L

        internal fun rmsToAndroidDb(rmsNormalized: Float): Float {
            val clamped = rmsNormalized.coerceIn(0.001f, 1f)
            return (-2f + (log10(clamped.toDouble()).toFloat() + 3f) * 4f).coerceIn(-2f, 10f)
        }
    }
}
