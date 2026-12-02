import Foundation

public enum FeedbackSubmissionState: Codable, Sendable, Equatable {
    case none
    case localOnly
    case queued
    case sent
    case failed(String)
}

public struct TranscriptionRecord: Codable, Sendable, Equatable, Identifiable {
    public let id: UUID
    public let createdAt: Date
    public let transcript: String
    public let source: TranscriptionSource
    public let durationMs: Int
    public let modelId: String
    public let modelVersion: String?
    public var localRating: FeedbackRating?
    public var correctedText: String?
    public var feedbackState: FeedbackSubmissionState

    public init(
        id: UUID = UUID(),
        createdAt: Date = Date(),
        transcript: String,
        source: TranscriptionSource,
        durationMs: Int,
        modelId: String,
        modelVersion: String? = nil,
        localRating: FeedbackRating? = nil,
        correctedText: String? = nil,
        feedbackState: FeedbackSubmissionState = .none
    ) {
        self.id = id
        self.createdAt = createdAt
        self.transcript = transcript
        self.source = source
        self.durationMs = durationMs
        self.modelId = modelId
        self.modelVersion = modelVersion
        self.localRating = localRating
        self.correctedText = correctedText
        self.feedbackState = feedbackState
    }
}

public actor TranscriptionHistoryStore {
    private let rootDirectory: URL
    private let historyFileURL: URL
    private var records: [TranscriptionRecord] = []

    public init(baseDirectory: URL) throws {
        self.rootDirectory = baseDirectory.appendingPathComponent("History", isDirectory: true)
        self.historyFileURL = rootDirectory.appendingPathComponent("history.json")
        try FileManager.default.createDirectory(at: rootDirectory, withIntermediateDirectories: true)

        var excluded = rootDirectory
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? excluded.setResourceValues(values)

        self.records = Self.loadRecords(from: historyFileURL)
    }

    public func allRecords() -> [TranscriptionRecord] {
        records
    }

    public func add(_ record: TranscriptionRecord) throws {
        records.insert(record, at: 0)
        try persist()
    }

    public func updateFeedback(
        recordID: UUID,
        rating: FeedbackRating,
        correctedText: String?,
        state: FeedbackSubmissionState
    ) throws {
        guard let idx = records.firstIndex(where: { $0.id == recordID }) else { return }
        records[idx].localRating = rating
        records[idx].correctedText = correctedText
        records[idx].feedbackState = state
        try persist()
    }

    public func updateFeedbackState(recordID: UUID, state: FeedbackSubmissionState) throws {
        guard let idx = records.firstIndex(where: { $0.id == recordID }) else { return }
        records[idx].feedbackState = state
        try persist()
    }

    public func delete(id: UUID) throws {
        records.removeAll { $0.id == id }
        try persist()
    }

    public func deleteAll() throws {
        records.removeAll()
        try persist()
    }

    private func persist() throws {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        encoder.outputFormatting = [.prettyPrinted]
        let data = try encoder.encode(records)
        try data.write(to: historyFileURL, options: .atomic)
    }

    private static func loadRecords(from url: URL) -> [TranscriptionRecord] {
        guard FileManager.default.fileExists(atPath: url.path),
              let data = try? Data(contentsOf: url) else {
            return []
        }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return (try? decoder.decode([TranscriptionRecord].self, from: data)) ?? []
    }
}
