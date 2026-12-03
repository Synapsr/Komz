import Foundation

public struct DiskSpaceChecker: Sendable {
    public init() {}

    public func availableBytes(at url: URL) -> Int64? {
        let keys: Set<URLResourceKey> = [
            .volumeAvailableCapacityForImportantUsageKey,
            .volumeAvailableCapacityKey,
        ]
        guard let values = try? url.resourceValues(forKeys: keys) else {
            return nil
        }
        if let important = values.volumeAvailableCapacityForImportantUsage {
            return important
        }
        if let regular = values.volumeAvailableCapacity {
            return Int64(regular)
        }
        return nil
    }

    public func ensureSufficientSpace(requiredBytes: Int64, at url: URL) throws {
        guard let available = availableBytes(at: url) else {
            return
        }
        if available < requiredBytes {
            throw ModelPackError.insufficientDiskSpace(required: requiredBytes, available: available)
        }
    }
}
