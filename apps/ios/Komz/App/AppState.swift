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

@MainActor
@Observable
public final class AppState {
    private static let onboardingCompletedKey = "komz.onboardingCompleted"
    private static let appearanceKey = "komz.appAppearance"

    public let configuration: AppConfiguration
    public let modelManager: ModelDownloadManager
    public let historyStore: TranscriptionHistoryStore
    public let feedbackService: FeedbackService
    public let asrEngine: SherpaOnnxASREngine
    public let micService: MicrophoneCaptureService
    public let fileImporter: AudioFileImporter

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

    public var phase: TranscriptionPhase = .idle
    public var currentTranscript: String = ""
    public var liveAudioLevel: Float = 0
    public var elapsedSeconds: TimeInterval = 0
    public var lastCompletedRecord: TranscriptionRecord?
    public var lastSessionAudioSamples: [Float]?
    public var historyRecords: [TranscriptionRecord] = []
    public var toastMessage: String?
    public var importedFileName: String?

    private var activeRecordingTask: Task<Void, Never>?
    private var activeImportTask: Task<Void, Never>?
    private var timerTask: Task<Void, Never>?
    private var activePipeline: VADSegmentationPipeline?
    private var recordedSamples: [Float] = []
    private var recordingStartDate: Date?
    private var loadedPackIDForUI: String?

    public init(configuration: AppConfiguration = AppConfiguration()) {
        self.configuration = configuration
        self.modelManager = ModelDownloadManager(
            baseDirectory: configuration.applicationSupportDirectory,
            buildCatalogURL: configuration.catalogURL
        )

        let history = (try? TranscriptionHistoryStore(baseDirectory: configuration.applicationSupportDirectory))
            ?? (try! TranscriptionHistoryStore(baseDirectory: FileManager.default.temporaryDirectory))
        self.historyStore = history

        let queueStore = (try? FeedbackQueueStore(baseDirectory: configuration.applicationSupportDirectory))
            ?? (try! FeedbackQueueStore(baseDirectory: FileManager.default.temporaryDirectory))
        self.feedbackService = FeedbackService(
            queueStore: queueStore,
            historyStore: history,
            buildFeedbackURL: configuration.feedbackURL,
            appVersion: configuration.appVersion
        )

        self.asrEngine = SherpaOnnxASREngine()
        self.micService = MicrophoneCaptureService()
        self.fileImporter = AudioFileImporter()
        self.appearance = AppAppearance(rawValue: UserDefaults.standard.string(forKey: Self.appearanceKey) ?? "") ?? .system

        let args = ProcessInfo.processInfo.arguments
        if args.contains("-UITestOnboarding") {
            self.hasCompletedOnboarding = false
        } else if args.contains("-UITestSeedDemo") {
            self.hasCompletedOnboarding = true
        } else {
            let stored = UserDefaults.standard.bool(forKey: Self.onboardingCompletedKey)
            self.hasCompletedOnboarding = stored || !self.modelManager.installedPacks.isEmpty
        }

        if args.contains("-UITestSeedDemo") {
            seedDemoStateForUITests()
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
            try? await Task.sleep(for: .seconds(2.2))
            if toastMessage == message {
                toastMessage = nil
            }
        }
    }

    public func resetForNewRecording() {
        cancelOngoingWork()
        currentTranscript = ""
        liveAudioLevel = 0
        elapsedSeconds = 0
        lastCompletedRecord = nil
        lastSessionAudioSamples = nil
        recordedSamples.removeAll()
        phase = .idle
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
        currentTranscript = ""
        liveAudioLevel = 0
        elapsedSeconds = 0
        lastCompletedRecord = nil
        lastSessionAudioSamples = nil
        recordedSamples.removeAll()
        phase = .loadingModel

        activeRecordingTask = Task {
            do {
                let (pipeline, config) = try await preparePipeline(for: activePack)
                self.activePipeline = pipeline

                let captureStream = try await micService.startCapture()
                self.recordingStartDate = Date()
                self.phase = .recording
                self.startTimer()

                for await event in captureStream {
                    if Task.isCancelled { break }
                    switch event {
                    case .chunk(let chunk):
                        self.liveAudioLevel = chunk.level
                        self.recordedSamples.append(contentsOf: chunk.samples)
                        let updated = try await pipeline.process(samples: chunk.samples) { update in
                            Task { @MainActor [weak self] in
                                self?.currentTranscript = update.fullText
                            }
                        }
                        if !updated.isEmpty {
                            self.currentTranscript = updated
                        }

                    case .interrupted, .routeChanged:
                        break
                    }
                }

                self.stopTimer()
                self.liveAudioLevel = 0
                self.phase = .finalizing

                let finalText = try await pipeline.finish { update in
                    Task { @MainActor [weak self] in
                        self?.currentTranscript = update.fullText
                    }
                }
                self.currentTranscript = finalText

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
                    config: config
                )
            } catch is CancellationError {
                self.stopTimer()
                self.micService.stopCapture()
                self.phase = .idle
            } catch {
                self.stopTimer()
                self.micService.stopCapture()
                self.phase = .error(error.localizedDescription)
            }
        }
    }

    public func stopRecording() {
        guard phase == .recording else { return }
        micService.stopCapture()
    }

    public func importAudioFile(url: URL) {
        guard let activePack = modelManager.activePack else {
            phase = .error(KomzStrings.text("errors.model_load_failed.body"))
            return
        }

        cancelOngoingWork()
        currentTranscript = ""
        liveAudioLevel = 0
        elapsedSeconds = 0
        lastCompletedRecord = nil
        lastSessionAudioSamples = nil
        importedFileName = url.lastPathComponent
        phase = .loadingModel

        let importer = fileImporter
        activeImportTask = Task {
            do {
                let (pipeline, config) = try await preparePipeline(for: activePack)
                self.activePipeline = pipeline
                self.phase = .importing(progress: 0.02)

                let samples = try await importer.decodeTo16kHzMono(url: url) { progress in
                    Task { @MainActor [weak self] in
                        self?.phase = .importing(progress: progress)
                    }
                }

                let finalText = try await pipeline.transcribeBatch(
                    samples: samples,
                    onProgress: { batchProgress in
                        let mapped = 0.4 + batchProgress * 0.6
                        Task { @MainActor [weak self] in
                            self?.phase = .importing(progress: mapped)
                        }
                    },
                    onSegment: { update in
                        Task { @MainActor [weak self] in
                            self?.currentTranscript = update.fullText
                        }
                    }
                )

                self.currentTranscript = finalText
                let durationMs = WAVCodec.durationMilliseconds(
                    sampleCount: samples.count,
                    sampleRate: config.sampleRate
                )
                await finalizeSession(
                    transcript: finalText,
                    samples: samples,
                    source: .import,
                    durationMs: durationMs,
                    config: config
                )
            } catch is CancellationError {
                self.phase = .idle
            } catch {
                self.phase = .error(error.localizedDescription)
            }
        }
    }

    public func cancelOngoingWork() {
        stopTimer()
        micService.stopCapture()
        activeRecordingTask?.cancel()
        activeRecordingTask = nil
        activeImportTask?.cancel()
        activeImportTask = nil
        activePipeline = nil
    }

    public func switchActivePack(id: String) {
        modelManager.setActivePack(id: id)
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
        if scenePhase == .active {
            feedbackService.onAppDidBecomeActive()
        }
    }

    private func preparePipeline(for pack: InstalledModelPack) async throws -> (VADSegmentationPipeline, ModelPackConfig) {
        guard let vadURL = SherpaOnnxVADEngine.bundledModelURL() else {
            throw SherpaOnnxEngineError.vadModelNotFound
        }
        let config = try await asrEngine.loadModel(at: pack.directory)
        loadedPackIDForUI = pack.id
        let vad = try SherpaOnnxVADEngine(modelURL: vadURL)
        let pipeline = VADSegmentationPipeline(vad: vad, asr: asrEngine, sampleRate: config.sampleRate)
        return (pipeline, config)
    }

    private func finalizeSession(
        transcript: String,
        samples: [Float],
        source: TranscriptionSource,
        durationMs: Int,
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
        lastCompletedRecord = record
        lastSessionAudioSamples = samples
        phase = .result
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

    private func seedDemoStateForUITests() {
        // Seed a consistent active Light pack so result & model manager screenshots reflect real state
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

        let demoTranscript = "Demat ! Ceci est une démonstration de Komz, la dictée vocale hors-ligne conçue à Brest."
        let demoRecord = TranscriptionRecord(
            transcript: demoTranscript,
            source: .mic,
            durationMs: 4200,
            modelId: PackDisplayHelper.lightPackID,
            modelVersion: "demo"
        )
        let olderRecord = TranscriptionRecord(
            createdAt: Date().addingTimeInterval(-3600),
            transcript: "Kenavo ar wech all — test d'import audio hors-ligne.",
            source: .import,
            durationMs: 6800,
            modelId: PackDisplayHelper.lightPackID,
            modelVersion: "demo",
            localRating: .good,
            feedbackState: .localOnly
        )
        currentTranscript = demoTranscript
        lastCompletedRecord = demoRecord
        lastSessionAudioSamples = [Float](repeating: 0.05, count: 16_000)
        historyRecords = [demoRecord, olderRecord]
        phase = .result

        Task {
            try? await historyStore.deleteAll()
            try? await historyStore.add(olderRecord)
            try? await historyStore.add(demoRecord)
            await reloadHistory()
        }
    }
}
