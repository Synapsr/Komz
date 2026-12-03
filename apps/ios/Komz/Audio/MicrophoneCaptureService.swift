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

private final class AudioTapBridge: @unchecked Sendable {
    private let converter: AVAudioConverter
    private let targetFormat: AVAudioFormat
    private let ratio: Double
    private let continuation: AsyncStream<AudioCaptureEvent>.Continuation

    init(
        converter: AVAudioConverter,
        targetFormat: AVAudioFormat,
        sourceSampleRate: Double,
        continuation: AsyncStream<AudioCaptureEvent>.Continuation
    ) {
        self.converter = converter
        self.targetFormat = targetFormat
        self.ratio = targetFormat.sampleRate / max(1.0, sourceSampleRate)
        self.continuation = continuation
    }

    func process(buffer: AVAudioPCMBuffer) {
        let estimatedFrames = AVAudioFrameCount(ceil(Double(buffer.frameLength) * ratio)) + 64
        guard let outputBuffer = AVAudioPCMBuffer(
            pcmFormat: targetFormat,
            frameCapacity: max(256, estimatedFrames)
        ) else {
            return
        }

        final class InputBox: @unchecked Sendable {
            var consumed = false
            let buffer: AVAudioPCMBuffer
            init(_ buffer: AVAudioPCMBuffer) { self.buffer = buffer }
        }
        let box = InputBox(buffer)

        var conversionError: NSError?
        let status = converter.convert(to: outputBuffer, error: &conversionError) { _, outStatus in
            if box.consumed {
                outStatus.pointee = .noDataNow
                return nil
            }
            box.consumed = true
            outStatus.pointee = .haveData
            return box.buffer
        }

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
}

@MainActor
public final class MicrophoneCaptureService {
    private var engine: AVAudioEngine?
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

    public func startCapture() async throws -> AsyncStream<AudioCaptureEvent> {
        stopCapture()

        let granted = await requestPermission()
        guard granted else {
            throw MicrophoneCaptureError.permissionDenied
        }

        let session = AVAudioSession.sharedInstance()
        try session.setCategory(
            .playAndRecord,
            mode: .measurement,
            options: [.defaultToSpeaker, .allowBluetooth]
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

        var capturedContinuation: AsyncStream<AudioCaptureEvent>.Continuation?
        let stream = AsyncStream<AudioCaptureEvent>(bufferingPolicy: .unbounded) { cont in
            capturedContinuation = cont
        }

        guard let cont = capturedContinuation else {
            throw MicrophoneCaptureError.engineStartFailed("Stream initialization failed")
        }

        let bridge = AudioTapBridge(
            converter: converter,
            targetFormat: targetFormat,
            sourceSampleRate: inputFormat.sampleRate,
            continuation: cont
        )

        inputNode.removeTap(onBus: 0)
        inputNode.installTap(onBus: 0, bufferSize: 2048, format: inputFormat) { buffer, _ in
            bridge.process(buffer: buffer)
        }

        audioEngine.prepare()
        do {
            try audioEngine.start()
        } catch {
            inputNode.removeTap(onBus: 0)
            cont.finish()
            throw MicrophoneCaptureError.engineStartFailed(error.localizedDescription)
        }

        self.engine = audioEngine
        self.continuation = cont
        self.isCapturing = true
        installSessionObservers()

        return stream
    }

    public func stopCapture() {
        removeSessionObservers()
        if let engine {
            engine.inputNode.removeTap(onBus: 0)
            engine.stop()
        }
        engine = nil
        continuation?.finish()
        continuation = nil
        if isCapturing {
            isCapturing = false
            try? AVAudioSession.sharedInstance().setActive(false, options: [.notifyOthersOnDeactivation])
        }
    }

    private func installSessionObservers() {
        removeSessionObservers()
        let center = NotificationCenter.default

        interruptionObserver = center.addObserver(
            forName: AVAudioSession.interruptionNotification,
            object: AVAudioSession.sharedInstance(),
            queue: .main
        ) { [weak self] notification in
            let typeRaw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
            Task { @MainActor [weak self] in
                guard let self, let typeRaw,
                      let type = AVAudioSession.InterruptionType(rawValue: typeRaw) else { return }
                if type == .began {
                    self.continuation?.yield(.interrupted)
                    self.stopCapture()
                }
            }
        }

        routeChangeObserver = center.addObserver(
            forName: AVAudioSession.routeChangeNotification,
            object: AVAudioSession.sharedInstance(),
            queue: .main
        ) { [weak self] notification in
            let reasonRaw = notification.userInfo?[AVAudioSessionRouteChangeReasonKey] as? UInt
            Task { @MainActor [weak self] in
                guard let self, let reasonRaw,
                      let reason = AVAudioSession.RouteChangeReason(rawValue: reasonRaw) else { return }
                if reason == .oldDeviceUnavailable {
                    self.continuation?.yield(.routeChanged)
                    self.stopCapture()
                }
            }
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
