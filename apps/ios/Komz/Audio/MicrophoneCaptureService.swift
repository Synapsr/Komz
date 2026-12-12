@preconcurrency import AVFoundation
import Foundation
import KomzCore

public struct AudioCaptureChunk: Sendable {
    public let samples: [Float]
    public let level: Float

    public init(samples: [Float], level: Float) {
        self.samples = samples
        self.level = level
    }
}

public enum AudioCaptureEvent: Sendable {
    case chunk(AudioCaptureChunk)
    case interrupted
    case routeChanged
}

public enum MicrophoneCaptureError: Error, LocalizedError, Sendable {
    case permissionDenied
    case audioFormatUnavailable
    case converterCreationFailed
    case engineStartFailed(String)

    public var errorDescription: String? {
        switch self {
        case .permissionDenied:
            return "Microphone access was denied."
        case .audioFormatUnavailable:
            return "Audio input format is unavailable."
        case .converterCreationFailed:
            return "Unable to create 16 kHz mono audio converter."
        case .engineStartFailed(let reason):
            return "Failed to start audio capture: \(reason)"
        }
    }
}

/// Non-isolated audio tap bridge.
///
/// The tap block is constructed strictly outside `@MainActor` so Swift 6 never attaches
/// a MainActor executor check (`_swift_task_checkIsolatedSwift`) to the callback that
/// AVFAudio invokes on its realtime audio thread.
///
/// Supports a zero-cost warm standby mode (`activeContinuation == nil`): when no capture
/// stream is attached, the realtime callback returns immediately without copying PCM,
/// converting samples, allocating buffers, or recording anything.
internal final class AudioTapProcessor: @unchecked Sendable {
    private let processingQueue: DispatchQueue
    private let converter: AVAudioConverter
    private let targetFormat: AVAudioFormat
    private let ratio: Double
    private let stateLock = NSLock()
    private var activeContinuation: AsyncStream<AudioCaptureEvent>.Continuation?
    private var isClosed = false

    init(
        converter: AVAudioConverter,
        targetFormat: AVAudioFormat,
        sourceSampleRate: Double,
        continuation: AsyncStream<AudioCaptureEvent>.Continuation? = nil
    ) {
        self.processingQueue = DispatchQueue(label: "io.synapsr.komz.audioprocessing", qos: .userInitiated)
        self.converter = converter
        self.targetFormat = targetFormat
        self.ratio = targetFormat.sampleRate / max(1.0, sourceSampleRate)
        self.activeContinuation = continuation
    }

    nonisolated var hasActiveStream: Bool {
        stateLock.lock()
        defer { stateLock.unlock() }
        return !isClosed && activeContinuation != nil
    }

    /// Creates a strictly non-isolated tap block safe for AVFAudio's realtime audio thread.
    nonisolated func makeTapBlock() -> AVAudioNodeTapBlock {
        // Explicit @Sendable closure created in a nonisolated method so Swift 6
        // never infers MainActor isolation on the AVAudioNodeTapBlock thunk.
        let handler: @Sendable (AVAudioPCMBuffer, AVAudioTime) -> Void = { [weak self] buffer, _ in
            guard let self else { return }
            self.enqueueRealtimeBuffer(buffer)
        }
        return handler
    }

    /// Installs the non-isolated tap directly onto an audio node from a non-isolated context.
    nonisolated func installTap(
        on node: AVAudioNode,
        bus: AVAudioNodeBus = 0,
        bufferSize: AVAudioFrameCount = 2048,
        format: AVAudioFormat
    ) {
        node.removeTap(onBus: bus)
        node.installTap(onBus: bus, bufferSize: bufferSize, format: format, block: makeTapBlock())
    }

    /// Attaches a fresh capture stream continuation while the tap is already running.
    /// Any previously attached stream is drained and finished in FIFO order first.
    nonisolated func attach(continuation: AsyncStream<AudioCaptureEvent>.Continuation) {
        stateLock.lock()
        guard !isClosed else {
            stateLock.unlock()
            continuation.finish()
            return
        }
        let previous = activeContinuation
        activeContinuation = continuation
        processingQueue.async { [self] in
            previous?.finish()
            self.converter.reset()
        }
        stateLock.unlock()
    }

    /// Detaches and finishes the current capture stream after all already-accepted buffers
    /// drain on `processingQueue`, while keeping the tap processor alive in standby mode.
    nonisolated func detach() {
        stateLock.lock()
        guard !isClosed, let previous = activeContinuation else {
            stateLock.unlock()
            return
        }
        activeContinuation = nil
        processingQueue.async {
            previous.finish()
        }
        stateLock.unlock()
    }

    /// Permanently stops accepting new buffers and finishes any active stream only after all
    /// already-accepted buffers have been processed and yielded in FIFO order.
    nonisolated func finish() {
        stateLock.lock()
        guard !isClosed else {
            stateLock.unlock()
            return
        }
        isClosed = true
        let previous = activeContinuation
        activeContinuation = nil
        if let previous {
            processingQueue.async {
                previous.finish()
            }
        }
        stateLock.unlock()
    }

    private nonisolated func enqueueRealtimeBuffer(_ buffer: AVAudioPCMBuffer) {
        stateLock.lock()
        guard !isClosed, let continuation = activeContinuation else {
            stateLock.unlock()
            return
        }
        guard let copied = Self.copyPCMBuffer(buffer) else {
            stateLock.unlock()
            return
        }
        processingQueue.async { [self] in
            self.processOnQueue(buffer: copied, continuation: continuation)
        }
        stateLock.unlock()
    }

    /// Fast, allocation-bounded copy of the incoming realtime buffer so AVFAudio can
    /// immediately recycle its internal audio I/O buffer.
    private nonisolated static func copyPCMBuffer(_ source: AVAudioPCMBuffer) -> AVAudioPCMBuffer? {
        let frameLength = source.frameLength
        guard frameLength > 0,
              let copy = AVAudioPCMBuffer(pcmFormat: source.format, frameCapacity: frameLength) else {
            return nil
        }
        copy.frameLength = frameLength

        let srcList = UnsafeMutableAudioBufferListPointer(source.mutableAudioBufferList)
        let dstList = UnsafeMutableAudioBufferListPointer(copy.mutableAudioBufferList)
        let bufferCount = min(srcList.count, dstList.count)
        for index in 0..<bufferCount {
            let byteCount = Int(min(srcList[index].mDataByteSize, dstList[index].mDataByteSize))
            guard byteCount > 0,
                  let srcData = srcList[index].mData,
                  let dstData = dstList[index].mData else {
                continue
            }
            memcpy(dstData, srcData, byteCount)
            dstList[index].mDataByteSize = UInt32(byteCount)
        }
        return copy
    }

    private nonisolated func processOnQueue(
        buffer: AVAudioPCMBuffer,
        continuation: AsyncStream<AudioCaptureEvent>.Continuation
    ) {
        let estimatedFrames = AVAudioFrameCount(ceil(Double(buffer.frameLength) * ratio)) + 64
        guard let outputBuffer = AVAudioPCMBuffer(
            pcmFormat: targetFormat,
            frameCapacity: max(256, estimatedFrames)
        ) else {
            return
        }

        var conversionError: NSError?
        let inputBlock = Self.makeConverterInputBlock(for: buffer)
        let status = converter.convert(to: outputBuffer, error: &conversionError, withInputFrom: inputBlock)

        guard conversionError == nil,
              status != .error,
              outputBuffer.frameLength > 0,
              let channelData = outputBuffer.floatChannelData?[0] else {
            return
        }

        let count = Int(outputBuffer.frameLength)
        var samples = [Float](repeating: 0, count: count)
        for i in 0..<count {
            samples[i] = max(-1.0, min(1.0, channelData[i]))
        }
        let level = AudioLevelMeter.normalizedLevel(for: samples)
        continuation.yield(.chunk(AudioCaptureChunk(samples: samples, level: level)))
    }

    internal nonisolated static func makeConverterInputBlock(
        for buffer: AVAudioPCMBuffer
    ) -> AVAudioConverterInputBlock {
        final class InputBox: @unchecked Sendable {
            var consumed = false
            let buffer: AVAudioPCMBuffer
            init(_ buffer: AVAudioPCMBuffer) { self.buffer = buffer }
        }
        let box = InputBox(buffer)
        let block: @Sendable (AVAudioPacketCount, UnsafeMutablePointer<AVAudioConverterInputStatus>) -> AVAudioBuffer? = { _, outStatus in
            if box.consumed {
                outStatus.pointee = .noDataNow
                return nil
            }
            box.consumed = true
            outStatus.pointee = .haveData
            return box.buffer
        }
        return block
    }
}

@MainActor
public final class MicrophoneCaptureService {
    private var engine: AVAudioEngine?
    private var tapProcessor: AudioTapProcessor?
    private var continuation: AsyncStream<AudioCaptureEvent>.Continuation?
    private var interruptionObserver: NSObjectProtocol?
    private var routeChangeObserver: NSObjectProtocol?
    private var engineConfigChangeObserver: NSObjectProtocol?
    private var isCapturing = false
    private var isWarmStandbyActive = false

    /// Invoked on `@MainActor` when iOS interrupts or stops an active warm standby engine
    /// so callers can expire warm-session UI state cleanly.
    public var onWarmStandbyInterrupted: (@MainActor () -> Void)?

    /// True while the persistent warm microphone input engine is running and ready to
    /// attach capture streams from the background with zero `AVAudioSession` reconfiguration.
    public var isWarmStandbyRunning: Bool {
        isWarmStandbyActive && (engine?.isRunning == true) && tapProcessor != nil
    }

    public init() {}

    public func requestPermission() async -> Bool {
        switch AVAudioApplication.shared.recordPermission {
        case .granted:
            return true
        case .denied:
            return false
        case .undetermined:
            return await AVAudioApplication.requestRecordPermission()
        @unknown default:
            return false
        }
    }

    /// Starts a persistent warm microphone input engine while the app is in the foreground.
    ///
    /// While in standby (`continuation == nil`), the realtime `inputNode` tap returns
    /// immediately with zero PCM copy, zero conversion, and zero recording, keeping iOS's
    /// input pipeline active so background keyboard dictation can attach a stream without
    /// calling `AVAudioSession` or restarting `AVAudioEngine`.
    public func startWarmStandby() throws {
        guard AVAudioApplication.shared.recordPermission == .granted else {
            throw MicrophoneCaptureError.permissionDenied
        }

        if isWarmStandbyRunning {
            return
        }

        if isWarmStandbyActive {
            stopWarmStandby(deactivateSession: false)
        } else if engine != nil {
            tearDownEngine(deactivateSession: false)
        }

        let session = AVAudioSession.sharedInstance()
        try session.setCategory(
            .playAndRecord,
            mode: .measurement,
            options: [.defaultToSpeaker, .allowBluetooth, .mixWithOthers]
        )
        try session.setPreferredSampleRate(16_000)
        try session.setActive(true, options: [])

        let (audioEngine, processor) = try makeAndStartInputEngine(initialContinuation: nil)

        self.engine = audioEngine
        self.tapProcessor = processor
        self.continuation = nil
        self.isWarmStandbyActive = true
        self.isCapturing = false
        installSessionObservers(for: audioEngine)
    }

    /// Attaches a new 16 kHz capture stream to an already-running warm standby engine.
    ///
    /// Safe to invoke from the background: never touches `AVAudioSession` and never restarts
    /// `AVAudioEngine`.
    public func attachWarmCaptureStream() -> AsyncStream<AudioCaptureEvent> {
        let (stream, cont) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        guard isWarmStandbyRunning, let processor = tapProcessor else {
            cont.finish()
            return stream
        }
        processor.attach(continuation: cont)
        self.continuation = cont
        self.isCapturing = true
        return stream
    }

    /// Detaches and finishes the active capture stream (draining queued buffers in FIFO order)
    /// while leaving the warm standby input engine running in zero-cost standby mode.
    public func detachWarmCaptureStream() {
        if let processor = tapProcessor {
            processor.detach()
        } else {
            continuation?.finish()
        }
        continuation = nil
        isCapturing = false
    }

    /// Stops the warm standby input engine, removes its tap, and optionally deactivates
    /// `AVAudioSession`.
    public func stopWarmStandby(deactivateSession: Bool = true) {
        let hadActiveSession = isWarmStandbyActive || isCapturing || engine != nil
        isWarmStandbyActive = false
        tearDownEngine(deactivateSession: deactivateSession, hadActiveAudioSession: hadActiveSession)
    }

    public func startCapture(mixWithOthers: Bool = false) async throws -> AsyncStream<AudioCaptureEvent> {
        if isWarmStandbyRunning {
            return attachWarmCaptureStream()
        }

        if isWarmStandbyActive {
            stopWarmStandby(deactivateSession: false)
        } else {
            tearDownEngine(deactivateSession: false)
        }

        let granted = await requestPermission()
        guard granted else {
            throw MicrophoneCaptureError.permissionDenied
        }

        let session = AVAudioSession.sharedInstance()
        var options: AVAudioSession.CategoryOptions = [.defaultToSpeaker, .allowBluetooth]
        if mixWithOthers {
            options.insert(.mixWithOthers)
        }
        try session.setCategory(
            .playAndRecord,
            mode: .measurement,
            options: options
        )
        try session.setPreferredSampleRate(16_000)
        try session.setActive(true, options: [])

        let (stream, cont) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        let (audioEngine, processor) = try makeAndStartInputEngine(initialContinuation: cont)

        self.engine = audioEngine
        self.tapProcessor = processor
        self.continuation = cont
        self.isCapturing = true
        installSessionObservers(for: audioEngine)

        return stream
    }

    public func stopCapture(deactivateSession: Bool = true) {
        if isWarmStandbyActive {
            if isWarmStandbyRunning {
                detachWarmCaptureStream()
            } else {
                stopWarmStandby(deactivateSession: deactivateSession)
            }
            return
        }
        tearDownEngine(deactivateSession: deactivateSession)
    }

    private func makeAndStartInputEngine(
        initialContinuation: AsyncStream<AudioCaptureEvent>.Continuation?
    ) throws -> (AVAudioEngine, AudioTapProcessor) {
        let audioEngine = AVAudioEngine()
        let inputNode = audioEngine.inputNode
        let inputFormat = inputNode.outputFormat(forBus: 0)
        guard inputFormat.sampleRate > 0, inputFormat.channelCount > 0 else {
            throw MicrophoneCaptureError.audioFormatUnavailable
        }

        guard let targetFormat = AVAudioFormat(
            commonFormat: .pcmFormatFloat32,
            sampleRate: 16_000,
            channels: 1,
            interleaved: false
        ) else {
            throw MicrophoneCaptureError.audioFormatUnavailable
        }

        guard let converter = AVAudioConverter(from: inputFormat, to: targetFormat) else {
            throw MicrophoneCaptureError.converterCreationFailed
        }

        let processor = AudioTapProcessor(
            converter: converter,
            targetFormat: targetFormat,
            sourceSampleRate: inputFormat.sampleRate,
            continuation: initialContinuation
        )
        processor.installTap(on: inputNode, bus: 0, bufferSize: 2048, format: inputFormat)

        audioEngine.prepare()
        do {
            try audioEngine.start()
        } catch {
            inputNode.removeTap(onBus: 0)
            processor.finish()
            let nsError = error as NSError
            if nsError.domain == NSOSStatusErrorDomain || nsError.domain == "com.apple.coreaudio.avfaudio" {
                throw error
            }
            throw MicrophoneCaptureError.engineStartFailed(error.localizedDescription)
        }

        return (audioEngine, processor)
    }

    private func tearDownEngine(
        deactivateSession: Bool,
        hadActiveAudioSession: Bool? = nil
    ) {
        let shouldDeactivate = deactivateSession && (hadActiveAudioSession ?? (isCapturing || engine != nil))
        removeSessionObservers()
        if let engine {
            engine.inputNode.removeTap(onBus: 0)
            engine.stop()
        }
        engine = nil
        if let processor = tapProcessor {
            tapProcessor = nil
            processor.finish()
        } else {
            continuation?.finish()
        }
        continuation = nil
        isCapturing = false
        if shouldDeactivate {
            try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
        }
    }

    private func installSessionObservers(for audioEngine: AVAudioEngine) {
        removeSessionObservers()
        let center = NotificationCenter.default
        let session = AVAudioSession.sharedInstance()

        interruptionObserver = center.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: session,
            queue: .main,
            using: Self.makeInterruptionObserverBlock { [weak self] typeRaw in
                Task { @MainActor [weak self] in
                    self?.handleInterruption(typeRaw: typeRaw)
                }
            }
        )

        routeChangeObserver = center.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: session,
            queue: .main,
            using: Self.makeRouteChangeObserverBlock { [weak self] reasonRaw in
                Task { @MainActor [weak self] in
                    self?.handleRouteChange(reasonRaw: reasonRaw)
                }
            }
        )

        engineConfigChangeObserver = center.addObserver(
            forName: .AVAudioEngineConfigurationChange,
            object: audioEngine,
            queue: .main,
            using: Self.makeEngineConfigurationChangeObserverBlock { [weak self] in
                Task { @MainActor [weak self] in
                    self?.handleEngineConfigurationChange()
                }
            }
        )
    }

    private func handleInterruption(typeRaw: UInt) {
        guard let type = AVAudioSession.InterruptionType(rawValue: typeRaw) else { return }
        if type == .began {
            continuation?.yield(.interrupted)
            if isWarmStandbyActive {
                stopWarmStandby(deactivateSession: false)
                onWarmStandbyInterrupted?()
            } else {
                stopCapture()
            }
        } else if type == .ended, isWarmStandbyActive, !isWarmStandbyRunning {
            stopWarmStandby(deactivateSession: false)
            onWarmStandbyInterrupted?()
        }
    }

    private func handleRouteChange(reasonRaw: UInt) {
        guard let reason = AVAudioSession.RouteChangeReason(rawValue: reasonRaw) else { return }
        if reason == .oldDeviceUnavailable {
            continuation?.yield(.routeChanged)
            if isWarmStandbyActive {
                if !isWarmStandbyRunning {
                    stopWarmStandby(deactivateSession: false)
                    onWarmStandbyInterrupted?()
                } else {
                    detachWarmCaptureStream()
                }
            } else {
                stopCapture()
            }
        }
    }

    private func handleEngineConfigurationChange() {
        guard isWarmStandbyActive, !isWarmStandbyRunning else { return }
        continuation?.yield(.routeChanged)
        stopWarmStandby(deactivateSession: false)
        onWarmStandbyInterrupted?()
    }

    internal nonisolated static func makeInterruptionObserverBlock(
        onType: @escaping @Sendable (UInt) -> Void
    ) -> @Sendable (Notification) -> Void {
        { notification in
            guard let typeRaw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt else {
                return
            }
            onType(typeRaw)
        }
    }

    internal nonisolated static func makeRouteChangeObserverBlock(
        onReason: @escaping @Sendable (UInt) -> Void
    ) -> @Sendable (Notification) -> Void {
        { notification in
            guard let reasonRaw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt else {
                return
            }
            onReason(reasonRaw)
        }
    }

    internal nonisolated static func makeEngineConfigurationChangeObserverBlock(
        onChange: @escaping @Sendable () -> Void
    ) -> @Sendable (Notification) -> Void {
        { _ in
            onChange()
        }
    }

    private func removeSessionObservers() {
        if let interruptionObserver {
            NotificationCenter.default.removeObserver(interruptionObserver)
            self.interruptionObserver = nil
        }
        if let routeChangeObserver {
            NotificationCenter.default.removeObserver(routeChangeObserver)
            self.routeChangeObserver = nil
        }
        if let engineConfigChangeObserver {
            NotificationCenter.default.removeObserver(engineConfigChangeObserver)
            self.engineConfigChangeObserver = nil
        }
    }
}
