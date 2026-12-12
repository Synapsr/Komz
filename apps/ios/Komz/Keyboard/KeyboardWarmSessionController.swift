@preconcurrency import AVFoundation
import Foundation
import KomzCore
import Observation
import UIKit

/// Coordinates the shared App Group bridge, warm background audio session, and Darwin-triggered
/// offline Breton dictation between `Komz` and the `KomzKeyboard` extension.
@MainActor
@Observable
public final class KeyboardWarmSessionController {
    private static let setupBannerDismissedKey = "komz.keyboard.setupBannerDismissed"
    private static let warmDurationKey = KeyboardBridgeStore.warmDurationKey

    public let bridgeStore: KeyboardBridgeStore

    private let asrEngine: SherpaOnnxASREngine
    private let micService: MicrophoneCaptureService
    private let modelManager: ModelDownloadManager
    private let historyStore: TranscriptionHistoryStore
    private let telemetryClient: TelemetryClient
    private let appVersion: String
    private let userDefaults: UserDefaults
    private let darwinNotifier = KeyboardDarwinNotifier()
    private let isUITest: Bool

    public var warmSessionDuration: KeyboardWarmSessionDuration {
        didSet {
            userDefaults.set(warmSessionDuration.rawValue, forKey: Self.warmDurationKey)
            bridgeStore.writeWarmSessionDuration(warmSessionDuration)
            if warmSessionDuration == .off && isWarmSessionActive {
                stopWarmSession()
            } else if isWarmSessionActive {
                extendWarmSessionDeadline()
            }
        }
    }

    public var isSetupBannerDismissed: Bool {
        didSet {
            userDefaults.set(isSetupBannerDismissed, forKey: Self.setupBannerDismissedKey)
        }
    }

    public private(set) var warmSessionExpiresAt: Date?
    public private(set) var warmSessionRemainingSeconds: TimeInterval = 0
    public private(set) var dictationState: KeyboardDictationState = .idle
    public private(set) var lastHeartbeat: KeyboardHeartbeat?
    public private(set) var isKeyboardEnabledInSystem: Bool = false
    public private(set) var isMicrophoneAuthorized: Bool = false
    public private(set) var lastDictatedTranscript: String = ""

    public var onHistoryUpdated: (() async -> Void)?

    private var activeDictationTask: Task<Void, Never>?
    private var activeDictationToken: UUID?
    private var activeVADIngestTask: Task<Void, Never>?
    private var activeLivePipeline: LiveTranscriptionPipeline?
    private var warmTickerTask: Task<Void, Never>?
    private var lastLevelPublishUptime: TimeInterval = 0
    private var isOwningMicrophone: Bool = false
    private var isForegroundCaptureActive: Bool = false
    private var pendingStopRequested: Bool = false

    public init(
        bridgeStore: KeyboardBridgeStore = KeyboardBridgeStore(),
        asrEngine: SherpaOnnxASREngine,
        micService: MicrophoneCaptureService,
        modelManager: ModelDownloadManager,
        historyStore: TranscriptionHistoryStore,
        telemetryClient: TelemetryClient,
        appVersion: String,
        userDefaults: UserDefaults = .standard,
        isUITest: Bool = false
    ) {
        self.bridgeStore = bridgeStore
        self.asrEngine = asrEngine
        self.micService = micService
        self.modelManager = modelManager
        self.historyStore = historyStore
        self.telemetryClient = telemetryClient
        self.appVersion = appVersion
        self.userDefaults = userDefaults
        self.isUITest = isUITest

        let initialDuration: KeyboardWarmSessionDuration
        if let raw = userDefaults.string(forKey: Self.warmDurationKey),
           let stored = KeyboardWarmSessionDuration(rawValue: raw) {
            initialDuration = stored
        } else {
            initialDuration = bridgeStore.readWarmSessionDuration()
        }
        self.warmSessionDuration = initialDuration
        self.isSetupBannerDismissed = userDefaults.bool(forKey: Self.setupBannerDismissedKey)

        bridgeStore.writeWarmSessionDuration(initialDuration)

        // Any warm session or in-flight dictation persisted by a previous process ended when that process terminated.
        bridgeStore.updateSessionState { state in
            state.warmSessionExpiresAt = nil
            if state.status == .starting || state.status == .listening || state.status == .transcribing {
                state.status = .idle
            }
            state.audioLevel = 0
            state.errorMessage = nil
        }

        refreshStatus()
        syncModelMetadata()

        self.micService.onWarmStandbyInterrupted = { [weak self] in
            self?.handleWarmStandbyInterrupted()
        }

        if !isUITest {
            KeyboardDarwinNotifier.post(.stateChanged)
            startObservingKeyboardSignals()
        }
    }

    // MARK: - Computed Status

    public var isWarmSessionActive: Bool {
        guard let warmSessionExpiresAt else { return false }
        return warmSessionExpiresAt > Date()
    }

    public var warmSessionRemainingMinutes: Int {
        guard warmSessionRemainingSeconds > 0 else { return 0 }
        return max(1, Int(ceil(warmSessionRemainingSeconds / 60.0)))
    }

    public var hasFullAccess: Bool {
        lastHeartbeat?.hasFullAccess == true
    }

    public var isKeyboardReady: Bool {
        isMicrophoneAuthorized && isKeyboardEnabledInSystem && hasFullAccess
    }

    public var isMicrophoneDenied: Bool {
        AVAudioApplication.shared.recordPermission == .denied
    }

    public func setupProgress(hasTriedDictation: Bool) -> KeyboardSetupProgress {
        KeyboardSetupProgress(
            microphoneGranted: isMicrophoneAuthorized,
            keyboardEnabled: isKeyboardEnabledInSystem,
            fullAccessGranted: hasFullAccess,
            hasTriedDictation: hasTriedDictation
        )
    }

    // MARK: - Status & Sync

    public func refreshStatus() {
        isMicrophoneAuthorized = AVAudioApplication.shared.recordPermission == .granted
        lastHeartbeat = bridgeStore.readHeartbeat()
        isKeyboardEnabledInSystem = detectKeyboardEnabledInSystem()

        if let expires = warmSessionExpiresAt {
            let remaining = expires.timeIntervalSinceNow
            if remaining > 0 {
                warmSessionRemainingSeconds = remaining
            } else {
                warmSessionExpiresAt = nil
                warmSessionRemainingSeconds = 0
            }
        } else {
            warmSessionRemainingSeconds = 0
        }
    }

    public func syncLanguage(_ language: AppLanguage) {
        bridgeStore.writeLanguageCode(language.rawValue)
    }

    public func syncModelMetadata() {
        let activePack = modelManager.activePack
        let displayName = activePack.map { PackDisplayHelper.displayName(for: $0) }
        bridgeStore.updateSessionState { state in
            state.hasInstalledModel = activePack != nil
            state.modelName = displayName
        }
    }

    public func requestMicrophonePermission() async -> Bool {
        let granted = await micService.requestPermission()
        refreshStatus()
        return granted
    }

    // MARK: - Warm Session Lifecycle

    public func activateWarmSession(andStartDictation: Bool) {
        syncModelMetadata()

        if warmSessionDuration != .off {
            if !isUITest {
                try? micService.startWarmStandby()
            }
            let expires = Date().addingTimeInterval(warmSessionDuration.seconds)
            warmSessionExpiresAt = expires
            warmSessionRemainingSeconds = warmSessionDuration.seconds
            bridgeStore.updateSessionState { state in
                state.warmSessionExpiresAt = expires
                state.errorMessage = nil
            }
            startWarmCountdownTicker()
            KeyboardDarwinNotifier.post(.stateChanged)
        }

        if andStartDictation {
            startKeyboardDictation()
        }
    }

    /// Starts the warm standby input engine if a warm session is active and the engine
    /// is not yet running (e.g. immediately after first-time microphone permission grant
    /// while the app is in the foreground).
    public func ensureWarmStandbyRunning() {
        guard isWarmSessionActive, !isUITest else { return }
        if !micService.isWarmStandbyRunning {
            try? micService.startWarmStandby()
        }
    }

    public func stopWarmSession() {
        if activeDictationTask != nil || isOwningMicrophone || dictationState != .idle {
            cancelKeyboardDictation(restartKeepAlive: false)
        }
        warmTickerTask?.cancel()
        warmTickerTask = nil
        micService.stopWarmStandby(deactivateSession: !isForegroundCaptureActive)
        warmSessionExpiresAt = nil
        warmSessionRemainingSeconds = 0
        dictationState = .idle
        bridgeStore.updateSessionState { state in
            state.status = .idle
            state.warmSessionExpiresAt = nil
            state.audioLevel = 0
            state.errorMessage = nil
        }
        KeyboardDarwinNotifier.post(.stateChanged)
    }

    public func pauseKeepAliveForForegroundCapture() {
        isForegroundCaptureActive = true
        // Keep the warm standby microphone engine running so foreground capture
        // attaches to the same engine without restarting AVAudioSession or AVAudioEngine.
    }

    public func resumeKeepAliveAfterForegroundCapture(allowStart: Bool = true) {
        isForegroundCaptureActive = false
        if allowStart && isWarmSessionActive {
            ensureWarmStandbyRunning()
        }
    }

    // MARK: - Keyboard Dictation Execution

    public func startKeyboardDictation() {
        guard let activePack = modelManager.activePack else {
            dictationState = .error
            bridgeStore.updateSessionState { state in
                state.status = .error
                state.hasInstalledModel = false
                state.errorMessage = KomzStrings.override("keyboard.error.no_model")
                state.audioLevel = 0
            }
            KeyboardDarwinNotifier.post(.stateChanged)
            return
        }

        cancelKeyboardDictation(restartKeepAlive: false)
        extendWarmSessionDeadline()
        pendingStopRequested = false

        let sessionToken = UUID()
        activeDictationToken = sessionToken

        dictationState = .starting
        bridgeStore.updateSessionState { state in
            state.status = .starting
            state.hasInstalledModel = true
            state.modelName = PackDisplayHelper.displayName(for: activePack)
            state.errorMessage = nil
            state.audioLevel = 0
        }
        KeyboardDarwinNotifier.post(.stateChanged)

        activeDictationTask = Task { [weak self] in
            guard let self else { return }
            let (vadStream, vadContinuation) = AsyncStream<[Float]>.makeStream(bufferingPolicy: .unbounded)
            var livePipeline: LiveTranscriptionPipeline?
            var vadIngestTask: Task<Void, Never>?
            var recordedSamples: [Float] = []

            do {
                guard let vadURL = SherpaOnnxVADEngine.bundledModelURL() else {
                    throw SherpaOnnxEngineError.vadModelNotFound
                }
                let config = try await self.asrEngine.loadModel(at: activePack.directory)
                let vad = try SherpaOnnxVADEngine(modelURL: vadURL, settings: .liveDictation)
                let pipeline = LiveTranscriptionPipeline(
                    vad: vad,
                    asr: self.asrEngine,
                    sampleRate: config.sampleRate,
                    onUpdate: { @Sendable _ in }
                )
                livePipeline = pipeline
                self.activeLivePipeline = pipeline

                let ingestTask = Task.detached(priority: .userInitiated) {
                    for await samples in vadStream {
                        if Task.isCancelled { break }
                        await pipeline.ingest(samples: samples)
                    }
                }
                vadIngestTask = ingestTask
                self.activeVADIngestTask = ingestTask

                if self.pendingStopRequested || Task.isCancelled || self.activeDictationToken != sessionToken {
                    throw CancellationError()
                }

                self.isOwningMicrophone = true
                let captureStream: AsyncStream<AudioCaptureEvent>
                if self.micService.isWarmStandbyRunning {
                    // Zero AVAudioSession calls, zero AVAudioEngine restart: instant background capture.
                    captureStream = self.micService.attachWarmCaptureStream()
                } else {
                    captureStream = try await self.micService.startCapture(mixWithOthers: self.isWarmSessionActive)
                }

                if self.pendingStopRequested || Task.isCancelled || self.activeDictationToken != sessionToken {
                    self.isOwningMicrophone = false
                    self.releaseMicrophoneCapture()
                    throw CancellationError()
                }

                self.dictationState = .listening
                self.bridgeStore.updateSessionState { state in
                    state.status = .listening
                    state.errorMessage = nil
                }
                KeyboardDarwinNotifier.post(.stateChanged)

                for await event in captureStream {
                    if Task.isCancelled || self.activeDictationToken != sessionToken { break }
                    switch event {
                    case .chunk(let chunk):
                        recordedSamples.append(contentsOf: chunk.samples)
                        vadContinuation.yield(chunk.samples)
                        self.publishAudioLevelThrottled(chunk.level)
                    case .interrupted, .routeChanged:
                        break
                    }
                }

                self.isOwningMicrophone = false
                try Task.checkCancellation()
                guard self.activeDictationToken == sessionToken else {
                    throw CancellationError()
                }

                self.dictationState = .transcribing
                self.bridgeStore.updateSessionState { state in
                    state.status = .transcribing
                    state.audioLevel = 0
                }
                KeyboardDarwinNotifier.post(.stateChanged)

                vadContinuation.finish()
                await ingestTask.value

                let finishStart = ProcessInfo.processInfo.systemUptime
                let finalText = try await pipeline.finish()
                let pipelineInferenceMs = await pipeline.totalInferenceDurationMs
                let fallbackInferenceMs = max(0, Int(((ProcessInfo.processInfo.systemUptime - finishStart) * 1000.0).rounded()))
                let inferenceDurationMs = pipelineInferenceMs > 0 ? pipelineInferenceMs : fallbackInferenceMs

                guard self.activeDictationToken == sessionToken else {
                    throw CancellationError()
                }

                self.activeLivePipeline = nil
                self.activeVADIngestTask = nil

                let trimmed = finalText.trimmingCharacters(in: .whitespacesAndNewlines)
                let durationMs = WAVCodec.durationMilliseconds(
                    sampleCount: recordedSamples.count,
                    sampleRate: config.sampleRate
                )

                if !trimmed.isEmpty {
                    self.lastDictatedTranscript = trimmed
                    self.bridgeStore.publishTranscript(trimmed)
                    self.dictationState = .ready

                    let record = TranscriptionRecord(
                        transcript: trimmed,
                        source: .mic,
                        durationMs: durationMs,
                        modelId: config.id,
                        modelVersion: config.version
                    )
                    try? await self.historyStore.add(record)
                    await self.onHistoryUpdated?()
                } else {
                    self.dictationState = .idle
                    self.bridgeStore.updateSessionState { state in
                        state.status = .idle
                        state.audioLevel = 0
                    }
                }

                self.telemetryClient.track(
                    .transcription(
                        TelemetryEvent.TranscriptionPayload(
                            modelId: config.id,
                            modelVersion: config.version,
                            platform: TelemetryEvent.iosPlatform,
                            appVersion: self.appVersion,
                            source: .mic,
                            audioDurationMs: durationMs,
                            inferenceDurationMs: inferenceDurationMs
                        )
                    )
                )

                self.pendingStopRequested = false
                self.activeDictationToken = nil
                self.activeDictationTask = nil

                KeyboardDarwinNotifier.post(.stateChanged)

                if !self.isWarmSessionActive && !self.isForegroundCaptureActive {
                    self.micService.stopCapture(deactivateSession: true)
                }
            } catch is CancellationError {
                vadContinuation.finish()
                vadIngestTask?.cancel()
                if let livePipeline {
                    await livePipeline.cancel()
                }
                if self.activeDictationToken == sessionToken {
                    if self.isOwningMicrophone {
                        self.isOwningMicrophone = false
                        self.releaseMicrophoneCapture()
                    }
                    self.pendingStopRequested = false
                    self.activeDictationToken = nil
                    self.activeDictationTask = nil
                    self.activeLivePipeline = nil
                    self.activeVADIngestTask = nil
                    self.dictationState = .idle
                    self.bridgeStore.updateSessionState { state in
                        state.status = .idle
                        state.audioLevel = 0
                        state.errorMessage = nil
                    }
                    KeyboardDarwinNotifier.post(.stateChanged)
                }
            } catch {
                vadContinuation.finish()
                vadIngestTask?.cancel()
                if let livePipeline {
                    await livePipeline.cancel()
                }
                if self.activeDictationToken == sessionToken {
                    if self.isOwningMicrophone {
                        self.isOwningMicrophone = false
                        self.releaseMicrophoneCapture()
                    }
                    self.pendingStopRequested = false
                    self.activeDictationToken = nil
                    self.activeDictationTask = nil
                    self.activeLivePipeline = nil
                    self.activeVADIngestTask = nil
                    self.handleDictationFailure(error)
                }
            }
        }
    }

    public func stopKeyboardDictation() {
        switch dictationState {
        case .starting:
            pendingStopRequested = true
            cancelKeyboardDictation(restartKeepAlive: false)
        case .listening:
            pendingStopRequested = true
            if isOwningMicrophone {
                isOwningMicrophone = false
                releaseMicrophoneCapture()
            }
        case .idle, .transcribing, .ready, .error:
            break
        }
    }

    public func cancelKeyboardDictation(restartKeepAlive: Bool = true) {
        _ = restartKeepAlive
        pendingStopRequested = false
        activeDictationToken = nil
        if isOwningMicrophone {
            isOwningMicrophone = false
            releaseMicrophoneCapture()
        }
        activeDictationTask?.cancel()
        activeDictationTask = nil
        activeVADIngestTask?.cancel()
        activeVADIngestTask = nil
        if let pipeline = activeLivePipeline {
            activeLivePipeline = nil
            Task {
                await pipeline.cancel()
            }
        }
        dictationState = .idle
        bridgeStore.updateSessionState { state in
            state.status = .idle
            state.audioLevel = 0
            state.errorMessage = nil
        }
        KeyboardDarwinNotifier.post(.stateChanged)
    }

    // MARK: - Interruption & Error Classification

    internal static let backgroundAudioSessionOSStatusCodes: Set<Int> = [
        561_015_905, // '!pla' AVAudioSession.ErrorCode.cannotStartPlaying
        561_145_187, // '!rec' AVAudioSession.ErrorCode.cannotStartRecording
        560_557_684, // '!int' AVAudioSession.ErrorCode.cannotInterruptOthers
        561_017_449, // '!pri' AVAudioSession.ErrorCode.insufficientPriority
        560_030_580, // '!act' AVAudioSession.ErrorCode.sessionNotActive
        1_651_864_441, // 'busy' AVAudioSession.ErrorCode.isBusy
        1_936_290_409, // 'siri' AVAudioSession.ErrorCode.siriIsRecording
    ]

    /// Returns true when an error indicates iOS blocked or interrupted background audio capture
    /// (such as `OSStatus 561015905`, `561145187`, `560557684`, or an AVFAudio start error).
    internal static func isBackgroundAudioSessionError(_ error: Error) -> Bool {
        if let micError = error as? MicrophoneCaptureError {
            switch micError {
            case .audioFormatUnavailable, .engineStartFailed:
                return true
            case .permissionDenied, .converterCreationFailed:
                return false
            }
        }

        let nsError = error as NSError
        if backgroundAudioSessionOSStatusCodes.contains(nsError.code) {
            return true
        }
        if nsError.domain == NSOSStatusErrorDomain || nsError.domain == "com.apple.coreaudio.avfaudio" {
            return true
        }
        if let underlying = nsError.userInfo[NSUnderlyingErrorKey] as? Error {
            return isBackgroundAudioSessionError(underlying)
        }
        return false
    }

    /// Maps a keyboard dictation error to concise user-facing copy and reports whether the
    /// warm session must be invalidated so the next keyboard mic tap reopens Komz.
    internal static func userFacingError(
        for error: Error,
        language: AppLanguage = KomzStrings.activeLanguage
    ) -> (message: String, shouldInvalidateWarmSession: Bool) {
        if isBackgroundAudioSessionError(error) {
            return (
                KomzStrings.override("keyboard.error.session_expired", language: language),
                true
            )
        }
        return (error.localizedDescription, false)
    }

    internal func handleDictationFailure(_ error: Error) {
        let mapped = Self.userFacingError(for: error)
        if mapped.shouldInvalidateWarmSession {
            warmTickerTask?.cancel()
            warmTickerTask = nil
            warmSessionExpiresAt = nil
            warmSessionRemainingSeconds = 0
            micService.stopWarmStandby(deactivateSession: false)
        }

        dictationState = .error
        bridgeStore.updateSessionState { state in
            state.status = .error
            state.audioLevel = 0
            state.errorMessage = mapped.message
            if mapped.shouldInvalidateWarmSession {
                state.warmSessionExpiresAt = nil
            }
        }
        KeyboardDarwinNotifier.post(.stateChanged)
    }

    internal func handleWarmStandbyInterrupted() {
        warmTickerTask?.cancel()
        warmTickerTask = nil
        warmSessionExpiresAt = nil
        warmSessionRemainingSeconds = 0
        bridgeStore.updateSessionState { state in
            state.warmSessionExpiresAt = nil
        }
        KeyboardDarwinNotifier.post(.stateChanged)
    }

    // MARK: - Private Helpers

    private func releaseMicrophoneCapture() {
        if micService.isWarmStandbyRunning && isWarmSessionActive {
            micService.detachWarmCaptureStream()
        } else {
            micService.stopCapture(deactivateSession: !isWarmSessionActive && !isForegroundCaptureActive)
        }
    }

    private func startObservingKeyboardSignals() {
        darwinNotifier.stopObservingAll()

        darwinNotifier.observe(.startDictation) { [weak self] in
            Task { @MainActor [weak self] in
                self?.startKeyboardDictation()
            }
        }

        darwinNotifier.observe(.stopDictation) { [weak self] in
            Task { @MainActor [weak self] in
                self?.stopKeyboardDictation()
            }
        }

        darwinNotifier.observe(.cancelDictation) { [weak self] in
            Task { @MainActor [weak self] in
                self?.cancelKeyboardDictation()
            }
        }
    }

    private func extendWarmSessionDeadline() {
        guard warmSessionDuration != .off else {
            warmSessionExpiresAt = nil
            warmSessionRemainingSeconds = 0
            bridgeStore.updateSessionState { state in
                state.warmSessionExpiresAt = nil
            }
            return
        }
        let expires = Date().addingTimeInterval(warmSessionDuration.seconds)
        warmSessionExpiresAt = expires
        warmSessionRemainingSeconds = warmSessionDuration.seconds
        bridgeStore.updateSessionState { state in
            state.warmSessionExpiresAt = expires
        }
        startWarmCountdownTicker()
    }

    private func startWarmCountdownTicker() {
        warmTickerTask?.cancel()
        warmTickerTask = Task { @MainActor [weak self] in
            while !Task.isCancelled {
                guard let self, let expires = self.warmSessionExpiresAt else { break }
                let remaining = expires.timeIntervalSinceNow
                if remaining <= 0 {
                    self.stopWarmSession()
                    break
                }
                self.warmSessionRemainingSeconds = remaining
                try? await Task.sleep(for: .seconds(1))
            }
        }
    }

    private func publishAudioLevelThrottled(_ level: Float) {
        let now = ProcessInfo.processInfo.systemUptime
        guard now - lastLevelPublishUptime >= 0.16 else { return }
        lastLevelPublishUptime = now
        bridgeStore.updateSessionState { state in
            state.audioLevel = level
        }
        KeyboardDarwinNotifier.post(.stateChanged)
    }

    private func detectKeyboardEnabledInSystem() -> Bool {
        if let keyboards = UserDefaults.standard.stringArray(forKey: "AppleKeyboards"),
           keyboards.contains(where: { $0.contains(KeyboardBridgeConstants.keyboardExtensionBundleIdentifier) }) {
            return true
        }
        if let heartbeat = lastHeartbeat, heartbeat.isRecentlySeen() {
            return true
        }
        return false
    }
}
