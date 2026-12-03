import Foundation
import KomzCore
import XCTest

private nonisolated func isCurrentlyMainThread() -> Bool {
    Thread.isMainThread
}

private final class LockedBox<T>: @unchecked Sendable {
    private let lock = NSLock()
    private var value: T

    init(_ initial: T) {
        self.value = initial
    }

    func withLock<R>(_ body: (inout T) -> R) -> R {
        lock.lock()
        defer { lock.unlock() }
        return body(&value)
    }

    func get() -> T {
        withLock { $0 }
    }

    func set(_ newValue: T) {
        withLock { $0 = newValue }
    }
}

/// Deterministic mock VAD where amplitudes > 0.1 mark speech and amplitudes <= 0.1 mark silence.
/// A speech -> silence transition finalizes the pending speech segment immediately.
private actor ScriptedVADEngine: VADEngineProtocol {
    nonisolated let windowSize: Int
    private let flushDelayMilliseconds: UInt64
    private var speechActive = false
    private var pendingSpeech: [Float] = []
    private var queued: [VADSpeechSegment] = []
    private(set) var sawMainThread = false
    private(set) var totalWindowsAccepted = 0

    init(windowSize: Int = 512, flushDelayMilliseconds: UInt64 = 0) {
        self.windowSize = windowSize
        self.flushDelayMilliseconds = flushDelayMilliseconds
    }

    func acceptWaveform(_ samples: [Float]) async {
        if isCurrentlyMainThread() {
            sawMainThread = true
        }
        totalWindowsAccepted += 1
        let maxAbs = samples.map { abs($0) }.max() ?? 0
        if maxAbs > 0.1 {
            speechActive = true
            pendingSpeech.append(contentsOf: samples)
        } else {
            speechActive = false
            if !pendingSpeech.isEmpty {
                queued.append(VADSpeechSegment(startSample: 0, samples: pendingSpeech))
                pendingSpeech.removeAll()
            }
        }
    }

    func isSpeechDetected() async -> Bool {
        if isCurrentlyMainThread() {
            sawMainThread = true
        }
        return speechActive
    }

    func flush() async {
        if isCurrentlyMainThread() {
            sawMainThread = true
        }
        if flushDelayMilliseconds > 0 {
            try? await Task.sleep(for: .milliseconds(flushDelayMilliseconds))
        }
        speechActive = false
        if !pendingSpeech.isEmpty {
            queued.append(VADSpeechSegment(startSample: 0, samples: pendingSpeech))
            pendingSpeech.removeAll()
        }
    }

    func popAllSegments() async -> [VADSpeechSegment] {
        if isCurrentlyMainThread() {
            sawMainThread = true
        }
        let out = queued
        queued.removeAll()
        return out
    }

    func reset() async {
        speechActive = false
        pendingSpeech.removeAll()
        queued.removeAll()
    }
}

/// Controllable mock ASR engine that tracks concurrency, call order, sample lengths,
/// main-thread isolation, and supports gating individual calls for deterministic concurrency tests.
private final class ControlledASREngine: ASREngineProtocol, @unchecked Sendable {
    struct CallRecord: Sendable {
        let index: Int
        let sampleCount: Int
        let wasMainThread: Bool
    }

    private let lock = NSLock()
    private var activeCalls = 0
    private var maxConcurrent = 0
    private var calls: [CallRecord] = []
    private let handler: @Sendable (Int, [Float]) async throws -> String

    init(handler: @escaping @Sendable (Int, [Float]) async throws -> String) {
        self.handler = handler
    }

    func transcribe(samples: [Float], sampleRate: Int) async throws -> String {
        let onMain = isCurrentlyMainThread()
        let callIndex: Int = lock.withLock {
            activeCalls += 1
            maxConcurrent = max(maxConcurrent, activeCalls)
            let idx = calls.count
            calls.append(CallRecord(index: idx, sampleCount: samples.count, wasMainThread: onMain))
            return idx
        }
        defer {
            lock.withLock {
                activeCalls -= 1
            }
        }
        return try await handler(callIndex, samples)
    }

    var callCount: Int {
        lock.withLock { calls.count }
    }

    var maxConcurrentCalls: Int {
        lock.withLock { maxConcurrent }
    }

    var recordedCalls: [CallRecord] {
        lock.withLock { calls }
    }

    var sawMainThread: Bool {
        lock.withLock { calls.contains { $0.wasMainThread } }
    }
}

/// Async gate allowing a test to pause and deterministically resume a mock ASR call.
private actor AsyncGate {
    private var enteredContinuation: CheckedContinuation<Void, Never>?
    private var releaseContinuation: CheckedContinuation<Void, any Error>?
    private var hasEntered = false
    private var isReleased = false

    func arriveAndWait() async throws {
        hasEntered = true
        enteredContinuation?.resume()
        enteredContinuation = nil

        if isReleased { return }
        try await withTaskCancellationHandler {
            try await self.waitForRelease()
        } onCancel: {
            Task { await self.cancelWaiter() }
        }
    }

    private func waitForRelease() async throws {
        if isReleased { return }
        try await withCheckedThrowingContinuation { (cont: CheckedContinuation<Void, any Error>) in
            if isReleased {
                cont.resume()
                return
            }
            if Task.isCancelled {
                cont.resume(throwing: CancellationError())
                return
            }
            self.releaseContinuation = cont
        }
    }

    private func cancelWaiter() {
        if let cont = releaseContinuation {
            releaseContinuation = nil
            cont.resume(throwing: CancellationError())
        }
    }

    func waitUntilEntered() async {
        if hasEntered { return }
        await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
            if hasEntered {
                cont.resume()
            } else {
                self.enteredContinuation = cont
            }
        }
    }

    func arriveAndWaitIgnoringCancellation() async {
        hasEntered = true
        enteredContinuation?.resume()
        enteredContinuation = nil

        if isReleased { return }
        await withCheckedContinuation { (cont: CheckedContinuation<Void, Never>) in
            if isReleased {
                cont.resume()
                return
            }
            self.nonCancellableReleaseContinuation = cont
        }
    }

    private var nonCancellableReleaseContinuation: CheckedContinuation<Void, Never>?

    func release() {
        isReleased = true
        if let cont = releaseContinuation {
            releaseContinuation = nil
            cont.resume()
        }
        if let cont = nonCancellableReleaseContinuation {
            nonCancellableReleaseContinuation = nil
            cont.resume()
        }
    }
}

private func waitUntil(
    timeoutSeconds: TimeInterval = 3.0,
    condition: @escaping @Sendable () -> Bool
) async throws {
    let deadline = Date().addingTimeInterval(timeoutSeconds)
    while !condition() {
        if Date() >= deadline {
            XCTFail("Timed out waiting for condition after \(timeoutSeconds)s")
            return
        }
        try await Task.sleep(for: .milliseconds(10))
    }
}

final class LiveTranscriptionPipelineTests: XCTestCase {
    private static let sampleRate = 16_000

    private func speechChunk(seconds: Double, amplitude: Float = 0.5) -> [Float] {
        let windows = max(1, Int((seconds * Double(Self.sampleRate) / 512.0).rounded()))
        return [Float](repeating: amplitude, count: windows * 512)
    }

    private func silenceChunk(seconds: Double) -> [Float] {
        let windows = max(1, Int((seconds * Double(Self.sampleRate) / 512.0).rounded()))
        return [Float](repeating: 0.0, count: windows * 512)
    }

    func testAdaptivePreviewIntervalFormula() {
        let config = LiveTranscriptionConfig()

        // Fast Light (115M) model: floored at 0.7 s
        XCTAssertEqual(config.adaptivePreviewInterval(lastDecodeDuration: 0.0), 0.7, accuracy: 0.001)
        XCTAssertEqual(config.adaptivePreviewInterval(lastDecodeDuration: 0.3), 0.7, accuracy: 0.001)

        // Medium decode: scales linearly at 1.5x
        XCTAssertEqual(config.adaptivePreviewInterval(lastDecodeDuration: 1.0), 1.5, accuracy: 0.001)
        XCTAssertEqual(config.adaptivePreviewInterval(lastDecodeDuration: 1.4), 2.1, accuracy: 0.001)

        // Heavy Pro (Parakeet 0.6B) decode: capped cleanly at 2.5 s
        XCTAssertEqual(config.adaptivePreviewInterval(lastDecodeDuration: 2.0), 2.5, accuracy: 0.001)
        XCTAssertEqual(config.adaptivePreviewInterval(lastDecodeDuration: 4.0), 2.5, accuracy: 0.001)
    }

    func testFirstPreviewTriggersAtNineTenthsSecondAndNotEarlier() async throws {
        let vad = ScriptedVADEngine()
        let snapshots = LockedBox<[LiveTranscriptSnapshot]>([])
        let asr = ControlledASREngine { _, _ in
            return "Bonjour Brest"
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate,
            onUpdate: { snapshot in
                snapshots.withLock { $0.append(snapshot) }
            }
        )

        // Feed ~0.6 s of speech (< 0.9 s threshold): speech active should report immediately,
        // but NO provisional ASR decode should fire yet.
        await pipeline.ingest(samples: speechChunk(seconds: 0.6))
        try await Task.sleep(for: .milliseconds(80))

        XCTAssertEqual(asr.callCount, 0, "Preview must not trigger before ~0.9 s of accumulated speech")
        let currentBefore = await pipeline.currentSnapshot
        XCTAssertTrue(currentBefore.isSpeechActive)
        XCTAssertEqual(currentBefore.provisionalText, "")

        // Feed another ~0.35 s (total ~0.95 s >= 0.9 s): first preview should trigger now.
        await pipeline.ingest(samples: speechChunk(seconds: 0.35))
        try await waitUntil { asr.callCount >= 1 }
        try await waitUntil {
            snapshots.get().contains { $0.provisionalText == "Bonjour Brest" }
        }

        let afterPreview = await pipeline.currentSnapshot
        XCTAssertEqual(afterPreview.committedText, "")
        XCTAssertEqual(afterPreview.provisionalText, "Bonjour Brest")
        XCTAssertEqual(asr.maxConcurrentCalls, 1)

        let finalText = try await pipeline.finish()
        XCTAssertEqual(finalText, "Bonjour Brest")
        let finalSnapshot = await pipeline.currentSnapshot
        XCTAssertEqual(finalSnapshot.committedText, "Bonjour Brest")
        XCTAssertEqual(finalSnapshot.provisionalText, "")
    }

    func testAdaptiveCadenceAndSingleInFlightInference() async throws {
        let vad = ScriptedVADEngine()
        let clock = LockedBox<TimeInterval>(10.0)
        let asr = ControlledASREngine { index, _ in
            // Simulate a 1.2 s decode on the synthetic clock -> adaptive cooldown = min(2.5, 1.2 * 1.5) = 1.8 s
            clock.withLock { $0 += 1.2 }
            return index == 0 ? "Première esquisse" : "Première esquisse enrichie"
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate,
            clock: { clock.get() }
        )

        // Trigger preview #1 at >= 0.9 s
        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        try await waitUntil { asr.callCount == 1 }
        try await Task.sleep(for: .milliseconds(50))

        // Feed 0.4 s of new speech (>= 0.35 s), but advance clock only 1.0 s (< 1.8 s adaptive cooldown).
        // Preview #2 must NOT fire yet.
        clock.withLock { $0 += 1.0 }
        await pipeline.ingest(samples: speechChunk(seconds: 0.4))
        try await Task.sleep(for: .milliseconds(80))
        XCTAssertEqual(asr.callCount, 1, "Adaptive cooldown (1.8 s) must throttle preview #2")

        // Advance clock past 1.8 s total elapsed (now 2.0 s elapsed) and feed a small chunk to wake scheduler.
        clock.withLock { $0 += 1.0 }
        await pipeline.ingest(samples: speechChunk(seconds: 0.1))
        try await waitUntil { asr.callCount == 2 }

        XCTAssertEqual(asr.maxConcurrentCalls, 1, "At most one ASR inference may run at any time")

        await pipeline.cancel()
    }

    func testFinalizedSegmentHasStrictPriorityOverProvisionalPreview() async throws {
        let vad = ScriptedVADEngine()
        let firstPreviewGate = AsyncGate()
        let callOrder = LockedBox<[String]>([])

        let asr = ControlledASREngine { index, samples in
            if index == 0 {
                // First provisional preview blocks until we queue both a finalized segment and new speech.
                try await firstPreviewGate.arriveAndWait()
                callOrder.withLock { $0.append("preview-0") }
                return "Aperçu initial"
            }
            // Distinguish finalized segment #1 (~1.0 s, 16,384 samples) from utterance #2 preview (~1.6 s)
            if samples.count < 20_000 {
                callOrder.withLock { $0.append("final-segment-1") }
                return "Segment finalisé."
            } else {
                callOrder.withLock { $0.append("preview-utterance-2") }
                return "Deuxième phrase en cours"
            }
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate
        )

        // Start utterance #1 (~1.0 s speech) -> triggers preview #0 and pauses on gate.
        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        await firstPreviewGate.waitUntilEntered()

        // While preview #0 is still running, feed BOTH silence (finalizing segment #1) AND
        // 1.6 s of new speech (making utterance #2 preview-eligible) in a single batch so both
        // work items are ready simultaneously before the worker chooses its next task.
        await pipeline.ingest(samples: silenceChunk(seconds: 0.1) + speechChunk(seconds: 1.6))

        // Release gate (note: ingest already cancelled preview #0, or release lets it finish cleanly)
        await firstPreviewGate.release()

        try await waitUntil {
            callOrder.get().contains("preview-utterance-2")
        }

        let order = callOrder.get()
        let finalIndex = try XCTUnwrap(order.firstIndex(of: "final-segment-1"))
        let nextPreviewIndex = try XCTUnwrap(order.firstIndex(of: "preview-utterance-2"))
        XCTAssertLessThan(
            finalIndex,
            nextPreviewIndex,
            "Finalized VAD segment must ALWAYS be transcribed before any provisional preview for subsequent speech"
        )
        XCTAssertEqual(asr.maxConcurrentCalls, 1)

        await pipeline.cancel()
    }

    func testAtomicHandoffWithoutFlicker() async throws {
        let vad = ScriptedVADEngine()
        let finalSegmentGate = AsyncGate()
        let snapshots = LockedBox<[LiveTranscriptSnapshot]>([])

        let asr = ControlledASREngine { index, _ in
            if index == 0 {
                return "Demat deoc'h"
            }
            // Block finalized segment transcription slightly so we can observe state before & after handoff
            try await finalSegmentGate.arriveAndWait()
            return "Demat deoc'h, Brest !"
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate,
            onUpdate: { snapshot in
                snapshots.withLock { $0.append(snapshot) }
            }
        )

        // Speech triggers provisional preview "Demat deoc'h"
        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        try await waitUntil {
            snapshots.get().contains { $0.provisionalText == "Demat deoc'h" }
        }

        // Silence finalizes segment #1; ASR starts transcribing it and pauses on gate
        await pipeline.ingest(samples: silenceChunk(seconds: 0.1))
        await finalSegmentGate.waitUntilEntered()

        // CRITICAL ANTI-FLICKER CHECK: while finalized segment is still decoding,
        // provisional text MUST remain visible (not cleared prematurely!).
        let midHandoff = await pipeline.currentSnapshot
        XCTAssertEqual(midHandoff.provisionalText, "Demat deoc'h")
        XCTAssertEqual(midHandoff.combinedText, "Demat deoc'h")

        // Release finalized segment decode -> committedText & provisionalText swap atomically!
        await finalSegmentGate.release()
        try await waitUntil {
            snapshots.get().contains { $0.committedText == "Demat deoc'h, Brest !" }
        }

        let recorded = snapshots.get()
        let firstPreviewIdx = try XCTUnwrap(recorded.firstIndex { $0.provisionalText == "Demat deoc'h" })
        let commitIdx = try XCTUnwrap(recorded.firstIndex { $0.committedText == "Demat deoc'h, Brest !" })

        // Verify ZERO flicker: between first preview and commit, combinedText NEVER becomes empty!
        for idx in firstPreviewIdx...commitIdx {
            XCTAssertFalse(
                recorded[idx].combinedText.isEmpty,
                "Transcript must never flicker to empty during handoff (failed at snapshot \(idx): \(recorded[idx]))"
            )
        }
        // Verify atomic swap on commit snapshot: committed is populated AND provisional is cleared simultaneously.
        XCTAssertEqual(recorded[commitIdx].committedText, "Demat deoc'h, Brest !")
        XCTAssertEqual(recorded[commitIdx].provisionalText, "")

        await pipeline.cancel()
    }

    func testEmptyPreviewDoesNotEraseLastNonEmptyProvisionalTranscript() async throws {
        let vad = ScriptedVADEngine()
        let clock = LockedBox<TimeInterval>(0.0)
        let asr = ControlledASREngine { index, _ in
            clock.withLock { $0 += 0.2 }
            return index == 0 ? "Ar mor a zo glas" : ""
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate,
            clock: { clock.get() }
        )

        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        try await waitUntil { asr.callCount == 1 }
        try await Task.sleep(for: .milliseconds(30))

        let first = await pipeline.currentSnapshot
        XCTAssertEqual(first.provisionalText, "Ar mor a zo glas")

        // Advance clock past 0.7 s cooldown and feed 0.4 s more speech -> preview #2 returns ""
        clock.withLock { $0 += 1.0 }
        await pipeline.ingest(samples: speechChunk(seconds: 0.4))
        try await waitUntil { asr.callCount == 2 }
        try await Task.sleep(for: .milliseconds(30))

        let second = await pipeline.currentSnapshot
        XCTAssertEqual(
            second.provisionalText,
            "Ar mor a zo glas",
            "An empty provisional decode during ongoing speech must NOT erase the last non-empty preview"
        )

        await pipeline.cancel()
    }

    func testFinishCancelsPendingPreviewFlushesVADAndTranscribesTrailingOnce() async throws {
        let vad = ScriptedVADEngine()
        let previewGate = AsyncGate()
        let finalizedDecodeCount = LockedBox<Int>(0)

        let asr = ControlledASREngine { index, _ in
            if index == 0 {
                // First preview is blocked until finish() cancels it.
                try await previewGate.arriveAndWait()
                return "Should be cancelled"
            }
            finalizedDecodeCount.withLock { $0 += 1 }
            return "Texte final propre."
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate
        )

        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        await previewGate.waitUntilEntered()

        // Calling finish() cancels the blocked preview, flushes VAD, and transcribes trailing audio exactly once.
        let finalText = try await pipeline.finish()

        XCTAssertEqual(finalText, "Texte final propre.")
        XCTAssertEqual(finalizedDecodeCount.get(), 1, "Trailing speech must be transcribed exactly once on finish()")
        let finalSnapshot = await pipeline.currentSnapshot
        XCTAssertEqual(finalSnapshot.committedText, "Texte final propre.")
        XCTAssertEqual(finalSnapshot.provisionalText, "")
        XCTAssertFalse(finalSnapshot.isSpeechActive)
    }

    func testAudioIngestIsFullyDecoupledFromSlowASRDecoding() async throws {
        let vad = ScriptedVADEngine()
        let slowDecodeGate = AsyncGate()

        let asr = ControlledASREngine { index, _ in
            if index == 0 {
                try await slowDecodeGate.arriveAndWait()
                return "Parakeet lent"
            }
            return "Segment complet"
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate
        )

        // Trigger the slow ASR decode
        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        await slowDecodeGate.waitUntilEntered()

        // While ASR is completely blocked, ingest 20 audio chunks back-to-back.
        // They MUST complete almost instantaneously without ever waiting for ASR!
        let start = Date()
        for _ in 0..<20 {
            await pipeline.ingest(samples: speechChunk(seconds: 0.064))
        }
        let ingestElapsed = Date().timeIntervalSince(start)

        XCTAssertLessThan(
            ingestElapsed,
            0.5,
            "Audio/VAD ingestion must never block on slow ASR decoding (took \(ingestElapsed)s)"
        )
        let windowsProcessed = await vad.totalWindowsAccepted
        XCTAssertGreaterThan(windowsProcessed, 50, "VAD must continue processing every chunk while ASR is busy")

        await slowDecodeGate.release()
        await pipeline.cancel()
    }

    func testVerbatimUTF8PreservationInProvisionalAndCommittedTranscripts() async throws {
        let vad = ScriptedVADEngine()
        let bretonProvisional = "Demat deoc'h, ñ ù ê é è à !"
        let bretonCommitted1 = "Demat deoc'h, ñ ù ê é è à ! C'hoant am eus..."
        let bretonCommitted2 = "Penaos emañ ar bed ? (Brest — 100%)"

        let responses = LockedBox<[String]>([bretonProvisional, bretonCommitted1, bretonCommitted2])
        let asr = ControlledASREngine { _, _ in
            responses.withLock { list in
                guard !list.isEmpty else { return "" }
                return list.removeFirst()
            }
        }

        let snapshots = LockedBox<[LiveTranscriptSnapshot]>([])
        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate,
            onUpdate: { snap in
                snapshots.withLock { $0.append(snap) }
            }
        )

        // Utterance 1: preview then finalize
        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        try await waitUntil {
            snapshots.get().contains { $0.provisionalText == bretonProvisional }
        }
        await pipeline.ingest(samples: silenceChunk(seconds: 0.1))
        try await waitUntil {
            snapshots.get().contains { $0.committedText == bretonCommitted1 }
        }

        // Utterance 2: short speech (< 0.9 s), finalized on finish()
        await pipeline.ingest(samples: speechChunk(seconds: 0.4))
        let finalText = try await pipeline.finish()

        XCTAssertEqual(finalText, "\(bretonCommitted1) \(bretonCommitted2)")
    }

    @MainActor
    func testOffMainActorIsolationWhenDrivenFromMainActor() async throws {
        let vad = ScriptedVADEngine()
        let asr = ControlledASREngine { _, _ in
            return "Test isolation hors MainActor"
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate
        )

        // Drive pipeline directly from `@MainActor`
        XCTAssertTrue(isCurrentlyMainThread())
        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        try await waitUntil { asr.callCount >= 1 }
        await pipeline.ingest(samples: silenceChunk(seconds: 0.1))
        let finalText = try await pipeline.finish()

        XCTAssertEqual(finalText, "Test isolation hors MainActor")
        let vadSawMain = await vad.sawMainThread
        XCTAssertFalse(vadSawMain, "Silero VAD must run strictly off @MainActor")
        XCTAssertFalse(asr.sawMainThread, "ASR inference must run strictly off @MainActor")
    }

    /// Regression test: stopping while a cancellable preview is running AND `vad.flush()` takes time
    /// must keep the worker alive until flushed segments are queued so trailing speech is transcribed.
    func testFinishWithDelayedVADFlushStillTranscribesTrailingSpeech() async throws {
        let vad = ScriptedVADEngine(flushDelayMilliseconds: 80)
        let previewGate = AsyncGate()

        let asr = ControlledASREngine { index, _ in
            if index == 0 {
                try await previewGate.arriveAndWait()
                return "Aperçu annulé"
            }
            return "Phrase finale après flush différé."
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate
        )

        await pipeline.ingest(samples: speechChunk(seconds: 1.0))
        await previewGate.waitUntilEntered()

        let finalText = try await pipeline.finish()
        XCTAssertEqual(finalText, "Phrase finale après flush différé.")
        XCTAssertEqual(asr.callCount, 2, "Preview call + 1 final segment call after delayed VAD flush")
    }

    /// Regression test: if a synchronous (non-cancellable) preview from a 3 s utterance completes
    /// AFTER VAD finalized that utterance and a new 1 s utterance started, discarding the stale
    /// preview must NOT overwrite the new utterance's scheduling counters.
    func testStalePreviewFromPreviousUtteranceDoesNotSuppressNextUtterancePreview() async throws {
        let vad = ScriptedVADEngine()
        let syncPreviewGate = AsyncGate()
        let snapshots = LockedBox<[LiveTranscriptSnapshot]>([])

        let asr = ControlledASREngine { index, _ in
            switch index {
            case 0:
                // Mirrors `SherpaOnnxASREngine`: synchronous C++ decode does not observe Task cancellation.
                await syncPreviewGate.arriveAndWaitIgnoringCancellation()
                return "Ancien aperçu périmé"
            case 1:
                return "Première phrase finalisée."
            default:
                return "Deuxième phrase en direct"
            }
        }

        let pipeline = LiveTranscriptionPipeline(
            vad: vad,
            asr: asr,
            sampleRate: Self.sampleRate,
            onUpdate: { snapshot in
                snapshots.withLock { $0.append(snapshot) }
            }
        )

        // Utterance #1: 3.0 s of speech starts preview #0 (non-cancellable).
        await pipeline.ingest(samples: speechChunk(seconds: 3.0))
        await syncPreviewGate.waitUntilEntered()

        // While preview #0 is still decoding: silence finalizes utterance #1 AND 1.0 s of utterance #2 arrives.
        await pipeline.ingest(samples: silenceChunk(seconds: 0.1) + speechChunk(seconds: 1.0))

        // Now preview #0 finishes synchronously (stale generation!).
        await syncPreviewGate.release()

        // Utterance #1 must commit AND utterance #2 (only 1.0 s < 3.0 s!) must STILL receive its provisional preview!
        try await waitUntil {
            snapshots.get().contains {
                $0.committedText == "Première phrase finalisée." && $0.provisionalText == "Deuxième phrase en direct"
            }
        }

        let current = await pipeline.currentSnapshot
        XCTAssertEqual(current.committedText, "Première phrase finalisée.")
        XCTAssertEqual(current.provisionalText, "Deuxième phrase en direct")

        await pipeline.cancel()
    }
}
