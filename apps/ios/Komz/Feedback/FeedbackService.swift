import Foundation
import KomzCore
import Network
import Observation

public enum FeedbackSubmitResult: Sendable, Equatable {
    case savedLocallyOnly
    case uploadedImmediately
    case queuedOffline
    case queuedServerNotConfigured
}

@MainActor
@Observable
public final class FeedbackService {
    private static let clientIDKey = "komz.anonymousClientId"
    private static let consentAcceptedKey = "komz.feedbackConsentAccepted"

    public private(set) var pendingCount: Int = 0
    public private(set) var isSyncing: Bool = false
    public private(set) var isNetworkReachable: Bool = true
    public private(set) var lastSyncNote: String?

    /// Persisted one-time consent flag. Defaults to `false` until the user explicitly accepts.
    /// Can be toggled anytime in Settings. Revoking consent immediately stops uploads and clears pending items.
    public var hasAcceptedConsent: Bool {
        didSet {
            userDefaults.set(hasAcceptedConsent, forKey: Self.consentAcceptedKey)
            if !hasAcceptedConsent {
                Task {
                    await clearPendingQueueAfterConsentRevoked()
                }
            }
        }
    }

    public let buildFeedbackURL: String
    public let appVersion: String
    public let clientID: String

    private let userDefaults: UserDefaults
    private let queueStore: FeedbackQueueStore
    private let uploader: FeedbackUploader
    private let historyStore: TranscriptionHistoryStore
    private let pathMonitor = NWPathMonitor()
    private let monitorQueue = DispatchQueue(label: "io.synapsr.komz.feedbacknetwork")

    public init(
        queueStore: FeedbackQueueStore,
        historyStore: TranscriptionHistoryStore,
        buildFeedbackURL: String = AppConfiguration.defaultFeedbackURL,
        appVersion: String,
        transport: any HTTPTransportProtocol = URLSessionHTTPTransport(),
        userDefaults: UserDefaults = .standard
    ) {
        self.userDefaults = userDefaults
        self.queueStore = queueStore
        self.historyStore = historyStore
        self.uploader = FeedbackUploader(queueStore: queueStore, transport: transport)
        self.buildFeedbackURL = buildFeedbackURL
        self.appVersion = appVersion
        self.hasAcceptedConsent = userDefaults.bool(forKey: Self.consentAcceptedKey)

        if let existing = userDefaults.string(forKey: Self.clientIDKey), !existing.isEmpty {
            self.clientID = existing
        } else {
            let created = UUID().uuidString.lowercased()
            userDefaults.set(created, forKey: Self.clientIDKey)
            self.clientID = created
        }

        Task {
            await refreshPendingCount()
        }
        startNetworkMonitor()
    }

    public var effectiveFeedbackURL: String {
        buildFeedbackURL.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    public var isServerConfigured: Bool {
        !effectiveFeedbackURL.isEmpty
    }

    public func refreshPendingCount() async {
        pendingCount = await queueStore.pendingCount()
    }

    /// Records the user's one-time consent decision and immediately submits the pending feedback.
    public func acceptConsentAndSubmit(
        historyItemID: UUID?,
        rating: FeedbackRating,
        transcript: String,
        correctedText: String? = nil,
        audioSamples16kHz: [Float]?,
        modelID: String,
        modelVersion: String?,
        source: TranscriptionSource,
        durationMs: Int
    ) async throws -> FeedbackSubmitResult {
        hasAcceptedConsent = true
        return try await submitFeedback(
            historyItemID: historyItemID,
            rating: rating,
            transcript: transcript,
            correctedText: correctedText,
            consentAccepted: true,
            audioSamples16kHz: audioSamples16kHz,
            modelID: modelID,
            modelVersion: modelVersion,
            source: source,
            durationMs: durationMs
        )
    }

    /// Submits feedback using the stored one-time consent preference.
    /// If `hasAcceptedConsent` is `false`, nothing leaves the device.
    public func submitUsingStoredConsent(
        historyItemID: UUID?,
        rating: FeedbackRating,
        transcript: String,
        correctedText: String? = nil,
        audioSamples16kHz: [Float]?,
        modelID: String,
        modelVersion: String?,
        source: TranscriptionSource,
        durationMs: Int
    ) async throws -> FeedbackSubmitResult {
        try await submitFeedback(
            historyItemID: historyItemID,
            rating: rating,
            transcript: transcript,
            correctedText: correctedText,
            consentAccepted: hasAcceptedConsent,
            audioSamples16kHz: audioSamples16kHz,
            modelID: modelID,
            modelVersion: modelVersion,
            source: source,
            durationMs: durationMs
        )
    }

    /// Handles a user feedback submission.
    /// - If `consentAccepted` is `false`, ONLY stores the local rating and NOTHING leaves the device.
    /// - If `consentAccepted` is `true`, encodes the 16 kHz mono 16-bit PCM WAV, enqueues it, and attempts upload.
    public func submitFeedback(
        historyItemID: UUID?,
        rating: FeedbackRating,
        transcript: String,
        correctedText: String?,
        consentAccepted: Bool,
        audioSamples16kHz: [Float]?,
        modelID: String,
        modelVersion: String?,
        source: TranscriptionSource,
        durationMs: Int
    ) async throws -> FeedbackSubmitResult {
        let normalizedCorrection: String? = {
            guard let correctedText else { return nil }
            let trimmed = correctedText.trimmingCharacters(in: .whitespacesAndNewlines)
            if trimmed.isEmpty || correctedText == transcript {
                return nil
            }
            return correctedText
        }()

        guard consentAccepted else {
            if let historyItemID {
                try? await historyStore.updateFeedback(
                    recordID: historyItemID,
                    rating: rating,
                    correctedText: normalizedCorrection,
                    state: .localOnly
                )
            }
            return .savedLocallyOnly
        }

        guard let samples = audioSamples16kHz, !samples.isEmpty else {
            throw FeedbackError.missingAudioFile
        }

        let wavData = try WAVCodec.encodePCM16Mono(
            samples: samples,
            sampleRate: WAVCodec.targetSampleRate,
            maxBytes: WAVCodec.maxFeedbackAudioBytes
        )

        let localeID = Locale.current.identifier.replacingOccurrences(of: "_", with: "-")
        let metadata = FeedbackMetadata(
            clientId: clientID,
            rating: rating,
            transcript: transcript,
            correctedText: normalizedCorrection,
            modelId: modelID,
            modelVersion: modelVersion,
            source: source,
            durationMs: durationMs,
            locale: localeID,
            app: FeedbackAppInfo(platform: "ios", version: appVersion),
            consent: FeedbackConsent(accepted: true)
        )

        let queuedItem = try await queueStore.enqueue(
            metadata: metadata,
            audioWAVData: wavData,
            historyItemID: historyItemID
        )

        if let historyItemID {
            try? await historyStore.updateFeedback(
                recordID: historyItemID,
                rating: rating,
                correctedText: normalizedCorrection,
                state: .queued
            )
        }
        await refreshPendingCount()

        guard isServerConfigured else {
            return .queuedServerNotConfigured
        }

        let outcomes = await flushQueueInternal(forceAll: false, requireStoredConsent: false)
        if let outcome = outcomes.first(where: { $0.itemID == queuedItem.id }) {
            switch outcome.status {
            case .uploaded:
                return .uploadedImmediately
            case .skippedServerNotConfigured:
                return .queuedServerNotConfigured
            case .retryScheduled, .droppedPermanent:
                return .queuedOffline
            }
        }
        return .queuedOffline
    }

    @discardableResult
    public func flushQueue(forceAll: Bool = false) async -> [FeedbackUploadOutcome] {
        await flushQueueInternal(forceAll: forceAll, requireStoredConsent: true)
    }

    /// Explicitly removes all queued offline audio/metadata when the user revokes sharing consent.
    public func clearPendingQueueAfterConsentRevoked() async {
        let queued = await queueStore.allItems()
        for item in queued {
            if let historyID = item.historyItemID {
                try? await historyStore.updateFeedbackState(recordID: historyID, state: .localOnly)
            }
        }
        try? await queueStore.clearAll()
        await refreshPendingCount()
    }

    private func flushQueueInternal(
        forceAll: Bool,
        requireStoredConsent: Bool
    ) async -> [FeedbackUploadOutcome] {
        if requireStoredConsent && !hasAcceptedConsent {
            return []
        }
        guard !isSyncing else { return [] }
        isSyncing = true
        defer { isSyncing = false }

        if forceAll {
            try? await queueStore.resetRetryScheduleForAll()
        }

        let outcomes = await uploader.processDueItems(
            feedbackBaseURL: effectiveFeedbackURL,
            forceAll: forceAll
        )

        for outcome in outcomes {
            guard let historyID = outcome.historyItemID else { continue }
            switch outcome.status {
            case .uploaded:
                try? await historyStore.updateFeedbackState(recordID: historyID, state: .sent)
            case .droppedPermanent(let reason):
                try? await historyStore.updateFeedbackState(recordID: historyID, state: .failed(reason))
            case .retryScheduled, .skippedServerNotConfigured:
                try? await historyStore.updateFeedbackState(recordID: historyID, state: .queued)
            }
        }

        await refreshPendingCount()
        return outcomes
    }

    public func onAppDidBecomeActive() {
        guard hasAcceptedConsent else { return }
        Task {
            await flushQueue(forceAll: false)
        }
    }

    private func startNetworkMonitor() {
        pathMonitor.pathUpdateHandler = Self.makePathUpdateHandler { [weak self] reachable in
            Task { @MainActor [weak self] in
                guard let self else { return }
                let wasReachable = self.isNetworkReachable
                self.isNetworkReachable = reachable
                if self.hasAcceptedConsent && reachable && (!wasReachable || self.pendingCount > 0) {
                    await self.flushQueue(forceAll: false)
                }
            }
        }
        pathMonitor.start(queue: monitorQueue)
    }

    internal nonisolated static func makePathUpdateHandler(
        onReachabilityChanged: @escaping @Sendable (Bool) -> Void
    ) -> @Sendable (NWPath) -> Void {
        { path in
            onReachabilityChanged(path.status == .satisfied)
        }
    }
}
