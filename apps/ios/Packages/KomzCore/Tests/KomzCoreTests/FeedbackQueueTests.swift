import Foundation
import KomzCore
import XCTest

private actor MockHTTPTransport: HTTPTransportProtocol {
    var responses: [Result<HTTPTransportResponse, Error>]
    private(set) var capturedRequests: [URLRequest] = []

    init(responses: [Result<HTTPTransportResponse, Error>]) {
        self.responses = responses
    }

    func send(_ request: URLRequest) async throws -> HTTPTransportResponse {
        capturedRequests.append(request)
        guard !responses.isEmpty else {
            return HTTPTransportResponse(statusCode: 500)
        }
        let next = responses.removeFirst()
        return try next.get()
    }
}

final class FeedbackQueueTests: XCTestCase {
    private var tempRoot: URL!

    override func setUpWithError() throws {
        tempRoot = FileManager.default.temporaryDirectory
            .appendingPathComponent("komz-feedback-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: tempRoot, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        try? FileManager.default.removeItem(at: tempRoot)
    }

    private func makeMetadata(consentAccepted: Bool, correctedText: String? = nil) -> FeedbackMetadata {
        FeedbackMetadata(
            clientId: "client-uuid-123",
            rating: .bad,
            transcript: "Bonjour Brest",
            correctedText: correctedText,
            modelId: "fr-fastconformer-115m-int8",
            modelVersion: nil,
            source: .mic,
            durationMs: 2500,
            locale: "fr-FR",
            app: FeedbackAppInfo(platform: "ios", version: "0.1.0"),
            consent: FeedbackConsent(accepted: consentAccepted, version: "2026-12-01", acceptedAtISO8601: "2026-12-02T12:00:00Z")
        )
    }

    func testConsentFalseIsRejectedByBuilderAndQueueStore() async throws {
        let wav = try WAVCodec.encodePCM16Mono(samples: [0.1, -0.1, 0.2])
        let metadata = makeMetadata(consentAccepted: false)

        XCTAssertThrowsError(try FeedbackMultipartBuilder.build(audioWAVData: wav, metadata: metadata)) { error in
            XCTAssertEqual(error as? FeedbackError, .consentNotAccepted)
        }

        let store = try FeedbackQueueStore(baseDirectory: tempRoot)
        do {
            _ = try await store.enqueue(metadata: metadata, audioWAVData: wav)
            XCTFail("Expected consentNotAccepted")
        } catch let error as FeedbackError {
            XCTAssertEqual(error, .consentNotAccepted)
        }
        let count = await store.pendingCount()
        XCTAssertEqual(count, 0)
    }

    func testMultipartSerializationMatchesContract() throws {
        let wav = try WAVCodec.encodePCM16Mono(samples: [0.0, 0.5, -0.5])
        let metadata = makeMetadata(consentAccepted: true, correctedText: nil)

        let payload = try FeedbackMultipartBuilder.build(audioWAVData: wav, metadata: metadata, boundary: "TestBoundary")
        let request = try FeedbackMultipartBuilder.buildRequest(
            baseURLString: "https://feedback.komz.bzh/",
            idempotencyKey: "idem-key-1",
            payload: payload
        )

        XCTAssertEqual(request.url?.absoluteString, "https://feedback.komz.bzh/v1/feedback")
        XCTAssertEqual(request.httpMethod, "POST")
        XCTAssertEqual(request.value(forHTTPHeaderField: "Idempotency-Key"), "idem-key-1")
        XCTAssertEqual(request.value(forHTTPHeaderField: "Content-Type"), "multipart/form-data; boundary=TestBoundary")

        let jsonObj = try JSONSerialization.jsonObject(with: Data(payload.metadataJSON.utf8)) as? [String: Any]
        XCTAssertEqual(jsonObj?["clientId"] as? String, "client-uuid-123")
        XCTAssertEqual(jsonObj?["rating"] as? String, "bad")
        XCTAssertEqual(jsonObj?["transcript"] as? String, "Bonjour Brest")
        XCTAssertTrue(jsonObj?["correctedText"] is NSNull)
        XCTAssertTrue(jsonObj?["modelVersion"] is NSNull)
        XCTAssertEqual(jsonObj?["modelId"] as? String, "fr-fastconformer-115m-int8")
        XCTAssertEqual(jsonObj?["source"] as? String, "mic")
        XCTAssertEqual(jsonObj?["durationMs"] as? Int, 2500)
        XCTAssertEqual(jsonObj?["locale"] as? String, "fr-FR")

        let app = jsonObj?["app"] as? [String: Any]
        XCTAssertEqual(app?["platform"] as? String, "ios")
        XCTAssertEqual(app?["version"] as? String, "0.1.0")

        let consent = jsonObj?["consent"] as? [String: Any]
        XCTAssertEqual(consent?["accepted"] as? Bool, true)
        XCTAssertEqual(consent?["version"] as? String, "2026-12-01")
    }

    func testQueuePersistsAcrossRestartsAndHandlesResponses() async throws {
        let wav = try WAVCodec.encodePCM16Mono(samples: [Float](repeating: 0.2, count: 160))
        let now = Date(timeIntervalSince1970: 1_700_000_000)

        let store1 = try FeedbackQueueStore(baseDirectory: tempRoot)
        let queued = try await store1.enqueue(metadata: makeMetadata(consentAccepted: true, correctedText: "Bonjour, Brest !"), audioWAVData: wav, now: now)

        // Simulate app restart by opening a fresh store at the same directory
        let store2 = try FeedbackQueueStore(baseDirectory: tempRoot)
        let loaded = await store2.allItems()
        XCTAssertEqual(loaded.count, 1)
        XCTAssertEqual(loaded.first?.id, queued.id)

        // 1. Empty URL keeps item queued
        let transport = MockHTTPTransport(responses: [
            .success(HTTPTransportResponse(statusCode: 429, headers: ["Retry-After": "120"])),
            .success(HTTPTransportResponse(statusCode: 503)),
            .success(HTTPTransportResponse(statusCode: 201, body: Data("{\"id\":\"srv-42\"}".utf8))),
        ])
        let uploader = FeedbackUploader(queueStore: store2, transport: transport)

        let skipped = await uploader.processDueItems(feedbackBaseURL: "", now: now)
        XCTAssertEqual(skipped.first?.status, .skippedServerNotConfigured)
        let pendingAfterSkip = await store2.pendingCount()
        XCTAssertEqual(pendingAfterSkip, 1)

        // 2. 429 with Retry-After: 120 schedules retry 120s later
        let retry429 = await uploader.processDueItems(feedbackBaseURL: "https://feedback.komz.bzh", now: now)
        if case .retryScheduled = retry429.first?.status {} else { XCTFail("Expected retryScheduled") }
        let after429 = await store2.allItems().first
        XCTAssertEqual(after429?.attemptCount, 1)
        XCTAssertEqual(after429?.nextRetryAt.timeIntervalSince(now) ?? 0, 120, accuracy: 0.5)

        // 3. 503 schedules exponential backoff
        let after120s = now.addingTimeInterval(121)
        _ = await uploader.processDueItems(feedbackBaseURL: "https://feedback.komz.bzh", now: after120s)
        let after503 = await store2.allItems().first
        XCTAssertEqual(after503?.attemptCount, 2)
        XCTAssertEqual(after503?.nextRetryAt.timeIntervalSince(after120s) ?? 0, 30, accuracy: 0.5)

        // 4. 201 removes item and deletes temporary audio file
        let afterBackoff = after120s.addingTimeInterval(35)
        let uploaded = await uploader.processDueItems(feedbackBaseURL: "https://feedback.komz.bzh", now: afterBackoff)
        XCTAssertEqual(uploaded.first?.status, .uploaded(serverID: "srv-42"))
        let pendingFinal = await store2.pendingCount()
        XCTAssertEqual(pendingFinal, 0)

        let audioFile = tempRoot.appendingPathComponent("Feedback/PendingAudio/\(queued.audioFilename)")
        XCTAssertFalse(FileManager.default.fileExists(atPath: audioFile.path))
    }

    func testPermanent400RemovesItemAndDeletesAudio() async throws {
        let wav = try WAVCodec.encodePCM16Mono(samples: [0.1, 0.2])
        let store = try FeedbackQueueStore(baseDirectory: tempRoot)
        let queued = try await store.enqueue(metadata: makeMetadata(consentAccepted: true), audioWAVData: wav)

        let transport = MockHTTPTransport(responses: [.success(HTTPTransportResponse(statusCode: 400))])
        let uploader = FeedbackUploader(queueStore: store, transport: transport)
        let outcomes = await uploader.processDueItems(feedbackBaseURL: "https://feedback.komz.bzh")

        XCTAssertEqual(outcomes.first?.status, .droppedPermanent(reason: "HTTP 400"))
        let pending = await store.pendingCount()
        XCTAssertEqual(pending, 0)
        let audioFile = tempRoot.appendingPathComponent("Feedback/PendingAudio/\(queued.audioFilename)")
        XCTAssertFalse(FileManager.default.fileExists(atPath: audioFile.path))
    }
}
