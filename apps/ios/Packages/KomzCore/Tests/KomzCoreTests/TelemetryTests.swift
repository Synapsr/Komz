import Foundation
import KomzCore
import XCTest

private final class AtomicFlag: @unchecked Sendable {
    private let lock = NSLock()
    private var _value: Bool

    init(_ value: Bool) {
        self._value = value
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

private actor MockTelemetryTransport: HTTPTransportProtocol {
    private(set) var recordedRequests: [URLRequest] = []
    var statusCode: Int
    var errorToThrow: (any Error)?
    private var onRequest: (@Sendable (URLRequest) -> Void)?

    init(statusCode: Int = 204, errorToThrow: (any Error)? = nil) {
        self.statusCode = statusCode
        self.errorToThrow = errorToThrow
    }

    func setStatusCode(_ code: Int) {
        statusCode = code
    }

    func setError(_ error: (any Error)?) {
        errorToThrow = error
    }

    func setOnRequest(_ handler: (@Sendable (URLRequest) -> Void)?) {
        onRequest = handler
    }

    func send(_ request: URLRequest) async throws -> HTTPTransportResponse {
        recordedRequests.append(request)
        onRequest?(request)
        if let errorToThrow {
            throw errorToThrow
        }
        return HTTPTransportResponse(statusCode: statusCode, body: Data())
    }
}

final class TelemetryTests: XCTestCase {
    private let forbiddenPIIKeys: Set<String> = [
        "clientId",
        "client_id",
        "audio",
        "transcript",
        "text",
        "correctedText",
        "idfv",
        "idfa",
        "deviceId",
        "device_id",
        "userId",
        "user_id",
        "ip",
    ]

    func testModelDownloadEventExactJSONContractAndZeroPII() throws {
        let event = TelemetryEvent.modelDownload(
            TelemetryEvent.ModelDownloadPayload(
                modelId: "komz-mini-v4",
                modelVersion: "4.0",
                platform: "ios",
                appVersion: "0.1.0",
                success: true,
                durationMs: 4200
            )
        )

        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]
        let data = try encoder.encode(event)
        let json = try XCTUnwrap(JSONSerialization.jsonObject(with: data) as? [String: Any])

        XCTAssertEqual(
            Set(json.keys),
            ["event", "modelId", "modelVersion", "platform", "appVersion", "success", "durationMs"]
        )
        XCTAssertTrue(Set(json.keys).isDisjoint(with: forbiddenPIIKeys))
        XCTAssertEqual(json["event"] as? String, "model_download")
        XCTAssertEqual(json["modelId"] as? String, "komz-mini-v4")
        XCTAssertEqual(json["modelVersion"] as? String, "4.0")
        XCTAssertEqual(json["platform"] as? String, "ios")
        XCTAssertEqual(json["appVersion"] as? String, "0.1.0")
        XCTAssertEqual(json["success"] as? Bool, true)
        XCTAssertEqual(json["durationMs"] as? Int, 4200)

        let decoded = try JSONDecoder().decode(TelemetryEvent.self, from: data)
        XCTAssertEqual(decoded, event)

        // Failed download with nil modelVersion and negative durationMs clamped to 0
        let failedEvent = TelemetryEvent.modelDownload(
            TelemetryEvent.ModelDownloadPayload(
                modelId: "komz-pro-v4",
                modelVersion: nil,
                appVersion: "0.1.0",
                success: false,
                durationMs: -50
            )
        )
        let failedData = try encoder.encode(failedEvent)
        let failedJSON = try XCTUnwrap(JSONSerialization.jsonObject(with: failedData) as? [String: Any])
        XCTAssertEqual(
            Set(failedJSON.keys),
            ["event", "modelId", "platform", "appVersion", "success", "durationMs"]
        )
        XCTAssertNil(failedJSON["modelVersion"])
        XCTAssertEqual(failedJSON["success"] as? Bool, false)
        XCTAssertEqual(failedJSON["durationMs"] as? Int, 0)
    }

    func testTranscriptionEventExactJSONContractForMicAndImportAndZeroPII() throws {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]

        let micEvent = TelemetryEvent.transcription(
            TelemetryEvent.TranscriptionPayload(
                modelId: "komz-mini-v4",
                modelVersion: "4.0",
                platform: "ios",
                appVersion: "0.1.0",
                source: .mic,
                audioDurationMs: 12450,
                inferenceDurationMs: 310
            )
        )
        let micData = try encoder.encode(micEvent)
        let micJSON = try XCTUnwrap(JSONSerialization.jsonObject(with: micData) as? [String: Any])

        XCTAssertEqual(
            Set(micJSON.keys),
            ["event", "modelId", "modelVersion", "platform", "appVersion", "source", "audioDurationMs", "inferenceDurationMs"]
        )
        XCTAssertTrue(Set(micJSON.keys).isDisjoint(with: forbiddenPIIKeys))
        XCTAssertEqual(micJSON["event"] as? String, "transcription")
        XCTAssertEqual(micJSON["modelId"] as? String, "komz-mini-v4")
        XCTAssertEqual(micJSON["modelVersion"] as? String, "4.0")
        XCTAssertEqual(micJSON["platform"] as? String, "ios")
        XCTAssertEqual(micJSON["appVersion"] as? String, "0.1.0")
        XCTAssertEqual(micJSON["source"] as? String, "mic")
        XCTAssertEqual(micJSON["audioDurationMs"] as? Int, 12450)
        XCTAssertEqual(micJSON["inferenceDurationMs"] as? Int, 310)
        XCTAssertEqual(try JSONDecoder().decode(TelemetryEvent.self, from: micData), micEvent)

        let importEvent = TelemetryEvent.transcription(
            TelemetryEvent.TranscriptionPayload(
                modelId: "komz-pro-v4",
                modelVersion: "4.0",
                platform: "ios",
                appVersion: "0.1.0",
                source: .import,
                audioDurationMs: 65000,
                inferenceDurationMs: 1850
            )
        )
        let importData = try encoder.encode(importEvent)
        let importJSON = try XCTUnwrap(JSONSerialization.jsonObject(with: importData) as? [String: Any])

        XCTAssertEqual(importJSON["source"] as? String, "import")
        XCTAssertEqual(importJSON["audioDurationMs"] as? Int, 65000)
        XCTAssertEqual(importJSON["inferenceDurationMs"] as? Int, 1850)
        XCTAssertTrue(Set(importJSON.keys).isDisjoint(with: forbiddenPIIKeys))
        XCTAssertEqual(try JSONDecoder().decode(TelemetryEvent.self, from: importData), importEvent)
    }

    func testClientPostsToTelemetryEndpointWithTimeoutAndJSONHeader() async throws {
        let transport = MockTelemetryTransport(statusCode: 204)
        let client = TelemetryClient(
            baseURLString: "https://feedback.komz.bzh/",
            transport: transport,
            isEnabled: { true }
        )

        let event = TelemetryEvent.modelDownload(
            TelemetryEvent.ModelDownloadPayload(
                modelId: "komz-mini-v4",
                modelVersion: "4.0",
                appVersion: "0.1.0",
                success: true,
                durationMs: 4200
            )
        )

        let sent = await client.send(event)
        XCTAssertTrue(sent)

        let requests = await transport.recordedRequests
        XCTAssertEqual(requests.count, 1)
        let request = try XCTUnwrap(requests.first)
        XCTAssertEqual(request.url?.absoluteString, "https://feedback.komz.bzh/v1/telemetry")
        XCTAssertEqual(request.httpMethod, "POST")
        XCTAssertEqual(request.value(forHTTPHeaderField: "Content-Type"), "application/json")
        XCTAssertEqual(request.timeoutInterval, 8.0, accuracy: 0.001)

        let body = try XCTUnwrap(request.httpBody)
        let decoded = try JSONDecoder().decode(TelemetryEvent.self, from: body)
        XCTAssertEqual(decoded, event)
    }

    func testClientRespectsOptOutImmediately() async {
        let enabledFlag = AtomicFlag(false)
        let transport = MockTelemetryTransport(statusCode: 204)
        let client = TelemetryClient(
            baseURLString: "https://feedback.komz.bzh",
            transport: transport,
            isEnabled: { enabledFlag.value }
        )

        let event = TelemetryEvent.transcription(
            TelemetryEvent.TranscriptionPayload(
                modelId: "komz-mini-v4",
                modelVersion: "4.0",
                appVersion: "0.1.0",
                source: .mic,
                audioDurationMs: 5000,
                inferenceDurationMs: 200
            )
        )

        // Disabled -> zero requests
        let firstSent = await client.send(event)
        XCTAssertFalse(firstSent)
        client.track(event)
        let countWhileDisabled = await transport.recordedRequests.count
        XCTAssertEqual(countWhileDisabled, 0)

        // Enabled -> sends 1 request
        enabledFlag.set(true)
        let secondSent = await client.send(event)
        XCTAssertTrue(secondSent)
        let countAfterEnable = await transport.recordedRequests.count
        XCTAssertEqual(countAfterEnable, 1)

        // Disabled again -> immediately stops sending
        enabledFlag.set(false)
        let thirdSent = await client.send(event)
        XCTAssertFalse(thirdSent)
        let countAfterDisable = await transport.recordedRequests.count
        XCTAssertEqual(countAfterDisable, 1)
    }

    func testClientSwallowsNetworkErrorsHTTP500AndInvalidURLs() async {
        let event = TelemetryEvent.modelDownload(
            TelemetryEvent.ModelDownloadPayload(
                modelId: "komz-mini-v4",
                modelVersion: "4.0",
                appVersion: "0.1.0",
                success: true,
                durationMs: 1200
            )
        )

        // HTTP 500
        let transport500 = MockTelemetryTransport(statusCode: 500)
        let client500 = TelemetryClient(
            baseURLString: "https://feedback.komz.bzh",
            transport: transport500,
            isEnabled: { true }
        )
        let result500 = await client500.send(event)
        XCTAssertFalse(result500)
        let count500 = await transport500.recordedRequests.count
        XCTAssertEqual(count500, 1)

        // Network failure (offline / timeout)
        let transportOffline = MockTelemetryTransport(errorToThrow: URLError(.notConnectedToInternet))
        let clientOffline = TelemetryClient(
            baseURLString: "https://feedback.komz.bzh",
            transport: transportOffline,
            isEnabled: { true }
        )
        let resultOffline = await clientOffline.send(event)
        XCTAssertFalse(resultOffline)

        let transportTimeout = MockTelemetryTransport(errorToThrow: URLError(.timedOut))
        let clientTimeout = TelemetryClient(
            baseURLString: "https://feedback.komz.bzh",
            transport: transportTimeout,
            isEnabled: { true }
        )
        let resultTimeout = await clientTimeout.send(event)
        XCTAssertFalse(resultTimeout)

        // Empty or invalid base URL -> never invokes transport
        let transportUnused = MockTelemetryTransport(statusCode: 204)
        let emptyClient = TelemetryClient(baseURLString: "   ", transport: transportUnused)
        let invalidClient = TelemetryClient(baseURLString: "not a url", transport: transportUnused)
        let emptyResult = await emptyClient.send(event)
        let invalidResult = await invalidClient.send(event)
        XCTAssertFalse(emptyResult)
        XCTAssertFalse(invalidResult)
        let unusedCount = await transportUnused.recordedRequests.count
        XCTAssertEqual(unusedCount, 0)
    }

    func testTrackDispatchesFireAndForgetRequest() async {
        let transport = MockTelemetryTransport(statusCode: 204)
        let client = TelemetryClient(
            baseURLString: "https://feedback.komz.bzh",
            transport: transport,
            isEnabled: { true }
        )

        let capturedRequest: URLRequest = await withCheckedContinuation { continuation in
            Task {
                await transport.setOnRequest { request in
                    continuation.resume(returning: request)
                }
                client.track(
                    .transcription(
                        TelemetryEvent.TranscriptionPayload(
                            modelId: "komz-mini-v4",
                            modelVersion: "4.0",
                            appVersion: "0.1.0",
                            source: .import,
                            audioDurationMs: 8000,
                            inferenceDurationMs: 250
                        )
                    )
                )
            }
        }

        XCTAssertEqual(capturedRequest.url?.absoluteString, "https://feedback.komz.bzh/v1/telemetry")
        XCTAssertEqual(capturedRequest.httpMethod, "POST")
    }
}
