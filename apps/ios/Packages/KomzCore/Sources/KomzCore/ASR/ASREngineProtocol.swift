import Foundation

public struct VADSpeechSegment: Sendable, Equatable {
    public let startSample: Int
    public let samples: [Float]

    public init(startSample: Int, samples: [Float]) {
        self.startSample = startSample
        self.samples = samples
    }
}

public protocol VADEngineProtocol: Sendable {
    var windowSize: Int { get }
    func acceptWaveform(_ samples: [Float]) async
    func isSpeechDetected() async -> Bool
    func flush() async
    func popAllSegments() async -> [VADSpeechSegment]
    func reset() async
}

public extension VADEngineProtocol {
    func isSpeechDetected() async -> Bool {
        false
    }
}

public protocol ASREngineProtocol: Sendable {
    func transcribe(samples: [Float], sampleRate: Int) async throws -> String
}
