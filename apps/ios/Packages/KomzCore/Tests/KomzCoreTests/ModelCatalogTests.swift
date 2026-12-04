import Foundation
import KomzCore
import XCTest

final class ModelCatalogTests: XCTestCase {
    func testEmbeddedCatalogMatchesBretonV3Contract() {
        let catalog = ModelCatalog.embeddedDefault
        XCTAssertEqual(catalog.version, 1)
        XCTAssertEqual(catalog.vad.name, "silero_vad.onnx")
        XCTAssertEqual(catalog.vad.size, 643_854)
        XCTAssertEqual(catalog.packs.count, 2)

        let mini = catalog.packs[0]
        XCTAssertEqual(mini.id, "komz-mini-v3")
        XCTAssertEqual(mini.language, "br")
        XCTAssertEqual(mini.tier, "mini")
        XCTAssertEqual(mini.resolvedTier, "mini")
        XCTAssertEqual(mini.version, "3.0")
        XCTAssertEqual(mini.generationLabel, "v3")
        XCTAssertEqual(mini.featureDim, 80)
        XCTAssertEqual(mini.downloadSize, 136_487_451)
        XCTAssertTrue(mini.isRecommendedForMobile)
        XCTAssertEqual(mini.huggingfaceUrl?.absoluteString, "https://huggingface.co/Synapsr/komz-mini-v3")
        XCTAssertNil(mini.archive)
        XCTAssertEqual(mini.files?.count, 4)
        XCTAssertEqual(
            Set(mini.files?.map(\.name) ?? []),
            Set(ModelPackContract.requiredFilenames)
        )
        let miniHashes = Dictionary(uniqueKeysWithValues: (mini.files ?? []).map { ($0.name, $0.sha256 ?? "") })
        XCTAssertEqual(miniHashes["encoder.int8.onnx"], "db2fe49d91228b1b2fbc74cd83b9890f552f6b5b760d28c87aacef43636a834e")
        XCTAssertEqual(miniHashes["decoder.int8.onnx"], "7bf0da2796888dcc1d1d0b394be0c3833067e1c1c5f1f9e14d9935226ca63989")
        XCTAssertEqual(miniHashes["joiner.int8.onnx"], "38ed712a8a2d10bf7447853f13c09a3e2e1b1a6e82c5bbfcf739dff2f1491c56")
        XCTAssertEqual(miniHashes["tokens.txt"], "0af0c111721518680ba2318aab533544958b99f5b951e58dcfd85230a51149ad")

        let pro = catalog.packs[1]
        XCTAssertEqual(pro.id, "komz-pro-v3")
        XCTAssertEqual(pro.language, "br")
        XCTAssertEqual(pro.tier, "pro")
        XCTAssertEqual(pro.resolvedTier, "pro")
        XCTAssertEqual(pro.version, "3.0")
        XCTAssertEqual(pro.generationLabel, "v3")
        XCTAssertEqual(pro.featureDim, 128)
        XCTAssertEqual(pro.downloadSize, 670_576_822)
        XCTAssertFalse(pro.isRecommendedForMobile)
        XCTAssertEqual(pro.huggingfaceUrl?.absoluteString, "https://huggingface.co/Synapsr/komz-pro-v3")
        XCTAssertNil(pro.archive)
        XCTAssertEqual(pro.files?.count, 4)
        XCTAssertEqual(
            Set(pro.files?.map(\.name) ?? []),
            Set(ModelPackContract.requiredFilenames)
        )
        let proHashes = Dictionary(uniqueKeysWithValues: (pro.files ?? []).map { ($0.name, $0.sha256 ?? "") })
        XCTAssertEqual(proHashes["encoder.int8.onnx"], "9d1d4f8489a5a0833f44ac836139ed807cc17b7c91fd817ec0fcf16078781fba")
        XCTAssertEqual(proHashes["decoder.int8.onnx"], "1f2b4634ff79c5f03a77a53061500bbe2f2e6ba2f96e594bd12c52736210476f")
        XCTAssertEqual(proHashes["joiner.int8.onnx"], "5fddd2c048474dfd30ce39ea5743d0f682249815bc00f01b3f20b4a08b8b4814")
        XCTAssertEqual(proHashes["tokens.txt"], "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d")
    }

    func testDefaultAndFallbackCatalogURLs() {
        XCTAssertEqual(ModelCatalog.defaultCatalogURLString, "https://komz.synapsr.io/catalog.json")
        XCTAssertEqual(
            ModelCatalog.fallbackCatalogURLString,
            "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
        )
        XCTAssertEqual(ModelCatalog.defaultCatalogURL.absoluteString, "https://komz.synapsr.io/catalog.json")
        XCTAssertEqual(
            ModelCatalog.fallbackCatalogURL.absoluteString,
            "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
        )
    }

    func testFetchRemoteWithFallbackUsesMirrorAndReturnsNilWhenOffline() async {
        let primaryURL = ModelCatalog.defaultCatalogURL
        let mirrorURL = ModelCatalog.fallbackCatalogURL
        let v4Pack = ModelPackDescriptor(
            id: "komz-mini-v4",
            name: "Komz Mini v4",
            language: "br",
            tier: "mini",
            version: "4.0",
            featureDim: 80,
            downloadSize: 140_000_000,
            recommendedFor: ["mobile", "desktop"]
        )
        let mirrorCatalog = ModelCatalog(
            version: 1,
            vad: ModelCatalog.embeddedDefault.vad,
            packs: [v4Pack]
        )

        // Primary fails -> mirror succeeds
        let fromMirror = await ModelCatalog.fetchRemoteWithFallback(urls: [primaryURL, mirrorURL]) { url in
            if url == primaryURL {
                throw URLError(.cannotConnectToHost)
            }
            return mirrorCatalog
        }
        XCTAssertEqual(fromMirror?.packs.first?.id, "komz-mini-v4")

        // Both fail -> returns nil so caller keeps embeddedDefault
        let offline = await ModelCatalog.fetchRemoteWithFallback(urls: [primaryURL, mirrorURL]) { _ in
            throw URLError(.notConnectedToInternet)
        }
        XCTAssertNil(offline)
    }

    func testConfigDefaultsWhenMissingFile() throws {
        let tempDir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tempDir) }

        let config = try ModelPackConfig.load(from: tempDir, fallbackID: "br-test", fallbackName: "Breton Test")
        XCTAssertEqual(config.id, "br-test")
        XCTAssertEqual(config.name, "Breton Test")
        XCTAssertEqual(config.language, "br")
        XCTAssertEqual(config.featureDim, 80)
        XCTAssertEqual(config.sampleRate, 16_000)
        XCTAssertEqual(config.modelType, "nemo_transducer")
        XCTAssertEqual(config.numThreads, 2)
    }

    func testConfigPartialJSONAppliesDefaultsAndReadsFeatureDim() throws {
        let tempDir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tempDir) }

        let partial = """
        {
          "id": "komz-pro-v3",
          "language": "br",
          "tier": "pro",
          "version": "3.0",
          "featureDim": 128
        }
        """
        try Data(partial.utf8).write(to: tempDir.appendingPathComponent("config.json"))

        let config = try ModelPackConfig.load(from: tempDir)
        XCTAssertEqual(config.id, "komz-pro-v3")
        XCTAssertEqual(config.language, "br")
        XCTAssertEqual(config.tier, "pro")
        XCTAssertEqual(config.version, "3.0")
        XCTAssertEqual(config.featureDim, 128)
        XCTAssertEqual(config.sampleRate, 16_000)
        XCTAssertEqual(config.modelType, "nemo_transducer")
        XCTAssertEqual(config.numThreads, 2)
    }

    func testLocalizedPackNamesAndBackwardsCompatibleOptionalFields() throws {
        let json = """
        {
          "version": 1,
          "vad": { "name": "silero_vad.onnx", "url": "https://example.org/vad.onnx", "size": 643854 },
          "packs": [
            {
              "id": "komz-mini-v3",
              "name": "Komz Mini v3",
              "names": { "fr": "Komz Mini v3 (FR)", "en": "Komz Mini v3 (EN)", "br": "Brezhoneg" },
              "language": "br",
              "tier": "mini",
              "version": "3.0",
              "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-mini-v3",
              "featureDim": 80,
              "downloadSize": 1000
            },
            {
              "id": "legacy-pack",
              "name": "Legacy Name Only",
              "language": "fr",
              "featureDim": 80,
              "downloadSize": 1000
            }
          ]
        }
        """
        let catalog = try ModelCatalog.decode(from: Data(json.utf8))
        let localized = catalog.packs[0]
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "fr_FR")), "Komz Mini v3 (FR)")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "en_US")), "Komz Mini v3 (EN)")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "br")), "Brezhoneg")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "de_DE")), "Komz Mini v3")
        XCTAssertEqual(localized.tier, "mini")
        XCTAssertEqual(localized.version, "3.0")
        XCTAssertEqual(localized.huggingfaceUrl?.absoluteString, "https://huggingface.co/Synapsr/komz-mini-v3")

        let legacy = catalog.packs[1]
        XCTAssertNil(legacy.names)
        XCTAssertNil(legacy.tier)
        XCTAssertNil(legacy.version)
        XCTAssertNil(legacy.huggingfaceUrl)
        XCTAssertEqual(legacy.localizedName(for: Locale(identifier: "fr_FR")), "Legacy Name Only")
    }
}
