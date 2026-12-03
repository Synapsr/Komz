import Foundation

public struct VADCatalogEntry: Codable, Sendable, Equatable {
    public let name: String
    public let url: URL
    public let size: Int64
    public let sha256: String?

    public init(name: String, url: URL, size: Int64, sha256: String? = nil) {
        self.name = name
        self.url = url
        self.size = size
        self.sha256 = sha256
    }
}

public struct ModelArchiveDescriptor: Codable, Sendable, Equatable {
    public let format: String
    public let url: URL
    public let sha256: String?

    public init(format: String, url: URL, sha256: String? = nil) {
        self.format = format
        self.url = url
        self.sha256 = sha256
    }
}

public struct ModelFileDescriptor: Codable, Sendable, Equatable {
    public let name: String
    public let size: Int64?
    public let url: URL
    public let sha256: String?

    public init(name: String, size: Int64? = nil, url: URL, sha256: String? = nil) {
        self.name = name
        self.size = size
        self.url = url
        self.sha256 = sha256
    }
}

public struct ModelPackDescriptor: Codable, Sendable, Equatable, Identifiable {
    public let id: String
    public let name: String
    public let names: [String: String]?
    public let language: String
    public let version: String?
    public let featureDim: Int
    public let downloadSize: Int64
    public let recommendedFor: [String]
    public let archive: ModelArchiveDescriptor?
    public let files: [ModelFileDescriptor]?

    public init(
        id: String,
        name: String,
        names: [String: String]? = nil,
        language: String,
        version: String? = nil,
        featureDim: Int,
        downloadSize: Int64,
        recommendedFor: [String] = [],
        archive: ModelArchiveDescriptor? = nil,
        files: [ModelFileDescriptor]? = nil
    ) {
        self.id = id
        self.name = name
        self.names = names
        self.language = language
        self.version = version
        self.featureDim = featureDim
        self.downloadSize = downloadSize
        self.recommendedFor = recommendedFor
        self.archive = archive
        self.files = files
    }

    private enum CodingKeys: String, CodingKey {
        case id
        case name
        case names
        case language
        case version
        case featureDim
        case downloadSize
        case recommendedFor
        case archive
        case files
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.id = try container.decode(String.self, forKey: .id)
        self.name = try container.decode(String.self, forKey: .name)
        self.names = try container.decodeIfPresent([String: String].self, forKey: .names)
        self.language = try container.decode(String.self, forKey: .language)
        self.version = try container.decodeIfPresent(String.self, forKey: .version)
        self.featureDim = try container.decodeIfPresent(Int.self, forKey: .featureDim) ?? ModelPackContract.defaultFeatureDim
        self.downloadSize = try container.decode(Int64.self, forKey: .downloadSize)
        self.recommendedFor = try container.decodeIfPresent([String].self, forKey: .recommendedFor) ?? []
        self.archive = try container.decodeIfPresent(ModelArchiveDescriptor.self, forKey: .archive)
        self.files = try container.decodeIfPresent([ModelFileDescriptor].self, forKey: .files)
    }

    public func localizedName(for locale: Locale = .current) -> String {
        Self.resolveLocalizedName(names: names, fallback: name, locale: locale)
    }

    public static func resolveLocalizedName(
        names: [String: String]?,
        fallback: String,
        locale: Locale = .current
    ) -> String {
        guard let names, !names.isEmpty else { return fallback }
        let normalizedTag = locale.identifier.replacingOccurrences(of: "_", with: "-").lowercased()
        if let exact = names.first(where: { $0.key.lowercased() == normalizedTag })?.value,
           !exact.isEmpty {
            return exact
        }
        if let langCode = locale.language.languageCode?.identifier.lowercased(),
           let matched = names.first(where: { $0.key.lowercased() == langCode })?.value,
           !matched.isEmpty {
            return matched
        }
        return fallback
    }

    public var isRecommendedForMobile: Bool {
        recommendedFor.contains("mobile")
    }

    public var isArchivePack: Bool {
        archive != nil
    }

    /// Estimated disk bytes needed during installation (accounts for extraction overhead for archives).
    public var requiredDiskSpaceBytes: Int64 {
        if isArchivePack {
            // Compressed archive + decompressed tar + extracted files + small headroom
            return Int64(Double(downloadSize) * 3.5) + 50_000_000
        } else {
            return Int64(Double(downloadSize) * 1.25) + 50_000_000
        }
    }
}

public struct ModelCatalog: Codable, Sendable, Equatable {
    public let version: Int
    public let vad: VADCatalogEntry
    public let packs: [ModelPackDescriptor]

    public init(version: Int, vad: VADCatalogEntry, packs: [ModelPackDescriptor]) {
        self.version = version
        self.vad = vad
        self.packs = packs
    }

    public static let embeddedJSONString: String = """
    {
      "version": 1,
      "vad": { "name": "silero_vad.onnx", "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx", "size": 643854 },
      "packs": [
        {
          "id": "fr-fastconformer-115m-int8",
          "name": "Light — temporary French model",
          "names": {
            "fr": "Léger — modèle français temporaire",
            "en": "Light — temporary French model"
          },
          "language": "fr",
          "featureDim": 80,
          "downloadSize": 106902947,
          "recommendedFor": ["mobile"],
          "archive": { "format": "tar.bz2", "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-fast-conformer-transducer-en-de-es-fr-14288-int8.tar.bz2" }
        },
        {
          "id": "fr-parakeet-tdt-0.6b-v3-int8",
          "name": "Pro — temporary French model",
          "names": {
            "fr": "Pro — modèle français temporaire",
            "en": "Pro — temporary French model"
          },
          "language": "fr",
          "featureDim": 128,
          "downloadSize": 670576784,
          "recommendedFor": ["desktop"],
          "files": [
            { "name": "encoder.int8.onnx", "size": 652282294, "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/encoder.int8.onnx" },
            { "name": "decoder.int8.onnx", "size": 11845274, "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/decoder.int8.onnx" },
            { "name": "joiner.int8.onnx", "size": 6355277, "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/joiner.int8.onnx" },
            { "name": "tokens.txt", "size": 93939, "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/tokens.txt" }
          ]
        }
      ]
    }
    """

    public static var embeddedDefault: ModelCatalog {
        let data = Data(embeddedJSONString.utf8)
        do {
            return try decode(from: data)
        } catch {
            fatalError("Embedded ModelCatalog JSON is invalid: \(error)")
        }
    }

    public static func decode(from data: Data) throws -> ModelCatalog {
        let decoder = JSONDecoder()
        return try decoder.decode(ModelCatalog.self, from: data)
    }

    public static func fetchRemote(from url: URL, session: URLSession = .shared) async throws -> ModelCatalog {
        let (data, response) = try await session.data(from: url)
        if let httpResponse = response as? HTTPURLResponse, !(200...299).contains(httpResponse.statusCode) {
            throw URLError(.badServerResponse)
        }
        return try decode(from: data)
    }
}
