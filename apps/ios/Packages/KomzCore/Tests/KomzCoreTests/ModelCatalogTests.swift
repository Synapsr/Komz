import Foundation
import KomzCore
import XCTest

final class ModelCatalogTests: XCTestCase {
    func testEmbeddedCatalogMatchesContract() {
        let catalog = ModelCatalog.embeddedDefault
        XCTAssertEqual(catalog.version, 1)
        XCTAssertEqual(catalog.vad.name, "silero_vad.onnx")
        XCTAssertEqual(catalog.vad.size, 643_854)
        XCTAssertEqual(catalog.packs.count, 2)

        let light = catalog.packs[0]
        XCTAssertEqual(light.id, "fr-fastconformer-115m-int8")
        XCTAssertEqual(light.language, "fr")
        XCTAssertEqual(light.featureDim, 80)
        XCTAssertEqual(light.downloadSize, 106_902_947)
        XCTAssertTrue(light.isRecommendedForMobile)
        XCTAssertEqual(light.archive?.format, "tar.bz2")
        XCTAssertNil(light.files)

        let pro = catalog.packs[1]
        XCTAssertEqual(pro.id, "fr-parakeet-tdt-0.6b-v3-int8")
        XCTAssertEqual(pro.language, "fr")
        XCTAssertEqual(pro.featureDim, 128)
        XCTAssertEqual(pro.downloadSize, 670_576_784)
        XCTAssertFalse(pro.isRecommendedForMobile)
        XCTAssertNil(pro.archive)
        XCTAssertEqual(pro.files?.count, 4)
        XCTAssertEqual(
            Set(pro.files?.map(\.name) ?? []),
            Set(ModelPackContract.requiredFilenames)
        )
    }

    func testConfigDefaultsWhenMissingFile() throws {
        let tempDir = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString, isDirectory: true)
        try FileManager.default.createDirectory(at: tempDir, withIntermediateDirectories: true)
        defer { try? FileManager.default.removeItem(at: tempDir) }

        let config = try ModelPackConfig.load(from: tempDir, fallbackID: "br-test", fallbackName: "Breton Test")
        XCTAssertEqual(config.id, "br-test")
        XCTAssertEqual(config.name, "Breton Test")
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
          "id": "br-parakeet-v1",
          "language": "br",
          "featureDim": 128
        }
        """
        try Data(partial.utf8).write(to: tempDir.appendingPathComponent("config.json"))

        let config = try ModelPackConfig.load(from: tempDir)
        XCTAssertEqual(config.id, "br-parakeet-v1")
        XCTAssertEqual(config.language, "br")
        XCTAssertEqual(config.featureDim, 128)
        XCTAssertEqual(config.sampleRate, 16_000)
        XCTAssertEqual(config.modelType, "nemo_transducer")
        XCTAssertEqual(config.numThreads, 2)
    }

    func testLocalizedPackNamesAndFallback() throws {
        let json = """
        {
          "version": 1,
          "vad": { "name": "silero_vad.onnx", "url": "https://example.org/vad.onnx", "size": 643854 },
          "packs": [
            {
              "id": "br-conformer-v1",
              "name": "Breton Conformer",
              "names": { "fr": "Breton Conformer (FR)", "en": "Breton Conformer (EN)", "br": "Brezhoneg" },
              "language": "br",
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
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "fr_FR")), "Breton Conformer (FR)")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "en_US")), "Breton Conformer (EN)")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "br")), "Brezhoneg")
        XCTAssertEqual(localized.localizedName(for: Locale(identifier: "de_DE")), "Breton Conformer")

        let legacy = catalog.packs[1]
        XCTAssertNil(legacy.names)
        XCTAssertEqual(legacy.localizedName(for: Locale(identifier: "fr_FR")), "Legacy Name Only")
    }
}
