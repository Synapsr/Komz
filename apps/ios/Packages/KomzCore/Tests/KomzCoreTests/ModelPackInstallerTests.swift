import Foundation
import KomzCore
import SWCompression
import XCTest

final class ModelPackInstallerTests: XCTestCase {
    private var tempRoot: URL!
    private let installer = ModelPackInstaller()

    override func setUpWithError() throws {
        tempRoot = FileManager.default.temporaryDirectory
            .appendingPathComponent("komz-installer-tests-\(UUID().uuidString)", isDirectory: true)
        try FileManager.default.createDirectory(at: tempRoot, withIntermediateDirectories: true)
    }

    override func tearDownWithError() throws {
        try? FileManager.default.removeItem(at: tempRoot)
    }

    func testInstallFromTarBz2FlattensSubfolderAndWritesConfig() throws {
        let entries = [
            TarEntry(info: TarEntryInfo(name: "nested-model/encoder.int8.onnx", type: .regular), data: Data("ENC".utf8)),
            TarEntry(info: TarEntryInfo(name: "nested-model/decoder.int8.onnx", type: .regular), data: Data("DEC".utf8)),
            TarEntry(info: TarEntryInfo(name: "nested-model/joiner.int8.onnx", type: .regular), data: Data("JOI".utf8)),
            TarEntry(info: TarEntryInfo(name: "nested-model/tokens.txt", type: .regular), data: Data("<blk> 0\n".utf8)),
            TarEntry(info: TarEntryInfo(name: "nested-model/test_wavs/fr.wav", type: .regular), data: Data("WAV".utf8)),
        ]
        let tarData = TarContainer.create(from: entries)
        let bz2Data = BZip2.compress(data: tarData)

        let archiveURL = tempRoot.appendingPathComponent("light.tar.bz2")
        try bz2Data.write(to: archiveURL)
        let sha = try installer.sha256Hex(of: archiveURL)

        let pack = ModelPackDescriptor(
            id: "komz-mini-v4",
            name: "Komz Mini v4 — Breton (Recommended)",
            language: "br",
            tier: "mini",
            version: "4.0",
            featureDim: 80,
            downloadSize: Int64(bz2Data.count),
            recommendedFor: ["mobile", "desktop"],
            archive: ModelArchiveDescriptor(
                format: "tar.bz2",
                url: URL(string: "https://example.org/komz-mini-v4.tar.bz2")!,
                sha256: sha
            )
        )

        let modelsRoot = try installer.ensureModelsRoot(at: tempRoot)
        let installed = try installer.installFromArchive(
            archiveURL: archiveURL,
            pack: pack,
            modelsRoot: modelsRoot
        )

        XCTAssertEqual(installed.id, "komz-mini-v4")
        XCTAssertEqual(installed.config.featureDim, 80)
        XCTAssertEqual(installed.config.sampleRate, 16_000)
        XCTAssertEqual(installed.config.modelType, "nemo_transducer")

        let validated = try installer.validateModelDirectory(installed.directory)
        XCTAssertEqual(try Data(contentsOf: validated.encoderURL), Data("ENC".utf8))
        XCTAssertEqual(try Data(contentsOf: validated.tokensURL), Data("<blk> 0\n".utf8))

        let resourceValues = try installed.directory.resourceValues(forKeys: [.isExcludedFromBackupKey])
        XCTAssertEqual(resourceValues.isExcludedFromBackup, true)
    }

    func testInstallFromArchiveFailsOnChecksumMismatch() throws {
        let archiveURL = tempRoot.appendingPathComponent("bad.tar.bz2")
        try Data("not-a-valid-archive".utf8).write(to: archiveURL)

        let pack = ModelPackDescriptor(
            id: "bad-pack",
            name: "Bad",
            language: "fr",
            featureDim: 80,
            downloadSize: 19,
            archive: ModelArchiveDescriptor(
                format: "tar.bz2",
                url: URL(string: "https://example.org/bad.tar.bz2")!,
                sha256: "0000000000000000000000000000000000000000000000000000000000000000"
            )
        )

        let modelsRoot = try installer.ensureModelsRoot(at: tempRoot)
        XCTAssertThrowsError(try installer.installFromArchive(archiveURL: archiveURL, pack: pack, modelsRoot: modelsRoot)) { error in
            guard case ModelPackError.checksumMismatch = error else {
                return XCTFail("Expected checksumMismatch, got \(error)")
            }
        }
    }

    func testInstallFromPerFilePackVerifiesSHA256AndDelete() throws {
        let downloadsDir = tempRoot.appendingPathComponent("dl", isDirectory: true)
        try FileManager.default.createDirectory(at: downloadsDir, withIntermediateDirectories: true)

        var fileMap: [String: URL] = [:]
        var descriptors: [ModelFileDescriptor] = []

        for name in ModelPackContract.requiredFilenames {
            let content = Data("payload-\(name)".utf8)
            let url = downloadsDir.appendingPathComponent(name)
            try content.write(to: url)
            let sha = try installer.sha256Hex(of: url)
            fileMap[name] = url
            descriptors.append(
                ModelFileDescriptor(
                    name: name,
                    size: Int64(content.count),
                    url: URL(string: "https://huggingface.co/Synapsr/komz-pro-v4/resolve/main/\(name)")!,
                    sha256: sha
                )
            )
        }

        let pack = ModelPackDescriptor(
            id: "komz-pro-v4",
            name: "Komz Pro v4",
            language: "br",
            tier: "pro",
            version: "4.0",
            featureDim: 128,
            downloadSize: 100,
            huggingfaceUrl: URL(string: "https://huggingface.co/Synapsr/komz-pro-v4")!,
            files: descriptors
        )

        let modelsRoot = try installer.ensureModelsRoot(at: tempRoot)
        let installed = try installer.installFromDownloadedFiles(fileMap: fileMap, pack: pack, modelsRoot: modelsRoot)
        XCTAssertEqual(installed.id, "komz-pro-v4")
        XCTAssertEqual(installed.config.language, "br")
        XCTAssertEqual(installed.config.tier, "pro")
        XCTAssertEqual(installed.config.version, "4.0")
        XCTAssertEqual(installed.config.featureDim, 128)
        XCTAssertEqual(installed.config.sampleRate, 16_000)
        XCTAssertEqual(installed.config.modelType, "nemo_transducer")
        XCTAssertEqual(installer.listInstalledPacks(in: modelsRoot).count, 1)

        try installer.deletePack(id: pack.id, in: modelsRoot)
        XCTAssertTrue(installer.listInstalledPacks(in: modelsRoot).isEmpty)
    }

    func testInstallFromPerFilePackRejectsTamperedFileBeforeActivation() throws {
        let downloadsDir = tempRoot.appendingPathComponent("dl-bad", isDirectory: true)
        try FileManager.default.createDirectory(at: downloadsDir, withIntermediateDirectories: true)

        var fileMap: [String: URL] = [:]
        var descriptors: [ModelFileDescriptor] = []

        for name in ModelPackContract.requiredFilenames {
            let content = Data("payload-\(name)".utf8)
            let url = downloadsDir.appendingPathComponent(name)
            try content.write(to: url)
            let expectedSHA = name == ModelPackContract.joinerFilename
                ? "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff"
                : try installer.sha256Hex(of: url)
            fileMap[name] = url
            descriptors.append(
                ModelFileDescriptor(
                    name: name,
                    size: Int64(content.count),
                    url: URL(string: "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/\(name)")!,
                    sha256: expectedSHA
                )
            )
        }

        let pack = ModelPackDescriptor(
            id: "komz-mini-v4",
            name: "Komz Mini v4",
            language: "br",
            tier: "mini",
            version: "4.0",
            featureDim: 80,
            downloadSize: 100,
            files: descriptors
        )

        let modelsRoot = try installer.ensureModelsRoot(at: tempRoot)
        XCTAssertThrowsError(try installer.installFromDownloadedFiles(fileMap: fileMap, pack: pack, modelsRoot: modelsRoot)) { error in
            guard case ModelPackError.checksumMismatch(let file, _, _) = error else {
                return XCTFail("Expected checksumMismatch, got \(error)")
            }
            XCTAssertEqual(file, ModelPackContract.joinerFilename)
        }
        XCTAssertTrue(installer.listInstalledPacks(in: modelsRoot).isEmpty, "Failed SHA-256 install must never activate pack")
    }

    func testImportCustomFolderValidatesContract() throws {
        let customDir = tempRoot.appendingPathComponent("my-breton-dev", isDirectory: true)
        try FileManager.default.createDirectory(at: customDir, withIntermediateDirectories: true)
        for name in ModelPackContract.requiredFilenames {
            try Data("dev-\(name)".utf8).write(to: customDir.appendingPathComponent(name))
        }
        try ModelPackConfig(id: "br-dev", name: "Breton Dev", language: "br", featureDim: 128).write(to: customDir)

        let modelsRoot = try installer.ensureModelsRoot(at: tempRoot)
        let imported = try installer.importCustomFolder(from: customDir, modelsRoot: modelsRoot)
        XCTAssertEqual(imported.id, "br-dev")
        XCTAssertEqual(imported.config.language, "br")
        XCTAssertEqual(imported.config.featureDim, 128)
    }
}
