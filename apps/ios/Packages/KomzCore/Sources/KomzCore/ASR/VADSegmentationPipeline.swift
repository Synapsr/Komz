import Foundation

public struct SegmentTranscriptionUpdate: Sendable, Equatable {
    public let segmentIndex: Int
    public let segmentText: String
    public let fullText: String

    public init(segmentIndex: Int, segmentText: String, fullText: String) {
        self.segmentIndex = segmentIndex
        self.segmentText = segmentText
        self.fullText = fullText
    }
}

/// Glues Silero VAD segmentation with the offline transducer recognizer.
/// Feeds fixed-size windows to VAD and transcribes each speech segment as soon as it ends.
public actor VADSegmentationPipeline {
    private let vad: any VADEngineProtocol
    private let asr: any ASREngineProtocol
    private let sampleRate: Int

    private var pendingSamples: [Float] = []
    private var assembler = TranscriptAssembler()
    private var processedSegmentCount = 0

    public init(
        vad: any VADEngineProtocol,
        asr: any ASREngineProtocol,
        sampleRate: Int = ModelPackContract.defaultSampleRate
    ) {
        self.vad = vad
        self.asr = asr
        self.sampleRate = sampleRate
    }

    public func reset() async {
        pendingSamples.removeAll()
        assembler.reset()
        processedSegmentCount = 0
        await vad.reset()
    }

    public var currentTranscript: String {
        assembler.fullText
    }

    /// Feeds incoming 16 kHz mono Float32 samples and transcribes any completed speech segments immediately.
    @discardableResult
    public func process(
        samples: [Float],
        onSegment: (@Sendable (SegmentTranscriptionUpdate) -> Void)? = nil
    ) async throws -> String {
        guard !samples.isEmpty else { return assembler.fullText }
        pendingSamples.append(contentsOf: samples)

        let windowSize = max(1, vad.windowSize)
        var offset = 0
        while offset + windowSize <= pendingSamples.count {
            let window = Array(pendingSamples[offset..<(offset + windowSize)])
            await vad.acceptWaveform(window)
            offset += windowSize
        }

        if offset > 0 {
            pendingSamples.removeFirst(offset)
        }

        try await drainReadySegments(onSegment: onSegment)
        return assembler.fullText
    }

    /// Flushes any trailing samples and finalizes remaining speech segments.
    @discardableResult
    public func finish(
        onSegment: (@Sendable (SegmentTranscriptionUpdate) -> Void)? = nil
    ) async throws -> String {
        if !pendingSamples.isEmpty {
            let windowSize = max(1, vad.windowSize)
            if pendingSamples.count < windowSize {
                pendingSamples.append(contentsOf: [Float](repeating: 0, count: windowSize - pendingSamples.count))
            }
            await vad.acceptWaveform(pendingSamples)
            pendingSamples.removeAll()
        }

        await vad.flush()
        try await drainReadySegments(onSegment: onSegment)
        return assembler.fullText
    }

    /// Convenience helper for batch transcription of an imported audio buffer with progress reporting.
    public func transcribeBatch(
        samples: [Float],
        chunkSize: Int = 16_000,
        onProgress: (@Sendable (Double) -> Void)? = nil,
        onSegment: (@Sendable (SegmentTranscriptionUpdate) -> Void)? = nil
    ) async throws -> String {
        await reset()
        guard !samples.isEmpty else {
            onProgress?(1.0)
            return ""
        }

        let effectiveChunk = max(vad.windowSize, chunkSize)
        var offset = 0
        while offset < samples.count {
            try Task.checkCancellation()
            let end = min(offset + effectiveChunk, samples.count)
            let chunk = Array(samples[offset..<end])
            _ = try await process(samples: chunk, onSegment: onSegment)
            offset = end
            onProgress?(min(0.95, Double(offset) / Double(samples.count)))
        }

        let finalText = try await finish(onSegment: onSegment)
        onProgress?(1.0)
        return finalText
    }

    private func drainReadySegments(
        onSegment: (@Sendable (SegmentTranscriptionUpdate) -> Void)?
    ) async throws {
        let readySegments = await vad.popAllSegments()
        for segment in readySegments {
            try Task.checkCancellation()
            guard !segment.samples.isEmpty else { continue }
            let rawText = try await asr.transcribe(samples: segment.samples, sampleRate: sampleRate)
            if !rawText.isEmpty {
                let fullText = assembler.append(rawText)
                processedSegmentCount += 1
                let update = SegmentTranscriptionUpdate(
                    segmentIndex: processedSegmentCount - 1,
                    segmentText: rawText,
                    fullText: fullText
                )
                onSegment?(update)
            }
        }
    }
}
