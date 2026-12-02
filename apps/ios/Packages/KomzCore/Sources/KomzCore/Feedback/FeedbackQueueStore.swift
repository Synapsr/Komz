import Foundation

public struct FeedbackBackoffPolicy: Sendable, Equatable {
    public let baseDelaySeconds: TimeInterval
    public let maxDelaySeconds: TimeInterval

    public init(baseDelaySeconds: TimeInterval = 15, maxDelaySeconds: TimeInterval = 3600) {
        self.baseDelaySeconds = baseDelaySeconds
        self.maxDelaySeconds = maxDelaySeconds
    }

    public func nextDelay(attemptCount: Int, retryAfterHeader: TimeInterval? = nil) -> TimeInterval {
        if let retryAfterHeader, retryAfterHeader > 0 {
            return min(retryAfterHeader, maxDelaySeconds)
        }
        let exponent = max(0, min(attemptCount - 1, 10))
        let raw = baseDelaySeconds * pow(2.0, Double(exponent))
        return min(raw, maxDelaySeconds)
    }
}

public actor FeedbackQueueStore {
    private let rootDirectory: URL
    private let audioDirectory: URL
    private let queueFileURL: URL
    private let backoffPolicy: FeedbackBackoffPolicy

    private var items: [FeedbackQueuedItem] = []

    public init(
        baseDirectory: URL,
        backoffPolicy: FeedbackBackoffPolicy = FeedbackBackoffPolicy()
    ) throws {
        self.rootDirectory = baseDirectory.appendingPathComponent("Feedback", isDirectory: true)
        self.audioDirectory = rootDirectory.appendingPathComponent("PendingAudio", isDirectory: true)
        self.queueFileURL = rootDirectory.appendingPathComponent("queue.json")
        self.backoffPolicy = backoffPolicy

        let fm = FileManager.default
        try fm.createDirectory(at: audioDirectory, withIntermediateDirectories: true)

        var excludedRoot = rootDirectory
        var values = URLResourceValues()
        values.isExcludedFromBackup = true
        try? excludedRoot.setResourceValues(values)

        self.items = Self.loadItems(from: queueFileURL)
    }

    public func allItems() -> [FeedbackQueuedItem] {
        items
    }

    public func pendingCount() -> Int {
        items.count
    }

    public func dueItems(now: Date = Date()) -> [FeedbackQueuedItem] {
        items.filter { $0.nextRetryAt <= now }
    }

    @discardableResult
    public func enqueue(
        metadata: FeedbackMetadata,
        audioWAVData: Data,
        historyItemID: UUID? = nil,
        now: Date = Date()
    ) throws -> FeedbackQueuedItem {
        guard metadata.consent.accepted else {
            throw FeedbackError.consentNotAccepted
        }
        guard audioWAVData.count <= WAVCodec.maxFeedbackAudioBytes else {
            throw FeedbackError.audioTooLarge(
                bytes: audioWAVData.count,
                maxBytes: WAVCodec.maxFeedbackAudioBytes
            )
        }

        let itemID = UUID()
        let audioFilename = "\(itemID.uuidString.lowercased()).wav"
        let audioURL = audioDirectory.appendingPathComponent(audioFilename)
        try audioWAVData.write(to: audioURL, options: .atomic)

        let item = FeedbackQueuedItem(
            id: itemID,
            idempotencyKey: UUID().uuidString.lowercased(),
            historyItemID: historyItemID,
            metadata: metadata,
            audioFilename: audioFilename,
            createdAt: now,
            attemptCount: 0,
            nextRetryAt: now,
            lastError: nil
        )
        items.append(item)
        try persist()
        return item
    }

    public func audioData(for item: FeedbackQueuedItem) throws -> Data {
        let url = audioDirectory.appendingPathComponent(item.audioFilename)
        guard FileManager.default.fileExists(atPath: url.path) else {
            throw FeedbackError.missingAudioFile
        }
        return try Data(contentsOf: url)
    }

    public func markCompleted(id: UUID) throws {
        removeItemAndAudio(id: id)
        try persist()
    }

    public func markPermanentFailure(id: UUID) throws {
        removeItemAndAudio(id: id)
        try persist()
    }

    public func markRetryableFailure(
        id: UUID,
        errorMessage: String,
        retryAfterSeconds: TimeInterval? = nil,
        now: Date = Date()
    ) throws {
        guard let idx = items.firstIndex(where: { $0.id == id }) else { return }
        items[idx].attemptCount += 1
        let delay = backoffPolicy.nextDelay(
            attemptCount: items[idx].attemptCount,
            retryAfterHeader: retryAfterSeconds
        )
        items[idx].nextRetryAt = now.addingTimeInterval(delay)
        items[idx].lastError = errorMessage
        try persist()
    }

    public func resetRetryScheduleForAll(now: Date = Date()) throws {
        for idx in items.indices {
            items[idx].nextRetryAt = now
        }
        try persist()
    }

    public func clearAll() throws {
        for item in items {
            let audioURL = audioDirectory.appendingPathComponent(item.audioFilename)
            try? FileManager.default.removeItem(at: audioURL)
        }
        items.removeAll()
        try persist()
    }

    private func removeItemAndAudio(id: UUID) {
        if let idx = items.firstIndex(where: { $0.id == id }) {
            let filename = items[idx].audioFilename
            items.remove(at: idx)
            let audioURL = audioDirectory.appendingPathComponent(filename)
            try? FileManager.default.removeItem(at: audioURL)
        }
    }

    private func persist() throws {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try encoder.encode(items)
        try data.write(to: queueFileURL, options: .atomic)
    }

    private static func loadItems(from url: URL) -> [FeedbackQueuedItem] {
        guard FileManager.default.fileExists(atPath: url.path),
              let data = try? Data(contentsOf: url) else {
            return []
        }
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .iso8601
        return (try? decoder.decode([FeedbackQueuedItem].self, from: data)) ?? []
    }
}
