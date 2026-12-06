import Foundation

/// Anonymous usage telemetry events sent to `POST ${feedbackURL}/v1/telemetry`.
///
/// Strictly contains NO audio, NO transcript text, NO `clientId`, NO IDFV/IDFA,
/// and NO personal or device-identifying information.
public enum TelemetryEvent: Codable, Sendable, Equatable {
    public static let iosPlatform = "ios"

    public struct ModelDownloadPayload: Codable, Sendable, Equatable {
        public let modelId: String
        public let modelVersion: String?
        public let platform: String
        public let appVersion: String
        public let success: Bool
        public let durationMs: Int

        public init(
            modelId: String,
            modelVersion: String? = nil,
            platform: String = TelemetryEvent.iosPlatform,
            appVersion: String,
            success: Bool,
            durationMs: Int
        ) {
            self.modelId = modelId
            self.modelVersion = modelVersion
            self.platform = platform
            self.appVersion = appVersion
            self.success = success
            self.durationMs = max(0, durationMs)
        }
    }

    public struct TranscriptionPayload: Codable, Sendable, Equatable {
        public let modelId: String
        public let modelVersion: String?
        public let platform: String
        public let appVersion: String
        public let source: TranscriptionSource
        public let audioDurationMs: Int
        public let inferenceDurationMs: Int

        public init(
            modelId: String,
            modelVersion: String? = nil,
            platform: String = TelemetryEvent.iosPlatform,
            appVersion: String,
            source: TranscriptionSource,
            audioDurationMs: Int,
            inferenceDurationMs: Int
        ) {
            self.modelId = modelId
            self.modelVersion = modelVersion
            self.platform = platform
            self.appVersion = appVersion
            self.source = source
            self.audioDurationMs = max(0, audioDurationMs)
            self.inferenceDurationMs = max(0, inferenceDurationMs)
        }
    }

    case modelDownload(ModelDownloadPayload)
    case transcription(TranscriptionPayload)

    public var eventName: String {
        switch self {
        case .modelDownload:
            return "model_download"
        case .transcription:
            return "transcription"
        }
    }

    private enum CodingKeys: String, CodingKey {
        case event
        case modelId
        case modelVersion
        case platform
        case appVersion
        case success
        case durationMs
        case source
        case audioDurationMs
        case inferenceDurationMs
    }

    public func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        switch self {
        case .modelDownload(let payload):
            try container.encode("model_download", forKey: .event)
            try container.encode(payload.modelId, forKey: .modelId)
            if let version = payload.modelVersion?.trimmingCharacters(in: .whitespacesAndNewlines),
               !version.isEmpty {
                try container.encode(version, forKey: .modelVersion)
            }
            try container.encode(payload.platform, forKey: .platform)
            try container.encode(payload.appVersion, forKey: .appVersion)
            try container.encode(payload.success, forKey: .success)
            try container.encode(payload.durationMs, forKey: .durationMs)

        case .transcription(let payload):
            try container.encode("transcription", forKey: .event)
            try container.encode(payload.modelId, forKey: .modelId)
            if let version = payload.modelVersion?.trimmingCharacters(in: .whitespacesAndNewlines),
               !version.isEmpty {
                try container.encode(version, forKey: .modelVersion)
            }
            try container.encode(payload.platform, forKey: .platform)
            try container.encode(payload.appVersion, forKey: .appVersion)
            try container.encode(payload.source, forKey: .source)
            try container.encode(payload.audioDurationMs, forKey: .audioDurationMs)
            try container.encode(payload.inferenceDurationMs, forKey: .inferenceDurationMs)
        }
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let event = try container.decode(String.self, forKey: .event)
        switch event {
        case "model_download":
            let payload = ModelDownloadPayload(
                modelId: try container.decode(String.self, forKey: .modelId),
                modelVersion: try container.decodeIfPresent(String.self, forKey: .modelVersion),
                platform: try container.decode(String.self, forKey: .platform),
                appVersion: try container.decode(String.self, forKey: .appVersion),
                success: try container.decode(Bool.self, forKey: .success),
                durationMs: try container.decode(Int.self, forKey: .durationMs)
            )
            self = .modelDownload(payload)

        case "transcription":
            let payload = TranscriptionPayload(
                modelId: try container.decode(String.self, forKey: .modelId),
                modelVersion: try container.decodeIfPresent(String.self, forKey: .modelVersion),
                platform: try container.decode(String.self, forKey: .platform),
                appVersion: try container.decode(String.self, forKey: .appVersion),
                source: try container.decode(TranscriptionSource.self, forKey: .source),
                audioDurationMs: try container.decode(Int.self, forKey: .audioDurationMs),
                inferenceDurationMs: try container.decode(Int.self, forKey: .inferenceDurationMs)
            )
            self = .transcription(payload)

        default:
            throw DecodingError.dataCorruptedError(
                forKey: .event,
                in: container,
                debugDescription: "Unknown telemetry event type: \(event)"
            )
        }
    }
}
