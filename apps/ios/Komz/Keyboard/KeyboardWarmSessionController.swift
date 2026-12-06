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
    private var activeVADIngestTask: Task<Void, Never>?
    private var activeLivePipeline: LiveTranscriptionPipeline?
    private var warmTickerTask: Task<Void, Never>?
    private var keepAliveEngine: AVAudioEngine?
    private var keepAlivePlayer: AVAudioPlayerNode?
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
        } else if warmSessionDuration != .off {
            startSilentKeepAliveIfNeeded()
        }
    }

    public func stopWarmSession() {
        if activeDictationTask != nil || isOwningMicrophone || dictationState != .idle {
            cancelKeyboardDictation(restartKeepAlive: false)
        }
        warmTickerTask?.cancel()
        warmTickerTask = nil
        stopSilentKeepAlive()
        warmSessionExpiresAt = nil
        warmSessionRemainingSeconds = 0
        dictationState = .idle
        if !isForegroundCaptureActive {
            try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
        }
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
        stopSilentKeepAlive()
    }

    public func resumeKeepAliveAfterForegroundCapture() {
        isForegroundCaptureActive = false
        if isWarmSessionActive {
            startSilentKeepAliveIfNeeded()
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
        stopSilentKeepAlive()
        extendWarmSessionDeadline()
        pendingStopRequested = false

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

                if self.pendingStopRequested || Task.isCancelled {
                    throw CancellationError()
                }

                self.isOwningMicrophone = true
                let captureStream = try await self.micService.startCapture(mixWithOthers: self.isWarmSessionActive)
                if self.pendingStopRequested || Task.isCancelled {
                    self.isOwningMicrophone = false
                    self.micService.stopCapture(deactivateSession: !self.isWarmSessionActive)
                    throw CancellationError()
                }

                self.dictationState = .listening
                self.bridgeStore.updateSessionState { state in
                    state.status = .listening
                    state.errorMessage = nil
                }
                KeyboardDarwinNotifier.post(.stateChanged)

                for await event in captureStream {
                    if Task.isCancelled { break }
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
                self.activeDictationTask = nil

                KeyboardDarwinNotifier.post(.stateChanged)

                if self.isWarmSessionActive && !self.isForegroundCaptureActive {
                    self.startSilentKeepAliveIfNeeded()
                } else if !self.isForegroundCaptureActive {
                    try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
                }
            } catch is CancellationError {
                vadContinuation.finish()
                vadIngestTask?.cancel()
                if let livePipeline {
                    await livePipeline.cancel()
                }
                if self.isOwningMicrophone {
                    self.isOwningMicrophone = false
                    self.micService.stopCapture(deactivateSession: !self.isWarmSessionActive)
                }
                self.pendingStopRequested = false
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
                if self.isWarmSessionActive && !self.isForegroundCaptureActive {
                    self.startSilentKeepAliveIfNeeded()
                }
            } catch {
                vadContinuation.finish()
                vadIngestTask?.cancel()
                if let livePipeline {
                    await livePipeline.cancel()
                }
                if self.isOwningMicrophone {
                    self.isOwningMicrophone = false
                    self.micService.stopCapture(deactivateSession: !self.isWarmSessionActive)
                }
                self.pendingStopRequested = false
                self.activeDictationTask = nil
                self.activeLivePipeline = nil
                self.activeVADIngestTask = nil
                self.dictationState = .error
                self.bridgeStore.updateSessionState { state in
                    state.status = .error
                    state.audioLevel = 0
                    state.errorMessage = error.localizedDescription
                }
                KeyboardDarwinNotifier.post(.stateChanged)
                if self.isWarmSessionActive && !self.isForegroundCaptureActive {
                    self.startSilentKeepAliveIfNeeded()
                }
            }
        }
    }

    public func stopKeyboardDictation() {
        switch dictationState {
        case .starting:
            pendingStopRequested = true
            cancelKeyboardDictation(restartKeepAlive: true)
        case .listening:
            pendingStopRequested = true
            if isOwningMicrophone {
                isOwningMicrophone = false
                micService.stopCapture(deactivateSession: !isWarmSessionActive)
            }
        case .idle, .transcribing, .ready, .error:
            break
        }
    }

    public func cancelKeyboardDictation(restartKeepAlive: Bool = true) {
        pendingStopRequested = false
        if isOwningMicrophone {
            isOwningMicrophone = false
            micService.stopCapture(deactivateSession: !isWarmSessionActive)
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
        if restartKeepAlive && isWarmSessionActive && !isForegroundCaptureActive {
            startSilentKeepAliveIfNeeded()
        }
    }

    // MARK: - Private Helpers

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

    private func startSilentKeepAliveIfNeeded() {
        guard isWarmSessionActive, keepAliveEngine == nil else { return }

        do {
            let session = AVAudioSession.sharedInstance()
            try session.setCategory(
                .playAndRecord,
                mode: .measurement,
                options: [.defaultToSpeaker, .allowBluetooth, .mixWithOthers]
            )
            try session.setActive(true, options: [])

            guard let format = AVAudioFormat(
                commonFormat: .pcmFormatFloat32,
                sampleRate: 16_000,
                channels: 1,
                interleaved: false
            ),
            let silentBuffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 16_000) else {
                return
            }
            silentBuffer.frameLength = 16_000
            if let data = silentBuffer.floatChannelData?[0] {
                memset(data, 0, Int(silentBuffer.frameLength) * MemoryLayout<Float>.size)
            }

            let engine = AVAudioEngine()
            let player = AVAudioPlayerNode()
            player.volume = 0
            engine.attach(player)
            engine.connect(player, to: engine.mainMixerNode, format: format)
            engine.mainMixerNode.outputVolume = 0
            engine.prepare()
            try engine.start()
            player.scheduleBuffer(silentBuffer, at: nil, options: .loops, completionHandler: nil)
            player.play()

            self.keepAliveEngine = engine
            self.keepAlivePlayer = player
        } catch {
            stopSilentKeepAlive()
        }
    }

    private func stopSilentKeepAlive() {
        keepAlivePlayer?.stop()
        keepAlivePlayer = nil
        keepAliveEngine?.stop()
        keepAliveEngine = nil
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
