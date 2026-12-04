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
        if lowerID.contains("mini") || lowerID.contains("fastconformer") {
            return "mini"
        }
        if lowerID.contains("pro") || lowerID.contains("parakeet") {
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
          "id": "komz-mini-v3",
          "name": "Komz Mini v3 — Breton (Recommended)",
          "names": {
            "fr": "Komz Mini v3 — Breton (Recommandé)",
            "en": "Komz Mini v3 — Breton (Recommended)",
            "br": "Komz Mini v3 — Brezhoneg (Erbedet)"
          },
          "language": "br",
          "tier": "mini",
          "version": "3.0",
          "featureDim": 80,
          "downloadSize": 136487451,
          "recommendedFor": [
            "mobile",
            "desktop"
          ],
          "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-mini-v3",
          "files": [
            {
              "name": "encoder.int8.onnx",
              "size": 131113622,
              "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/encoder.int8.onnx",
              "sha256": "db2fe49d91228b1b2fbc74cd83b9890f552f6b5b760d28c87aacef43636a834e"
            },
            {
              "name": "decoder.int8.onnx",
              "size": 3955864,
              "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/decoder.int8.onnx",
              "sha256": "7bf0da2796888dcc1d1d0b394be0c3833067e1c1c5f1f9e14d9935226ca63989"
            },
            {
              "name": "joiner.int8.onnx",
              "size": 1408182,
              "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/joiner.int8.onnx",
              "sha256": "38ed712a8a2d10bf7447853f13c09a3e2e1b1a6e82c5bbfcf739dff2f1491c56"
            },
            {
              "name": "tokens.txt",
              "size": 9783,
              "url": "https://huggingface.co/Synapsr/komz-mini-v3/resolve/main/tokens.txt",
              "sha256": "0af0c111721518680ba2318aab533544958b99f5b951e58dcfd85230a51149ad"
            }
          ]
        },
        {
          "id": "komz-pro-v3",
          "name": "Komz Pro v3 — Breton (Parakeet-TDT)",
          "names": {
            "fr": "Komz Pro v3 — Breton (Parakeet-TDT)",
            "en": "Komz Pro v3 — Breton (Parakeet-TDT)",
            "br": "Komz Pro v3 — Brezhoneg (Parakeet-TDT)"
          },
          "language": "br",
          "tier": "pro",
          "version": "3.0",
          "featureDim": 128,
          "downloadSize": 670576822,
          "recommendedFor": [
            "desktop"
          ],
          "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-pro-v3",
          "files": [
            {
              "name": "encoder.int8.onnx",
              "size": 652282332,
              "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/encoder.int8.onnx",
              "sha256": "9d1d4f8489a5a0833f44ac836139ed807cc17b7c91fd817ec0fcf16078781fba"
            },
            {
              "name": "decoder.int8.onnx",
              "size": 11845274,
              "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/decoder.int8.onnx",
              "sha256": "1f2b4634ff79c5f03a77a53061500bbe2f2e6ba2f96e594bd12c52736210476f"
            },
            {
              "name": "joiner.int8.onnx",
              "size": 6355277,
              "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/joiner.int8.onnx",
              "sha256": "5fddd2c048474dfd30ce39ea5743d0f682249815bc00f01b3f20b4a08b8b4814"
            },
            {
              "name": "tokens.txt",
              "size": 93939,
              "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/tokens.txt",
              "sha256": "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d"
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
