import Foundation

public enum ModelPackContract {
    public static let encoderFilename = "encoder.int8.onnx"
    public static let decoderFilename = "decoder.int8.onnx"
    public static let joinerFilename = "joiner.int8.onnx"
    public static let tokensFilename = "tokens.txt"
    public static let configFilename = "config.json"

    public static let requiredFilenames: [String] = [
        encoderFilename,
        decoderFilename,
        joinerFilename,
        tokensFilename,
    ]

    public static let defaultFeatureDim = 80
    public static let defaultSampleRate = 16000
    public static let defaultModelType = "nemo_transducer"
    public static let defaultNumThreads = 2
}

public struct ModelPackConfig: Codable, Sendable, Equatable {
    public let id: String
    public let name: String
    public let names: [String: String]?
    public let language: String
    public let tier: String?
    public let version: String?
    public let huggingfaceUrl: URL?
    public let featureDim: Int
    public let sampleRate: Int
    public let modelType: String
    public let numThreads: Int

    public init(
        id: String,
        name: String,
        names: [String: String]? = nil,
        language: String = "br",
        tier: String? = nil,
        version: String? = nil,
        huggingfaceUrl: URL? = nil,
        featureDim: Int = ModelPackContract.defaultFeatureDim,
        sampleRate: Int = ModelPackContract.defaultSampleRate,
        modelType: String = ModelPackContract.defaultModelType,
        numThreads: Int = ModelPackContract.defaultNumThreads
    ) {
        self.id = id
        self.name = name
        self.names = names
        self.language = language
        self.tier = tier
        self.version = version
        self.huggingfaceUrl = huggingfaceUrl
        self.featureDim = featureDim
        self.sampleRate = sampleRate
        self.modelType = modelType
        self.numThreads = numThreads
    }

    public func localizedName(for locale: Locale = .current) -> String {
        ModelPackDescriptor.resolveLocalizedName(names: names, fallback: name, locale: locale)
    }

    private enum CodingKeys: String, CodingKey {
        case id
        case name
        case names
        case language
        case tier
        case version
        case huggingfaceUrl
        case featureDim
        case sampleRate
        case modelType
        case numThreads
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.id = try container.decodeIfPresent(String.self, forKey: .id) ?? ""
        self.name = try container.decodeIfPresent(String.self, forKey: .name) ?? ""
        self.names = try container.decodeIfPresent([String: String].self, forKey: .names)
        self.language = try container.decodeIfPresent(String.self, forKey: .language) ?? "br"
        self.tier = try container.decodeIfPresent(String.self, forKey: .tier)
        self.version = try container.decodeIfPresent(String.self, forKey: .version)
        if let hfString = try container.decodeIfPresent(String.self, forKey: .huggingfaceUrl) {
            let trimmed = hfString.trimmingCharacters(in: .whitespacesAndNewlines)
            self.huggingfaceUrl = trimmed.isEmpty ? nil : URL(string: trimmed)
        } else {
            self.huggingfaceUrl = nil
        }
        self.featureDim = try container.decodeIfPresent(Int.self, forKey: .featureDim) ?? ModelPackContract.defaultFeatureDim
        self.sampleRate = try container.decodeIfPresent(Int.self, forKey: .sampleRate) ?? ModelPackContract.defaultSampleRate
        self.modelType = try container.decodeIfPresent(String.self, forKey: .modelType) ?? ModelPackContract.defaultModelType
        self.numThreads = try container.decodeIfPresent(Int.self, forKey: .numThreads) ?? ModelPackContract.defaultNumThreads
    }

    public static func fromCatalogPack(
        _ pack: ModelPackDescriptor,
        numThreads: Int = ModelPackContract.defaultNumThreads
    ) -> ModelPackConfig {
        ModelPackConfig(
            id: pack.id,
            name: pack.name,
            names: pack.names,
            language: pack.language,
            tier: pack.tier,
            version: pack.version,
            huggingfaceUrl: pack.huggingfaceUrl,
            featureDim: pack.featureDim,
            sampleRate: ModelPackContract.defaultSampleRate,
            modelType: ModelPackContract.defaultModelType,
            numThreads: numThreads
        )
    }

    public static func load(
        from modelDirectory: URL,
        fallbackID: String? = nil,
        fallbackName: String? = nil
    ) throws -> ModelPackConfig {
        let configURL = modelDirectory.appendingPathComponent(ModelPackContract.configFilename)
        let resolvedID = fallbackID ?? modelDirectory.lastPathComponent
        let resolvedName = fallbackName ?? resolvedID

        guard FileManager.default.fileExists(atPath: configURL.path) else {
            return ModelPackConfig(id: resolvedID, name: resolvedName)
        }

        let data = try Data(contentsOf: configURL)
        let decoded = try JSONDecoder().decode(ModelPackConfig.self, from: data)
        return ModelPackConfig(
            id: decoded.id.isEmpty ? resolvedID : decoded.id,
            name: decoded.name.isEmpty ? resolvedName : decoded.name,
            names: decoded.names,
            language: decoded.language,
            tier: decoded.tier,
            version: decoded.version,
            huggingfaceUrl: decoded.huggingfaceUrl,
            featureDim: decoded.featureDim,
            sampleRate: decoded.sampleRate,
            modelType: decoded.modelType,
            numThreads: decoded.numThreads
        )
    }

    public func write(to modelDirectory: URL) throws {
        let encoder = JSONEncoder()
        encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
        let data = try encoder.encode(self)
        let configURL = modelDirectory.appendingPathComponent(ModelPackContract.configFilename)
        try data.write(to: configURL, options: .atomic)
    }
}

public struct ModelPackFiles: Sendable, Equatable {
    public let directory: URL
    public let encoderURL: URL
    public let decoderURL: URL
    public let joinerURL: URL
    public let tokensURL: URL
    public let config: ModelPackConfig

    public init(
        directory: URL,
        encoderURL: URL,
        decoderURL: URL,
        joinerURL: URL,
        tokensURL: URL,
        config: ModelPackConfig
    ) {
        self.directory = directory
        self.encoderURL = encoderURL
        self.decoderURL = decoderURL
        self.joinerURL = joinerURL
        self.tokensURL = tokensURL
        self.config = config
    }
}

public struct InstalledModelPack: Sendable, Equatable, Identifiable {
    public let id: String
    public let directory: URL
    public let config: ModelPackConfig
    public let diskSizeBytes: Int64

    public init(id: String, directory: URL, config: ModelPackConfig, diskSizeBytes: Int64) {
        self.id = id
        self.directory = directory
        self.config = config
        self.diskSizeBytes = diskSizeBytes
    }
}

public enum ModelPackError: Error, LocalizedError, Equatable, Sendable {
    case missingRequiredFile(String)
    case unsupportedArchiveFormat(String)
    case checksumMismatch(file: String, expected: String, actual: String)
    case sizeMismatch(file: String, expected: Int64, actual: Int64)
    case invalidArchive(String)
    case insufficientDiskSpace(required: Int64, available: Int64)
    case invalidPackDescriptor(String)

    public var errorDescription: String? {
        switch self {
        case .missingRequiredFile(let file):
            return "Missing required model file: \(file)"
        case .unsupportedArchiveFormat(let format):
            return "Unsupported archive format: \(format)"
        case .checksumMismatch(let file, let expected, let actual):
            return "Checksum mismatch for \(file): expected \(expected), got \(actual)"
        case .sizeMismatch(let file, let expected, let actual):
            return "Size mismatch for \(file): expected \(expected) bytes, got \(actual) bytes"
        case .invalidArchive(let reason):
            return "Invalid model archive: \(reason)"
        case .insufficientDiskSpace(let required, let available):
            return "Insufficient disk space: required \(required) bytes, available \(available) bytes"
        case .invalidPackDescriptor(let reason):
            return "Invalid pack descriptor: \(reason)"
        }
    }
}
