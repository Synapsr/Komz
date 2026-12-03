import Foundation
import KomzCore
import XCTest

final class HistoryStoreTests: XCTestCase {
    func testAddUpdateReloadAndDelete() async throws {
        let tempRoot = FileManager.default.temporaryDirectory
            .appendingPathComponent("komz-history-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: tempRoot, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tempRoot) }

        let store = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let first = TranscriptionRecord(
            transcript: "Demat !",
            source: .mic,
            durationMs: 1200,
            modelId: "fr-fastconformer-115m-int8"
        )
        let second = TranscriptionRecord(
            transcript: "Kenavo !",
            source: .import,
            durationMs: 2400,
            modelId: "fr-fastconformer-115m-int8"
        )

        try await store.add(first)
        try await store.add(second)
        try await store.updateFeedback(
            recordID: first.id,
            rating: .good,
            correctedText: nil,
            state: .localOnly
        )

        let reloaded = try TranscriptionHistoryStore(baseDirectory: tempRoot)
        let records = await reloaded.allRecords()
        XCTAssertEqual(records.count, 2)
        XCTAssertEqual(records[0].id, second.id)
        XCTAssertEqual(records[1].localRating, .good)
        XCTAssertEqual(records[1].feedbackState, .localOnly)

        try await reloaded.delete(id: second.id)
        let afterOneDelete = await reloaded.allRecords()
        XCTAssertEqual(afterOneDelete.count, 1)

        try await reloaded.deleteAll()
        let afterClear = await reloaded.allRecords()
        XCTAssertTrue(afterClear.isEmpty)
    }
}
