import Foundation

public enum FeedbackRating: String, Codable, Sendable, Equatable, CaseIterable, Identifiable {
    case good
    case bad

    public var id: String { rawValue }
}

public enum TranscriptionSource: String, Codable, Sendable, Equatable {
    case mic
    case `import`
}

public struct FeedbackAppInfo: Codable, Sendable, Equatable {
    public let platform: String
    public let version: String

    public init(platform: String = "ios", version: String = "0.1.0") {
        self.platform = platform
        self.version = version
    }
}

public struct FeedbackConsent: Codable, Sendable, Equatable {
    public static let currentVersion = "2026-12-01"

    public let accepted: Bool
    public let version: String
    public let acceptedAt: String

    public init(accepted: Bool, version: String = FeedbackConsent.currentVersion, acceptedAt: Date = Date()) {
        self.accepted = accepted
        self.version = version
        self.acceptedAt = Self.iso8601String(from: acceptedAt)
    }

    public init(accepted: Bool, version: String, acceptedAtISO8601: String) {
        self.accepted = accepted
        self.version = version
        self.acceptedAt = acceptedAtISO8601
    }

    public static func iso8601String(from date: Date) -> String {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter.string(from: date)
    }
}

public struct FeedbackMetadata: Codable, Sendable, Equatable {
    public let clientId: String
    public let rating: FeedbackRating
    public let transcript: String
    public let correctedText: String?
    public let modelId: String
    public let modelVersion: String?
    public let source: TranscriptionSource
    public let durationMs: Int
    public let locale: String
    public let app: FeedbackAppInfo
    public let consent: FeedbackConsent

    public init(
        clientId: String,
        rating: FeedbackRating,
        transcript: String,
        correctedText: String?,
        modelId: String,
        modelVersion: String?,
        source: TranscriptionSource,
        durationMs: Int,
        locale: String,
        app: FeedbackAppInfo = FeedbackAppInfo(),
        consent: FeedbackConsent
    ) {
        self.clientId = clientId
        self.rating = rating
        self.transcript = transcript
        self.correctedText = correctedText
        self.modelId = modelId
        self.modelVersion = modelVersion
        self.source = source
        self.durationMs = durationMs
        self.locale = locale
        self.app = app
        self.consent = consent
    }

    private enum CodingKeys: String, CodingKey {
        case clientId
        case rating
        case transcript
        case correctedText
        case modelId
        case modelVersion
        case source
        case durationMs
        case locale
        case app
        case consent
    }

    /// Encodes optional `correctedText` and `modelVersion` explicitly as `null` when nil to match the API schema.
    public func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(clientId, forKey: .clientId)
        try container.encode(rating, forKey: .rating)
        try container.encode(transcript, forKey: .transcript)
        if let correctedText {
            try container.encode(correctedText, forKey: .correctedText)
        } else {
            try container.encodeNil(forKey: .correctedText)
        }
        try container.encode(modelId, forKey: .modelId)
        if let modelVersion {
            try container.encode(modelVersion, forKey: .modelVersion)
        } else {
            try container.encodeNil(forKey: .modelVersion)
        }
        try container.encode(source, forKey: .source)
        try container.encode(durationMs, forKey: .durationMs)
        try container.encode(locale, forKey: .locale)
        try container.encode(app, forKey: .app)
        try container.encode(consent, forKey: .consent)
    }
}

public struct FeedbackQueuedItem: Codable, Sendable, Equatable, Identifiable {
    public let id: UUID
    public let idempotencyKey: String
    public let historyItemID: UUID?
    public let metadata: FeedbackMetadata
    public let audioFilename: String
    public let createdAt: Date
    public var attemptCount: Int
    public var nextRetryAt: Date
    public var lastError: String?

    public init(
        id: UUID = UUID(),
        idempotencyKey: String = UUID().uuidString.lowercased(),
        historyItemID: UUID? = nil,
        metadata: FeedbackMetadata,
        audioFilename: String,
        createdAt: Date = Date(),
        attemptCount: Int = 0,
        nextRetryAt: Date = Date(),
        lastError: String? = nil
    ) {
        self.id = id
        self.idempotencyKey = idempotencyKey
        self.historyItemID = historyItemID
        self.metadata = metadata
        self.audioFilename = audioFilename
        self.createdAt = createdAt
        self.attemptCount = attemptCount
        self.nextRetryAt = nextRetryAt
        self.lastError = lastError
    }
}

public enum FeedbackError: Error, LocalizedError, Equatable, Sendable {
    case consentNotAccepted
    case audioTooLarge(bytes: Int, maxBytes: Int)
    case missingAudioFile
    case serverNotConfigured
    case invalidServerURL(String)

    public var errorDescription: String? {
        switch self {
        case .consentNotAccepted:
            return "Consent must be explicitly accepted before uploading feedback."
        case .audioTooLarge(let bytes, let maxBytes):
            return "Audio payload (\(bytes) bytes) exceeds the \(maxBytes)-byte limit."
        case .missingAudioFile:
            return "Audio file for queued feedback is missing."
        case .serverNotConfigured:
            return "Feedback server URL is not configured."
        case .invalidServerURL(let raw):
            return "Invalid feedback server URL: \(raw)"
        }
    }
}
