import Foundation
import KomzCore
import Observation
import SwiftUI

public enum TranscriptionPhase: Equatable, Sendable {
    case idle
    case loadingModel
    case recording
    case importing(progress: Double)
    case finalizing
    case result
    case error(String)

    public var isWorking: Bool {
        switch self {
        case .loadingModel, .recording, .importing, .finalizing:
            return true
        case .idle, .result, .error:
            return false
        }
    }
}

private final class AtomicTelemetryFlag: @unchecked Sendable {
    private let lock = NSLock()
    private var _value: Bool

    init(_ initialValue: Bool) {
        self._value = initialValue
    }

    var value: Bool {
        lock.lock()
        defer { lock.unlock() }
        return _value
    }

    func set(_ newValue: Bool) {
        lock.lock()
        _value = newValue
        lock.unlock()
    }
}

@MainActor
@Observable
public final class AppState {
    private static let onboardingCompletedKey = "komz.onboardingCompleted"
    private static let appearanceKey = "komz.appAppearance"
    private static let languageKey = "komz.appLanguage"
    public static let telemetryEnabledKey = TelemetryClient.preferenceKey

    public let configuration: AppConfiguration
    public let telemetryClient: TelemetryClient
    public let modelManager: ModelDownloadManager
    public let historyStore: TranscriptionHistoryStore
    public let feedbackService: FeedbackService
    public let asrEngine: SherpaOnnxASREngine
    public let micService: MicrophoneCaptureService
    public let fileImporter: AudioFileImporter
    public let keyboardController: KeyboardWarmSessionController

    private let userDefaults: UserDefaults
    private let telemetryEnabledFlag: AtomicTelemetryFlag
    private var shouldPublishNextRecordingToKeyboard = false

    public var telemetryEnabled: Bool {
        didSet {
            userDefaults.set(telemetryEnabled, forKey: Self.telemetryEnabledKey)
            telemetryEnabledFlag.set(telemetryEnabled)
        }
    }

    public static func readTelemetryEnabled(from userDefaults: UserDefaults = .standard) -> Bool {
        guard userDefaults.object(forKey: telemetryEnabledKey) != nil else {
            return true
        }
        return userDefaults.bool(forKey: telemetryEnabledKey)
    }

    public var hasCompletedOnboarding: Bool {
        didSet {
            UserDefaults.standard.set(hasCompletedOnboarding, forKey: Self.onboardingCompletedKey)
        }
    }

    public var appearance: AppAppearance {
        didSet {
            UserDefaults.standard.set(appearance.rawValue, forKey: Self.appearanceKey)
        }
    }

    public var language: AppLanguage {
        didSet {
            UserDefaults.standard.set(language.rawValue, forKey: Self.languageKey)
            keyboardController.syncLanguage(language)
        }
    }

    public enum MainTab: Hashable, Sendable {
        case transcribe
        case history
        case settings
    }

    public var selectedTab: MainTab = .transcribe
    public var isShowingKeyboardSetup: Bool = false
    public private(set) var lastHandledDeepLink: KeyboardDeepLink?

    public var phase: TranscriptionPhase = .idle
    public var committedTranscript: String = ""
    public var provisionalTranscript: String = ""
    public var currentTranscript: String = ""
    public var isSpeechActive: Bool = false
    public var liveAudioLevel: Float = 0
    public var elapsedSeconds: TimeInterval = 0
    public var lastCompletedRecord: TranscriptionRecord?
    public var lastSessionAudioSamples: [Float]?
    public var historyRecords: [TranscriptionRecord] = []
    public var toastMessage: String?
    public var importedFileName: String?

    private var activeRecordingTask: Task<Void, Never>?
    private var activeRecordingToken: UUID?
    private var isOwningForegroundMicrophone = false
    private var activeImportTask: Task<Void, Never>?
    private var timerTask: Task<Void, Never>?
    private var activeVADIngestTask: Task<Void, Never>?
    private var activeLiveUIUpdateTask: Task<Void, Never>?
    private var activeLivePipeline: LiveTranscriptionPipeline?
    private var activeBatchPipeline: VADSegmentationPipeline?
    private var recordedSamples: [Float] = []
    private var recordingStartDate: Date?
    private var loadedPackIDForUI: String?

    public init(
        configuration: AppConfiguration = AppConfiguration(),
        userDefaults: UserDefaults = .standard,
        telemetryTransport: any HTTPTransportProtocol = URLSessionHTTPTransport(),
        keyboardBridgeStore: KeyboardBridgeStore = KeyboardBridgeStore()
    ) {
        self.configuration = configuration
        self.userDefaults = userDefaults

        let args = ProcessInfo.processInfo.arguments
        let isUITest = args.contains("-UITestOnboarding")
            || args.contains("-UITestMainIdle")
            || args.contains("-UITestRecording")
            || args.contains("-UITestSeedDemo")

        let initialTelemetryEnabled = Self.readTelemetryEnabled(from: userDefaults)
        let flag = AtomicTelemetryFlag(initialTelemetryEnabled)
        self.telemetryEnabledFlag = flag
        self.telemetryEnabled = initialTelemetryEnabled

        let telemetry = TelemetryClient(
            baseURLString: isUITest ? "" : configuration.feedbackURL,
            transport: telemetryTransport,
            isEnabled: { flag.value }
        )
        self.telemetryClient = telemetry

        self.modelManager = ModelDownloadManager(
            baseDirectory: configuration.applicationSupportDirectory,
            buildCatalogURL: configuration.catalogURL,
            fallbackCatalogURL: configuration.fallbackCatalogURL,
            userDefaults: userDefaults,
            telemetryClient: telemetry,
            appVersion: configuration.appVersion
        )

        let history = (try? TranscriptionHistoryStore(baseDirectory: configuration.applicationSupportDirectory))
            ?? (try! TranscriptionHistoryStore(baseDirectory: FileManager.default.temporaryDirectory))
        self.historyStore = history

        let queueStore = (try? FeedbackQueueStore(baseDirectory: configuration.applicationSupportDirectory))
            ?? (try! FeedbackQueueStore(baseDirectory: FileManager.default.temporaryDirectory))
        self.feedbackService = FeedbackService(
            queueStore: queueStore,
            historyStore: history,
            buildFeedbackURL: isUITest ? "" : configuration.feedbackURL,
            appVersion: configuration.appVersion,
            userDefaults: userDefaults
        )

        self.asrEngine = SherpaOnnxASREngine()
        self.micService = MicrophoneCaptureService()
        self.fileImporter = AudioFileImporter()
        self.keyboardController = KeyboardWarmSessionController(
            bridgeStore: keyboardBridgeStore,
            asrEngine: self.asrEngine,
            micService: self.micService,
            modelManager: self.modelManager,
            historyStore: history,
            telemetryClient: telemetry,
            appVersion: configuration.appVersion,
            userDefaults: userDefaults,
            isUITest: isUITest
        )

        if args.contains("-UITestDark") {
            self.appearance = .dark
        } else if args.contains("-UITestLight") {
            self.appearance = .light
        } else {
            self.appearance = AppAppearance(rawValue: UserDefaults.standard.string(forKey: Self.appearanceKey) ?? "") ?? .system
        }

        if args.contains("-UITestFR") {
            self.language = .fr
            UserDefaults.standard.set(AppLanguage.fr.rawValue, forKey: Self.languageKey)
        } else if args.contains("-UITestEN") {
            self.language = .en
            UserDefaults.standard.set(AppLanguage.en.rawValue, forKey: Self.languageKey)
        } else {
            let storedRaw = UserDefaults.standard.string(forKey: Self.languageKey)
            let resolved = AppLanguage.resolve(savedRawValue: storedRaw)
            self.language = resolved
            if let storedRaw, storedRaw.trimmingCharacters(in: .whitespacesAndNewlines).lowercased().hasPrefix("br") {
                UserDefaults.standard.set(resolved.rawValue, forKey: Self.languageKey)
            }
        }

        if args.contains("-UITestOnboarding") {
            self.hasCompletedOnboarding = false
            try? FileManager.default.removeItem(at: self.modelManager.modelsRoot)
            try? FileManager.default.createDirectory(at: self.modelManager.modelsRoot, withIntermediateDirectories: true)
            self.modelManager.reloadInstalledPacks()
        } else if args.contains("-UITestMainIdle") || args.contains("-UITestRecording") || args.contains("-UITestSeedDemo") {
            self.hasCompletedOnboarding = true
        } else {
            let stored = UserDefaults.standard.bool(forKey: Self.onboardingCompletedKey)
            self.hasCompletedOnboarding = stored || !self.modelManager.installedPacks.isEmpty
        }

        self.modelManager.onPackInstalled = { [weak self] installed in
            guard let self else { return }
            self.keyboardController.syncModelMetadata()
            if self.loadedPackIDForUI == installed.id {
                self.loadedPackIDForUI = nil
                Task {
                    await self.asrEngine.unload()
                }
            }
        }

        self.keyboardController.syncLanguage(self.language)
        self.keyboardController.onHistoryUpdated = { [weak self] in
            await self?.reloadHistory()
        }

        if !isUITest {
            PendingDictationIntentStore.shared.register { [weak self] in
                self?.handleDeepLink(KeyboardBridgeConstants.dictateURL)
            }
        }

        if args.contains("-UITestMainIdle") {
            seedDemoEnvironment(mode: .idle)
        } else if args.contains("-UITestRecording") {
            seedDemoEnvironment(mode: .recording)
        } else if args.contains("-UITestSeedDemo") {
            seedDemoEnvironment(mode: .result)
        } else {
            Task {
                await reloadHistory()
                await modelManager.refreshCatalogIfConfigured()
            }
        }
    }

    public func reloadHistory() async {
        historyRecords = await historyStore.allRecords()
        if let currentID = lastCompletedRecord?.id,
           let refreshed = historyRecords.first(where: { $0.id == currentID }) {
            lastCompletedRecord = refreshed
        }
    }

    public func showToast(_ message: String) {
        toastMessage = message
        Task {
            try? await Task.sleep(for: .seconds(2.5))
            if toastMessage == message {
                toastMessage = nil
            }
        }
    }

    public func resetForNewRecording() {
        cancelOngoingWork()
        committedTranscript = ""
        provisionalTranscript = ""
        currentTranscript = ""
        isSpeechActive = false
        liveAudioLevel = 0
        elapsedSeconds = 0
        lastCompletedRecord = nil
        lastSessionAudioSamples = nil
        importedFileName = nil
        recordedSamples.removeAll()
        phase = .idle
    }

    @discardableResult
    public func handleDeepLink(_ url: URL) -> Bool {
        guard let route = KeyboardDeepLink.parse(url) else {
            return false
        }
        lastHandledDeepLink = route
        hasCompletedOnboarding = true

        switch route {
        case .setup:
            isShowingKeyboardSetup = true
            keyboardController.refreshStatus()
            return true

        case .dictate:
            isShowingKeyboardSetup = false
            selectedTab = .transcribe
            keyboardController.activateWarmSession(andStartDictation: false)
            if modelManager.activePack != nil {
                shouldPublishNextRecordingToKeyboard = true
                startRecording()
            } else {
                phase = .error(KomzStrings.override("keyboard.error.no_model"))
            }
            return true
        }
    }

    public func toggleRecording() {
        if phase == .recording {
            stopRecording()
        } else if !phase.isWorking {
            startRecording()
        }
    }

    public func startRecording() {
        guard let activePack = modelManager.activePack else {
            phase = .error(KomzStrings.text("errors.model_load_failed.body"))
            return
        }

        cancelOngoingWork()
        committedTranscript = ""
        provisionalTranscript = ""
        currentTranscript = ""
        isSpeechActive = false
        liveAudioLevel = 0
        elapsedSeconds = 0
        lastCompletedRecord = nil
        lastSessionAudioSamples = nil
        recordedSamples.removeAll()
        phase = .loadingModel

        let sessionToken = UUID()
        activeRecordingToken = sessionToken

        activeRecordingTask = Task {
            let (vadStream, vadContinuation) = AsyncStream<[Float]>.makeStream(bufferingPolicy: .unbounded)
            let (uiStream, uiContinuation) = AsyncStream<LiveTranscriptSnapshot>.makeStream(bufferingPolicy: .bufferingNewest(1))
            var livePipeline: LiveTranscriptionPipeline?
            var vadIngestTask: Task<Void, Never>?
            var uiUpdateTask: Task<Void, Never>?

            do {
                let (pipeline, config) = try await prepareLivePipeline(
                    for: activePack,
                    onUpdate: { @Sendable snapshot in
                        uiContinuation.yield(snapshot)
                    }
                )
                livePipeline = pipeline
                self.activeLivePipeline = pipeline

                let updateTask = Task { @MainActor [weak self] in
                    for await snapshot in uiStream {
                        if Task.isCancelled { break }
                        self?.applyLiveSnapshot(snapshot)
                    }
                }
                uiUpdateTask = updateTask
                self.activeLiveUIUpdateTask = updateTask

                // Strictly detached off `@MainActor`: consumes PCM chunks and feeds Silero VAD immediately.
                let ingestTask = Task.detached(priority: .userInitiated) {
                    for await samples in vadStream {
                        if Task.isCancelled { break }
                        await pipeline.ingest(samples: samples)
                    }
                }
                vadIngestTask = ingestTask
                self.activeVADIngestTask = ingestTask

                try Task.checkCancellation()
                guard self.activeRecordingToken == sessionToken else {
                    throw CancellationError()
                }

                self.keyboardController.pauseKeepAliveForForegroundCapture()
                if self.keyboardController.isWarmSessionActive {
                    let granted = await self.micService.requestPermission()
                    self.keyboardController.refreshStatus()
                    guard granted else {
                        throw MicrophoneCaptureError.permissionDenied
                    }
                    self.keyboardController.ensureWarmStandbyRunning()
                }

                try Task.checkCancellation()
                guard self.activeRecordingToken == sessionToken else {
                    throw CancellationError()
                }

                self.isOwningForegroundMicrophone = true
                let captureStream = try await micService.startCapture(mixWithOthers: self.keyboardController.isWarmSessionActive)
                if Task.isCancelled || self.activeRecordingToken != sessionToken {
                    if self.isOwningForegroundMicrophone {
                        self.isOwningForegroundMicrophone = false
                        self.micService.stopCapture(deactivateSession: !self.keyboardController.isWarmSessionActive)
                    }
                    throw CancellationError()
                }

                self.recordingStartDate = Date()
                self.phase = .recording
                self.startTimer()

                // Hot capture loop: zero ASR or VAD awaits — updates audio level & buffer synchronously.
                for await event in captureStream {
                    if Task.isCancelled || self.activeRecordingToken != sessionToken { break }
                    switch event {
                    case .chunk(let chunk):
                        self.liveAudioLevel = chunk.level
                        self.recordedSamples.append(contentsOf: chunk.samples)
                        vadContinuation.yield(chunk.samples)

                    case .interrupted, .routeChanged:
                        break
                    }
                }

                self.isOwningForegroundMicrophone = false
                try Task.checkCancellation()
                guard self.activeRecordingToken == sessionToken else {
                    throw CancellationError()
                }

                self.stopTimer()
                self.liveAudioLevel = 0
                self.isSpeechActive = false
                self.phase = .finalizing

                // Drain trailing audio chunks into VAD before flushing and transcribing final speech.
                vadContinuation.finish()
                await ingestTask.value

                let finishStart = ProcessInfo.processInfo.systemUptime
                let finalText = try await pipeline.finish()
                let pipelineInferenceMs = await pipeline.totalInferenceDurationMs
                let fallbackInferenceMs = max(0, Int(((ProcessInfo.processInfo.systemUptime - finishStart) * 1000.0).rounded()))
                let inferenceDurationMs = pipelineInferenceMs > 0 ? pipelineInferenceMs : fallbackInferenceMs

                uiContinuation.finish()
                await updateTask.value

                guard self.activeRecordingToken == sessionToken else {
                    throw CancellationError()
                }

                self.committedTranscript = finalText
                self.provisionalTranscript = ""
                self.currentTranscript = finalText
                self.isSpeechActive = false
                self.activeRecordingToken = nil
                self.activeRecordingTask = nil
                self.activeLivePipeline = nil
                self.activeVADIngestTask = nil
                self.activeLiveUIUpdateTask = nil

                let samplesSnapshot = self.recordedSamples
                let durationMs = WAVCodec.durationMilliseconds(
                    sampleCount: samplesSnapshot.count,
                    sampleRate: config.sampleRate
                )
                await finalizeSession(
                    transcript: finalText,
                    samples: samplesSnapshot,
                    source: .mic,
                    durationMs: durationMs,
                    inferenceDurationMs: inferenceDurationMs,
                    config: config
                )
            } catch is CancellationError {
                vadContinuation.finish()
                uiContinuation.finish()
                vadIngestTask?.cancel()
                uiUpdateTask?.cancel()
                if let livePipeline {
                    await livePipeline.cancel()
                }
                if self.activeRecordingToken == sessionToken {
                    self.activeRecordingToken = nil
                    self.activeRecordingTask = nil
                    self.stopTimer()
                    if self.isOwningForegroundMicrophone {
                        self.isOwningForegroundMicrophone = false
                        self.micService.stopCapture(deactivateSession: !self.keyboardController.isWarmSessionActive)
                    }
                    self.keyboardController.resumeKeepAliveAfterForegroundCapture()
                    self.liveAudioLevel = 0
                    self.isSpeechActive = false
                    self.provisionalTranscript = ""
                    self.activeLivePipeline = nil
                    self.activeVADIngestTask = nil
                    self.activeLiveUIUpdateTask = nil
                    self.shouldPublishNextRecordingToKeyboard = false
                    self.phase = .idle
                }
            } catch {
                vadContinuation.finish()
                uiContinuation.finish()
                vadIngestTask?.cancel()
                uiUpdateTask?.cancel()
                if let livePipeline {
                    await livePipeline.cancel()
                }
                if self.activeRecordingToken == sessionToken {
                    self.activeRecordingToken = nil
                    self.activeRecordingTask = nil
                    self.stopTimer()
                    if self.isOwningForegroundMicrophone {
                        self.isOwningForegroundMicrophone = false
                        self.micService.stopCapture(deactivateSession: !self.keyboardController.isWarmSessionActive)
                    }
                    self.keyboardController.resumeKeepAliveAfterForegroundCapture()
                    self.liveAudioLevel = 0
                    self.isSpeechActive = false
                    self.provisionalTranscript = ""
                    self.activeLivePipeline = nil
                    self.activeVADIngestTask = nil
                    self.activeLiveUIUpdateTask = nil
                    self.shouldPublishNextRecordingToKeyboard = false
                    self.phase = .error(error.localizedDescription)
                }
            }
        }
    }

    public func stopRecording() {
        guard phase == .recording else { return }
        if isOwningForegroundMicrophone {
            isOwningForegroundMicrophone = false
            micService.stopCapture(deactivateSession: !keyboardController.isWarmSessionActive)
        }
    }

    public func importAudioFile(url: URL) {
        guard let activePack = modelManager.activePack else {
            phase = .error(KomzStrings.text("errors.model_load_failed.body"))
            return
        }

        cancelOngoingWork()
        committedTranscript = ""
        provisionalTranscript = ""
        currentTranscript = ""
        isSpeechActive = false
        liveAudioLevel = 0
        elapsedSeconds = 0
        lastCompletedRecord = nil
        lastSessionAudioSamples = nil
        importedFileName = url.lastPathComponent
        phase = .loadingModel

        let importer = fileImporter
        activeImportTask = Task {
            do {
                let (pipeline, config) = try await prepareBatchPipeline(for: activePack)
                self.activeBatchPipeline = pipeline
                self.phase = .importing(progress: 0.02)

                let samples = try await importer.decodeTo16kHzMono(url: url) { @Sendable progress in
                    Task { @MainActor [weak self] in
                        self?.phase = .importing(progress: progress)
                    }
                }

                let inferenceStart = ProcessInfo.processInfo.systemUptime
                let finalText = try await pipeline.transcribeBatch(
                    samples: samples,
                    onProgress: { @Sendable batchProgress in
                        let mapped = 0.4 + batchProgress * 0.6
                        Task { @MainActor [weak self] in
                            self?.phase = .importing(progress: mapped)
                        }
                    },
                    onSegment: { @Sendable update in
                        Task { @MainActor [weak self] in
                            self?.committedTranscript = update.fullText
                            self?.provisionalTranscript = ""
                            self?.currentTranscript = update.fullText
                        }
                    }
                )
                let inferenceDurationMs = max(0, Int(((ProcessInfo.processInfo.systemUptime - inferenceStart) * 1000.0).rounded()))

                self.committedTranscript = finalText
                self.provisionalTranscript = ""
                self.currentTranscript = finalText
                self.activeBatchPipeline = nil
                let durationMs = WAVCodec.durationMilliseconds(
                    sampleCount: samples.count,
                    sampleRate: config.sampleRate
                )
                await finalizeSession(
                    transcript: finalText,
                    samples: samples,
                    source: .import,
                    durationMs: durationMs,
                    inferenceDurationMs: inferenceDurationMs,
                    config: config
                )
            } catch is CancellationError {
                self.activeBatchPipeline = nil
                self.phase = .idle
            } catch {
                self.activeBatchPipeline = nil
                self.phase = .error(error.localizedDescription)
            }
        }
    }

    public func cancelOngoingWork() {
        let hadActiveRecording = activeRecordingTask != nil || isOwningForegroundMicrophone
        stopTimer()
        if isOwningForegroundMicrophone {
            isOwningForegroundMicrophone = false
            micService.stopCapture(deactivateSession: !keyboardController.isWarmSessionActive)
        }
        activeRecordingToken = nil
        activeRecordingTask?.cancel()
        activeRecordingTask = nil
        activeImportTask?.cancel()
        activeImportTask = nil
        activeVADIngestTask?.cancel()
        activeVADIngestTask = nil
        activeLiveUIUpdateTask?.cancel()
        activeLiveUIUpdateTask = nil
        if let livePipeline = activeLivePipeline {
            activeLivePipeline = nil
            Task {
                await livePipeline.cancel()
            }
        }
        activeBatchPipeline = nil
        if hadActiveRecording {
            keyboardController.resumeKeepAliveAfterForegroundCapture(allowStart: false)
        }
    }

    public func switchActivePack(id: String) {
        modelManager.setActivePack(id: id)
        keyboardController.syncModelMetadata()
        if loadedPackIDForUI != id {
            loadedPackIDForUI = nil
            Task {
                await asrEngine.unload()
            }
        }
    }

    public func deleteInstalledPack(id: String) throws {
        if loadedPackIDForUI == id {
            loadedPackIDForUI = nil
            Task {
                await asrEngine.unload()
            }
        }
        try modelManager.deleteInstalledPack(id: id)
        keyboardController.syncModelMetadata()
    }

    public func deleteHistoryRecord(id: UUID) async {
        try? await historyStore.delete(id: id)
        if lastCompletedRecord?.id == id {
            lastCompletedRecord = nil
            lastSessionAudioSamples = nil
        }
        await reloadHistory()
    }

    public func deleteAllHistory() async {
        try? await historyStore.deleteAll()
        lastCompletedRecord = nil
        lastSessionAudioSamples = nil
        await reloadHistory()
    }

    public func onScenePhaseChanged(_ scenePhase: ScenePhase) {
        switch scenePhase {
        case .active:
            feedbackService.onAppDidBecomeActive()
            keyboardController.refreshStatus()
            keyboardController.syncModelMetadata()
            let args = ProcessInfo.processInfo.arguments
            let isUITest = args.contains("-UITestOnboarding")
                || args.contains("-UITestMainIdle")
                || args.contains("-UITestRecording")
                || args.contains("-UITestSeedDemo")
            if !isUITest {
                Task {
                    await modelManager.refreshCatalogIfConfigured()
                }
            }

        case .background:
            // When the user returns to another app before stopping a deep-link-launched
            // foreground dictation, detach the foreground capture stream while leaving
            // the warm standby microphone engine running so keyboard dictation works immediately.
            if shouldPublishNextRecordingToKeyboard && (phase == .loadingModel || phase == .recording) {
                shouldPublishNextRecordingToKeyboard = false
                stopTimer()
                if isOwningForegroundMicrophone {
                    isOwningForegroundMicrophone = false
                    if micService.isWarmStandbyRunning {
                        micService.detachWarmCaptureStream()
                    } else {
                        micService.stopCapture(deactivateSession: !keyboardController.isWarmSessionActive)
                    }
                }
                activeRecordingToken = nil
                activeRecordingTask?.cancel()
                activeRecordingTask = nil
                activeVADIngestTask?.cancel()
                activeVADIngestTask = nil
                activeLiveUIUpdateTask?.cancel()
                activeLiveUIUpdateTask = nil
                if let livePipeline = activeLivePipeline {
                    activeLivePipeline = nil
                    Task {
                        await livePipeline.cancel()
                    }
                }
                liveAudioLevel = 0
                isSpeechActive = false
                provisionalTranscript = ""
                phase = .idle
                keyboardController.resumeKeepAliveAfterForegroundCapture(allowStart: false)
            }

        case .inactive:
            break

        @unknown default:
            break
        }
    }

    private func applyLiveSnapshot(_ snapshot: LiveTranscriptSnapshot) {
        committedTranscript = snapshot.committedText
        provisionalTranscript = snapshot.provisionalText
        currentTranscript = snapshot.combinedText
        isSpeechActive = snapshot.isSpeechActive
    }

    private func prepareLivePipeline(
        for pack: InstalledModelPack,
        onUpdate: @escaping @Sendable (LiveTranscriptSnapshot) -> Void
    ) async throws -> (LiveTranscriptionPipeline, ModelPackConfig) {
        guard let vadURL = SherpaOnnxVADEngine.bundledModelURL() else {
            throw SherpaOnnxEngineError.vadModelNotFound
        }
        let config = try await asrEngine.loadModel(at: pack.directory)
        loadedPackIDForUI = pack.id
        let vad = try SherpaOnnxVADEngine(modelURL: vadURL, settings: .liveDictation)
        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asrEngine,
            sampleRate: config.sampleRate,
            onUpdate: onUpdate
        )
        return (pipeline, config)
    }

    private func prepareBatchPipeline(for pack: InstalledModelPack) async throws -> (VADSegmentationPipeline, ModelPackConfig) {
        guard let vadURL = SherpaOnnxVADEngine.bundledModelURL() else {
            throw SherpaOnnxEngineError.vadModelNotFound
        }
        let config = try await asrEngine.loadModel(at: pack.directory)
        loadedPackIDForUI = pack.id
        let vad = try SherpaOnnxVADEngine(modelURL: vadURL, settings: .batchImport)
        let pipeline = VADSegmentationPipeline(vad: vad, asr: asrEngine, sampleRate: config.sampleRate)
        return (pipeline, config)
    }

    private func finalizeSession(
        transcript: String,
        samples: [Float],
        source: TranscriptionSource,
        durationMs: Int,
        inferenceDurationMs: Int,
        config: ModelPackConfig
    ) async {
        let record = TranscriptionRecord(
            transcript: transcript,
            source: source,
            durationMs: durationMs,
            modelId: config.id,
            modelVersion: config.version
        )
        if !transcript.isEmpty {
            try? await historyStore.add(record)
            await reloadHistory()
        }
        telemetryClient.track(
            .transcription(
                TelemetryEvent.TranscriptionPayload(
                    modelId: config.id,
                    modelVersion: config.version,
                    platform: TelemetryEvent.iosPlatform,
                    appVersion: configuration.appVersion,
                    source: source,
                    audioDurationMs: durationMs,
                    inferenceDurationMs: inferenceDurationMs
                )
            )
        )
        lastCompletedRecord = record
        lastSessionAudioSamples = samples
        phase = .result

        if source == .mic && shouldPublishNextRecordingToKeyboard {
            shouldPublishNextRecordingToKeyboard = false
            let trimmed = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                keyboardController.bridgeStore.publishTranscript(trimmed)
                KeyboardDarwinNotifier.post(.stateChanged)
            }
        }
        keyboardController.resumeKeepAliveAfterForegroundCapture()
    }

    private func startTimer() {
        stopTimer()
        timerTask = Task { [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .milliseconds(100))
                guard let self, let start = self.recordingStartDate else { break }
                self.elapsedSeconds = Date().timeIntervalSince(start)
            }
        }
    }

    private func stopTimer() {
        timerTask?.cancel()
        timerTask = nil
    }

    private enum DemoSeedMode {
        case idle
        case recording
        case result
    }

    private func seedDemoEnvironment(mode: DemoSeedMode) {
        let demoPackDir = modelManager.modelsRoot.appendingPathComponent(PackDisplayHelper.lightPackID, isDirectory: true)
        let fm = FileManager.default
        try? fm.createDirectory(at: demoPackDir, withIntermediateDirectories: true)
        for filename in ModelPackContract.requiredFilenames {
            let fileURL = demoPackDir.appendingPathComponent(filename)
            if !fm.fileExists(atPath: fileURL.path) {
                try? Data("demo".utf8).write(to: fileURL)
            }
        }
        if let lightDescriptor = modelManager.catalog.packs.first(where: { $0.id == PackDisplayHelper.lightPackID }) {
            try? ModelPackConfig.fromCatalogPack(lightDescriptor).write(to: demoPackDir)
        }
        modelManager.reloadInstalledPacks()
        modelManager.setActivePack(id: PackDisplayHelper.lightPackID)

        let args = ProcessInfo.processInfo.arguments
        feedbackService.hasAcceptedConsent = args.contains("-UITestConsentAccepted")

        let record1 = TranscriptionRecord(
            createdAt: Date(),
            transcript: "Demat deoc’h, emañ an amzer brav hiziv e porzh Brest. Mont a ra Komz en-dro hep Internet zoken.",
            source: .mic,
            durationMs: 18_000,
            modelId: PackDisplayHelper.lightPackID,
            modelVersion: "4.0",
            feedbackState: .queued
        )
        let record2 = TranscriptionRecord(
            createdAt: Date().addingTimeInterval(-86_400),
            transcript: "Emvod ar gevredigezh sevenadurel : soñjal da gadarnaat ar sal evit Yaou da noz.",
            source: .import,
            durationMs: 154_000,
            modelId: PackDisplayHelper.lightPackID,
            modelVersion: "4.0"
        )
        let record3 = TranscriptionRecord(
            createdAt: Date().addingTimeInterval(-86_400 * 5),
            transcript: "Roll evit marc’had ar Sadorn : bara gwinizh-du, sistr dous ha sivi Plougastell.",
            source: .mic,
            durationMs: 41_000,
            modelId: PackDisplayHelper.lightPackID,
            modelVersion: "4.0"
        )
        historyRecords = [record1, record2, record3]

        Task {
            try? await historyStore.deleteAll()
            try? await historyStore.add(record3)
            try? await historyStore.add(record2)
            try? await historyStore.add(record1)
            await reloadHistory()
        }

        switch mode {
        case .idle:
            phase = .idle
            committedTranscript = ""
            provisionalTranscript = ""
            currentTranscript = ""
            isSpeechActive = false
            liveAudioLevel = 0
            elapsedSeconds = 0

        case .recording:
            phase = .recording
            committedTranscript = "Demat deoc’h, emañ an amzer brav hiziv e porzh Brest."
            provisionalTranscript = "Mont a ra Komz en-dro"
            currentTranscript = "Demat deoc’h, emañ an amzer brav hiziv e porzh Brest. Mont a ra Komz en-dro"
            isSpeechActive = true
            liveAudioLevel = 0.65
            elapsedSeconds = 24

        case .result:
            phase = .result
            committedTranscript = record1.transcript
            provisionalTranscript = ""
            currentTranscript = record1.transcript
            isSpeechActive = false
            lastCompletedRecord = record1
            lastSessionAudioSamples = [Float](repeating: 0.05, count: 16_000)
        }
    }
}
