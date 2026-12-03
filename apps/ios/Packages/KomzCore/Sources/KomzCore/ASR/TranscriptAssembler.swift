import Foundation

/// Strictly enforces the Komz ASR display contract:
/// - Never lowercases, trims inner characters, normalizes, or filters model output.
/// - Preserves exact UTF-8 text (Breton diacritics, apostrophes, punctuation, capitals).
/// - Joins consecutive non-empty segments with a single ASCII space.
public struct TranscriptAssembler: Sendable, Equatable {
    public private(set) var segments: [String] = []

    public init(segments: [String] = []) {
        self.segments = segments.filter { !$0.isEmpty }
    }

    @discardableResult
    public mutating func append(_ rawSegmentText: String) -> String {
        guard !rawSegmentText.isEmpty else {
            return fullText
        }
        segments.append(rawSegmentText)
        return fullText
    }

    public mutating func reset() {
        segments.removeAll()
    }

    public var fullText: String {
        segments.joined(separator: " ")
    }
}
