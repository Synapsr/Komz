package com.synapsr.komz.ui

import android.app.Application
import android.net.Uri
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.os.LocaleListCompat
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.synapsr.komz.KomzApplication
import com.synapsr.komz.R
import com.synapsr.komz.asr.LiveTranscriptionPipeline
import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.asr.TranscriptionPipeline
import com.synapsr.komz.asr.VoiceActivityDetector
import com.synapsr.komz.data.feedback.FeedbackMetadata
import com.synapsr.komz.data.feedback.FeedbackSubmissionResult
import com.synapsr.komz.data.history.TranscriptionEntity
import com.synapsr.komz.data.model.DownloadPhase
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalog
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelDownloadProgress
import com.synapsr.komz.data.model.ModelDownloadTracker
import com.synapsr.komz.data.model.ModelDownloadWorker
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.data.settings.SettingsSnapshot
import com.synapsr.komz.data.telemetry.TelemetryClient
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.SharingStarted
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.stateIn
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File

enum class CapturePhase {
    IDLE,
    LOADING_MODEL,
    RECORDING,
    FINALIZING,
    IMPORTING
}

data class CaptureUiState(
    val phase: CapturePhase = CapturePhase.IDLE,
    val liveLevel: Float = 0f,
    val elapsedMs: Long = 0L,
    val importProgress: Float = 0f,
    val transcript: String = "",
    val committedTranscript: String = transcript,
    val provisionalTranscript: String = "",
    val activeResult: TranscriptionEntity? = null,
    val errorMessage: String? = null,
    val noSpeechDetected: Boolean = false
)

data class ModelsUiState(
    val catalog: ModelCatalog = ModelCatalogRepository.embeddedCatalog(),
    val installedPacks: List<InstalledModelPack> = emptyList(),
    val activePack: InstalledModelPack? = null,
    val availableUpdate: ModelPack? = null,
    val downloads: Map<String, ModelDownloadProgress> = emptyMap(),
    val availableDiskBytes: Long = 0L,
    val isMeteredNetwork: Boolean = false,
    val isRefreshingCatalog: Boolean = false
)

class KomzViewModel(application: Application) : AndroidViewModel(application) {
    private val container = (application as KomzApplication).container

    private val _captureState = MutableStateFlow(CaptureUiState())
    val captureState: StateFlow<CaptureUiState> = _captureState.asStateFlow()

    private val _modelsState = MutableStateFlow(ModelsUiState())
    val modelsState: StateFlow<ModelsUiState> = _modelsState.asStateFlow()

    private val _snackbarMessages = MutableSharedFlow<String>(extraBufferCapacity = 8)
    val snackbarMessages: SharedFlow<String> = _snackbarMessages.asSharedFlow()

    val settingsState: StateFlow<SettingsSnapshot> = container.preferences.state

    val historyItems: StateFlow<List<TranscriptionEntity>> = container.historyRepository
        .observeHistory()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), emptyList())

    val pendingFeedbackCount: StateFlow<Int> = container.feedbackRepository
        .observePendingCount()
        .stateIn(viewModelScope, SharingStarted.WhileSubscribed(5_000), 0)

    private var recordingJob: Job? = null
    private var audioCaptureJob: Job? = null
    private var importJob: Job? = null
    @Volatile
    private var stopRecordingRequested: Boolean = false
    @Volatile
    private var activeSessionPackId: String? = null
    @Volatile
    private var pendingSwitchPackId: String? = null

    init {
        refreshInstalledPacks()
        refreshCatalog(silent = true)

        viewModelScope.launch {
            ModelDownloadTracker.downloads.collect { map ->
                val prev = _modelsState.value.downloads
                _modelsState.update { it.copy(downloads = map) }
                val newlyCompletedIds = map.filter { (id, prog) ->
                    prog.phase == DownloadPhase.COMPLETED && prev[id]?.phase != DownloadPhase.COMPLETED
                }.keys
                if (newlyCompletedIds.isNotEmpty()) {
                    refreshInstalledPacks()
                    val activePack = _modelsState.value.activePack
                    if (activePack != null && activePack.id in newlyCompletedIds) {
                        if (_captureState.value.phase != CapturePhase.IDLE) {
                            pendingSwitchPackId = activePack.id
                        } else {
                            pendingSwitchPackId = null
                            viewModelScope.launch {
                                runCatching {
                                    container.recognizerEngine.unload()
                                    container.recognizerEngine.ensureLoaded(activePack.directory)
                                }
                            }
                        }
                    }
                }
            }
        }

        // Retry any pending feedback from previous sessions when app starts.
        container.feedbackRepository.triggerUploadNow()
    }

    fun shouldShowOnboarding(): Boolean {
        val installed = _modelsState.value.installedPacks
        return !container.preferences.onboardingCompleted && installed.isEmpty()
    }

    fun completeOnboarding() {
        container.preferences.onboardingCompleted = true
    }

    fun refreshInstalledPacks() {
        val catalog = _modelsState.value.catalog
        val catalogIds = catalog.packs.map { it.id }.toSet()
        val installed = container.modelPackManager.listInstalledPacks(catalogIds)
        val savedActiveId = container.preferences.activeModelPackId
        val active = ModelCatalogRepository.resolvePreferredActivePack(
            installedPacks = installed,
            savedActiveId = savedActiveId,
            catalog = catalog
        )
        if (active != null && active.id != savedActiveId) {
            container.preferences.activeModelPackId = active.id
        }
        val availableUpdate = ModelCatalogRepository.findAvailableUpdate(
            catalog = catalog,
            installedPacks = installed,
            activePack = active
        )

        _modelsState.update {
            it.copy(
                installedPacks = installed,
                activePack = active,
                availableUpdate = availableUpdate,
                availableDiskBytes = container.modelPackManager.availableDiskBytes(),
                isMeteredNetwork = container.isOnMeteredNetwork()
            )
        }
    }

    fun refreshCatalog(silent: Boolean = false) {
        viewModelScope.launch {
            _modelsState.update { it.copy(isRefreshingCatalog = true) }
            val remoteUrl = container.preferences.effectiveRemoteCatalogUrl
            val (catalog, loadedRemote) = ModelCatalogRepository.loadCatalog(
                remoteUrl = remoteUrl,
                httpClient = container.httpClient,
                fallbackUrl = ModelCatalogRepository.FALLBACK_CATALOG_URL
            )
            _modelsState.update {
                it.copy(
                    catalog = catalog,
                    isRefreshingCatalog = false,
                    availableDiskBytes = container.modelPackManager.availableDiskBytes(),
                    isMeteredNetwork = container.isOnMeteredNetwork()
                )
            }
            refreshInstalledPacks()
            if (!silent && remoteUrl.isNotBlank() && !loadedRemote) {
                emitMessage(getApplication<Application>().getString(R.string.errors_download_failed_body))
            }
        }
    }

    fun startPackDownload(pack: ModelPack) {
        try {
            container.modelPackManager.checkDiskSpace(pack)
            ModelDownloadWorker.enqueue(getApplication(), pack)
        } catch (e: com.synapsr.komz.data.model.InsufficientDiskSpaceException) {
            val ctx = getApplication<Application>()
            val req = android.text.format.Formatter.formatShortFileSize(ctx, e.requiredBytes)
            val avail = android.text.format.Formatter.formatShortFileSize(ctx, e.availableBytes)
            emitMessage(ctx.getString(R.string.errors_storage_full_body, req, avail))
        } catch (_: Exception) {
            emitMessage(getApplication<Application>().getString(R.string.errors_storage_full_title))
        }
    }

    fun cancelPackDownload(packId: String) {
        ModelDownloadWorker.cancel(getApplication(), packId)
    }

    fun dismissPackDownload(packId: String) {
        ModelDownloadWorker.cancel(getApplication(), packId)
        ModelDownloadTracker.clear(packId)
    }

    fun setActivePack(packId: String) {
        val pack = _modelsState.value.installedPacks.firstOrNull { it.id == packId } ?: return
        container.preferences.activeModelPackId = pack.id
        val availableUpdate = ModelCatalogRepository.findAvailableUpdate(
            catalog = _modelsState.value.catalog,
            installedPacks = _modelsState.value.installedPacks,
            activePack = pack
        )
        _modelsState.update { it.copy(activePack = pack, availableUpdate = availableUpdate) }
        // Defer recognizer reload if a transcription session is currently active so an in-flight
        // recording or import finishes consistently with the pack that started it.
        if (_captureState.value.phase != CapturePhase.IDLE) {
            pendingSwitchPackId = pack.id
            return
        }
        pendingSwitchPackId = null
        viewModelScope.launch {
            runCatching { container.recognizerEngine.ensureLoaded(pack.directory) }
        }
    }

    fun deletePack(packId: String) {
        if (_captureState.value.phase != CapturePhase.IDLE && activeSessionPackId == packId) {
            emitMessage(getApplication<Application>().getString(R.string.recording_status_transcribing))
            return
        }
        viewModelScope.launch(Dispatchers.IO) {
            val wasActive = _modelsState.value.activePack?.id == packId
            if (wasActive && _captureState.value.phase == CapturePhase.IDLE) {
                container.recognizerEngine.unload()
            }
            container.modelPackManager.deletePack(packId)
            ModelDownloadTracker.clear(packId)
            if (wasActive) {
                container.preferences.activeModelPackId = null
            }
            refreshInstalledPacks()
        }
    }

    private fun applyDeferredPackSwitchIfNeeded() {
        val targetId = pendingSwitchPackId ?: return
        pendingSwitchPackId = null
        val pack = _modelsState.value.installedPacks.firstOrNull { it.id == targetId } ?: return
        viewModelScope.launch {
            runCatching {
                container.recognizerEngine.unload()
                container.recognizerEngine.ensureLoaded(pack.directory)
            }
        }
    }

    fun startRecording() {
        val currentPhase = _captureState.value.phase
        if (currentPhase != CapturePhase.IDLE ||
            recordingJob?.isActive == true ||
            importJob?.isActive == true
        ) {
            return
        }

        val activePack = _modelsState.value.activePack
        if (activePack == null) {
            emitMessage(getApplication<Application>().getString(R.string.packs_none_installed))
            return
        }

        // Reserve the recording session synchronously before suspending so rapid double-taps
        // can never start overlapping AudioRecord captures even when the model is already loaded.
        stopRecordingRequested = false
        activeSessionPackId = activePack.id
        val alreadyLoaded = runCatching {
            container.recognizerEngine.loadedModelDir?.canonicalPath ==
                activePack.directory.canonicalPath
        }.getOrDefault(false)
        _captureState.value = CaptureUiState(
            phase = if (alreadyLoaded) CapturePhase.RECORDING else CapturePhase.LOADING_MODEL
        )

        recordingJob = viewModelScope.launch {
            container.beginAsrSession()
            var vad: VoiceActivityDetector? = null
            var livePipeline: LiveTranscriptionPipeline? = null
            val wavFile = container.historyRepository.createRecordingAudioFile()

            try {
                container.recognizerEngine.ensureLoaded(activePack.directory)
                vad = withContext(Dispatchers.Default) { container.createLiveVad() }
                val pipeline = LiveTranscriptionPipeline(
                    vad = vad,
                    recognizer = container.recognizerEngine,
                    sampleRate = activePack.config.sampleRate
                )
                livePipeline = pipeline

                if (_captureState.value.phase != CapturePhase.RECORDING) {
                    _captureState.value = CaptureUiState(phase = CapturePhase.RECORDING)
                }

                // Decouple mic capture (vumeter + timer + WAV) from VAD and serialized ASR
                // inference so AudioRecord and UI feedback are never blocked by decode().
                var recordedDurationMs = 0L
                val finalText = coroutineScope {
                    pipeline.start(this) { snapshot ->
                        _captureState.update { state ->
                            state.copy(
                                transcript = snapshot.combinedTranscript,
                                committedTranscript = snapshot.committedTranscript,
                                provisionalTranscript = snapshot.provisionalTranscript
                            )
                        }
                    }

                    val audioChannel = Channel<FloatArray>(capacity = Channel.UNLIMITED)

                    val vadConsumerJob = launch(Dispatchers.Default) {
                        for (chunk in audioChannel) {
                            pipeline.ingestChunk(chunk)
                        }
                    }

                    val capture = launch(Dispatchers.IO) {
                        try {
                            if (!stopRecordingRequested) {
                                val summary = container.audioRecorder.recordUntilCancelled(wavFile) { samples, rms, elapsedMs ->
                                    recordedDurationMs = elapsedMs
                                    _captureState.update {
                                        it.copy(liveLevel = rms, elapsedMs = elapsedMs)
                                    }
                                    audioChannel.trySend(samples)
                                }
                                recordedDurationMs = summary.durationMs
                            }
                        } finally {
                            audioChannel.close()
                        }
                    }
                    audioCaptureJob = capture
                    if (stopRecordingRequested) {
                        capture.cancel()
                    }

                    try {
                        // Wait for mic capture to end (via stopRecording()) and drain buffered audio.
                        capture.join()
                        _captureState.update { it.copy(phase = CapturePhase.FINALIZING, liveLevel = 0f) }
                        vadConsumerJob.join()

                        withContext(Dispatchers.Default) {
                            pipeline.finish()
                        }
                    } catch (t: Throwable) {
                        pipeline.cancel()
                        vadConsumerJob.cancel()
                        runCatching { vadConsumerJob.join() }
                        throw t
                    }
                }

                if (finalText.isEmpty()) {
                    wavFile.delete()
                    _captureState.value = CaptureUiState(
                        phase = CapturePhase.IDLE,
                        elapsedMs = recordedDurationMs,
                        noSpeechDetected = true
                    )
                } else {
                    val saved = container.historyRepository.saveTranscription(
                        text = finalText,
                        durationMs = recordedDurationMs,
                        modelId = activePack.config.id,
                        modelVersion = activePack.config.version,
                        source = FeedbackMetadata.SOURCE_MIC,
                        audioFilePath = wavFile.absolutePath
                    )
                    container.telemetryClient.trackTranscription(
                        modelId = activePack.config.id,
                        modelVersion = activePack.config.version,
                        source = TelemetryClient.SOURCE_MIC,
                        audioDurationMs = recordedDurationMs,
                        inferenceDurationMs = pipeline.totalInferenceDurationMs
                    )
                    _captureState.value = CaptureUiState(
                        phase = CapturePhase.IDLE,
                        elapsedMs = recordedDurationMs,
                        transcript = finalText,
                        committedTranscript = finalText,
                        provisionalTranscript = "",
                        activeResult = saved
                    )
                }
            } catch (_: CancellationException) {
                livePipeline?.cancel()
                wavFile.delete()
                _captureState.update {
                    it.copy(
                        phase = CapturePhase.IDLE,
                        liveLevel = 0f,
                        provisionalTranscript = ""
                    )
                }
            } catch (e: Exception) {
                livePipeline?.cancel()
                wavFile.delete()
                val msg = getApplication<Application>().getString(
                    R.string.errors_generic,
                    e.message ?: "unknown"
                )
                _captureState.value = CaptureUiState(
                    phase = CapturePhase.IDLE,
                    errorMessage = msg
                )
                emitMessage(msg)
            } finally {
                livePipeline?.cancel()
                audioCaptureJob = null
                stopRecordingRequested = false
                activeSessionPackId = null
                runCatching { vad?.close() }
                container.endAsrSession()
                applyDeferredPackSwitchIfNeeded()
            }
        }
    }

    /**
     * Stops an active microphone recording cleanly so buffered audio is flushed and transcribed.
     */
    fun stopRecording() {
        if (_captureState.value.phase == CapturePhase.RECORDING) {
            stopRecordingRequested = true
            audioCaptureJob?.cancel()
        }
    }

    /**
     * Called when the Activity enters background (`ON_STOP` without a configuration change).
     * Rotation keeps recording alive; backgrounding stops recording cleanly so the mic is released.
     */
    fun onAppBackgrounded() {
        if (_captureState.value.phase == CapturePhase.RECORDING) {
            stopRecording()
        }
    }

    fun importAudioFile(uri: Uri) {
        if (_captureState.value.phase != CapturePhase.IDLE) return

        val activePack = _modelsState.value.activePack
        if (activePack == null) {
            emitMessage(getApplication<Application>().getString(R.string.packs_none_installed))
            return
        }

        importJob = viewModelScope.launch {
            container.beginAsrSession()
            activeSessionPackId = activePack.id
            _captureState.value = CaptureUiState(phase = CapturePhase.LOADING_MODEL)
            var vad: VoiceActivityDetector? = null
            val wavFile = container.historyRepository.createRecordingAudioFile()

            try {
                container.recognizerEngine.ensureLoaded(activePack.directory)
                vad = withContext(Dispatchers.Default) { container.createVad() }
                val pipeline = TranscriptionPipeline(
                    vad = vad,
                    recognizer = container.recognizerEngine,
                    sampleRate = activePack.config.sampleRate
                )

                _captureState.value = CaptureUiState(
                    phase = CapturePhase.IMPORTING,
                    importProgress = 0f
                )

                val decoded = container.audioFileDecoder.decodeTo16kMono(
                    uri = uri,
                    outputWavFile = wavFile
                ) { chunk, progress ->
                    _captureState.update { it.copy(importProgress = progress) }
                    withContext(Dispatchers.Default) {
                        pipeline.processChunk(chunk) { updatedText ->
                            _captureState.update {
                                it.copy(
                                    transcript = updatedText,
                                    committedTranscript = updatedText,
                                    provisionalTranscript = ""
                                )
                            }
                        }
                    }
                }

                _captureState.update { it.copy(phase = CapturePhase.FINALIZING, importProgress = 1f) }
                val finalText = withContext(Dispatchers.Default) {
                    pipeline.finish { updatedText ->
                        _captureState.update {
                            it.copy(
                                transcript = updatedText,
                                committedTranscript = updatedText,
                                provisionalTranscript = ""
                            )
                        }
                    }
                }

                if (finalText.isEmpty()) {
                    wavFile.delete()
                    _captureState.value = CaptureUiState(
                        phase = CapturePhase.IDLE,
                        elapsedMs = decoded.durationMs,
                        noSpeechDetected = true
                    )
                } else {
                    val saved = container.historyRepository.saveTranscription(
                        text = finalText,
                        durationMs = decoded.durationMs,
                        modelId = activePack.config.id,
                        modelVersion = activePack.config.version,
                        source = FeedbackMetadata.SOURCE_IMPORT,
                        audioFilePath = wavFile.absolutePath
                    )
                    container.telemetryClient.trackTranscription(
                        modelId = activePack.config.id,
                        modelVersion = activePack.config.version,
                        source = TelemetryClient.SOURCE_IMPORT,
                        audioDurationMs = decoded.durationMs,
                        inferenceDurationMs = pipeline.totalInferenceDurationMs
                    )
                    _captureState.value = CaptureUiState(
                        phase = CapturePhase.IDLE,
                        elapsedMs = decoded.durationMs,
                        transcript = finalText,
                        activeResult = saved
                    )
                }
            } catch (_: CancellationException) {
                wavFile.delete()
                _captureState.value = CaptureUiState(phase = CapturePhase.IDLE)
            } catch (e: Exception) {
                wavFile.delete()
                val msg = getApplication<Application>().getString(
                    R.string.errors_generic,
                    e.message ?: "unknown"
                )
                _captureState.value = CaptureUiState(
                    phase = CapturePhase.IDLE,
                    errorMessage = msg
                )
                emitMessage(msg)
            } finally {
                activeSessionPackId = null
                runCatching { vad?.close() }
                importJob = null
                container.endAsrSession()
                applyDeferredPackSwitchIfNeeded()
            }
        }
    }

    fun cancelImport() {
        importJob?.cancel()
    }

    fun startNewRecordingReset() {
        if (_captureState.value.phase != CapturePhase.IDLE) return
        _captureState.value = CaptureUiState()
    }

    fun setFeedbackConsent(granted: Boolean) {
        container.preferences.feedbackConsentGranted = granted
    }

    fun setTelemetryEnabled(enabled: Boolean) {
        container.preferences.setTelemetryEnabled(enabled)
    }

    fun submitFeedback(
        item: TranscriptionEntity,
        rating: String,
        correctedText: String?,
        consentAccepted: Boolean
    ) {
        viewModelScope.launch {
            val result = container.feedbackRepository.submitFeedback(
                transcriptionId = item.id,
                rating = rating,
                transcript = item.text,
                correctedText = correctedText,
                modelId = item.modelId,
                modelVersion = item.modelVersion,
                source = item.source,
                durationMs = item.durationMs,
                sourceAudioFilePath = item.audioFilePath,
                consentAccepted = consentAccepted,
                consentAcceptedAt = container.preferences.feedbackConsentAcceptedAt
            )

            // Keep activeResult in sync with updated rating/submitted flags
            val updated = container.historyRepository.getById(item.id)
            if (updated != null && _captureState.value.activeResult?.id == item.id) {
                _captureState.update { it.copy(activeResult = updated) }
            }

            val ctx = getApplication<Application>()
            when (result) {
                is FeedbackSubmissionResult.SavedLocallyOnly -> Unit
                is FeedbackSubmissionResult.QueuedForUpload -> {
                    val isCorrection = !correctedText.isNullOrBlank() && correctedText != item.text
                    emitMessage(
                        ctx.getString(
                            if (isCorrection) R.string.feedback_correction_sent_toast
                            else R.string.feedback_thanks_toast
                        )
                    )
                }
                is FeedbackSubmissionResult.Error -> {
                    emitMessage(ctx.getString(R.string.errors_generic, result.message))
                }
            }
        }
    }

    fun deleteHistoryItem(id: String) {
        viewModelScope.launch {
            container.historyRepository.deleteItem(id)
            if (_captureState.value.activeResult?.id == id) {
                _captureState.update { it.copy(activeResult = null) }
            }
        }
    }

    fun deleteAllHistory() {
        viewModelScope.launch {
            container.historyRepository.deleteAll()
            _captureState.update { it.copy(activeResult = null) }
        }
    }

    fun retryPendingFeedbackNow() {
        container.feedbackRepository.triggerUploadNow()
    }

    fun setAppLanguage(languageTag: String) {
        val normalized = com.synapsr.komz.data.settings.AppLanguageResolver.normalizeLanguageTag(languageTag)
        container.preferences.appLanguage = normalized
        val locales = if (normalized.isBlank()) {
            LocaleListCompat.getEmptyLocaleList()
        } else {
            LocaleListCompat.forLanguageTags(normalized)
        }
        AppCompatDelegate.setApplicationLocales(locales)
    }

    fun setAppearanceMode(mode: String) {
        container.preferences.appearanceMode = mode
    }

    fun dismissKeyboardBanner() {
        container.preferences.keyboardBannerDismissed = true
    }

    fun markKeyboardTried() {
        if (!container.preferences.keyboardTried) {
            container.preferences.keyboardTried = true
        }
    }

    private fun emitMessage(message: String) {
        _snackbarMessages.tryEmit(message)
    }

    override fun onCleared() {
        super.onCleared()
        val recJob = recordingJob
        val impJob = importJob
        recJob?.cancel()
        impJob?.cancel()
        // Wait for any in-flight native decode to finish before releasing the recognizer so native
        // memory is never freed concurrently with an active decode call.
        kotlinx.coroutines.CoroutineScope(Dispatchers.Default).launch {
            runCatching { recJob?.join() }
            runCatching { impJob?.join() }
            runCatching { container.unloadRecognizerIfIdle() }
        }
    }
}
