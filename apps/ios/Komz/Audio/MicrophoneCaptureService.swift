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
/// AVFAudio invokes on its realtime audio thread. On that realtime thread we perform only
/// a lightweight PCM copy and hand resampling/level metering off to a dedicated serial
/// background processing queue.
internal final class AudioTapProcessor: @unchecked Sendable {
    private let processingQueue: DispatchQueue
    private let converter: AVAudioConverter
    private let targetFormat: AVAudioFormat
    private let ratio: Double
    private let continuation: AsyncStream<AudioCaptureEvent>.Continuation
    private let stateLock = NSLock()
    private var isAcceptingBuffers = true

    init(
        converter: AVAudioConverter,
        targetFormat: AVAudioFormat,
        sourceSampleRate: Double,
        continuation: AsyncStream<AudioCaptureEvent>.Continuation
    ) {
        self.processingQueue = DispatchQueue(label: "io.synapsr.komz.audioprocessing", qos: .userInitiated)
        self.converter = converter
        self.targetFormat = targetFormat
        self.ratio = targetFormat.sampleRate / max(1.0, sourceSampleRate)
        self.continuation = continuation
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

    /// Stops accepting new buffers and finishes the stream only after all already-accepted
    /// buffers have been processed and yielded in FIFO order.
    nonisolated func finish() {
        stateLock.lock()
        guard isAcceptingBuffers else {
            stateLock.unlock()
            return
        }
        isAcceptingBuffers = false
        processingQueue.async { [self] in
            self.continuation.finish()
        }
        stateLock.unlock()
    }

    private nonisolated func enqueueRealtimeBuffer(_ buffer: AVAudioPCMBuffer) {
        stateLock.lock()
        guard isAcceptingBuffers else {
            stateLock.unlock()
            return
        }
        guard let copied = Self.copyPCMBuffer(buffer) else {
            stateLock.unlock()
            return
        }
        processingQueue.async { [self] in
            self.processOnQueue(buffer: copied)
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

    private nonisolated func processOnQueue(buffer: AVAudioPCMBuffer) {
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
    private var isCapturing = false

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

    public func startCapture(mixWithOthers: Bool = false) async throws -> AsyncStream<AudioCaptureEvent> {
        stopCapture(deactivateSession: false)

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

        let (stream, cont) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)

        let processor = AudioTapProcessor(
            converter: converter,
            targetFormat: targetFormat,
            sourceSampleRate: inputFormat.sampleRate,
            continuation: cont
        )
        processor.installTap(on: inputNode, bus: 0, bufferSize: 2048, format: inputFormat)

        audioEngine.prepare()
        do {
            try audioEngine.start()
        } catch {
            inputNode.removeTap(onBus: 0)
            processor.finish()
            throw MicrophoneCaptureError.engineStartFailed(error.localizedDescription)
        }

        self.engine = audioEngine
        self.tapProcessor = processor
        self.continuation = cont
        self.isCapturing = true
        installSessionObservers()

        return stream
    }

    public func stopCapture(deactivateSession: Bool = true) {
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
        if isCapturing {
            isCapturing = false
            if deactivateSession {
                try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
            }
        }
    }

    private func installSessionObservers() {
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
    }

    private func handleInterruption(typeRaw: UInt) {
        guard let type = AVAudioSession.InterruptionType(rawValue: typeRaw) else { return }
        if type == .began {
            continuation?.yield(.interrupted)
            stopCapture()
        }
    }

    private func handleRouteChange(reasonRaw: UInt) {
        guard let reason = AVAudioSession.RouteChangeReason(rawValue: reasonRaw) else { return }
        if reason == .oldDeviceUnavailable {
            continuation?.yield(.routeChanged)
            stopCapture()
        }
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

    private func removeSessionObservers() {
        if let interruptionObserver {
            NotificationCenter.default.removeObserver(interruptionObserver)
            self.interruptionObserver = nil
        }
        if let routeChangeObserver {
            NotificationCenter.default.removeObserver(routeChangeObserver)
            self.routeChangeObserver = nil
        }
    }
}
