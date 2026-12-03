import Foundation
import KomzCore

public enum SherpaOnnxEngineError: Error, LocalizedError, Sendable {
    case modelNotLoaded
    case vadModelNotFound
    case recognizerCreationFailed(String)
    case vadCreationFailed(String)

    public var errorDescription: String? {
        switch self {
        case .modelNotLoaded:
            return "No speech recognition model is loaded."
        case .vadModelNotFound:
            return "Bundled Silero VAD model (silero_vad.onnx) was not found."
        case .recognizerCreationFailed(let reason):
            return "Failed to initialize sherpa-onnx recognizer: \(reason)"
        case .vadCreationFailed(let reason):
            return "Failed to initialize Silero VAD: \(reason)"
        }
    }
}

public struct SileroVADSettings: Sendable, Equatable {
    public let threshold: Float
    public let minSpeechDuration: Float
    public let minSilenceDuration: Float
    public let maxSpeechDuration: Float
    public let windowSize: Int
    public let sampleRate: Int32
    public let bufferSizeInSeconds: Float

    public init(
        threshold: Float = 0.5,
        minSpeechDuration: Float = 0.25,
        minSilenceDuration: Float = 0.5,
        maxSpeechDuration: Float = 20.0,
        windowSize: Int = 512,
        sampleRate: Int32 = 16_000,
        bufferSizeInSeconds: Float = 60.0
    ) {
        self.threshold = threshold
        self.minSpeechDuration = minSpeechDuration
        self.minSilenceDuration = minSilenceDuration
        self.maxSpeechDuration = maxSpeechDuration
        self.windowSize = windowSize
        self.sampleRate = sampleRate
        self.bufferSizeInSeconds = bufferSizeInSeconds
    }
}

public actor SherpaOnnxVADEngine: VADEngineProtocol {
    public nonisolated let windowSize: Int
    private let vad: SherpaOnnxVoiceActivityDetectorWrapper

    public init(modelURL: URL, settings: SileroVADSettings = SileroVADSettings()) throws {
        guard FileManager.default.fileExists(atPath: modelURL.path) else {
            throw SherpaOnnxEngineError.vadModelNotFound
        }
        self.windowSize = settings.windowSize
        self.vad = try autoreleasepool {
            let sileroConfig = sherpaOnnxSileroVadModelConfig(
                model: modelURL.path,
                threshold: settings.threshold,
                minSilenceDuration: settings.minSilenceDuration,
                minSpeechDuration: settings.minSpeechDuration,
                windowSize: settings.windowSize,
                maxSpeechDuration: settings.maxSpeechDuration
            )
            var vadConfig = sherpaOnnxVadModelConfig(
                sileroVad: sileroConfig,
                sampleRate: settings.sampleRate,
                numThreads: 1,
                provider: "cpu",
                debug: 0
            )
            guard SherpaOnnxFileExists(modelURL.path) == 1 else {
                throw SherpaOnnxEngineError.vadModelNotFound
            }
            return SherpaOnnxVoiceActivityDetectorWrapper(
                config: &vadConfig,
                buffer_size_in_seconds: settings.bufferSizeInSeconds
            )
        }
    }

    public static func bundledModelURL(bundle: Bundle = .main) -> URL? {
        if let direct = bundle.url(forResource: "silero_vad", withExtension: "onnx") {
            return direct
        }
        if let subdir = bundle.url(forResource: "silero_vad", withExtension: "onnx", subdirectory: "Models") {
            return subdir
        }
        return nil
    }

    public func acceptWaveform(_ samples: [Float]) async {
        vad.acceptWaveform(samples: samples)
    }

    public func flush() async {
        vad.flush()
    }

    public func popAllSegments() async -> [VADSpeechSegment] {
        var segments: [VADSpeechSegment] = []
        while !vad.isEmpty() {
            let front = vad.front()
            let segment = VADSpeechSegment(startSample: front.start, samples: front.samples)
            vad.pop()
            segments.append(segment)
        }
        return segments
    }

    public func reset() async {
        vad.reset()
    }
}

/// Runs sherpa-onnx OfflineRecognizer strictly off the UI thread.
/// Reuses a single recognizer instance until the active model directory changes.
public actor SherpaOnnxASREngine: ASREngineProtocol {
    private var loadedDirectory: URL?
    private var loadedConfig: ModelPackConfig?
    private var recognizer: SherpaOnnxOfflineRecognizer?
    private let installer = ModelPackInstaller()

    public init() {}

    public var activeConfig: ModelPackConfig? {
        loadedConfig
    }

    @discardableResult
    public func loadModel(at directory: URL) throws -> ModelPackConfig {
        let standardized = directory.standardizedFileURL
        if loadedDirectory == standardized, let existingConfig = loadedConfig, recognizer != nil {
            return existingConfig
        }

        let files = try installer.validateModelDirectory(standardized)
        let config = files.config
        let maxThreads = max(1, min(4, ProcessInfo.processInfo.activeProcessorCount))
        let resolvedThreads = max(1, min(config.numThreads, maxThreads))

        let createdRecognizer: SherpaOnnxOfflineRecognizer = autoreleasepool {
            let transducerConfig = sherpaOnnxOfflineTransducerModelConfig(
                encoder: files.encoderURL.path,
                decoder: files.decoderURL.path,
                joiner: files.joinerURL.path
            )
            let modelConfig = sherpaOnnxOfflineModelConfig(
                tokens: files.tokensURL.path,
                transducer: transducerConfig,
                numThreads: resolvedThreads,
                provider: "cpu",
                debug: 0,
                modelType: config.modelType
            )
            let featConfig = sherpaOnnxFeatureConfig(
                sampleRate: config.sampleRate,
                featureDim: config.featureDim
            )
            var recognizerConfig = sherpaOnnxOfflineRecognizerConfig(
                featConfig: featConfig,
                modelConfig: modelConfig,
                decodingMethod: "greedy_search"
            )
            return SherpaOnnxOfflineRecognizer(config: &recognizerConfig)
        }

        self.recognizer = createdRecognizer
        self.loadedDirectory = standardized
        self.loadedConfig = config
        return config
    }

    public func unload() {
        recognizer = nil
        loadedDirectory = nil
        loadedConfig = nil
    }

    public func transcribe(samples: [Float], sampleRate: Int = ModelPackContract.defaultSampleRate) throws -> String {
        guard let recognizer else {
            throw SherpaOnnxEngineError.modelNotLoaded
        }
        guard !samples.isEmpty else { return "" }
        return autoreleasepool {
            let result = recognizer.decode(samples: samples, sampleRate: sampleRate)
            // Strict contract: return exact UTF-8 model output untouched.
            return result.text
        }
    }
}
