@preconcurrency import AVFoundation
import Foundation
@testable import Komz
import KomzCore
import Network
import XCTest

private final class UncheckedSendableBox<T>: @unchecked Sendable {
    let value: T
    init(_ value: T) { self.value = value }
}

private final class AtomicBoolBox: @unchecked Sendable {
    private let lock = NSLock()
    private var _value = false

    func setTrue() {
        lock.lock()
        _value = true
        lock.unlock()
    }

    var value: Bool {
        lock.lock()
        defer { lock.unlock() }
        return _value
    }
}

private final class MockClockBox: @unchecked Sendable {
    private let lock = NSLock()
    private var now: TimeInterval = 100.0

    func get() -> TimeInterval {
        lock.lock()
        defer { lock.unlock() }
        return now
    }

    func advance(by delta: TimeInterval) {
        lock.lock()
        now += delta
        lock.unlock()
    }
}

private final class ProgressCaptureBox: @unchecked Sendable {
    private let lock = NSLock()
    private var values: [Int64] = []

    func append(_ v: Int64) {
        lock.lock()
        values.append(v)
        lock.unlock()
    }

    var snapshot: [Int64] {
        lock.lock()
        defer { lock.unlock() }
        return values
    }
}

private actor CountingMockTransport: HTTPTransportProtocol {
    private(set) var requestCount = 0
    private(set) var lastRequestURL: URL?
    var shouldThrowOffline = false
    let statusCode: Int

    init(statusCode: Int = 201, shouldThrowOffline: Bool = false) {
        self.statusCode = statusCode
        self.shouldThrowOffline = shouldThrowOffline
    }

    func setOffline(_ offline: Bool) {
        shouldThrowOffline = offline
    }

    func send(_ request: URLRequest) async throws -> HTTPTransportResponse {
        requestCount += 1
        lastRequestURL = request.url
        if shouldThrowOffline {
            throw URLError(.notConnectedToInternet)
        }
        return HTTPTransportResponse(
            statusCode: statusCode,
            body: Data("{\"id\":\"mock-id\"}".utf8)
        )
    }
}

final class KomzAppUnitTests: XCTestCase {
    private var tempRoot: URL!

    override func setUpWithError() throws {
        tempRoot = FileManager.default.temporaryDirectory
            .appendingPathComponent("komz-app-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: tempRoot, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        try? FileManager.default.removeItem(at: tempRoot)
    }

    func testBundledSileroVADIsPresentInAppBundle() {
        let vadURL = SherpaOnnxVADEngine.bundledModelURL(bundle: .main)
        XCTAssertNotNil(vadURL, "silero_vad.onnx must be bundled in Komz.app")
        if let vadURL {
            let size = (try? FileManager.default.attributesOfItem(atPath: vadURL.path)[.size] as? NSNumber)?.intValue ?? 0
            XCTAssertEqual(size, 643_854)
        }
    }

    func testAlloFontAndLicensesAreBundled() {
        XCTAssertNotNil(
            Bundle.main.url(forResource: "AlloRound0", withExtension: "woff2"),
            "AlloRound0.woff2 must be bundled in Komz.app"
        )
        XCTAssertTrue(
            KomzTheme.Typography.registerFonts(),
            "KomzTheme.Typography.registerFonts() must register AlloRound0.woff2"
        )
        XCTAssertNotNil(
            Bundle.main.url(forResource: "OFL", withExtension: "txt"),
            "Allo OFL.txt license must be bundled in Komz.app"
        )
        XCTAssertNotNil(
            Bundle.main.url(forResource: "LICENSE", withExtension: nil),
            "Phosphor MIT LICENSE must be bundled in Komz.app"
        )
    }

    func testAppStoreMetadataAndPrivacyManifestArePresent() throws {
        XCTAssertEqual(Bundle.main.bundleIdentifier, "io.synapsr.komz")
        XCTAssertEqual(
            Bundle.main.object(forInfoDictionaryKey: "ITSAppUsesNonExemptEncryption") as? Bool,
            false,
            "ITSAppUsesNonExemptEncryption must be NO in Info.plist"
        )
        let micUsage = Bundle.main.object(forInfoDictionaryKey: "NSMicrophoneUsageDescription") as? String
        XCTAssertFalse((micUsage ?? "").isEmpty, "NSMicrophoneUsageDescription must be non-empty")

        let privacyURL = try XCTUnwrap(
            Bundle.main.url(forResource: "PrivacyInfo", withExtension: "xcprivacy"),
            "PrivacyInfo.xcprivacy must be bundled in Komz.app"
        )
        let data = try Data(contentsOf: privacyURL)
        let plist = try XCTUnwrap(
            try PropertyListSerialization.propertyList(from: data, format: nil) as? [String: Any]
        )
        XCTAssertEqual(plist["NSPrivacyTracking"] as? Bool, false)
        let apiTypes = try XCTUnwrap(plist["NSPrivacyAccessedAPITypes"] as? [[String: Any]])
        let categories = Set(apiTypes.compactMap { $0["NSPrivacyAccessedAPIType"] as? String })
        XCTAssertTrue(categories.contains("NSPrivacyAccessedAPICategoryUserDefaults"))
        XCTAssertTrue(categories.contains("NSPrivacyAccessedAPICategoryFileTimestamp"))
        XCTAssertTrue(categories.contains("NSPrivacyAccessedAPICategoryDiskSpace"))
    }

    @MainActor
    func testFeedbackServiceWithoutConsentNeverSendsNetworkRequest() async throws {
        let suiteName = "io.synapsr.komz.test.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let history = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let queue = try FeedbackQueueStore(baseDirectory: tempRoot)
        let transport = CountingMockTransport(statusCode: 201)

        let record = TranscriptionRecord(
            transcript: "Demat",
            source: .mic,
            durationMs: 1000,
            modelId: "komz-mini-v4"
        )
        try await history.add(record)

        let service = FeedbackService(
            queueStore: queue,
            historyStore: history,
            buildFeedbackURL: "https://feedback.komz.bzh",
            appVersion: "0.1.0",
            transport: transport,
            userDefaults: defaults
        )

        XCTAssertFalse(service.hasAcceptedConsent, "Feedback consent must default to false")

        let result = try await service.submitUsingStoredConsent(
            historyItemID: record.id,
            rating: .bad,
            transcript: "Demat",
            correctedText: "Demat !",
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "komz-mini-v4",
            modelVersion: "4.0",
            source: .mic,
            durationMs: 1000
        )

        XCTAssertEqual(result, .savedLocallyOnly)
        let requests = await transport.requestCount
        XCTAssertEqual(requests, 0, "Without consent, zero network requests may be sent")
        let pending = await queue.pendingCount()
        XCTAssertEqual(pending, 0)

        let savedRecords = await history.allRecords()
        XCTAssertEqual(savedRecords.first?.localRating, .bad)
        XCTAssertEqual(savedRecords.first?.feedbackState, .localOnly)
    }

    @MainActor
    func testFeedbackServiceWithConsentUploadsAndUpdatesHistoryState() async throws {
        let suiteName = "io.synapsr.komz.test.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let history = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let queue = try FeedbackQueueStore(baseDirectory: tempRoot)
        let transport = CountingMockTransport(statusCode: 201)

        let record = TranscriptionRecord(
            transcript: "Kenavo",
            source: .mic,
            durationMs: 1000,
            modelId: "komz-mini-v4"
        )
        try await history.add(record)

        let service = FeedbackService(
            queueStore: queue,
            historyStore: history,
            buildFeedbackURL: "https://feedback.komz.bzh",
            appVersion: "0.1.0",
            transport: transport,
            userDefaults: defaults
        )

        let result = try await service.submitFeedback(
            historyItemID: record.id,
            rating: .good,
            transcript: "Kenavo",
            correctedText: "Kenavo",
            consentAccepted: true,
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "komz-mini-v4",
            modelVersion: "4.0",
            source: .mic,
            durationMs: 1000
        )

        XCTAssertEqual(result, .uploadedImmediately)
        let requests = await transport.requestCount
        XCTAssertEqual(requests, 1)
        let pending = await queue.pendingCount()
        XCTAssertEqual(pending, 0)

        let savedRecords = await history.allRecords()
        XCTAssertEqual(savedRecords.first?.feedbackState, .sent)
    }

    @MainActor
    func testOneTimeConsentPersistsEnablesOneTapFeedbackAndOptionalCorrection() async throws {
        let suiteName = "io.synapsr.komz.test.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let history = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let queue = try FeedbackQueueStore(baseDirectory: tempRoot)
        let transport = CountingMockTransport(statusCode: 201)

        let record = TranscriptionRecord(
            transcript: "Demat Brest",
            source: .mic,
            durationMs: 1200,
            modelId: "komz-mini-v4",
            modelVersion: "4.0"
        )
        try await history.add(record)

        let service = FeedbackService(
            queueStore: queue,
            historyStore: history,
            buildFeedbackURL: "https://feedback.komz.bzh",
            appVersion: "0.1.0",
            transport: transport,
            userDefaults: defaults
        )

        // 1. First tap on thumbs-down: user accepts one-time consent -> negative feedback sent immediately without forcing correction.
        let firstResult = try await service.acceptConsentAndSubmit(
            historyItemID: record.id,
            rating: .bad,
            transcript: "Demat Brest",
            correctedText: nil,
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "komz-mini-v4",
            modelVersion: "4.0",
            source: .mic,
            durationMs: 1200
        )
        XCTAssertEqual(firstResult, .uploadedImmediately)
        XCTAssertTrue(service.hasAcceptedConsent)
        let countAfterFirst = await transport.requestCount
        XCTAssertEqual(countAfterFirst, 1)

        // 2. Optional follow-up correction sends immediately using persisted consent.
        let correctionResult = try await service.submitUsingStoredConsent(
            historyItemID: record.id,
            rating: .bad,
            transcript: "Demat Brest",
            correctedText: "Demat e Brest !",
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "komz-mini-v4",
            modelVersion: "4.0",
            source: .mic,
            durationMs: 1200
        )
        XCTAssertEqual(correctionResult, .uploadedImmediately)
        let countAfterCorrection = await transport.requestCount
        XCTAssertEqual(countAfterCorrection, 2)

        // 3. Re-creating FeedbackService reloads persisted consent from UserDefaults.
        let reloadedService = FeedbackService(
            queueStore: queue,
            historyStore: history,
            buildFeedbackURL: "https://feedback.komz.bzh",
            appVersion: "0.1.0",
            transport: transport,
            userDefaults: defaults
        )
        XCTAssertTrue(reloadedService.hasAcceptedConsent)

        // 4. Revoking consent in Settings stops & clears any queued offline uploads and guarantees zero further uploads.
        let offlineQueueService = FeedbackService(
            queueStore: queue,
            historyStore: history,
            buildFeedbackURL: "",
            appVersion: "0.1.0",
            transport: transport,
            userDefaults: defaults
        )
        let queuedResult = try await offlineQueueService.submitUsingStoredConsent(
            historyItemID: record.id,
            rating: .good,
            transcript: "Demat Brest",
            correctedText: nil,
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "komz-mini-v4",
            modelVersion: "4.0",
            source: .mic,
            durationMs: 1200
        )
        XCTAssertEqual(queuedResult, .queuedServerNotConfigured)
        let pendingBeforeRevoke = await queue.pendingCount()
        XCTAssertEqual(pendingBeforeRevoke, 1)

        reloadedService.hasAcceptedConsent = false
        await reloadedService.clearPendingQueueAfterConsentRevoked()
        let pendingAfterRevoke = await queue.pendingCount()
        XCTAssertEqual(pendingAfterRevoke, 0, "Revoking consent must clear queued offline feedback items")

        let flushAfterRevoke = await reloadedService.flushQueue(forceAll: true)
        XCTAssertTrue(flushAfterRevoke.isEmpty)

        let revokedResult = try await reloadedService.submitUsingStoredConsent(
            historyItemID: record.id,
            rating: .good,
            transcript: "Demat Brest",
            correctedText: nil,
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "komz-mini-v4",
            modelVersion: "4.0",
            source: .mic,
            durationMs: 1200
        )
        XCTAssertEqual(revokedResult, .savedLocallyOnly)
        let countAfterRevoke = await transport.requestCount
        XCTAssertEqual(countAfterRevoke, 2)
    }

    func testAppConfigurationDefaultsToOTACatalogAndFeedbackURLs() {
        let emptyConfig = AppConfiguration(infoDictionary: [:], applicationSupportDirectory: tempRoot)
        XCTAssertEqual(emptyConfig.feedbackURL, "https://feedback.komz.bzh")
        XCTAssertEqual(emptyConfig.catalogURL, "https://komz.bzh/catalog.json")
        XCTAssertEqual(
            emptyConfig.fallbackCatalogURL,
            "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
        )

        let unexpandedConfig = AppConfiguration(
            infoDictionary: [
                "KOMZ_FEEDBACK_URL": "$(KOMZ_FEEDBACK_URL)",
                "KOMZ_CATALOG_URL": "$(KOMZ_CATALOG_URL)",
            ],
            applicationSupportDirectory: tempRoot
        )
        XCTAssertEqual(unexpandedConfig.feedbackURL, "https://feedback.komz.bzh")
        XCTAssertEqual(unexpandedConfig.catalogURL, "https://komz.bzh/catalog.json")

        let customConfig = AppConfiguration(
            infoDictionary: [
                "KOMZ_FEEDBACK_URL": "https://staging-feedback.komz.bzh",
                "KOMZ_CATALOG_URL": "https://staging.komz.bzh/catalog.json",
            ],
            applicationSupportDirectory: tempRoot
        )
        XCTAssertEqual(customConfig.feedbackURL, "https://staging-feedback.komz.bzh")
        XCTAssertEqual(customConfig.catalogURL, "https://staging.komz.bzh/catalog.json")

        let bundleConfig = AppConfiguration(bundle: .main)
        XCTAssertEqual(bundleConfig.feedbackURL, "https://feedback.komz.bzh")
        XCTAssertEqual(bundleConfig.catalogURL, "https://komz.bzh/catalog.json")
    }

    @MainActor
    func testOfflineUnreachableFeedbackServerQueuesAndFlushesWhenReachable() async throws {
        let suiteName = "io.synapsr.komz.offline.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let history = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let queue = try FeedbackQueueStore(baseDirectory: tempRoot)
        let transport = CountingMockTransport(statusCode: 201, shouldThrowOffline: true)

        let record = TranscriptionRecord(
            transcript: "Demat e Kemper",
            source: .mic,
            durationMs: 1400,
            modelId: "komz-mini-v4",
            modelVersion: "4.0"
        )
        try await history.add(record)

        // Uses default FeedbackService URL ("https://feedback.komz.bzh") with isolated mock transport (zero real network).
        let service = FeedbackService(
            queueStore: queue,
            historyStore: history,
            appVersion: "0.1.0",
            transport: transport,
            userDefaults: defaults
        )
        XCTAssertEqual(service.effectiveFeedbackURL, "https://feedback.komz.bzh")

        let offlineResult = try await service.acceptConsentAndSubmit(
            historyItemID: record.id,
            rating: .bad,
            transcript: "Demat e Kemper",
            correctedText: "Demat e Kemper !",
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "komz-mini-v4",
            modelVersion: "4.0",
            source: .mic,
            durationMs: 1400
        )
        XCTAssertEqual(offlineResult, .queuedOffline)
        let pendingWhileOffline = await queue.pendingCount()
        XCTAssertEqual(pendingWhileOffline, 1)
        let attemptedURL = await transport.lastRequestURL
        XCTAssertEqual(attemptedURL?.absoluteString, "https://feedback.komz.bzh/v1/feedback")
        let historyWhileOffline = await history.allRecords()
        XCTAssertEqual(historyWhileOffline.first?.feedbackState, .queued)

        // Server becomes reachable -> queue flushes cleanly and updates history to .sent
        await transport.setOffline(false)
        let outcomes = await service.flushQueue(forceAll: true)
        XCTAssertEqual(outcomes.count, 1)
        if case .uploaded = outcomes.first?.status {} else {
            XCTFail("Expected queued feedback to upload once server is reachable, got \(String(describing: outcomes.first))")
        }
        let pendingAfterFlush = await queue.pendingCount()
        XCTAssertEqual(pendingAfterFlush, 0)
        let historyAfterFlush = await history.allRecords()
        XCTAssertEqual(historyAfterFlush.first?.feedbackState, .sent)
    }

    @MainActor
    func testModelDownloadManagerOTAFallbackV4UpdateAndLegacyMigration() async throws {
        let suiteName = "io.synapsr.komz.models.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let manager = ModelDownloadManager(
            baseDirectory: tempRoot,
            buildCatalogURL: "",
            userDefaults: defaults
        )
        XCTAssertEqual(manager.effectiveCatalogURLString, "https://komz.bzh/catalog.json")
        XCTAssertEqual(
            manager.catalogCandidateURLs.map(\.absoluteString),
            [
                "https://komz.bzh/catalog.json",
                "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json",
            ]
        )
        XCTAssertEqual(manager.defaultPack?.id, "komz-mini-v4")

        // 1. Unknown legacy pack installed -> graceful migration proposes komz-mini-v4 without crashing.
        let legacyDir = manager.modelsRoot.appendingPathComponent("legacy-pack-v1", isDirectory: true)
        try FileManager.default.createDirectory(at: legacyDir, withIntermediateDirectories: true)
        for filename in ModelPackContract.requiredFilenames {
            try Data("legacy".utf8).write(to: legacyDir.appendingPathComponent(filename))
        }
        try ModelPackConfig(id: "legacy-pack-v1", name: "Legacy Pack", language: "br", featureDim: 80).write(to: legacyDir)
        manager.reloadInstalledPacks()
        XCTAssertTrue(manager.hasLegacyPackOnly)
        XCTAssertEqual(manager.availableUpdatePack?.id, "komz-mini-v4")

        // 2. Existing komz-mini-v3 installed -> embedded/OTA v4 catalog proposes 1-tap upgrade to komz-mini-v4.
        let v3Dir = manager.modelsRoot.appendingPathComponent("komz-mini-v3", isDirectory: true)
        try FileManager.default.createDirectory(at: v3Dir, withIntermediateDirectories: true)
        for filename in ModelPackContract.requiredFilenames {
            try Data("v3".utf8).write(to: v3Dir.appendingPathComponent(filename))
        }
        try ModelPackConfig(
            id: "komz-mini-v3",
            name: "Komz Mini v3 — Breton (Recommended)",
            language: "br",
            tier: "mini",
            version: "3.0",
            featureDim: 80
        ).write(to: v3Dir)
        manager.reloadInstalledPacks()
        manager.setActivePack(id: "komz-mini-v3")
        XCTAssertFalse(manager.hasLegacyPackOnly)
        XCTAssertEqual(manager.availableUpdatePack?.id, "komz-mini-v4")

        // 3. Install komz-mini-v4 -> no update available while catalog is v4.
        let v4Dir = manager.modelsRoot.appendingPathComponent("komz-mini-v4", isDirectory: true)
        try FileManager.default.createDirectory(at: v4Dir, withIntermediateDirectories: true)
        for filename in ModelPackContract.requiredFilenames {
            try Data("v4".utf8).write(to: v4Dir.appendingPathComponent(filename))
        }
        let miniV4 = try XCTUnwrap(ModelCatalog.embeddedDefault.packs.first(where: { $0.id == "komz-mini-v4" }))
        try ModelPackConfig.fromCatalogPack(miniV4).write(to: v4Dir)
        manager.reloadInstalledPacks()
        manager.setActivePack(id: "komz-mini-v4")
        XCTAssertFalse(manager.hasLegacyPackOnly)
        XCTAssertNil(manager.availableUpdatePack)

        // 4. Existing komz-pro-v3 installed -> embedded/OTA v4 catalog proposes 1-tap upgrade to komz-pro-v4.
        let proV3Dir = manager.modelsRoot.appendingPathComponent("komz-pro-v3", isDirectory: true)
        try FileManager.default.createDirectory(at: proV3Dir, withIntermediateDirectories: true)
        for filename in ModelPackContract.requiredFilenames {
            try Data("pro-v3".utf8).write(to: proV3Dir.appendingPathComponent(filename))
        }
        try ModelPackConfig(
            id: "komz-pro-v3",
            name: "Komz Pro v3 — Breton (Parakeet-TDT)",
            language: "br",
            tier: "pro",
            version: "3.0",
            featureDim: 128
        ).write(to: proV3Dir)
        manager.reloadInstalledPacks()
        manager.setActivePack(id: "komz-pro-v3")
        XCTAssertFalse(manager.hasLegacyPackOnly)
        XCTAssertEqual(manager.availableUpdatePack?.id, "komz-pro-v4")

        // 5. Install komz-pro-v4 -> no update available while catalog is v4.
        let proV4Dir = manager.modelsRoot.appendingPathComponent("komz-pro-v4", isDirectory: true)
        try FileManager.default.createDirectory(at: proV4Dir, withIntermediateDirectories: true)
        for filename in ModelPackContract.requiredFilenames {
            try Data("pro-v4".utf8).write(to: proV4Dir.appendingPathComponent(filename))
        }
        let proV4 = try XCTUnwrap(ModelCatalog.embeddedDefault.packs.first(where: { $0.id == "komz-pro-v4" }))
        try ModelPackConfig.fromCatalogPack(proV4).write(to: proV4Dir)
        manager.reloadInstalledPacks()
        manager.setActivePack(id: "komz-pro-v4")
        XCTAssertFalse(manager.hasLegacyPackOnly)
        XCTAssertNil(manager.availableUpdatePack)

        // 6. Silent OTA refresh from fallback mirror delivers v5 -> app detects 1-tap update automatically for both tiers.
        let v5Pack = ModelPackDescriptor(
            id: "komz-mini-v5",
            name: "Komz Mini v5 — Breton",
            language: "br",
            tier: "mini",
            version: "5.0",
            featureDim: 80,
            downloadSize: 180_000_000,
            recommendedFor: ["mobile", "desktop"],
            huggingfaceUrl: URL(string: "https://huggingface.co/Synapsr/komz-mini-v5")!
        )
        let v5ProPack = ModelPackDescriptor(
            id: "komz-pro-v5",
            name: "Komz Pro v5 — Breton",
            language: "br",
            tier: "pro",
            version: "5.0",
            featureDim: 128,
            downloadSize: 950_000_000,
            recommendedFor: ["desktop"],
            huggingfaceUrl: URL(string: "https://huggingface.co/Synapsr/komz-pro-v5")!
        )
        let v5Catalog = ModelCatalog(version: 1, vad: ModelCatalog.embeddedDefault.vad, packs: [v5Pack, v5ProPack])
        await manager.refreshCatalogIfConfigured(force: true) { url in
            if url.absoluteString == "https://komz.bzh/catalog.json" {
                throw URLError(.timedOut)
            }
            return v5Catalog
        }
        XCTAssertEqual(manager.catalog.packs.first?.id, "komz-mini-v5")
        XCTAssertEqual(manager.availableUpdatePack?.id, "komz-pro-v5")
        XCTAssertTrue(manager.isUpdateAvailable(for: v5ProPack))
        manager.setActivePack(id: "komz-mini-v4")
        XCTAssertEqual(manager.availableUpdatePack?.id, "komz-mini-v5")
        XCTAssertTrue(manager.isUpdateAvailable(for: v5Pack))
    }

    func testPackDisplayHelperAndSizeFormattingUseNonTechnicalBretonCopy() throws {
        XCTAssertEqual(PackDisplayHelper.lightPackID, "komz-mini-v4")
        XCTAssertEqual(PackDisplayHelper.proPackID, "komz-pro-v4")

        let mini = try XCTUnwrap(ModelCatalog.embeddedDefault.packs.first(where: { $0.id == "komz-mini-v4" }))
        let pro = try XCTUnwrap(ModelCatalog.embeddedDefault.packs.first(where: { $0.id == "komz-pro-v4" }))

        let miniName = PackDisplayHelper.displayName(for: mini)
        let proName = PackDisplayHelper.displayName(for: pro)
        XCTAssertEqual(miniName, "Komz Mini")
        XCTAssertEqual(proName, "Komz Pro")

        let allCopy = [
            miniName,
            proName,
            PackDisplayHelper.description(for: mini) ?? "",
            PackDisplayHelper.description(for: pro) ?? "",
            PackDisplayHelper.badge(for: mini) ?? "",
        ].joined(separator: " ")

        for forbidden in ["Parakeet", "FastConformer", "INT8", "featureDim", "sherpa-onnx", "temporaire", "temporary"] {
            XCTAssertFalse(
                allCopy.localizedCaseInsensitiveContains(forbidden),
                "Consumer UI copy must not contain technical/legacy term '\(forbidden)'"
            )
        }

        let fr = Locale(identifier: "fr_FR")
        let br = Locale(identifier: "br_FR")
        let en = Locale(identifier: "en_US")
        XCTAssertEqual(KomzFormatters.approximateSize(mini.downloadSize, locale: fr), "~177 Mo")
        XCTAssertEqual(KomzFormatters.approximateSize(pro.downloadSize, locale: fr), "~922 Mo")
        XCTAssertEqual(KomzFormatters.approximateSize(mini.downloadSize, locale: br), "~177 Mo")
        XCTAssertEqual(KomzFormatters.approximateSize(pro.downloadSize, locale: br), "~922 Mo")
        XCTAssertEqual(KomzFormatters.approximateSize(mini.downloadSize, locale: en), "~177 MB")
        XCTAssertEqual(KomzFormatters.approximateSize(pro.downloadSize, locale: en), "~922 MB")
        XCTAssertEqual(KomzFormatters.exactMegabytes(mini.downloadSize, locale: fr), "177,8 Mo")
        XCTAssertEqual(KomzFormatters.exactMegabytes(pro.downloadSize, locale: fr), "922,7 Mo")
        XCTAssertEqual(KomzFormatters.exactMegabytes(mini.downloadSize, locale: br), "177,8 Mo")
        XCTAssertEqual(KomzFormatters.exactMegabytes(pro.downloadSize, locale: br), "922,7 Mo")
        XCTAssertEqual(KomzFormatters.exactMegabytes(mini.downloadSize, locale: en), "177.8 MB")
        XCTAssertEqual(KomzFormatters.exactMegabytes(pro.downloadSize, locale: en), "922.7 MB")
    }

    func testBretonLocalizationCompletenessAndDynamicLanguageSwitching() {
        XCTAssertEqual(AppLanguage.allCases, [.fr, .br, .en])
        XCTAssertEqual(AppLanguage.allCases.map(\.displayName), ["Français", "Brezhoneg", "English"])

        // Verify br.lproj is bundled in Komz.app
        XCTAssertNotNil(
            Bundle.main.path(forResource: "br", ofType: "lproj"),
            "br.lproj must be bundled in Komz.app for runtime Breton localization"
        )

        // Core Localizable.xcstrings keys in Breton
        XCTAssertEqual(KomzStrings.text("main.nav.record", language: .br), "Enrollañ")
        XCTAssertEqual(KomzStrings.text("main.nav.history", language: .br), "Roll istor")
        XCTAssertEqual(KomzStrings.text("main.nav.settings", language: .br), "Arventennoù")
        XCTAssertEqual(KomzStrings.text("packs.status.active", language: .br), "Oberiant")
        XCTAssertEqual(KomzStrings.text("packs.status.installed", language: .br), "Staliet")
        XCTAssertEqual(KomzStrings.text("packs.status.available", language: .br), "Hegerz")
        XCTAssertEqual(KomzStrings.text("settings.language.label", language: .br), "Yezh")
        XCTAssertEqual(KomzStrings.text("settings.appearance.label", language: .br), "Neuz")

        // Key iOS overrides in FR, BR, and EN — never raw keys
        let requiredOverrides = [
            "onboarding.breton_badge",
            "onboarding.install_cta",
            "onboarding.choose_pack.title",
            "packs.title",
            "packs.subtitle",
            "packs.mini.badge",
            "packs.mini.description",
            "packs.pro.description",
            "packs.update_banner.title",
            "packs.info.title",
            "packs.info.language",
            "packs.info.close",
            "settings.section.voice",
            "settings.section.feedback_sharing",
            "settings.feedback_sharing.toggle",
            "settings.telemetry.toggle",
            "settings.telemetry.helper",
            "privacy.point_no_tracking.body",
            "privacy.point_network.title",
            "privacy.point_network.body",
            "settings.about.body",
            "feedback.thumb_good",
            "feedback.thumb_bad",
            "feedback.consent.sheet_title",
            "feedback.consent.accept_and_send",
            "feedback.consent.not_now",
            "feedback.correction_prompt.cta",
            "feedback.error.audio_too_large",
        ]
        for lang in AppLanguage.allCases {
            for key in requiredOverrides {
                let value = KomzStrings.override(key, language: lang)
                XCTAssertFalse(value.isEmpty, "Override '\(key)' must be non-empty for '\(lang.rawValue)'")
                XCTAssertNotEqual(value, key, "Override '\(key)' must be translated for '\(lang.rawValue)'")
            }
        }

        XCTAssertEqual(KomzStrings.override("packs.title", language: .br), "Mouezh vrezhonek")
        XCTAssertEqual(KomzStrings.override("packs.mini.badge", language: .br), "Erbedet")
        XCTAssertEqual(KomzStrings.override("packs.update_banner.title", language: .br), "Hizivadenn hegerz")
        XCTAssertEqual(KomzStrings.override("feedback.consent.accept_and_send", language: .br), "Asantiñ ha kas")
        XCTAssertEqual(KomzStrings.override("feedback.thumb_good", language: .br), "Mat")
        XCTAssertEqual(KomzStrings.override("feedback.thumb_bad", language: .br), "Da wellaat")
        XCTAssertEqual(KomzStrings.override("settings.telemetry.toggle", language: .fr), "Statistiques d’utilisation anonymes")
        XCTAssertEqual(KomzStrings.override("settings.telemetry.toggle", language: .br), "Statistikoù implij dizanv")
        XCTAssertEqual(KomzStrings.override("settings.telemetry.toggle", language: .en), "Anonymous usage telemetry")

        // Verify InfoPlist.strings in br.lproj
        let brBundle = KomzStrings.bundle(for: .br)
        let micUsageBR = brBundle.localizedString(forKey: "NSMicrophoneUsageDescription", value: nil, table: "InfoPlist")
        XCTAssertTrue(micUsageBR.contains("Komz"), "Breton InfoPlist microphone description must be localized, got '\(micUsageBR)'")
        XCTAssertNotEqual(micUsageBR, "NSMicrophoneUsageDescription")

        // Relative date headers in Breton
        let brLocale = AppLanguage.br.locale
        XCTAssertEqual(KomzFormatters.relativeDateHeader(Date(), locale: brLocale), "Hiziv")
        let yesterday = Calendar.current.date(byAdding: .day, value: -1, to: Date())!
        XCTAssertEqual(KomzFormatters.relativeDateHeader(yesterday, locale: brLocale), "Dec’h")

        // Dynamic runtime language switching via UserDefaults ("komz.appLanguage")
        let defaults = UserDefaults.standard
        let previousLanguage = defaults.string(forKey: "komz.appLanguage")
        defer {
            if let previousLanguage {
                defaults.set(previousLanguage, forKey: "komz.appLanguage")
            } else {
                defaults.removeObject(forKey: "komz.appLanguage")
            }
        }

        defaults.set(AppLanguage.fr.rawValue, forKey: "komz.appLanguage")
        XCTAssertEqual(KomzStrings.activeLanguage, .fr)
        XCTAssertEqual(KomzStrings.text("main.nav.settings"), "Réglages")
        XCTAssertEqual(KomzStrings.override("packs.mini.badge"), "Recommandé")

        defaults.set(AppLanguage.br.rawValue, forKey: "komz.appLanguage")
        XCTAssertEqual(KomzStrings.activeLanguage, .br)
        XCTAssertEqual(KomzStrings.text("main.nav.settings"), "Arventennoù")
        XCTAssertEqual(KomzStrings.override("packs.mini.badge"), "Erbedet")

        defaults.set(AppLanguage.en.rawValue, forKey: "komz.appLanguage")
        XCTAssertEqual(KomzStrings.activeLanguage, .en)
        XCTAssertEqual(KomzStrings.text("main.nav.settings"), "Settings")
        XCTAssertEqual(KomzStrings.override("packs.mini.badge"), "Recommended")
    }

    @MainActor
    func testModelDownloadManagerUsesFastDefaultSessionAndThrottlesProgress() throws {
        let suiteName = "io.synapsr.komz.fastdl.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let config = ModelDownloadManager.makeDownloadSessionConfiguration()
        XCTAssertNil(config.identifier, "Download session must use .default (not throttled .background)")
        XCTAssertFalse(config.isDiscretionary)
        XCTAssertTrue(config.waitsForConnectivity)
        XCTAssertEqual(config.httpMaximumConnectionsPerHost, 6)
        XCTAssertEqual(config.timeoutIntervalForRequest, 30)
        XCTAssertEqual(config.timeoutIntervalForResource, 3600)
        XCTAssertEqual(config.requestCachePolicy, .reloadIgnoringLocalCacheData)

        let manager = ModelDownloadManager(baseDirectory: tempRoot, userDefaults: defaults)
        let activeConfig = manager.downloadSessionConfiguration
        XCTAssertNil(activeConfig.identifier)
        XCTAssertFalse(activeConfig.isDiscretionary)
        XCTAssertTrue(activeConfig.waitsForConnectivity)
        XCTAssertEqual(activeConfig.httpMaximumConnectionsPerHost, 6)

        // Verify DownloadDelegateBridge throttles rapid bursts while emitting first & final completion packets
        let clock = MockClockBox()
        let emitted = ProgressCaptureBox()
        let bridge = DownloadDelegateBridge(nowProvider: { clock.get() })
        bridge.configure(
            onProgress: { _, written, _ in emitted.append(written) },
            onFinished: { _, _ in },
            onError: { _, _, _ in }
        )

        let task = URLSession.shared.downloadTask(with: URL(string: "https://example.invalid/encoder.int8.onnx")!)
        defer { task.cancel() }
        let total: Int64 = 10_000_000

        // Burst of 30 rapid writes within 30ms -> only first packet should emit
        for i in 1...30 {
            clock.advance(by: 0.001)
            bridge.urlSession(
                URLSession.shared,
                downloadTask: task,
                didWriteData: 10_000,
                totalBytesWritten: Int64(i * 10_000),
                totalBytesExpectedToWrite: total
            )
        }
        XCTAssertEqual(emitted.snapshot.count, 1, "Rapid sub-80ms bursts must be throttled")

        // Advance >= 80ms with >= 64 KiB delta -> emits next update
        clock.advance(by: 0.10)
        bridge.urlSession(
            URLSession.shared,
            downloadTask: task,
            didWriteData: 100_000,
            totalBytesWritten: 400_000,
            totalBytesExpectedToWrite: total
        )
        XCTAssertEqual(emitted.snapshot.count, 2)

        // Completion packet always emits immediately regardless of interval
        bridge.urlSession(
            URLSession.shared,
            downloadTask: task,
            didWriteData: 100_000,
            totalBytesWritten: total,
            totalBytesExpectedToWrite: total
        )
        XCTAssertEqual(emitted.snapshot.count, 3)
        XCTAssertEqual(emitted.snapshot.last, total)
    }

    func testAudioFileImporterResamples44kHzWAVTo16kHzMono() async throws {
        let sampleCount44k = 44_100
        let sine: [Float] = (0..<sampleCount44k).map { i in
            sin(2.0 * Float.pi * 440.0 * Float(i) / 44_100.0) * 0.5
        }
        let wavData = try WAVCodec.encodePCM16Mono(samples: sine, sampleRate: 44_100)
        let wavURL = tempRoot.appendingPathComponent("tone-44k.wav")
        try wavData.write(to: wavURL)

        let importer = AudioFileImporter()
        let samples16k = try await importer.decodeTo16kHzMono(url: wavURL)

        // Expect ~16,000 samples (+/- small converter filter delay tolerance)
        XCTAssertGreaterThan(samples16k.count, 15_500)
        XCTAssertLessThan(samples16k.count, 16_500)
        XCTAssertTrue(samples16k.allSatisfy { $0 >= -1.0 && $0 <= 1.0 })
    }

    /// Regression test for the TestFlight EXC_BREAKPOINT (`_swift_task_checkIsolatedSwift`) crash:
    /// constructs the AVAudioEngine tap callback from `@MainActor` (just like `MicrophoneCaptureService.startCapture`)
    /// and invokes it from a background DispatchQueue to verify zero MainActor isolation trap.
    @MainActor
    func testAudioTapBlockRunsSafelyOnBackgroundQueueAndResamplesTo16kHz() async throws {
        let sourceFormat = try XCTUnwrap(
            AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 48_000, channels: 2, interleaved: false)
        )
        let targetFormat = try XCTUnwrap(
            AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)
        )
        let converter = try XCTUnwrap(AVAudioConverter(from: sourceFormat, to: targetFormat))

        let (stream, continuation) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        let processor = AudioTapProcessor(
            converter: converter,
            targetFormat: targetFormat,
            sourceSampleRate: sourceFormat.sampleRate,
            continuation: continuation
        )

        // Create a 100 ms 48 kHz stereo 440 Hz sine PCM buffer.
        let frameCount: AVAudioFrameCount = 4_800
        let pcmBuffer = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: sourceFormat, frameCapacity: frameCount))
        pcmBuffer.frameLength = frameCount
        let left = try XCTUnwrap(pcmBuffer.floatChannelData?[0])
        let right = try XCTUnwrap(pcmBuffer.floatChannelData?[1])
        for i in 0..<Int(frameCount) {
            let value = sin(2.0 * Float.pi * 440.0 * Float(i) / 48_000.0) * 0.5
            left[i] = value
            right[i] = value
        }

        let tapBlockBox = UncheckedSendableBox(processor.makeTapBlock())
        let bufferBox = UncheckedSendableBox(pcmBuffer)
        let timeBox = UncheckedSendableBox(AVAudioTime(sampleTime: 0, atRate: 48_000))

        // Invoke tapBlock strictly off the main thread across multiple consecutive buffers,
        // mirroring AVFAudio's realtime audio thread, then immediately call finish() without
        // waiting so we also verify queued buffers drain cleanly.
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            DispatchQueue.global(qos: .userInitiated).async {
                dispatchPrecondition(condition: .notOnQueue(.main))
                tapBlockBox.value(bufferBox.value, timeBox.value)
                tapBlockBox.value(bufferBox.value, timeBox.value)
                processor.finish()
                done.resume()
            }
        }

        var receivedSamples: [Float] = []
        var maxLevel: Float = 0
        for await event in stream {
            if case .chunk(let chunk) = event {
                receivedSamples.append(contentsOf: chunk.samples)
                maxLevel = max(maxLevel, chunk.level)
            }
        }

        // Two 100 ms 48 kHz buffers -> ~3,200 16 kHz samples minus AVAudioConverter FIR priming latency (~240 frames).
        XCTAssertGreaterThan(receivedSamples.count, 2_800)
        XCTAssertLessThan(receivedSamples.count, 3_300)
        XCTAssertGreaterThan(maxLevel, 0.05)
        XCTAssertTrue(receivedSamples.allSatisfy { $0 >= -1.0 && $0 <= 1.0 })
    }

    /// Verifies `AudioTapProcessor` warm standby mode:
    /// - ignores realtime buffers with zero emissions while `continuation == nil`
    /// - streams resampled 16 kHz chunks as soon as a continuation is attached
    /// - drains & finishes cleanly on `detach()` without closing the tap
    /// - supports re-attaching a second stream on the same tap processor
    @MainActor
    func testAudioTapProcessorWarmStandbyAttachDetachLifecycle() async throws {
        let sourceFormat = try XCTUnwrap(
            AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 48_000, channels: 2, interleaved: false)
        )
        let targetFormat = try XCTUnwrap(
            AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)
        )
        let converter = try XCTUnwrap(AVAudioConverter(from: sourceFormat, to: targetFormat))

        let processor = AudioTapProcessor(
            converter: converter,
            targetFormat: targetFormat,
            sourceSampleRate: sourceFormat.sampleRate,
            continuation: nil
        )
        XCTAssertFalse(processor.hasActiveStream)

        let frameCount: AVAudioFrameCount = 4_800
        let pcmBuffer = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: sourceFormat, frameCapacity: frameCount))
        pcmBuffer.frameLength = frameCount
        let left = try XCTUnwrap(pcmBuffer.floatChannelData?[0])
        let right = try XCTUnwrap(pcmBuffer.floatChannelData?[1])
        for i in 0..<Int(frameCount) {
            let value = sin(2.0 * Float.pi * 440.0 * Float(i) / 48_000.0) * 0.5
            left[i] = value
            right[i] = value
        }

        let tapBlockBox = UncheckedSendableBox(processor.makeTapBlock())
        let bufferBox = UncheckedSendableBox(pcmBuffer)
        let timeBox = UncheckedSendableBox(AVAudioTime(sampleTime: 0, atRate: 48_000))

        // 1. Standby phase (continuation == nil): realtime tap ignores buffers safely with zero emissions.
        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            DispatchQueue.global(qos: .userInitiated).async {
                dispatchPrecondition(condition: .notOnQueue(.main))
                tapBlockBox.value(bufferBox.value, timeBox.value)
                tapBlockBox.value(bufferBox.value, timeBox.value)
                tapBlockBox.value(bufferBox.value, timeBox.value)
                done.resume()
            }
        }
        XCTAssertFalse(processor.hasActiveStream)

        // 2. First attach -> receives 16 kHz chunks -> detach drains & finishes stream without closing tap.
        let (stream1, cont1) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        processor.attach(continuation: cont1)
        XCTAssertTrue(processor.hasActiveStream)

        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            DispatchQueue.global(qos: .userInitiated).async {
                dispatchPrecondition(condition: .notOnQueue(.main))
                tapBlockBox.value(bufferBox.value, timeBox.value)
                tapBlockBox.value(bufferBox.value, timeBox.value)
                processor.detach()
                // Buffers arriving right after detach must be ignored without crashing.
                tapBlockBox.value(bufferBox.value, timeBox.value)
                done.resume()
            }
        }
        XCTAssertFalse(processor.hasActiveStream)

        var firstStreamSamples: [Float] = []
        var firstMaxLevel: Float = 0
        for await event in stream1 {
            if case .chunk(let chunk) = event {
                firstStreamSamples.append(contentsOf: chunk.samples)
                firstMaxLevel = max(firstMaxLevel, chunk.level)
            }
        }
        XCTAssertGreaterThan(firstStreamSamples.count, 2_800)
        XCTAssertLessThan(firstStreamSamples.count, 3_300)
        XCTAssertGreaterThan(firstMaxLevel, 0.05)

        // 3. Second attach on the exact same running processor succeeds with fresh audio chunks.
        let (stream2, cont2) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        processor.attach(continuation: cont2)
        XCTAssertTrue(processor.hasActiveStream)

        await withCheckedContinuation { (done: CheckedContinuation<Void, Never>) in
            DispatchQueue.global(qos: .userInitiated).async {
                dispatchPrecondition(condition: .notOnQueue(.main))
                tapBlockBox.value(bufferBox.value, timeBox.value)
                tapBlockBox.value(bufferBox.value, timeBox.value)
                processor.detach()
                done.resume()
            }
        }
        XCTAssertFalse(processor.hasActiveStream)

        var secondStreamSamples: [Float] = []
        for await event in stream2 {
            if case .chunk(let chunk) = event {
                secondStreamSamples.append(contentsOf: chunk.samples)
            }
        }
        XCTAssertGreaterThan(secondStreamSamples.count, 2_800)
        XCTAssertLessThan(secondStreamSamples.count, 3_300)

        // 4. Permanent finish closes the processor; any subsequent attach finishes immediately.
        processor.finish()
        let (stream3, cont3) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        processor.attach(continuation: cont3)
        XCTAssertFalse(processor.hasActiveStream)
        var thirdCount = 0
        for await _ in stream3 {
            thirdCount += 1
        }
        XCTAssertEqual(thirdCount, 0)
    }

    /// Regression test exercising all audited system callbacks (NotificationCenter observers,
    /// URLSession download delegate & resume-data cancel block, AVAudioConverter input block,
    /// and AudioFileImporter progress callback) from a background queue while constructed on `@MainActor`.
    @MainActor
    func testSystemCallbacksExecuteSafelyOnBackgroundQueue() async throws {
        // 1. Interruption & route-change NotificationCenter observer blocks
        let interruptionExp = expectation(description: "interruption callback")
        let interruptionExpBox = UncheckedSendableBox(interruptionExp)
        let interruptionBlock = MicrophoneCaptureService.makeInterruptionObserverBlock { typeRaw in
            XCTAssertEqual(typeRaw, AVAudioSession.InterruptionType.began.rawValue)
            interruptionExpBox.value.fulfill()
        }

        let routeExp = expectation(description: "route change callback")
        let routeExpBox = UncheckedSendableBox(routeExp)
        let routeBlock = MicrophoneCaptureService.makeRouteChangeObserverBlock { reasonRaw in
            XCTAssertEqual(reasonRaw, AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue)
            routeExpBox.value.fulfill()
        }

        let engineConfigExp = expectation(description: "engine configuration change callback")
        let engineConfigExpBox = UncheckedSendableBox(engineConfigExp)
        let engineConfigBlock = MicrophoneCaptureService.makeEngineConfigurationChangeObserverBlock {
            engineConfigExpBox.value.fulfill()
        }

        // 2. ModelDownloadManager pause/cancel resumeData block
        let resumeExp = expectation(description: "resume data callback")
        let resumeExpBox = UncheckedSendableBox(resumeExp)
        let resumeBlock = ModelDownloadManager.makeResumeDataBlock { data in
            XCTAssertEqual(data, Data("resume".utf8))
            resumeExpBox.value.fulfill()
        }

        // 3. DownloadDelegateBridge progress callback
        let progressExp = expectation(description: "download progress delegate")
        let progressExpBox = UncheckedSendableBox(progressExp)
        let bridge = DownloadDelegateBridge()
        bridge.configure(
            onProgress: { _, written, expected in
                XCTAssertEqual(written, 512)
                XCTAssertEqual(expected, 1024)
                progressExpBox.value.fulfill()
            },
            onFinished: { _, _ in },
            onError: { _, _, _ in }
        )
        let dummyTask = URLSession.shared.downloadTask(with: URL(string: "https://example.invalid/pack.tar.bz2")!)
        defer { dummyTask.cancel() }
        let dummyTaskBox = UncheckedSendableBox(dummyTask)

        // 4. AVAudioConverter input block
        let format = try XCTUnwrap(
            AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)
        )
        let tinyBuffer = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: format, frameCapacity: 64))
        tinyBuffer.frameLength = 64
        let inputBlockBox = UncheckedSendableBox(AudioTapProcessor.makeConverterInputBlock(for: tinyBuffer))
        let converterExp = expectation(description: "converter input block")
        let converterExpBox = UncheckedSendableBox(converterExp)

        DispatchQueue.global(qos: .utility).async {
            dispatchPrecondition(condition: .notOnQueue(.main))

            let interruptionNotif = Notification(
                name: AVAudioSession.interruptionNotification,
                object: nil,
                userInfo: [AVAudioSessionInterruptionTypeKey: AVAudioSession.InterruptionType.began.rawValue]
            )
            interruptionBlock(interruptionNotif)

            let routeNotif = Notification(
                name: AVAudioSession.routeChangeNotification,
                object: nil,
                userInfo: [AVAudioSessionRouteChangeReasonKey: AVAudioSession.RouteChangeReason.oldDeviceUnavailable.rawValue]
            )
            routeBlock(routeNotif)

            let engineConfigNotif = Notification(name: .AVAudioEngineConfigurationChange, object: nil)
            engineConfigBlock(engineConfigNotif)

            resumeBlock(Data("resume".utf8))
            bridge.urlSession(
                URLSession.shared,
                downloadTask: dummyTaskBox.value,
                didWriteData: 512,
                totalBytesWritten: 512,
                totalBytesExpectedToWrite: 1024
            )

            var status: AVAudioConverterInputStatus = .noDataNow
            let first = inputBlockBox.value(64, &status)
            XCTAssertNotNil(first)
            XCTAssertEqual(status, .haveData)
            let second = inputBlockBox.value(64, &status)
            XCTAssertNil(second)
            XCTAssertEqual(status, .noDataNow)
            converterExpBox.value.fulfill()
        }

        await fulfillment(of: [interruptionExp, routeExp, engineConfigExp, resumeExp, progressExp, converterExp], timeout: 5.0)

        // 5. AudioFileImporter progress callback invoked off MainActor when called from @MainActor
        let sine: [Float] = (0..<16_000).map { i in
            sin(2.0 * Float.pi * 440.0 * Float(i) / 16_000.0) * 0.4
        }
        let wavData = try WAVCodec.encodePCM16Mono(samples: sine, sampleRate: 16_000)
        let wavURL = tempRoot.appendingPathComponent("off-main-progress.wav")
        try wavData.write(to: wavURL)

        let sawOffMainProgress = AtomicBoolBox()
        let importer = AudioFileImporter()
        let decoded = try await importer.decodeTo16kHzMono(url: wavURL) { _ in
            if !Thread.isMainThread {
                sawOffMainProgress.setTrue()
            }
        }
        XCTAssertGreaterThan(decoded.count, 15_000)
        XCTAssertTrue(sawOffMainProgress.value, "AudioFileImporter should decode and report progress off the main thread")

        // 6. NWPathMonitor handlers constructed via nonisolated factories fire on background queues
        let feedbackNetExp = expectation(description: "feedback NWPathMonitor")
        feedbackNetExp.assertForOverFulfill = false
        let feedbackNetExpBox = UncheckedSendableBox(feedbackNetExp)
        let monitor1 = NWPathMonitor()
        monitor1.pathUpdateHandler = FeedbackService.makePathUpdateHandler { _ in
            feedbackNetExpBox.value.fulfill()
        }
        monitor1.start(queue: DispatchQueue(label: "io.synapsr.komz.test.feedbacknet"))

        let modelNetExp = expectation(description: "model NWPathMonitor")
        modelNetExp.assertForOverFulfill = false
        let modelNetExpBox = UncheckedSendableBox(modelNetExp)
        let monitor2 = NWPathMonitor()
        monitor2.pathUpdateHandler = ModelDownloadManager.makePathUpdateHandler { _ in
            modelNetExpBox.value.fulfill()
        }
        monitor2.start(queue: DispatchQueue(label: "io.synapsr.komz.test.modelnet"))

        await fulfillment(of: [feedbackNetExp, modelNetExp], timeout: 5.0)
        monitor1.cancel()
        monitor2.cancel()
    }

    /// Exercises a real `AVAudioEngine` input tap on Simulator when a virtual audio input is present.
    @MainActor
    func testRealAVAudioEngineTapStartsWithoutIsolationCrashWhenInputAvailable() async throws {
        let engine = AVAudioEngine()
        let inputNode = engine.inputNode
        let inputFormat = inputNode.outputFormat(forBus: 0)
        guard inputFormat.sampleRate > 0, inputFormat.channelCount > 0 else {
            throw XCTSkip("Simulator VM does not expose an active audio input format.")
        }
        let targetFormat = try XCTUnwrap(
            AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)
        )
        let converter = try XCTUnwrap(AVAudioConverter(from: inputFormat, to: targetFormat))
        let (_, continuation) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        let processor = AudioTapProcessor(
            converter: converter,
            targetFormat: targetFormat,
            sourceSampleRate: inputFormat.sampleRate,
            continuation: continuation
        )

        processor.installTap(on: inputNode, bus: 0, bufferSize: 2048, format: inputFormat)
        engine.prepare()
        do {
            try engine.start()
        } catch {
            inputNode.removeTap(onBus: 0)
            processor.finish()
            throw XCTSkip("AVAudioEngine could not start on headless simulator: \(error.localizedDescription)")
        }

        try? await Task.sleep(for: .milliseconds(350))
        inputNode.removeTap(onBus: 0)
        engine.stop()
        processor.finish()
    }

    func testThreadCountResolutionForMobileDevices() {
        // High-core-count mobile devices (e.g., iPhone 17 Pro 6-core, iPad 8-core):
        // scale up to min(4, max(2, activeProcessorCount - 2)) even when config.json specifies 2.
        XCTAssertEqual(SherpaOnnxASREngine.resolveThreadCount(configuredThreads: 2, activeProcessorCount: 6), 4)
        XCTAssertEqual(SherpaOnnxASREngine.resolveThreadCount(configuredThreads: 2, activeProcessorCount: 8), 4)
        XCTAssertEqual(SherpaOnnxASREngine.resolveThreadCount(configuredThreads: 2, activeProcessorCount: 10), 4)

        // Modest devices (< 6 cores): keep 2 threads (or 1 on single-core environments).
        XCTAssertEqual(SherpaOnnxASREngine.resolveThreadCount(configuredThreads: 2, activeProcessorCount: 5), 2)
        XCTAssertEqual(SherpaOnnxASREngine.resolveThreadCount(configuredThreads: 2, activeProcessorCount: 4), 2)
        XCTAssertEqual(SherpaOnnxASREngine.resolveThreadCount(configuredThreads: 2, activeProcessorCount: 2), 2)
        XCTAssertEqual(SherpaOnnxASREngine.resolveThreadCount(configuredThreads: 2, activeProcessorCount: 1), 1)
    }

    func testSileroVADSettingsForLiveDictationAndBatchImport() {
        let liveDefault = SileroVADSettings()
        XCTAssertEqual(liveDefault, SileroVADSettings.liveDictation)
        XCTAssertEqual(liveDefault.threshold, 0.5, accuracy: 0.0001)
        XCTAssertEqual(liveDefault.minSpeechDuration, 0.25, accuracy: 0.0001)
        XCTAssertEqual(liveDefault.minSilenceDuration, 0.4, accuracy: 0.0001)
        XCTAssertEqual(liveDefault.maxSpeechDuration, 10.0, accuracy: 0.0001)

        let batch = SileroVADSettings.batchImport
        XCTAssertEqual(batch.threshold, 0.5, accuracy: 0.0001)
        XCTAssertEqual(batch.minSpeechDuration, 0.25, accuracy: 0.0001)
        XCTAssertEqual(batch.minSilenceDuration, 0.5, accuracy: 0.0001)
        XCTAssertEqual(batch.maxSpeechDuration, 20.0, accuracy: 0.0001)
    }

    func testBundledSileroVADEngineReportsSpeechDetectedState() async throws {
        let vadURL = try XCTUnwrap(
            SherpaOnnxVADEngine.bundledModelURL(bundle: .main),
            "silero_vad.onnx must be bundled in Komz.app"
        )
        let vad = try SherpaOnnxVADEngine(modelURL: vadURL, settings: .liveDictation)
        let silenceWindow = [Float](repeating: 0.0, count: vad.windowSize)
        for _ in 0..<8 {
            await vad.acceptWaveform(silenceWindow)
        }
        let detected = await vad.isSpeechDetected()
        XCTAssertFalse(detected, "Pure silence should not trigger speech detection")
        let segments = await vad.popAllSegments()
        XCTAssertTrue(segments.isEmpty)
    }

    @MainActor
    func testTelemetryPreferenceDefaultsToTrueAndRespectsImmediateOptOut() async throws {
        let suiteName = "io.synapsr.komz.telemetry.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        XCTAssertTrue(AppState.readTelemetryEnabled(from: defaults), "Telemetry must default to enabled when unset")

        let transport = CountingMockTransport(statusCode: 204)
        let config = AppConfiguration(
            infoDictionary: [
                "KOMZ_FEEDBACK_URL": "https://feedback.komz.bzh",
                "KOMZ_CATALOG_URL": "https://komz.bzh/catalog.json",
                "CFBundleShortVersionString": "0.1.0",
            ],
            applicationSupportDirectory: tempRoot
        )
        let appState = AppState(
            configuration: config,
            userDefaults: defaults,
            telemetryTransport: transport
        )
        XCTAssertTrue(appState.telemetryEnabled)

        let event = TelemetryEvent.transcription(
            TelemetryEvent.TranscriptionPayload(
                modelId: "komz-mini-v4",
                modelVersion: "4.0",
                appVersion: "0.1.0",
                source: .mic,
                audioDurationMs: 4200,
                inferenceDurationMs: 180
            )
        )

        let sentWhileEnabled = await appState.telemetryClient.send(event)
        XCTAssertTrue(sentWhileEnabled)
        let countAfterFirst = await transport.requestCount
        XCTAssertEqual(countAfterFirst, 1)
        let url = await transport.lastRequestURL
        XCTAssertEqual(url?.absoluteString, "https://feedback.komz.bzh/v1/telemetry")

        // Opt-out immediately persists and blocks subsequent telemetry requests
        appState.telemetryEnabled = false
        XCTAssertFalse(AppState.readTelemetryEnabled(from: defaults))
        XCTAssertEqual(defaults.object(forKey: "komz.telemetryEnabled") as? Bool, false)

        let sentWhileDisabled = await appState.telemetryClient.send(event)
        XCTAssertFalse(sentWhileDisabled)
        let countAfterOptOut = await transport.requestCount
        XCTAssertEqual(countAfterOptOut, 1, "Zero telemetry requests may be sent after opting out")

        // Re-enabling immediately resumes sending
        appState.telemetryEnabled = true
        XCTAssertTrue(AppState.readTelemetryEnabled(from: defaults))
        let sentAfterReenable = await appState.telemetryClient.send(event)
        XCTAssertTrue(sentAfterReenable)
        let countAfterReenable = await transport.requestCount
        XCTAssertEqual(countAfterReenable, 2)
    }

    @MainActor
    func testModelDownloadManagerEmitsTelemetryOnFailureAndIgnoresCancel() async throws {
        let suiteName = "io.synapsr.komz.dltelemetry.\(UUID().uuidString)"
        let defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        defer { defaults.removePersistentDomain(forName: suiteName) }

        let transport = CountingMockTransport(statusCode: 204)
        let telemetry = TelemetryClient(
            baseURLString: "https://feedback.komz.bzh",
            transport: transport,
            isEnabled: { true }
        )
        let manager = ModelDownloadManager(
            baseDirectory: tempRoot,
            userDefaults: defaults,
            telemetryClient: telemetry,
            appVersion: "0.1.0"
        )

        // Voluntary cancel on a non-existent/active pack must never emit telemetry
        manager.cancelDownload(for: "komz-mini-v4")
        try? await Task.sleep(for: .milliseconds(50))
        let countAfterCancel = await transport.requestCount
        XCTAssertEqual(countAfterCancel, 0)

        // Starting a download with an invalid descriptor fails and emits model_download (success: false)
        let invalidPack = ModelPackDescriptor(
            id: "komz-mini-v4",
            name: "Komz Mini v4",
            language: "br",
            tier: "mini",
            version: "4.0",
            featureDim: 80,
            downloadSize: 1000,
            archive: nil,
            files: nil
        )
        manager.startOrResumeDownload(for: invalidPack)

        // Wait briefly for detached fire-and-forget telemetry task to hit mock transport
        for _ in 0..<40 {
            if await transport.requestCount > 0 { break }
            try? await Task.sleep(for: .milliseconds(25))
        }
        let finalCount = await transport.requestCount
        XCTAssertEqual(finalCount, 1)
        let lastURL = await transport.lastRequestURL
        XCTAssertEqual(lastURL?.absoluteString, "https://feedback.komz.bzh/v1/telemetry")
    }

    @MainActor
    func testKeyboardDeepLinkRoutingAndWarmSessionPreferences() throws {
        let appSuite = "io.synapsr.komz.deeplink.app.\(UUID().uuidString)"
        let bridgeSuite = "io.synapsr.komz.deeplink.bridge.\(UUID().uuidString)"
        let appDefaults = try XCTUnwrap(UserDefaults(suiteName: appSuite))
        let bridgeDefaults = try XCTUnwrap(UserDefaults(suiteName: bridgeSuite))
        defer {
            appDefaults.removePersistentDomain(forName: appSuite)
            bridgeDefaults.removePersistentDomain(forName: bridgeSuite)
        }

        let bridgeStore = KeyboardBridgeStore(userDefaults: bridgeDefaults)
        let config = AppConfiguration(
            infoDictionary: [
                "KOMZ_FEEDBACK_URL": "https://feedback.komz.bzh",
                "KOMZ_CATALOG_URL": "https://komz.bzh/catalog.json",
                "CFBundleShortVersionString": "0.1.0",
            ],
            applicationSupportDirectory: tempRoot
        )
        let appState = AppState(
            configuration: config,
            userDefaults: appDefaults,
            telemetryTransport: CountingMockTransport(statusCode: 204),
            keyboardBridgeStore: bridgeStore
        )

        // Default warm session duration is 15 minutes and persists changes across controller + bridge store
        XCTAssertEqual(appState.keyboardController.warmSessionDuration, .fifteenMinutes)
        XCTAssertEqual(bridgeStore.readWarmSessionDuration(), .fifteenMinutes)

        appState.keyboardController.warmSessionDuration = .fiveMinutes
        XCTAssertEqual(bridgeStore.readWarmSessionDuration(), .fiveMinutes)
        XCTAssertEqual(appDefaults.string(forKey: KeyboardBridgeStore.warmDurationKey), "fiveMinutes")

        appState.keyboardController.warmSessionDuration = .oneHour
        XCTAssertEqual(bridgeStore.readWarmSessionDuration(), .oneHour)

        // Unknown URL returns false
        XCTAssertFalse(appState.handleDeepLink(try XCTUnwrap(URL(string: "https://komz.bzh"))))
        XCTAssertNil(appState.lastHandledDeepLink)

        // komz://keyboard/setup opens the guided keyboard setup sheet
        XCTAssertTrue(appState.handleDeepLink(KeyboardBridgeConstants.setupURL))
        XCTAssertEqual(appState.lastHandledDeepLink, .setup)
        XCTAssertTrue(appState.isShowingKeyboardSetup)
        XCTAssertTrue(appState.hasCompletedOnboarding)

        // komz://keyboard/dictate dismisses setup, switches to transcribe tab, and activates warm session
        appState.selectedTab = .settings
        XCTAssertTrue(appState.handleDeepLink(KeyboardBridgeConstants.dictateURL))
        XCTAssertEqual(appState.lastHandledDeepLink, .dictate)
        XCTAssertFalse(appState.isShowingKeyboardSetup)
        XCTAssertEqual(appState.selectedTab, .transcribe)
        XCTAssertTrue(appState.keyboardController.isWarmSessionActive)
        XCTAssertTrue(bridgeStore.readSessionState().isWarmSessionActive())

        // Stopping warm session clears expiry in both controller and shared bridge store
        appState.keyboardController.stopWarmSession()
        XCTAssertFalse(appState.keyboardController.isWarmSessionActive)
        XCTAssertFalse(bridgeStore.readSessionState().isWarmSessionActive())

        // Persisted warm session state from a terminated process is invalidated on new controller init
        bridgeStore.updateSessionState { state in
            state.status = .listening
            state.warmSessionExpiresAt = Date().addingTimeInterval(600)
        }
        let relaunchedAppState = AppState(
            configuration: config,
            userDefaults: appDefaults,
            telemetryTransport: CountingMockTransport(statusCode: 204),
            keyboardBridgeStore: bridgeStore
        )
        XCTAssertFalse(relaunchedAppState.keyboardController.isWarmSessionActive)
        XCTAssertFalse(bridgeStore.readSessionState().isWarmSessionActive())
        XCTAssertEqual(bridgeStore.readSessionState().status, .idle)
    }

    @MainActor
    func testKeyboardBackgroundAudioOSStatusErrorMapsToUserMessageAndInvalidatesWarmSession() throws {
        let appSuite = "io.synapsr.komz.osstatus.app.\(UUID().uuidString)"
        let bridgeSuite = "io.synapsr.komz.osstatus.bridge.\(UUID().uuidString)"
        let appDefaults = try XCTUnwrap(UserDefaults(suiteName: appSuite))
        let bridgeDefaults = try XCTUnwrap(UserDefaults(suiteName: bridgeSuite))
        defer {
            appDefaults.removePersistentDomain(forName: appSuite)
            bridgeDefaults.removePersistentDomain(forName: bridgeSuite)
        }

        let osStatus561015905 = NSError(domain: NSOSStatusErrorDomain, code: 561_015_905, userInfo: nil)
        let osStatus561145187 = NSError(domain: NSOSStatusErrorDomain, code: 561_145_187, userInfo: nil)
        let osStatus560557684 = NSError(domain: NSOSStatusErrorDomain, code: 560_557_684, userInfo: nil)
        let engineStartErr = MicrophoneCaptureError.engineStartFailed("Cannot start recording in background")

        for error in [osStatus561015905, osStatus561145187, osStatus560557684, engineStartErr] as [Error] {
            XCTAssertTrue(KeyboardWarmSessionController.isBackgroundAudioSessionError(error))
            for lang in AppLanguage.allCases {
                let mapped = KeyboardWarmSessionController.userFacingError(for: error, language: lang)
                XCTAssertTrue(mapped.shouldInvalidateWarmSession)
                XCTAssertEqual(mapped.message, KomzStrings.override("keyboard.error.session_expired", language: lang))
                XCTAssertFalse(mapped.message.localizedCaseInsensitiveContains("OSStatus"))
                XCTAssertFalse(mapped.message.contains("561015905"))
                XCTAssertFalse(mapped.message.contains("561145187"))
            }
        }

        let nonAudioError = URLError(.timedOut)
        XCTAssertFalse(KeyboardWarmSessionController.isBackgroundAudioSessionError(nonAudioError))
        XCTAssertFalse(KeyboardWarmSessionController.userFacingError(for: nonAudioError, language: .fr).shouldInvalidateWarmSession)
        XCTAssertFalse(KeyboardWarmSessionController.isBackgroundAudioSessionError(MicrophoneCaptureError.permissionDenied))

        let bridgeStore = KeyboardBridgeStore(userDefaults: bridgeDefaults)
        let config = AppConfiguration(
            infoDictionary: [
                "KOMZ_FEEDBACK_URL": "https://feedback.komz.bzh",
                "KOMZ_CATALOG_URL": "https://komz.bzh/catalog.json",
                "CFBundleShortVersionString": "0.1.0",
            ],
            applicationSupportDirectory: tempRoot
        )
        let appState = AppState(
            configuration: config,
            userDefaults: appDefaults,
            telemetryTransport: CountingMockTransport(statusCode: 204),
            keyboardBridgeStore: bridgeStore
        )

        // Activate warm session, then simulate OSStatus 561015905 failure:
        // warmSessionExpiresAt must be cleared so the next keyboard mic tap reopens Komz.
        appState.keyboardController.activateWarmSession(andStartDictation: false)
        XCTAssertTrue(appState.keyboardController.isWarmSessionActive)
        XCTAssertTrue(bridgeStore.readSessionState().isWarmSessionActive())

        appState.keyboardController.handleDictationFailure(osStatus561015905)
        XCTAssertFalse(appState.keyboardController.isWarmSessionActive)
        XCTAssertNil(appState.keyboardController.warmSessionExpiresAt)
        XCTAssertEqual(appState.keyboardController.dictationState, .error)

        let stateAfter561015905 = bridgeStore.readSessionState()
        XCTAssertNil(stateAfter561015905.warmSessionExpiresAt)
        XCTAssertFalse(stateAfter561015905.isWarmSessionActive())
        XCTAssertEqual(stateAfter561015905.status, .error)
        XCTAssertEqual(stateAfter561015905.errorMessage, KomzStrings.override("keyboard.error.session_expired"))

        // Re-activate and simulate OSStatus 561145187 failure.
        appState.keyboardController.activateWarmSession(andStartDictation: false)
        XCTAssertTrue(bridgeStore.readSessionState().isWarmSessionActive())

        appState.keyboardController.handleDictationFailure(osStatus561145187)
        let stateAfter561145187 = bridgeStore.readSessionState()
        XCTAssertNil(stateAfter561145187.warmSessionExpiresAt)
        XCTAssertFalse(stateAfter561145187.isWarmSessionActive())
        XCTAssertEqual(stateAfter561145187.status, .error)
        XCTAssertEqual(stateAfter561145187.errorMessage, KomzStrings.override("keyboard.error.session_expired"))

        // Re-activate and simulate an iOS audio session interruption while in standby.
        appState.keyboardController.activateWarmSession(andStartDictation: false)
        XCTAssertTrue(appState.keyboardController.isWarmSessionActive)
        appState.keyboardController.handleWarmStandbyInterrupted()
        XCTAssertFalse(appState.keyboardController.isWarmSessionActive)
        XCTAssertNil(appState.keyboardController.warmSessionExpiresAt)
        XCTAssertNil(bridgeStore.readSessionState().warmSessionExpiresAt)
    }

    func testKeyboardURLSchemeBackgroundAudioAndLocalizationCompliance() throws {
        // Verify Info.plist declares komz:// URL scheme and audio background mode
        let urlTypes = try XCTUnwrap(Bundle.main.object(forInfoDictionaryKey: "CFBundleURLTypes") as? [[String: Any]])
        let schemes = urlTypes.flatMap { ($0["CFBundleURLSchemes"] as? [String]) ?? [] }
        XCTAssertTrue(schemes.contains("komz"), "Info.plist must register the komz:// URL scheme")

        let bgModes = try XCTUnwrap(Bundle.main.object(forInfoDictionaryKey: "UIBackgroundModes") as? [String])
        XCTAssertTrue(bgModes.contains("audio"), "Info.plist must declare UIBackgroundModes -> audio for warm mic session")

        // Verify all keyboard setup & settings strings are localized in FR, BR, and EN
        let keyboardKeys = [
            "keyboard.banner.title",
            "keyboard.banner.cta",
            "keyboard.settings.section",
            "keyboard.settings.row_title",
            "keyboard.settings.status_ready",
            "keyboard.settings.status_setup",
            "keyboard.settings.warm_label",
            "keyboard.settings.warm_off",
            "keyboard.settings.warm_5m",
            "keyboard.settings.warm_15m",
            "keyboard.settings.warm_1h",
            "keyboard.setup.title",
            "keyboard.setup.ready_title",
            "keyboard.setup.step1.title",
            "keyboard.setup.step1.cta",
            "keyboard.setup.step2.title",
            "keyboard.setup.step2.guide_line1",
            "keyboard.setup.step2.guide_line2",
            "keyboard.setup.step2.privacy_note",
            "keyboard.setup.step2.cta",
            "keyboard.setup.step3.title",
            "keyboard.setup.step3.guide",
            "keyboard.setup.step3.placeholder",
            "keyboard.error.no_model",
            "keyboard.error.session_expired",
            "privacy.point_keyboard.title",
            "privacy.point_keyboard.body",
        ]
        for lang in AppLanguage.allCases {
            for key in keyboardKeys {
                let value = KomzStrings.override(key, language: lang)
                XCTAssertFalse(value.isEmpty, "Keyboard string '\(key)' must be non-empty for '\(lang.rawValue)'")
                XCTAssertNotEqual(value, key, "Keyboard string '\(key)' must be translated for '\(lang.rawValue)'")
            }
        }

        // App Review 5.1.1(iv): pre-permission mic button must say "Continuer"/"Continue", never "Autoriser"/"Allow"
        XCTAssertEqual(KomzStrings.override("keyboard.setup.step1.cta", language: .fr), "Continuer")
        XCTAssertEqual(KomzStrings.override("keyboard.setup.step1.cta", language: .en), "Continue")
        XCTAssertFalse(KomzStrings.override("keyboard.setup.step1.cta", language: .fr).localizedCaseInsensitiveContains("autoriser"))
        XCTAssertFalse(KomzStrings.override("keyboard.setup.step1.cta", language: .en).localizedCaseInsensitiveContains("allow"))
    }

    func testDownloadDisclosureAndConfirmationCopyCompliance() throws {
        // App Review 4.2.3(ii): disclose model download size and prompt users explicitly
        // before starting any additional resource download, across FR, BR, and EN.
        let mini = try XCTUnwrap(ModelCatalog.embeddedDefault.packs.first(where: { $0.id == "komz-mini-v4" }))
        let pro = try XCTUnwrap(ModelCatalog.embeddedDefault.packs.first(where: { $0.id == "komz-pro-v4" }))

        let expectedLaterByLang: [AppLanguage: String] = [
            .fr: "Plus tard",
            .br: "Diwezhatoc’h",
            .en: "Later",
        ]

        for lang in AppLanguage.allCases {
            let expectedMiniSize = lang == .en ? "~177 MB" : "~177 Mo"
            let expectedProSize = lang == .en ? "~922 MB" : "~922 Mo"

            let miniCopy = ModelDownloadConfirmationCopy(pack: mini, language: lang)
            XCTAssertEqual(miniCopy.sizeLabel, expectedMiniSize)
            XCTAssertTrue(miniCopy.title.contains("Komz Mini"), "Confirmation title must name Komz Mini for \(lang.rawValue)")
            XCTAssertTrue(miniCopy.message.contains("Komz Mini"), "Confirmation body must name Komz Mini for \(lang.rawValue)")
            XCTAssertTrue(miniCopy.message.contains(expectedMiniSize), "Confirmation body must disclose \(expectedMiniSize) for \(lang.rawValue)")
            XCTAssertTrue(miniCopy.message.contains("100"), "Confirmation body must note offline operation for \(lang.rawValue)")
            XCTAssertTrue(miniCopy.confirmLabel.contains(expectedMiniSize), "Confirm CTA must disclose \(expectedMiniSize) for \(lang.rawValue)")
            XCTAssertFalse(miniCopy.cancelLabel.isEmpty)
            XCTAssertNotEqual(miniCopy.cancelLabel, "packs.action.cancel")

            let proCopy = ModelDownloadConfirmationCopy(pack: pro, language: lang)
            XCTAssertEqual(proCopy.sizeLabel, expectedProSize)
            XCTAssertTrue(proCopy.title.contains("Komz Pro"))
            XCTAssertTrue(proCopy.message.contains("Komz Pro"))
            XCTAssertTrue(proCopy.message.contains(expectedProSize))
            XCTAssertTrue(proCopy.confirmLabel.contains(expectedProSize))

            let installCTA = KomzStrings.format("onboarding.install_cta_with_size", "Komz Mini", expectedMiniSize, language: lang)
            XCTAssertTrue(installCTA.contains("Komz Mini"))
            XCTAssertTrue(installCTA.contains(expectedMiniSize))

            let laterLabel = KomzStrings.text("onboarding.choose_pack.later", language: lang)
            XCTAssertEqual(laterLabel, expectedLaterByLang[lang])

            let noModelTitle = KomzStrings.text("main.no_model.title", language: lang)
            XCTAssertFalse(noModelTitle.isEmpty)
            XCTAssertNotEqual(noModelTitle, "main.no_model.title")

            let noModelSubtitle = KomzStrings.format("main.no_model.subtitle", "Komz Mini", expectedMiniSize, language: lang)
            XCTAssertTrue(noModelSubtitle.contains("Komz Mini"))
            XCTAssertTrue(noModelSubtitle.contains(expectedMiniSize))

            let updateCTA = KomzStrings.format("packs.action.update_with_size", expectedMiniSize, language: lang)
            XCTAssertTrue(updateCTA.contains(expectedMiniSize))
        }
    }
}
