import Foundation
@testable import Komz
import KomzCore
import XCTest

private actor CountingMockTransport: HTTPTransportProtocol {
    private(set) var requestCount = 0
    let statusCode: Int

    init(statusCode: Int = 201) {
        self.statusCode = statusCode
    }

    func send(_ request: URLRequest) async throws -> HTTPTransportResponse {
        requestCount += 1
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
        let history = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let queue = try FeedbackQueueStore(baseDirectory: tempRoot)
        let transport = CountingMockTransport(statusCode: 201)

        let record = TranscriptionRecord(
            transcript: "Bonjour",
            source: .mic,
            durationMs: 1000,
            modelId: "fr-fastconformer-115m-int8"
        )
        try await history.add(record)

        let service = FeedbackService(
            queueStore: queue,
            historyStore: history,
            buildFeedbackURL: "https://feedback.komz.bzh",
            appVersion: "0.1.0",
            transport: transport
        )

        let result = try await service.submitFeedback(
            historyItemID: record.id,
            rating: .bad,
            transcript: "Bonjour",
            correctedText: "Bonjour !",
            consentAccepted: false,
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "fr-fastconformer-115m-int8",
            modelVersion: nil,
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
        let history = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let queue = try FeedbackQueueStore(baseDirectory: tempRoot)
        let transport = CountingMockTransport(statusCode: 201)

        let record = TranscriptionRecord(
            transcript: "Kenavo",
            source: .mic,
            durationMs: 1000,
            modelId: "fr-fastconformer-115m-int8"
        )
        try await history.add(record)

        let service = FeedbackService(
            queueStore: queue,
            historyStore: history,
            buildFeedbackURL: "https://feedback.komz.bzh",
            appVersion: "0.1.0",
            transport: transport
        )

        let result = try await service.submitFeedback(
            historyItemID: record.id,
            rating: .good,
            transcript: "Kenavo",
            correctedText: "Kenavo",
            consentAccepted: true,
            audioSamples16kHz: [Float](repeating: 0.1, count: 16_000),
            modelID: "fr-fastconformer-115m-int8",
            modelVersion: "1.0",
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
}
