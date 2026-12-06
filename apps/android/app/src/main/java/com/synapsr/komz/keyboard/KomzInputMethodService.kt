package com.synapsr.komz.keyboard

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.inputmethodservice.InputMethodService
import android.os.Build
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import androidx.core.content.ContextCompat
import com.synapsr.komz.KomzApplication
import com.synapsr.komz.MainActivity
import com.synapsr.komz.R
import com.synapsr.komz.asr.LiveTranscriptionPipeline
import com.synapsr.komz.asr.VoiceActivityDetector
import com.synapsr.komz.data.model.InstalledModelPack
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

/**
 * Native Android InputMethodService providing 100 % offline Breton voice dictation in any app
 * (WhatsApp, Messages, Mail, Notes…) using the model pack already downloaded in Komz.
 */
class KomzInputMethodService : InputMethodService(), KeyboardCallbacks {

    private class DictationSession {
        var job: Job? = null
        @Volatile
        var audioCaptureJob: Job? = null
        @Volatile
        var stopRequested: Boolean = false
        @Volatile
        var cancelRequested: Boolean = false

        fun requestStop() {
            stopRequested = true
            audioCaptureJob?.cancel()
        }

        fun requestCancel() {
            cancelRequested = true
            stopRequested = true
            audioCaptureJob?.cancel()
            job?.cancel()
        }
    }

    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)

    private var keyboardView: KomzKeyboardView? = null
    private var uiState: KeyboardUiState = KeyboardUiState()
    private var currentEditorInfo: EditorInfo? = null
    private var lastUiModeNight: Int = Configuration.UI_MODE_NIGHT_UNDEFINED

    private var currentSession: DictationSession? = null
    private var idleUnloadJob: Job? = null

    private val container
        get() = (application as KomzApplication).container

    override fun onCreateInputView(): View {
        lastUiModeNight = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        val view = KomzKeyboardView(this, this)
        keyboardView = view
        refreshReadinessState()
        return view
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val nightMode = newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK
        if (keyboardView != null && nightMode != lastUiModeNight) {
            setInputView(onCreateInputView())
        }
    }

    override fun onStartInput(attribute: EditorInfo?, restarting: Boolean) {
        super.onStartInput(attribute, restarting)
        currentEditorInfo = attribute
        val actionKind = SmartTextInsertion.resolveEnterAction(attribute?.imeOptions ?: 0)
        updateUiState { it.copy(enterAction = actionKind) }
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        currentEditorInfo = info
        cancelIdleUnloadTimer()
        refreshReadinessState()
    }

    override fun onFinishInputView(finishingInput: Boolean) {
        cancelDictationInternal(clearHint = true)
        scheduleIdleUnloadTimer()
        super.onFinishInputView(finishingInput)
    }

    override fun onTrimMemory(level: Int) {
        super.onTrimMemory(level)
        if (currentSession?.job?.isActive != true) {
            serviceScope.launch(Dispatchers.Default) {
                runCatching { container.unloadRecognizerIfIdle() }
            }
        }
    }

    override fun onDestroy() {
        cancelDictationInternal(clearHint = true)
        idleUnloadJob?.cancel()
        val appContainer = runCatching { container }.getOrNull()
        serviceScope.cancel()
        if (appContainer != null) {
            CoroutineScope(Dispatchers.Default).launch {
                runCatching { appContainer.unloadRecognizerIfIdle() }
            }
        }
        keyboardView = null
        super.onDestroy()
    }

    override fun onMicTap() {
        when (uiState.phase) {
            KeyboardUiPhase.READY -> startDictation()
            KeyboardUiPhase.LISTENING -> stopDictationAndCommit()
            KeyboardUiPhase.MISSING_MODEL,
            KeyboardUiPhase.MISSING_MIC_PERMISSION -> onOpenSetupInKomz()
            KeyboardUiPhase.LOADING_MODEL,
            KeyboardUiPhase.TRANSCRIBING -> Unit
        }
    }

    override fun onCancelTap() {
        cancelDictationInternal(clearHint = true)
    }

    override fun onOpenSetupInKomz() {
        val intent = Intent(this, MainActivity::class.java).apply {
            action = MainActivity.ACTION_OPEN_KEYBOARD_SETUP
            putExtra(MainActivity.EXTRA_OPEN_KEYBOARD_SETUP, true)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
        }
        runCatching { startActivity(intent) }
    }

    override fun onSwitchKeyboard() {
        cancelDictationInternal(clearHint = true)
        val switched = runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                switchToPreviousInputMethod()
            } else {
                @Suppress("DEPRECATION")
                val token = window?.window?.attributes?.token
                val imm = getSystemService(InputMethodManager::class.java)
                if (token != null && imm != null) {
                    @Suppress("DEPRECATION")
                    imm.switchToLastInputMethod(token)
                } else {
                    false
                }
            }
        }.getOrDefault(false)

        if (!switched) {
            onShowKeyboardPicker()
        }
    }

    override fun onShowKeyboardPicker() {
        runCatching {
            getSystemService(InputMethodManager::class.java)?.showInputMethodPicker()
        }
    }

    override fun onSpaceTap() {
        currentInputConnection?.commitText(" ", 1)
    }

    override fun onBackspace() {
        val ic = currentInputConnection ?: return
        val selected = ic.getSelectedText(0)
        if (!selected.isNullOrEmpty()) {
            ic.commitText("", 1)
            return
        }
        // Delete a complete Unicode code point (API 24+, minSdk = 26) so emojis and other
        // supplementary characters never leave unpaired UTF-16 surrogates in the editor.
        if (!ic.deleteSurroundingTextInCodePoints(1, 0)) {
            sendDownUpKeyEvents(KeyEvent.KEYCODE_DEL)
        }
    }

    override fun onEnterAction() {
        val ic = currentInputConnection ?: return
        val imeOptions = currentEditorInfo?.imeOptions ?: 0
        val actionId = SmartTextInsertion.resolvePerformActionId(imeOptions)
        if (actionId != null) {
            if (!ic.performEditorAction(actionId)) {
                sendDownUpKeyEvents(KeyEvent.KEYCODE_ENTER)
            }
        } else {
            sendDownUpKeyEvents(KeyEvent.KEYCODE_ENTER)
        }
    }

    private fun refreshReadinessState(): InstalledModelPack? {
        val activePack = container.resolveActiveModelPack()
        val hasMic = ContextCompat.checkSelfPermission(
            this,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED
        val actionKind = SmartTextInsertion.resolveEnterAction(currentEditorInfo?.imeOptions ?: 0)
        val badge = KeyboardStatusChecker.formatActiveModelBadge(activePack)

        val nextPhase = when {
            activePack == null -> KeyboardUiPhase.MISSING_MODEL
            !hasMic -> KeyboardUiPhase.MISSING_MIC_PERMISSION
            currentSession?.job?.isActive == true -> uiState.phase
            else -> KeyboardUiPhase.READY
        }

        updateUiState {
            it.copy(
                phase = nextPhase,
                modelBadge = badge,
                enterAction = actionKind,
                errorHint = if (nextPhase == KeyboardUiPhase.READY) it.errorHint else null
            )
        }
        return activePack
    }

    private fun startDictation() {
        if (currentSession?.job?.isActive == true) return

        val activePack = refreshReadinessState()
        if (activePack == null || uiState.phase != KeyboardUiPhase.READY) return

        val previousJob = currentSession?.job
        currentSession?.requestCancel()
        cancelIdleUnloadTimer()

        val session = DictationSession()
        currentSession = session

        val alreadyLoaded = runCatching {
            container.recognizerEngine.loadedModelDir?.canonicalPath ==
                activePack.directory.canonicalPath
        }.getOrDefault(false)

        updateUiState {
            it.copy(
                phase = if (alreadyLoaded) KeyboardUiPhase.LISTENING else KeyboardUiPhase.LOADING_MODEL,
                livePreview = "",
                rmsLevel = 0f,
                errorHint = null
            )
        }

        session.job = serviceScope.launch {
            runCatching { previousJob?.join() }
            if (session.cancelRequested) {
                if (currentSession === session) currentSession = null
                return@launch
            }

            container.beginAsrSession()
            var vad: VoiceActivityDetector? = null
            var livePipeline: LiveTranscriptionPipeline? = null

            try {
                container.recognizerEngine.ensureLoaded(activePack.directory)
                if (session.cancelRequested) return@launch

                vad = withContext(Dispatchers.Default) { container.createLiveVad() }
                val pipeline = LiveTranscriptionPipeline(
                    vad = vad,
                    recognizer = container.recognizerEngine,
                    sampleRate = activePack.config.sampleRate
                )
                livePipeline = pipeline

                updateUiState {
                    it.copy(
                        phase = KeyboardUiPhase.LISTENING,
                        livePreview = "",
                        rmsLevel = 0f,
                        errorHint = null
                    )
                }

                var recordedDurationMs = 0L
                val finalText = coroutineScope {
                    pipeline.start(this) { snapshot ->
                        val preview = snapshot.combinedTranscript
                        serviceScope.launch {
                            if (currentSession === session && uiState.phase == KeyboardUiPhase.LISTENING) {
                                updateUiState { it.copy(livePreview = preview) }
                            }
                        }
                    }

                    val audioChannel = Channel<FloatArray>(capacity = Channel.UNLIMITED)

                    val vadConsumer = launch(Dispatchers.Default) {
                        for (chunk in audioChannel) {
                            pipeline.ingestChunk(chunk)
                        }
                    }

                    val capture = launch(Dispatchers.IO) {
                        try {
                            if (!session.stopRequested && !session.cancelRequested) {
                                recordedDurationMs = container.audioRecorder.recordStreamUntilCancelled { samples, rms, elapsedMs ->
                                    recordedDurationMs = elapsedMs
                                    audioChannel.trySend(samples)
                                    serviceScope.launch {
                                        if (currentSession === session) {
                                            keyboardView?.updateAmplitude(rms)
                                        }
                                    }
                                }
                            }
                        } finally {
                            audioChannel.close()
                        }
                    }
                    session.audioCaptureJob = capture
                    if (session.stopRequested || session.cancelRequested) {
                        capture.cancel()
                    }

                    try {
                        capture.join()
                        if (session.cancelRequested) {
                            pipeline.cancel()
                            vadConsumer.cancel()
                            return@coroutineScope ""
                        }
                        if (currentSession === session) {
                            updateUiState { it.copy(phase = KeyboardUiPhase.TRANSCRIBING, rmsLevel = 0f) }
                        }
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

                if (!session.cancelRequested && currentSession === session) {
                    if (finalText.isNotBlank()) {
                        commitTranscribedText(finalText)
                        container.preferences.keyboardTried = true
                        KomzImeEvents.notifyDictationCommitted()
                        container.telemetryClient.trackTranscription(
                            modelId = activePack.config.id,
                            modelVersion = activePack.config.version,
                            source = TelemetryClient.SOURCE_MIC,
                            audioDurationMs = recordedDurationMs,
                            inferenceDurationMs = pipeline.totalInferenceDurationMs
                        )
                        updateUiState {
                            it.copy(
                                phase = KeyboardUiPhase.READY,
                                livePreview = "",
                                rmsLevel = 0f,
                                errorHint = null
                            )
                        }
                    } else {
                        updateUiState {
                            it.copy(
                                phase = KeyboardUiPhase.READY,
                                livePreview = "",
                                rmsLevel = 0f,
                                errorHint = getString(R.string.result_empty_speech)
                            )
                        }
                    }
                }
            } catch (_: CancellationException) {
                livePipeline?.cancel()
                if (currentSession === session) {
                    updateUiState {
                        it.copy(
                            phase = KeyboardUiPhase.READY,
                            livePreview = "",
                            rmsLevel = 0f
                        )
                    }
                }
            } catch (_: Exception) {
                livePipeline?.cancel()
                if (currentSession === session) {
                    updateUiState {
                        it.copy(
                            phase = KeyboardUiPhase.READY,
                            livePreview = "",
                            rmsLevel = 0f,
                            errorHint = getString(R.string.ime_error_dictation_failed)
                        )
                    }
                }
            } finally {
                livePipeline?.cancel()
                session.audioCaptureJob = null
                if (currentSession === session) {
                    currentSession = null
                }
                runCatching { vad?.close() }
                container.endAsrSession()
                if (!isInputViewShown && currentSession == null) {
                    scheduleIdleUnloadTimer()
                }
            }
        }
    }

    private fun stopDictationAndCommit() {
        currentSession?.requestStop()
    }

    private fun cancelDictationInternal(clearHint: Boolean) {
        currentSession?.requestCancel()
        if (uiState.phase == KeyboardUiPhase.LISTENING ||
            uiState.phase == KeyboardUiPhase.LOADING_MODEL ||
            uiState.phase == KeyboardUiPhase.TRANSCRIBING
        ) {
            updateUiState {
                it.copy(
                    phase = KeyboardUiPhase.READY,
                    livePreview = "",
                    rmsLevel = 0f,
                    errorHint = if (clearHint) null else it.errorHint
                )
            }
        }
    }

    private fun commitTranscribedText(rawText: String) {
        val ic = currentInputConnection ?: return
        val beforeCursor = runCatching { ic.getTextBeforeCursor(2, 0) }.getOrNull()
        val formatted = SmartTextInsertion.formatForCommit(beforeCursor, rawText)
        if (formatted.isNotEmpty()) {
            ic.commitText(formatted, 1)
        }
    }

    private fun scheduleIdleUnloadTimer() {
        idleUnloadJob?.cancel()
        idleUnloadJob = serviceScope.launch {
            delay(IDLE_UNLOAD_DELAY_MS)
            if (currentSession?.job?.isActive != true) {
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

    private fun updateUiState(transform: (KeyboardUiState) -> KeyboardUiState) {
        uiState = transform(uiState)
        keyboardView?.render(uiState)
    }

    companion object {
        private const val IDLE_UNLOAD_DELAY_MS = 60_000L
    }
}
