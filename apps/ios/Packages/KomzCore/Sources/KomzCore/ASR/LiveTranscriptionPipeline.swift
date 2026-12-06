import Foundation

/// Atomic snapshot of live dictation state emitted by `LiveTranscriptionPipeline`.
/// Both `committedText` and `provisionalText` are always updated together so UI transitions
/// never flicker or briefly drop words when a VAD segment finalizes.
public struct LiveTranscriptSnapshot: Sendable, Equatable {
    public let committedText: String
    public let provisionalText: String
    public let isSpeechActive: Bool

    public init(
        committedText: String = "",
        provisionalText: String = "",
        isSpeechActive: Bool = false
    ) {
        self.committedText = committedText
        self.provisionalText = provisionalText
        self.isSpeechActive = isSpeechActive
    }

    /// Joins committed and provisional text with a single ASCII space when both are non-empty.
    /// Strictly preserves exact UTF-8 model output verbatim (no lowercasing, trimming, or normalization).
    public var combinedText: String {
        switch (committedText.isEmpty, provisionalText.isEmpty) {
        case (true, true):
            return ""
        case (false, true):
            return committedText
        case (true, false):
            return provisionalText
        case (false, false):
            return "\(committedText) \(provisionalText)"
        }
    }
}

/// Tuning parameters for adaptive two-level live transcription.
public struct LiveTranscriptionConfig: Sendable, Equatable {
    /// Minimum accumulated speech duration (seconds) before triggering the first provisional preview.
    public let firstPreviewMinSpeechSeconds: TimeInterval
    /// Minimum new speech audio (seconds) required since the last preview before scheduling another.
    public let minNewAudioBetweenPreviewsSeconds: TimeInterval
    /// Lower bound on the adaptive interval between provisional previews (seconds).
    public let minPreviewIntervalSeconds: TimeInterval
    /// Upper bound on the adaptive interval between provisional previews (seconds).
    public let maxPreviewIntervalSeconds: TimeInterval
    /// Multiplier applied to `lastDecodeDuration` to compute the adaptive cooldown.
    public let adaptiveDecodeMultiplier: Double
    /// Pre-speech audio lead (seconds) preserved before VAD onset so initial syllables are not clipped.
    public let preSpeechLeadSeconds: TimeInterval
    /// Maximum audio duration (seconds) retained in the active provisional speech buffer.
    public let maxProvisionalBufferSeconds: TimeInterval

    public init(
        firstPreviewMinSpeechSeconds: TimeInterval = 0.9,
        minNewAudioBetweenPreviewsSeconds: TimeInterval = 0.35,
        minPreviewIntervalSeconds: TimeInterval = 0.7,
        maxPreviewIntervalSeconds: TimeInterval = 2.5,
        adaptiveDecodeMultiplier: Double = 1.5,
        preSpeechLeadSeconds: TimeInterval = 0.25,
        maxProvisionalBufferSeconds: TimeInterval = 11.0
    ) {
        self.firstPreviewMinSpeechSeconds = firstPreviewMinSpeechSeconds
        self.minNewAudioBetweenPreviewsSeconds = minNewAudioBetweenPreviewsSeconds
        self.minPreviewIntervalSeconds = minPreviewIntervalSeconds
        self.maxPreviewIntervalSeconds = maxPreviewIntervalSeconds
        self.adaptiveDecodeMultiplier = adaptiveDecodeMultiplier
        self.preSpeechLeadSeconds = preSpeechLeadSeconds
        self.maxProvisionalBufferSeconds = maxProvisionalBufferSeconds
    }

    /// Computes the adaptive cooldown between consecutive provisional previews based on
    /// the last measured ASR decode duration: `min(max, max(min, lastDecodeDuration * multiplier))`.
    public func adaptivePreviewInterval(lastDecodeDuration: TimeInterval) -> TimeInterval {
        let scaled = max(0, lastDecodeDuration) * adaptiveDecodeMultiplier
        return min(maxPreviewIntervalSeconds, max(minPreviewIntervalSeconds, scaled))
    }
}

/// Two-level live transcription coordinator decoupling realtime audio/VAD ingestion from
/// heavy offline ASR inference.
///
/// Guarantees:
/// - `ingest(samples:)` runs VAD immediately and never waits on `asr.transcribe(...)`.
/// - At most one ASR inference runs at a time (never stacks queued previews).
/// - Finalized VAD segments always have strict priority over provisional previews.
/// - Committing a finalized segment updates `committedText` and clears `provisionalText`
///   atomically in a single `LiveTranscriptSnapshot` (zero flicker).
/// - Exact UTF-8 verbatim output is preserved untouched across both provisional and committed text.
public actor LiveTranscriptionPipeline {
    private struct QueuedFinalSegment: Sendable {
        let samples: [Float]
        let generation: UInt64
    }

    private enum NextWorkItem: Sendable {
        case finalSegment(QueuedFinalSegment)
        case provisionalPreview(samples: [Float], speechSampleCount: Int, generation: UInt64)
        case wait(cooldownSeconds: TimeInterval?)
        case done
    }

    private let vad: any VADEngineProtocol
    private let asr: any ASREngineProtocol
    private let sampleRate: Int
    private let config: LiveTranscriptionConfig
    private let now: @Sendable () -> TimeInterval
    private let onUpdate: (@Sendable (LiveTranscriptSnapshot) -> Void)?

    // Audio & VAD buffering state
    private var pendingVADSamples: [Float] = []
    private var preSpeechBuffer: [Float] = []
    private var activeSpeechSamples: [Float] = []
    private var accumulatedSpeechSamples: Int = 0
    private var silenceSamplesSinceSpeech: Int = 0
    private var isSpeechActive: Bool = false
    private var hasActiveSpeechSinceLastSegment: Bool = false

    // Transcript & adaptive scheduling state
    private var utteranceGeneration: UInt64 = 0
    private var pendingFinalSegments: [QueuedFinalSegment] = []
    private var assembler = TranscriptAssembler()
    private var provisionalText: String = ""
    private var lastPublishedSnapshot: LiveTranscriptSnapshot?
    private var lastDecodeDuration: TimeInterval = 0
    private var totalInferenceDurationSeconds: TimeInterval = 0
    private var lastPreviewCompletedAt: TimeInterval?
    private var lastPreviewSpeechSamples: Int = 0
    private var hasRunPreviewForCurrentUtterance: Bool = false

    // Background ASR worker lifecycle
    private var isStopRequested: Bool = false
    private var isFlushComplete: Bool = false
    private var isCancelled: Bool = false
    private var workerTask: Task<Void, Never>?
    private var workerError: (any Error)?
    private var currentPreviewTask: Task<String, any Error>?
    private var wakeContinuation: CheckedContinuation<Void, Never>?
    private var cooldownTask: Task<Void, Never>?
    private var pendingWake: Bool = false

    public init(
        vad: any VADEngineProtocol,
        asr: any ASREngineProtocol,
        sampleRate: Int = ModelPackContract.defaultSampleRate,
        config: LiveTranscriptionConfig = LiveTranscriptionConfig(),
        clock: @escaping @Sendable () -> TimeInterval = { ProcessInfo.processInfo.systemUptime },
        onUpdate: (@Sendable (LiveTranscriptSnapshot) -> Void)? = nil
    ) {
        self.vad = vad
        self.asr = asr
        self.sampleRate = sampleRate
        self.config = config
        self.now = clock
        self.onUpdate = onUpdate
    }

    public var currentSnapshot: LiveTranscriptSnapshot {
        LiveTranscriptSnapshot(
            committedText: assembler.fullText,
            provisionalText: provisionalText,
            isSpeechActive: isSpeechActive
        )
    }

    public var committedTranscript: String {
        assembler.fullText
    }

    public var provisionalTranscript: String {
        provisionalText
    }

    public var totalInferenceDurationMs: Int {
        max(0, Int((totalInferenceDurationSeconds * 1000.0).rounded()))
    }

    /// Feeds incoming 16 kHz mono Float32 samples into Silero VAD immediately without ever
    /// awaiting ASR inference. Any finalized segments or provisional preview opportunities are
    /// dispatched to the dedicated background ASR worker.
    public func ingest(samples: [Float]) async {
        guard !samples.isEmpty, !isStopRequested, !isCancelled else { return }

        ensureWorkerStarted()

        // Extract complete VAD windows synchronously before awaiting so reentrant calls
        // cannot interleave slices of `pendingVADSamples`.
        pendingVADSamples.append(contentsOf: samples)
        let windowSize = max(1, vad.windowSize)
        var windows: [[Float]] = []
        var offset = 0
        while offset + windowSize <= pendingVADSamples.count {
            windows.append(Array(pendingVADSamples[offset..<(offset + windowSize)]))
            offset += windowSize
        }
        if offset > 0 {
            pendingVADSamples.removeFirst(offset)
        }
        guard !windows.isEmpty else { return }

        let maxPreSpeechSamples = Int((config.preSpeechLeadSeconds * Double(sampleRate)).rounded())
        let maxProvisionalSamples = max(
            windowSize,
            Int((config.maxProvisionalBufferSeconds * Double(sampleRate)).rounded())
        )
        let maxIntraSilenceSamples = Int(0.5 * Double(sampleRate))
        let maxDropSilenceSamples = Int(1.2 * Double(sampleRate))

        var sawFinalSegment = false
        var shouldSignalPreview = false

        for window in windows {
            if isStopRequested || isCancelled { break }

            await vad.acceptWaveform(window)
            let detected = await vad.isSpeechDetected()
            let popped = await vad.popAllSegments()

            if !popped.isEmpty {
                for segment in popped where !segment.samples.isEmpty {
                    let generation = utteranceGeneration
                    utteranceGeneration &+= 1
                    pendingFinalSegments.append(
                        QueuedFinalSegment(samples: segment.samples, generation: generation)
                    )
                    sawFinalSegment = true
                }
                // Reset speech buffer for the next utterance while keeping `provisionalText`
                // intact until the finalized segment commits atomically (zero flicker).
                activeSpeechSamples.removeAll(keepingCapacity: true)
                preSpeechBuffer.removeAll(keepingCapacity: true)
                accumulatedSpeechSamples = 0
                silenceSamplesSinceSpeech = 0
                lastPreviewSpeechSamples = 0
                lastPreviewCompletedAt = nil
                hasRunPreviewForCurrentUtterance = false
                hasActiveSpeechSinceLastSegment = detected
                isSpeechActive = detected
            } else if detected {
                if activeSpeechSamples.isEmpty && !preSpeechBuffer.isEmpty {
                    activeSpeechSamples.append(contentsOf: preSpeechBuffer)
                    preSpeechBuffer.removeAll(keepingCapacity: true)
                }
                activeSpeechSamples.append(contentsOf: window)
                if activeSpeechSamples.count > maxProvisionalSamples {
                    activeSpeechSamples.removeFirst(activeSpeechSamples.count - maxProvisionalSamples)
                }
                accumulatedSpeechSamples += window.count
                silenceSamplesSinceSpeech = 0
                hasActiveSpeechSinceLastSegment = true
                isSpeechActive = true
                shouldSignalPreview = true
            } else {
                isSpeechActive = false
                if !activeSpeechSamples.isEmpty {
                    silenceSamplesSinceSpeech += window.count
                    if silenceSamplesSinceSpeech <= maxIntraSilenceSamples {
                        activeSpeechSamples.append(contentsOf: window)
                        if activeSpeechSamples.count > maxProvisionalSamples {
                            activeSpeechSamples.removeFirst(activeSpeechSamples.count - maxProvisionalSamples)
                        }
                    } else if silenceSamplesSinceSpeech > maxDropSilenceSamples {
                        activeSpeechSamples.removeAll(keepingCapacity: true)
                        accumulatedSpeechSamples = 0
                        lastPreviewSpeechSamples = 0
                        hasRunPreviewForCurrentUtterance = false
                        hasActiveSpeechSinceLastSegment = false
                    }
                } else {
                    hasActiveSpeechSinceLastSegment = false
                    if maxPreSpeechSamples > 0 {
                        preSpeechBuffer.append(contentsOf: window)
                        if preSpeechBuffer.count > maxPreSpeechSamples {
                            preSpeechBuffer.removeFirst(preSpeechBuffer.count - maxPreSpeechSamples)
                        }
                    }
                }
            }
        }

        if sawFinalSegment {
            // Finalized segments strictly preempt any in-flight provisional preview.
            currentPreviewTask?.cancel()
            signalWorker()
        } else if shouldSignalPreview {
            signalWorker()
        }

        emitSnapshotIfChanged()
    }

    /// Stops accepting previews, flushes Silero VAD, transcribes any trailing speech once,
    /// and returns the clean final verbatim transcript.
    @discardableResult
    public func finish() async throws -> String {
        guard !isCancelled else {
            throw CancellationError()
        }

        // Prevent new previews from starting while keeping the worker alive until VAD flush finishes queueing.
        isStopRequested = true
        currentPreviewTask?.cancel()

        if !pendingVADSamples.isEmpty {
            let windowSize = max(1, vad.windowSize)
            var trailing = pendingVADSamples
            pendingVADSamples.removeAll()
            if trailing.count < windowSize {
                trailing.append(contentsOf: [Float](repeating: 0, count: windowSize - trailing.count))
            }
            await vad.acceptWaveform(trailing)
        }

        await vad.flush()
        let remainingSegments = await vad.popAllSegments()
        for segment in remainingSegments where !segment.samples.isEmpty {
            let generation = utteranceGeneration
            utteranceGeneration &+= 1
            pendingFinalSegments.append(
                QueuedFinalSegment(samples: segment.samples, generation: generation)
            )
        }

        activeSpeechSamples.removeAll()
        preSpeechBuffer.removeAll()
        accumulatedSpeechSamples = 0
        silenceSamplesSinceSpeech = 0
        hasActiveSpeechSinceLastSegment = false
        isSpeechActive = false
        isFlushComplete = true

        if !pendingFinalSegments.isEmpty {
            ensureWorkerStarted()
        }
        signalWorker()

        if let task = workerTask {
            await task.value
            workerTask = nil
        }

        cooldownTask?.cancel()
        cooldownTask = nil

        if isCancelled {
            throw CancellationError()
        }
        if let workerError {
            throw workerError
        }

        // Guarantee provisional text is cleared in the final state even if VAD flushed 0 segments.
        provisionalText = ""
        emitSnapshotIfChanged()

        return assembler.fullText
    }

    /// Cancels all background ASR work and releases pending continuations immediately.
    public func cancel() {
        isCancelled = true
        isStopRequested = true
        isFlushComplete = true
        pendingFinalSegments.removeAll()
        activeSpeechSamples.removeAll()
        preSpeechBuffer.removeAll()
        pendingVADSamples.removeAll()
        currentPreviewTask?.cancel()
        currentPreviewTask = nil
        cooldownTask?.cancel()
        cooldownTask = nil
        signalWorker()
        workerTask?.cancel()
        workerTask = nil
    }

    // MARK: - Background ASR Worker

    private func ensureWorkerStarted() {
        guard workerTask == nil, !isCancelled else { return }
        // Detached so ASR decoding never inherits `@MainActor` even if `ingest` is triggered from it.
        workerTask = Task.detached(priority: .userInitiated) { [weak self] in
            await self?.runWorkerLoop()
        }
    }

    private func nextWorkItem() -> NextWorkItem {
        if isCancelled {
            return .done
        }

        // Priority 1: Finalized VAD segments ALWAYS run before any provisional preview.
        if !pendingFinalSegments.isEmpty {
            let segment = pendingFinalSegments.removeFirst()
            return .finalSegment(segment)
        }

        // Priority 2: When stopping, never start another preview; stay alive until VAD flush completes.
        if isStopRequested {
            return isFlushComplete ? .done : .wait(cooldownSeconds: nil)
        }

        // Priority 3: Provisional preview if speech is active and adaptive cadence permits.
        guard !activeSpeechSamples.isEmpty, (isSpeechActive || hasActiveSpeechSinceLastSegment) else {
            return .wait(cooldownSeconds: nil)
        }

        let firstPreviewMinSamples = max(
            1,
            Int((config.firstPreviewMinSpeechSeconds * Double(sampleRate)).rounded())
        )
        guard accumulatedSpeechSamples >= firstPreviewMinSamples else {
            return .wait(cooldownSeconds: nil)
        }

        if hasRunPreviewForCurrentUtterance {
            let minNewSamples = max(
                1,
                Int((config.minNewAudioBetweenPreviewsSeconds * Double(sampleRate)).rounded())
            )
            let newSamples = accumulatedSpeechSamples - lastPreviewSpeechSamples
            guard newSamples >= minNewSamples else {
                return .wait(cooldownSeconds: nil)
            }

            if let lastCompleted = lastPreviewCompletedAt {
                let adaptiveInterval = config.adaptivePreviewInterval(lastDecodeDuration: lastDecodeDuration)
                let elapsed = max(0, now() - lastCompleted)
                if elapsed < adaptiveInterval {
                    return .wait(cooldownSeconds: adaptiveInterval - elapsed)
                }
            }
        }

        return .provisionalPreview(
            samples: activeSpeechSamples,
            speechSampleCount: accumulatedSpeechSamples,
            generation: utteranceGeneration
        )
    }

    private func runWorkerLoop() async {
        defer { workerTask = nil }
        while true {
            let work = nextWorkItem()
            switch work {
            case .done:
                return

            case .wait(let cooldown):
                await waitForSignal(timeout: cooldown)

            case .finalSegment(let segment):
                let start = now()
                do {
                    let rawText = try await asr.transcribe(samples: segment.samples, sampleRate: sampleRate)
                    let elapsed = max(0, now() - start)
                    lastDecodeDuration = elapsed
                    totalInferenceDurationSeconds += elapsed

                    if isCancelled { return }

                    if !rawText.isEmpty {
                        assembler.append(rawText)
                    }
                    // Atomic handoff: commit text AND clear provisional text in the same snapshot.
                    provisionalText = ""
                    emitSnapshot(force: true)
                } catch is CancellationError {
                    return
                } catch {
                    workerError = error
                    return
                }

            case .provisionalPreview(let samples, let speechSampleCount, let generation):
                let asrEngine = self.asr
                let rate = self.sampleRate
                let start = now()
                let previewTask = Task.detached(priority: .userInitiated) {
                    try await asrEngine.transcribe(samples: samples, sampleRate: rate)
                }
                currentPreviewTask = previewTask

                let rawPreview: String
                do {
                    rawPreview = try await previewTask.value
                } catch is CancellationError {
                    currentPreviewTask = nil
                    continue
                } catch {
                    currentPreviewTask = nil
                    if !isCancelled && !isStopRequested && generation == utteranceGeneration && pendingFinalSegments.isEmpty {
                        lastPreviewCompletedAt = now()
                    }
                    continue
                }
                currentPreviewTask = nil

                let elapsed = max(0, now() - start)
                lastDecodeDuration = elapsed
                totalInferenceDurationSeconds += elapsed

                if isCancelled || isStopRequested {
                    continue
                }
                // Discard stale preview BEFORE mutating per-utterance scheduling state so a slow
                // synchronous decode from a finalized utterance cannot suppress previews for the next one.
                if generation != utteranceGeneration || !pendingFinalSegments.isEmpty {
                    continue
                }

                lastPreviewCompletedAt = now()
                lastPreviewSpeechSamples = speechSampleCount
                hasRunPreviewForCurrentUtterance = true

                // Never erase a non-empty provisional preview if an interim pass returns empty.
                if !rawPreview.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                    // Strict contract: preserve exact UTF-8 model output verbatim.
                    provisionalText = rawPreview
                    emitSnapshot()
                }
            }
        }
    }

    private func waitForSignal(timeout: TimeInterval?) async {
        if pendingWake || isCancelled {
            pendingWake = false
            return
        }
        await withCheckedContinuation { (continuation: CheckedContinuation<Void, Never>) in
            if pendingWake || isCancelled {
                pendingWake = false
                continuation.resume()
                return
            }
            self.wakeContinuation = continuation
            if let timeout, timeout > 0 {
                self.cooldownTask?.cancel()
                self.cooldownTask = Task { [weak self] in
                    try? await Task.sleep(for: .seconds(timeout))
                    guard !Task.isCancelled else { return }
                    await self?.signalWorker()
                }
            }
        }
    }

    private func signalWorker() {
        cooldownTask?.cancel()
        cooldownTask = nil
        if let continuation = wakeContinuation {
            wakeContinuation = nil
            pendingWake = false
            continuation.resume()
        } else {
            pendingWake = true
        }
    }

    private func emitSnapshot(force: Bool = false) {
        let snapshot = currentSnapshot
        if !force, snapshot == lastPublishedSnapshot {
            return
        }
        lastPublishedSnapshot = snapshot
        onUpdate?(snapshot)
    }

    private func emitSnapshotIfChanged() {
        emitSnapshot(force: false)
    }
}
