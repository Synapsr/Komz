import Foundation
import KomzCore
import XCTest

final class ModelCatalogTests: XCTestCase {
    func testEmbeddedCatalogMatchesBretonV4Contract() {
        let catalog = ModelCatalog.embeddedDefault
        XCTAssertEqual(catalog.version, 1)
        XCTAssertEqual(catalog.vad.name, "silero_vad.onnx")
        XCTAssertEqual(catalog.vad.size, 643_854)
        XCTAssertEqual(catalog.packs.count, 2)

        let mini = catalog.packs[0]
        XCTAssertEqual(mini.id, "komz-mini-v4")
        XCTAssertEqual(mini.language, "br")
        XCTAssertEqual(mini.tier, "mini")
        XCTAssertEqual(mini.resolvedTier, "mini")
        XCTAssertEqual(mini.version, "4.0")
        XCTAssertEqual(mini.generationLabel, "v4")
        XCTAssertEqual(mini.featureDim, 80)
        XCTAssertEqual(mini.downloadSize, 177_807_530)
        XCTAssertTrue(mini.isRecommendedForMobile)
        XCTAssertEqual(mini.huggingfaceUrl?.absoluteString, "https://huggingface.co/Synapsr/komz-mini-v4")
        XCTAssertNil(mini.archive)
        XCTAssertEqual(mini.files?.count, 4)
        XCTAssertEqual(
            Set(mini.files?.map(\.name) ?? []),
            Set(ModelPackContract.requiredFilenames)
        )
        let miniHashes = Dictionary(uniqueKeysWithValues: (mini.files ?? []).map { ($0.name, $0.sha256 ?? "") })
        XCTAssertEqual(miniHashes["encoder.int8.onnx"], "2a34dc9b52ffc2c370986296c44d5b80831c17f8ca53c933070c8a0a4cf12a2a")
        XCTAssertEqual(miniHashes["decoder.int8.onnx"], "2f20ecafab2f3b3c127f4cf8fefcf350c9ae07c4d9beb50e77f24734a28a49ff")
        XCTAssertEqual(miniHashes["joiner.int8.onnx"], "4887baf483ddc2d58c063db2476f37697c30be20720ebeb78dd66fb5bcef8e15")
        XCTAssertEqual(miniHashes["tokens.txt"], "0af0c111721518680ba2318aab533544958b99f5b951e58dcfd85230a51149ad")

        let pro = catalog.packs[1]
        XCTAssertEqual(pro.id, "komz-pro-v4")
        XCTAssertEqual(pro.language, "br")
        XCTAssertEqual(pro.tier, "pro")
        XCTAssertEqual(pro.resolvedTier, "pro")
        XCTAssertEqual(pro.version, "4.0")
        XCTAssertEqual(pro.generationLabel, "v4")
        XCTAssertEqual(pro.featureDim, 128)
        XCTAssertEqual(pro.downloadSize, 922_657_650)
        XCTAssertFalse(pro.isRecommendedForMobile)
        XCTAssertEqual(pro.huggingfaceUrl?.absoluteString, "https://huggingface.co/Synapsr/komz-pro-v4")
        XCTAssertNil(pro.archive)
        XCTAssertEqual(pro.files?.count, 4)
        XCTAssertEqual(
            Set(pro.files?.map(\.name) ?? []),
            Set(ModelPackContract.requiredFilenames)
        )
        let proHashes = Dictionary(uniqueKeysWithValues: (pro.files ?? []).map { ($0.name, $0.sha256 ?? "") })
        XCTAssertEqual(proHashes["encoder.int8.onnx"], "f45dc8adbff33b9ed5294966f4ed54d2b815e472de18d4f9cc5871793b692123")
        XCTAssertEqual(proHashes["decoder.int8.onnx"], "a2be34d76959d04fff1d4cce6fdc0f155e3c84fc13f56ddf307e12d7eae07919")
        XCTAssertEqual(proHashes["joiner.int8.onnx"], "477184d07f991cfff9671d788f97822624791da3c357a58fd0572c56d34154a0")
        XCTAssertEqual(proHashes["tokens.txt"], "e0cbea3b0d41b976d46f94cf6e8c0dc4d454413cbea5389e7cd4e2058abe6787")
    }

    func testDefaultAndFallbackCatalogURLs() {
        XCTAssertEqual(ModelCatalog.defaultCatalogURLString, "https://komz.bzh/catalog.json")
        XCTAssertEqual(
            ModelCatalog.fallbackCatalogURLString,
            "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
        )
        XCTAssertEqual(ModelCatalog.defaultCatalogURL.absoluteString, "https://komz.bzh/catalog.json")
        XCTAssertEqual(
            ModelCatalog.fallbackCatalogURL.absoluteString,
            "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
        )
        XCTAssertEqual(ModelCatalog.modelsPageURL.absoluteString, "https://komz.bzh/models")
    }

    func testFetchRemoteWithFallbackUsesMirrorAndReturnsNilWhenOffline() async {
        let primaryURL = ModelCatalog.defaultCatalogURL
        let mirrorURL = ModelCatalog.fallbackCatalogURL
        let v5Pack = ModelPackDescriptor(
            id: "komz-mini-v5",
            name: "Komz Mini v5",
            language: "br",
            tier: "mini",
            version: "5.0",
            featureDim: 80,
            downloadSize: 180_000_000,
            recommendedFor: ["mobile", "desktop"]
        )
        let mirrorCatalog = ModelCatalog(
            version: 1,
            vad: ModelCatalog.embeddedDefault.vad,
            packs: [v5Pack]
        )

        // Primary fails -> mirror succeeds
        let fromMirror = await ModelCatalog.fetchRemoteWithFallback(urls: [primaryURL, mirrorURL]) { url in
            if url == primaryURL {
                throw URLError(.cannotConnectToHost)
            }
            return mirrorCatalog
        }
        XCTAssertEqual(fromMirror?.packs.first?.id, "komz-mini-v5")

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
          "id": "komz-pro-v4",
          "language": "br",
          "tier": "pro",
          "version": "4.0",
          "featureDim": 128
        }
        """
        try Data(partial.utf8).write(to: tempDir.appendingPathComponent("config.json"))

        let config = try ModelPackConfig.load(from: tempDir)
        XCTAssertEqual(config.id, "komz-pro-v4")
        XCTAssertEqual(config.language, "br")
        XCTAssertEqual(config.tier, "pro")
        XCTAssertEqual(config.version, "4.0")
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
              "id": "komz-mini-v4",
              "name": "Komz Mini v4",
              "names": { "fr": "Komz Mini v4 (FR)", "en": "Komz Mini v4 (EN)", "br": "Brezhoneg" },
              "language": "br",
              "tier": "mini",
              "version": "4.0",
              "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-mini-v4",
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
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "fr_FR")), "Komz Mini v4 (FR)")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "en_US")), "Komz Mini v4 (EN)")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "br")), "Brezhoneg")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "de_DE")), "Komz Mini v4")
        XCTAssertEqual(localized.tier, "mini")
        XCTAssertEqual(localized.version, "4.0")
        XCTAssertEqual(localized.huggingfaceUrl?.absoluteString, "https://huggingface.co/Synapsr/komz-mini-v4")

        let legacy = catalog.packs[1]
        XCTAssertNil(legacy.names)
        XCTAssertNil(legacy.tier)
        XCTAssertNil(legacy.version)
        XCTAssertNil(legacy.huggingfaceUrl)
        XCTAssertEqual(legacy.localizedName(for: Locale(identifier: "fr_FR")), "Legacy Name Only")
    }
}
