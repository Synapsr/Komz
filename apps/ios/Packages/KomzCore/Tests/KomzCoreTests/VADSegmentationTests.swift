import Foundation
import KomzCore
import XCTest

private actor MockVADEngine: VADEngineProtocol {
    nonisolated let windowSize: Int = 512
    private var acceptedWindows: Int = 0
    private var queued: [VADSpeechSegment] = []
    private var pendingSpeech: [Float] = []

    func acceptWaveform(_ samples: [Float]) async {
        acceptedWindows += 1
        let maxAbs = samples.map { abs($0) }.max() ?? 0
        if maxAbs > 0.1 {
            pendingSpeech.append(contentsOf: samples)
        } else if !pendingSpeech.isEmpty {
            queued.append(VADSpeechSegment(startSample: 0, samples: pendingSpeech))
            pendingSpeech.removeAll()
        }
    }

    func isSpeechDetected() async -> Bool {
        !pendingSpeech.isEmpty
    }

    func flush() async {
        if !pendingSpeech.isEmpty {
            queued.append(VADSpeechSegment(startSample: 0, samples: pendingSpeech))
            pendingSpeech.removeAll()
        }
    }

    func popAllSegments() async -> [VADSpeechSegment] {
        let out = queued
        queued.removeAll()
        return out
    }

    func reset() async {
        acceptedWindows = 0
        queued.removeAll()
        pendingSpeech.removeAll()
    }
}

private actor MockASREngine: ASREngineProtocol {
    private var responses: [String]

    init(responses: [String]) {
        self.responses = responses
    }

    func transcribe(samples: [Float], sampleRate: Int) async throws -> String {
        guard !responses.isEmpty else { return "" }
        return responses.removeFirst()
    }
}

final class VADSegmentationTests: XCTestCase {
    func testTranscriptAssemblerPreservesExactBretonUTF8Output() {
        var assembler = TranscriptAssembler()
        // Strict contract: no lowercasing, no inner trimming, no normalization, preserve diacritics & punctuation
        assembler.append("Demat deoc'h, ñ ù ê é è à !")
        assembler.append("")
        assembler.append("Penaos emañ ar bed ?")

        XCTAssertEqual(assembler.fullText, "Demat deoc'h, ñ ù ê é è à ! Penaos emañ ar bed ?")
    }

    func testPipelineEmitsSegmentsProgressivelyAndSkipsSilence() async throws {
        let vad = MockVADEngine()
        let asr = MockASREngine(responses: [
            "Demat !",
            "Brest eo ma c'hêr.",
        ])
        let pipeline = VADSegmentationPipeline(vad: vad, asr: asr, sampleRate: 16_000)

        let speech = [Float](repeating: 0.5, count: 512)
        let silence = [Float](repeating: 0.0, count: 512)

        final class Collector: @unchecked Sendable {
            var updates: [SegmentTranscriptionUpdate] = []
        }
        let collector = Collector()

        // Silence -> speech -> silence (triggers segment 1) -> speech (flushed at end for segment 2)
        let streamSamples = silence + speech + silence + speech
        let finalText = try await pipeline.transcribeBatch(
            samples: streamSamples,
            chunkSize: 512,
            onSegment: { update in
                collector.updates.append(update)
            }
        )

        XCTAssertEqual(collector.updates.count, 2)
        XCTAssertEqual(collector.updates[0].segmentText, "Demat !")
        XCTAssertEqual(collector.updates[0].fullText, "Demat !")
        XCTAssertEqual(collector.updates[1].segmentText, "Brest eo ma c'hêr.")
        XCTAssertEqual(finalText, "Demat ! Brest eo ma c'hêr.")
    }
}
