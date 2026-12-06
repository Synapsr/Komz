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
    public let tier: String?
    public let version: String?
    public let featureDim: Int
    public let downloadSize: Int64
    public let recommendedFor: [String]
    public let huggingfaceUrl: URL?
    public let archive: ModelArchiveDescriptor?
    public let files: [ModelFileDescriptor]?

    public init(
        id: String,
        name: String,
        names: [String: String]? = nil,
        language: String,
        tier: String? = nil,
        version: String? = nil,
        featureDim: Int,
        downloadSize: Int64,
        recommendedFor: [String] = [],
        huggingfaceUrl: URL? = nil,
        archive: ModelArchiveDescriptor? = nil,
        files: [ModelFileDescriptor]? = nil
    ) {
        self.id = id
        self.name = name
        self.names = names
        self.language = language
        self.tier = tier
        self.version = version
        self.featureDim = featureDim
        self.downloadSize = downloadSize
        self.recommendedFor = recommendedFor
        self.huggingfaceUrl = huggingfaceUrl
        self.archive = archive
        self.files = files
    }

    private enum CodingKeys: String, CodingKey {
        case id
        case name
        case names
        case language
        case tier
        case version
        case featureDim
        case downloadSize
        case recommendedFor
        case huggingfaceUrl
        case archive
        case files
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        self.id = try container.decode(String.self, forKey: .id)
        self.name = try container.decode(String.self, forKey: .name)
        self.names = try container.decodeIfPresent([String: String].self, forKey: .names)
        self.language = try container.decode(String.self, forKey: .language)
        self.tier = try container.decodeIfPresent(String.self, forKey: .tier)
        self.version = try container.decodeIfPresent(String.self, forKey: .version)
        self.featureDim = try container.decodeIfPresent(Int.self, forKey: .featureDim) ?? ModelPackContract.defaultFeatureDim
        self.downloadSize = try container.decode(Int64.self, forKey: .downloadSize)
        self.recommendedFor = try container.decodeIfPresent([String].self, forKey: .recommendedFor) ?? []
        if let hfString = try container.decodeIfPresent(String.self, forKey: .huggingfaceUrl) {
            let trimmed = hfString.trimmingCharacters(in: .whitespacesAndNewlines)
            self.huggingfaceUrl = trimmed.isEmpty ? nil : URL(string: trimmed)
        } else {
            self.huggingfaceUrl = nil
        }
        self.archive = try container.decodeIfPresent(ModelArchiveDescriptor.self, forKey: .archive)
        self.files = try container.decodeIfPresent([ModelFileDescriptor].self, forKey: .files)
    }

    public var resolvedTier: String? {
        if let tier, !tier.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return tier.lowercased()
        }
        let lowerID = id.lowercased()
        if lowerID.contains("mini") {
            return "mini"
        }
        if lowerID.contains("pro") {
            return "pro"
        }
        return nil
    }

    public var generationLabel: String? {
        if let version {
            let trimmed = version.trimmingCharacters(in: .whitespacesAndNewlines)
            if !trimmed.isEmpty {
                let normalized = trimmed.hasPrefix("v") || trimmed.hasPrefix("V")
                    ? String(trimmed.dropFirst())
                    : trimmed
                if normalized.hasSuffix(".0") {
                    return "v\(normalized.dropLast(2))"
                }
                return "v\(normalized)"
            }
        }
        let parts = id.lowercased().split(separator: "-")
        if let versionPart = parts.last, versionPart.hasPrefix("v"), versionPart.dropFirst().allSatisfy(\.isNumber) {
            return String(versionPart)
        }
        return nil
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
    public static let defaultCatalogURLString = "https://komz.synapsr.io/catalog.json"
    public static let fallbackCatalogURLString = "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
    public static let defaultCatalogURL = URL(string: defaultCatalogURLString)!
    public static let fallbackCatalogURL = URL(string: fallbackCatalogURLString)!
    public static let modelsPageURL = URL(string: "https://komz.synapsr.io/models")!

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
      "vad": {
        "name": "silero_vad.onnx",
        "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
        "size": 643854
      },
      "packs": [
        {
          "id": "komz-mini-v4",
          "name": "Komz Mini v4 — Breton (Recommended)",
          "names": {
            "fr": "Komz Mini v4 — Breton (Recommandé)",
            "en": "Komz Mini v4 — Breton (Recommended)",
            "br": "Komz Mini v4 — Brezhoneg (Erbedet)"
          },
          "language": "br",
          "tier": "mini",
          "version": "4.0",
          "featureDim": 80,
          "downloadSize": 177807530,
          "recommendedFor": [
            "mobile",
            "desktop"
          ],
          "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-mini-v4",
          "files": [
            {
              "name": "encoder.int8.onnx",
              "size": 172433701,
              "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/encoder.int8.onnx",
              "sha256": "2a34dc9b52ffc2c370986296c44d5b80831c17f8ca53c933070c8a0a4cf12a2a"
            },
            {
              "name": "decoder.int8.onnx",
              "size": 3955864,
              "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/decoder.int8.onnx",
              "sha256": "2f20ecafab2f3b3c127f4cf8fefcf350c9ae07c4d9beb50e77f24734a28a49ff"
            },
            {
              "name": "joiner.int8.onnx",
              "size": 1408182,
              "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/joiner.int8.onnx",
              "sha256": "4887baf483ddc2d58c063db2476f37697c30be20720ebeb78dd66fb5bcef8e15"
            },
            {
              "name": "tokens.txt",
              "size": 9783,
              "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/tokens.txt",
              "sha256": "0af0c111721518680ba2318aab533544958b99f5b951e58dcfd85230a51149ad"
            }
          ]
        },
        {
          "id": "komz-pro-v4",
          "name": "Komz Pro v4 — Breton (Parakeet-TDT)",
          "names": {
            "fr": "Komz Pro v4 — Breton (Parakeet-TDT)",
            "en": "Komz Pro v4 — Breton (Parakeet-TDT)",
            "br": "Komz Pro v4 — Brezhoneg (Parakeet-TDT)"
          },
          "language": "br",
          "tier": "pro",
          "version": "4.0",
          "featureDim": 128,
          "downloadSize": 922657650,
          "recommendedFor": [
            "desktop"
          ],
          "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-pro-v4",
          "files": [
            {
              "name": "encoder.int8.onnx",
              "size": 881596723,
              "url": "https://huggingface.co/Synapsr/komz-pro-v4/resolve/main/encoder.int8.onnx",
              "sha256": "f45dc8adbff33b9ed5294966f4ed54d2b815e472de18d4f9cc5871793b692123"
            },
            {
              "name": "decoder.int8.onnx",
              "size": 31505104,
              "url": "https://huggingface.co/Synapsr/komz-pro-v4/resolve/main/decoder.int8.onnx",
              "sha256": "a2be34d76959d04fff1d4cce6fdc0f155e3c84fc13f56ddf307e12d7eae07919"
            },
            {
              "name": "joiner.int8.onnx",
              "size": 9533113,
              "url": "https://huggingface.co/Synapsr/komz-pro-v4/resolve/main/joiner.int8.onnx",
              "sha256": "477184d07f991cfff9671d788f97822624791da3c357a58fd0572c56d34154a0"
            },
            {
              "name": "tokens.txt",
              "size": 22710,
              "url": "https://huggingface.co/Synapsr/komz-pro-v4/resolve/main/tokens.txt",
              "sha256": "e0cbea3b0d41b976d46f94cf6e8c0dc4d454413cbea5389e7cd4e2058abe6787"
            }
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
        var request = URLRequest(url: url)
        request.cachePolicy = .reloadIgnoringLocalCacheData
        request.timeoutInterval = 15
        let (data, response) = try await session.data(for: request)
        if let httpResponse = response as? HTTPURLResponse, !(200...299).contains(httpResponse.statusCode) {
            throw URLError(.badServerResponse)
        }
        let catalog = try decode(from: data)
        guard !catalog.packs.isEmpty else {
            throw URLError(.cannotParseResponse)
        }
        return catalog
    }

    public static func fetchRemoteWithFallback(
        urls: [URL],
        fetcher: @Sendable (URL) async throws -> ModelCatalog = { try await fetchRemote(from: $0) }
    ) async -> ModelCatalog? {
        for url in urls {
            if let catalog = try? await fetcher(url), !catalog.packs.isEmpty {
                return catalog
            }
        }
        return nil
    }
}
