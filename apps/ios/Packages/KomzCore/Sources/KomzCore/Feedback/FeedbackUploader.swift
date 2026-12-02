import Foundation

public struct HTTPTransportResponse: Sendable, Equatable {
    public let statusCode: Int
    public let headers: [String: String]
    public let body: Data

    public init(statusCode: Int, headers: [String: String] = [:], body: Data = Data()) {
        self.statusCode = statusCode
        self.headers = headers
        self.body = body
    }

    public func headerValue(named name: String) -> String? {
        let lower = name.lowercased()
        for (key, value) in headers where key.lowercased() == lower {
            return value
        }
        return nil
    }
}

public protocol HTTPTransportProtocol: Sendable {
    func send(_ request: URLRequest) async throws -> HTTPTransportResponse
}

public struct URLSessionHTTPTransport: HTTPTransportProtocol {
    private let session: URLSession

    public init(session: URLSession = .shared) {
        self.session = session
    }

    public func send(_ request: URLRequest) async throws -> HTTPTransportResponse {
        let (data, response) = try await session.data(for: request)
        guard let http = response as? HTTPURLResponse else {
            throw URLError(.badServerResponse)
        }
        var headers: [String: String] = [:]
        for (key, value) in http.allHeaderFields {
            headers[String(describing: key)] = String(describing: value)
        }
        return HTTPTransportResponse(statusCode: http.statusCode, headers: headers, body: data)
    }
}

public struct FeedbackUploadOutcome: Sendable, Equatable {
    public let itemID: UUID
    public let historyItemID: UUID?
    public let status: Status

    public enum Status: Sendable, Equatable {
        case uploaded(serverID: String?)
        case retryScheduled(reason: String)
        case droppedPermanent(reason: String)
        case skippedServerNotConfigured
    }

    public init(itemID: UUID, historyItemID: UUID?, status: Status) {
        self.itemID = itemID
        self.historyItemID = historyItemID
        self.status = status
    }
}

public struct FeedbackUploader: Sendable {
    private let queueStore: FeedbackQueueStore
    private let transport: any HTTPTransportProtocol

    public init(
        queueStore: FeedbackQueueStore,
        transport: any HTTPTransportProtocol = URLSessionHTTPTransport()
    ) {
        self.queueStore = queueStore
        self.transport = transport
    }

    public func processDueItems(
        feedbackBaseURL: String,
        forceAll: Bool = false,
        now: Date = Date()
    ) async -> [FeedbackUploadOutcome] {
        let trimmedURL = feedbackBaseURL.trimmingCharacters(in: .whitespacesAndNewlines)
        let items = forceAll ? await queueStore.allItems() : await queueStore.dueItems(now: now)
        guard !items.isEmpty else { return [] }

        if trimmedURL.isEmpty {
            return items.map {
                FeedbackUploadOutcome(
                    itemID: $0.id,
                    historyItemID: $0.historyItemID,
                    status: .skippedServerNotConfigured
                )
            }
        }

        var outcomes: [FeedbackUploadOutcome] = []
        for item in items {
            let outcome = await uploadSingleItem(item, feedbackBaseURL: trimmedURL, now: now)
            outcomes.append(outcome)
        }
        return outcomes
    }

    private func uploadSingleItem(
        _ item: FeedbackQueuedItem,
        feedbackBaseURL: String,
        now: Date
    ) async -> FeedbackUploadOutcome {
        guard item.metadata.consent.accepted else {
            try? await queueStore.markPermanentFailure(id: item.id)
            return FeedbackUploadOutcome(
                itemID: item.id,
                historyItemID: item.historyItemID,
                status: .droppedPermanent(reason: "Consent not accepted")
            )
        }

        let audioData: Data
        do {
            audioData = try await queueStore.audioData(for: item)
        } catch {
            try? await queueStore.markPermanentFailure(id: item.id)
            return FeedbackUploadOutcome(
                itemID: item.id,
                historyItemID: item.historyItemID,
                status: .droppedPermanent(reason: error.localizedDescription)
            )
        }

        let request: URLRequest
        do {
            let payload = try FeedbackMultipartBuilder.build(audioWAVData: audioData, metadata: item.metadata)
            request = try FeedbackMultipartBuilder.buildRequest(
                baseURLString: feedbackBaseURL,
                idempotencyKey: item.idempotencyKey,
                payload: payload
            )
        } catch FeedbackError.serverNotConfigured {
            return FeedbackUploadOutcome(
                itemID: item.id,
                historyItemID: item.historyItemID,
                status: .skippedServerNotConfigured
            )
        } catch FeedbackError.invalidServerURL(let raw) {
            return FeedbackUploadOutcome(
                itemID: item.id,
                historyItemID: item.historyItemID,
                status: .retryScheduled(reason: "Invalid server URL: \(raw)")
            )
        } catch {
            try? await queueStore.markPermanentFailure(id: item.id)
            return FeedbackUploadOutcome(
                itemID: item.id,
                historyItemID: item.historyItemID,
                status: .droppedPermanent(reason: error.localizedDescription)
            )
        }

        do {
            let response = try await transport.send(request)
            switch response.statusCode {
            case 200, 201:
                try? await queueStore.markCompleted(id: item.id)
                let serverID = Self.extractServerID(from: response.body)
                return FeedbackUploadOutcome(
                    itemID: item.id,
                    historyItemID: item.historyItemID,
                    status: .uploaded(serverID: serverID)
                )

            case 400, 413:
                try? await queueStore.markPermanentFailure(id: item.id)
                let reason = "HTTP \(response.statusCode)"
                return FeedbackUploadOutcome(
                    itemID: item.id,
                    historyItemID: item.historyItemID,
                    status: .droppedPermanent(reason: reason)
                )

            case 429:
                let retryAfter = Self.parseRetryAfter(response.headerValue(named: "Retry-After"), now: now)
                let reason = "HTTP 429 Too Many Requests"
                try? await queueStore.markRetryableFailure(
                    id: item.id,
                    errorMessage: reason,
                    retryAfterSeconds: retryAfter,
                    now: now
                )
                return FeedbackUploadOutcome(
                    itemID: item.id,
                    historyItemID: item.historyItemID,
                    status: .retryScheduled(reason: reason)
                )

            default:
                let reason = "HTTP \(response.statusCode)"
                try? await queueStore.markRetryableFailure(
                    id: item.id,
                    errorMessage: reason,
                    retryAfterSeconds: nil,
                    now: now
                )
                return FeedbackUploadOutcome(
                    itemID: item.id,
                    historyItemID: item.historyItemID,
                    status: .retryScheduled(reason: reason)
                )
            }
        } catch {
            let reason = error.localizedDescription
            try? await queueStore.markRetryableFailure(
                id: item.id,
                errorMessage: reason,
                retryAfterSeconds: nil,
                now: now
            )
            return FeedbackUploadOutcome(
                itemID: item.id,
                historyItemID: item.historyItemID,
                status: .retryScheduled(reason: reason)
            )
        }
    }

    public static func parseRetryAfter(_ header: String?, now: Date = Date()) -> TimeInterval? {
        guard let raw = header?.trimmingCharacters(in: .whitespacesAndNewlines), !raw.isEmpty else {
            return nil
        }
        if let seconds = TimeInterval(raw), seconds > 0 {
            return seconds
        }
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = TimeZone(secondsFromGMT: 0)
        formatter.dateFormat = "EEE, dd MMM yyyy HH:mm:ss zzz"
        if let date = formatter.date(from: raw) {
            let delta = date.timeIntervalSince(now)
            return delta > 0 ? delta : nil
        }
        return nil
    }

    private static func extractServerID(from data: Data) -> String? {
        guard let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }
        return object["id"] as? String
    }
}
