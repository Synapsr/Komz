import CryptoKit
import Foundation
import SWCompression

public struct ModelPackInstaller: Sendable {
    public init() {}

    public func ensureModelsRoot(at baseDirectory: URL) throws -> URL {
        let root = baseDirectory.appendingPathComponent("Models", isDirectory: true)
        try FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        try excludeFromBackup(url: root)
        return root
    }

    public func excludeFromBackup(url: URL) throws {
        var mutableURL = url
        var resourceValues = URLResourceValues()
        resourceValues.isExcludedFromBackup = true
        try mutableURL.setResourceValues(resourceValues)
    }

    public func validateModelDirectory(_ directory: URL) throws -> ModelPackFiles {
        let fm = FileManager.default
        for filename in ModelPackContract.requiredFilenames {
            let fileURL = directory.appendingPathComponent(filename)
            var isDir: ObjCBool = false
            guard fm.fileExists(atPath: fileURL.path, isDirectory: &isDir), !isDir.boolValue else {
                throw ModelPackError.missingRequiredFile(filename)
            }
            let attrs = try fm.attributesOfItem(atPath: fileURL.path)
            let size = (attrs[.size] as? NSNumber)?.int64Value ?? 0
            if size <= 0 {
                throw ModelPackError.missingRequiredFile(filename)
            }
        }
        let config = try ModelPackConfig.load(from: directory)
        return ModelPackFiles(
            directory: directory,
            encoderURL: directory.appendingPathComponent(ModelPackContract.encoderFilename),
            decoderURL: directory.appendingPathComponent(ModelPackContract.decoderFilename),
            joinerURL: directory.appendingPathComponent(ModelPackContract.joinerFilename),
            tokensURL: directory.appendingPathComponent(ModelPackContract.tokensFilename),
            config: config
        )
    }

    public func sha256Hex(of fileURL: URL) throws -> String {
        let handle = try FileHandle(forReadingFrom: fileURL)
        defer { try? handle.close() }
        var hasher = SHA256()
        let chunkSize = 1_048_576
        while true {
            let data = try handle.read(upToCount: chunkSize)
            if let data, !data.isEmpty {
                hasher.update(data: data)
            } else {
                break
            }
        }
        let digest = hasher.finalize()
        return digest.map { String(format: "%02x", $0) }.joined()
    }

    public func verifyFile(
        at url: URL,
        name: String,
        expectedSHA256: String?,
        expectedSize: Int64?
    ) throws {
        if let expectedSHA256, !expectedSHA256.isEmpty {
            let actual = try sha256Hex(of: url)
            if actual.lowercased() != expectedSHA256.lowercased() {
                throw ModelPackError.checksumMismatch(
                    file: name,
                    expected: expectedSHA256.lowercased(),
                    actual: actual.lowercased()
                )
            }
            return
        }

        if let expectedSize, expectedSize > 0 {
            let attrs = try FileManager.default.attributesOfItem(atPath: url.path)
            let actualSize = (attrs[.size] as? NSNumber)?.int64Value ?? 0
            if actualSize != expectedSize {
                throw ModelPackError.sizeMismatch(file: name, expected: expectedSize, actual: actualSize)
            }
        }
    }

    /// Installs a tar.bz2 model archive atomically into `<modelsRoot>/<pack.id>`.
    public func installFromArchive(
        archiveURL: URL,
        pack: ModelPackDescriptor,
        modelsRoot: URL,
        verifyArchiveSize: Bool = true
    ) throws -> InstalledModelPack {
        guard let archive = pack.archive else {
            throw ModelPackError.invalidPackDescriptor("Pack \(pack.id) has no archive descriptor")
        }
        guard archive.format.lowercased() == "tar.bz2" else {
            throw ModelPackError.unsupportedArchiveFormat(archive.format)
        }

        try verifyFile(
            at: archiveURL,
            name: archiveURL.lastPathComponent,
            expectedSHA256: archive.sha256,
            expectedSize: verifyArchiveSize ? pack.downloadSize : nil
        )

        let fm = FileManager.default
        try fm.createDirectory(at: modelsRoot, withIntermediateDirectories: true)
        let stagingDir = modelsRoot.appendingPathComponent(".staging-\(pack.id)-\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: stagingDir, withIntermediateDirectories: true)
        defer {
            if fm.fileExists(atPath: stagingDir.path) {
                try? fm.removeItem(at: stagingDir)
            }
        }

        do {
            let tarData: Data = try {
                let compressed = try Data(contentsOf: archiveURL, options: .mappedIfSafe)
                return try BZip2.decompress(data: compressed)
            }()

            let entries = try TarContainer.open(container: tarData)
            var matched: [String: Data] = [:]

            for entry in entries {
                guard entry.info.type == .regular, let entryData = entry.data else { continue }
                let filename = URL(fileURLWithPath: entry.info.name).lastPathComponent
                if let contractName = Self.mapToContractFilename(filename) {
                    // Prefer exact contract filename over suffix match
                    if matched[contractName] == nil || filename == contractName {
                        matched[contractName] = entryData
                    }
                }
            }

            for required in ModelPackContract.requiredFilenames {
                guard let fileData = matched[required], !fileData.isEmpty else {
                    throw ModelPackError.missingRequiredFile(required)
                }
                let destURL = stagingDir.appendingPathComponent(required)
                try fileData.write(to: destURL, options: .atomic)
            }
        } catch let error as ModelPackError {
            throw error
        } catch {
            throw ModelPackError.invalidArchive(error.localizedDescription)
        }

        let config = ModelPackConfig.fromCatalogPack(pack)
        try config.write(to: stagingDir)

        return try finalizeStagingDirectory(stagingDir, packID: pack.id, modelsRoot: modelsRoot)
    }

    /// Installs a per-file model pack atomically into `<modelsRoot>/<pack.id>`.
    public func installFromDownloadedFiles(
        fileMap: [String: URL],
        pack: ModelPackDescriptor,
        modelsRoot: URL
    ) throws -> InstalledModelPack {
        guard let descriptors = pack.files, !descriptors.isEmpty else {
            throw ModelPackError.invalidPackDescriptor("Pack \(pack.id) has no file descriptors")
        }

        let fm = FileManager.default
        try fm.createDirectory(at: modelsRoot, withIntermediateDirectories: true)
        let stagingDir = modelsRoot.appendingPathComponent(".staging-\(pack.id)-\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: stagingDir, withIntermediateDirectories: true)
        defer {
            if fm.fileExists(atPath: stagingDir.path) {
                try? fm.removeItem(at: stagingDir)
            }
        }

        for descriptor in descriptors {
            guard let sourceURL = fileMap[descriptor.name] else {
                throw ModelPackError.missingRequiredFile(descriptor.name)
            }
            try verifyFile(
                at: sourceURL,
                name: descriptor.name,
                expectedSHA256: descriptor.sha256,
                expectedSize: descriptor.size
            )
            let destURL = stagingDir.appendingPathComponent(descriptor.name)
            try fm.copyItem(at: sourceURL, to: destURL)
        }

        let config = ModelPackConfig.fromCatalogPack(pack)
        try config.write(to: stagingDir)

        return try finalizeStagingDirectory(stagingDir, packID: pack.id, modelsRoot: modelsRoot)
    }

    /// Imports a local custom/dev model folder following the contract.
    public func importCustomFolder(
        from sourceURL: URL,
        modelsRoot: URL,
        overrideID: String? = nil,
        overrideName: String? = nil
    ) throws -> InstalledModelPack {
        let validated = try validateModelDirectory(sourceURL)
        let rawID = overrideID ?? (validated.config.id.isEmpty ? sourceURL.lastPathComponent : validated.config.id)
        let sanitizedID = Self.sanitizePackID(rawID)
        let resolvedName = overrideName ?? (validated.config.name.isEmpty ? sanitizedID : validated.config.name)

        let fm = FileManager.default
        try fm.createDirectory(at: modelsRoot, withIntermediateDirectories: true)
        let stagingDir = modelsRoot.appendingPathComponent(".staging-\(sanitizedID)-\(UUID().uuidString)", isDirectory: true)
        try fm.createDirectory(at: stagingDir, withIntermediateDirectories: true)
        defer {
            if fm.fileExists(atPath: stagingDir.path) {
                try? fm.removeItem(at: stagingDir)
            }
        }

        for filename in ModelPackContract.requiredFilenames {
            let src = sourceURL.appendingPathComponent(filename)
            let dst = stagingDir.appendingPathComponent(filename)
            try fm.copyItem(at: src, to: dst)
        }

        let finalConfig = ModelPackConfig(
            id: sanitizedID,
            name: resolvedName,
            names: validated.config.names,
            language: validated.config.language,
            tier: validated.config.tier,
            version: validated.config.version,
            huggingfaceUrl: validated.config.huggingfaceUrl,
            featureDim: validated.config.featureDim,
            sampleRate: validated.config.sampleRate,
            modelType: validated.config.modelType,
            numThreads: validated.config.numThreads
        )
        try finalConfig.write(to: stagingDir)

        return try finalizeStagingDirectory(stagingDir, packID: sanitizedID, modelsRoot: modelsRoot)
    }

    public func listInstalledPacks(in modelsRoot: URL) -> [InstalledModelPack] {
        let fm = FileManager.default
        guard let contents = try? fm.contentsOfDirectory(
            at: modelsRoot,
            includingPropertiesForKeys: [.isDirectoryKey],
            options: [.skipsHiddenFiles]
        ) else {
            return []
        }

        var result: [InstalledModelPack] = []
        for dir in contents {
            let values = try? dir.resourceValues(forKeys: [.isDirectoryKey])
            guard values?.isDirectory == true else { continue }
            guard let validated = try? validateModelDirectory(dir) else { continue }
            let size = directorySize(at: dir)
            result.append(
                InstalledModelPack(
                    id: dir.lastPathComponent,
                    directory: dir,
                    config: validated.config,
                    diskSizeBytes: size
                )
            )
        }
        return result.sorted { $0.id < $1.id }
    }

    public func deletePack(id: String, in modelsRoot: URL) throws {
        let target = modelsRoot.appendingPathComponent(id, isDirectory: true)
        if FileManager.default.fileExists(atPath: target.path) {
            try FileManager.default.removeItem(at: target)
        }
    }

    private func finalizeStagingDirectory(
        _ stagingDir: URL,
        packID: String,
        modelsRoot: URL
    ) throws -> InstalledModelPack {
        let validated = try validateModelDirectory(stagingDir)
        let finalDir = modelsRoot.appendingPathComponent(packID, isDirectory: true)
        let fm = FileManager.default

        if fm.fileExists(atPath: finalDir.path) {
            _ = try fm.replaceItemAt(finalDir, withItemAt: stagingDir)
        } else {
            try fm.moveItem(at: stagingDir, to: finalDir)
        }

        try excludeFromBackup(url: finalDir)
        let diskSize = directorySize(at: finalDir)
        return InstalledModelPack(
            id: packID,
            directory: finalDir,
            config: validated.config,
            diskSizeBytes: diskSize
        )
    }

    public func directorySize(at url: URL) -> Int64 {
        let fm = FileManager.default
        guard let enumerator = fm.enumerator(
            at: url,
            includingPropertiesForKeys: [.fileSizeKey, .isRegularFileKey],
            options: [.skipsHiddenFiles]
        ) else {
            return 0
        }
        var total: Int64 = 0
        for case let fileURL as URL in enumerator {
            guard let values = try? fileURL.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey]),
                  values.isRegularFile == true,
                  let size = values.fileSize else { continue }
            total += Int64(size)
        }
        return total
    }

    public static func mapToContractFilename(_ filename: String) -> String? {
        if ModelPackContract.requiredFilenames.contains(filename) {
            return filename
        }
        let lower = filename.lowercased()
        if lower.hasSuffix("encoder.int8.onnx") { return ModelPackContract.encoderFilename }
        if lower.hasSuffix("decoder.int8.onnx") { return ModelPackContract.decoderFilename }
        if lower.hasSuffix("joiner.int8.onnx") { return ModelPackContract.joinerFilename }
        if lower == "tokens.txt" || lower.hasSuffix("-tokens.txt") { return ModelPackContract.tokensFilename }
        return nil
    }

    public static func sanitizePackID(_ raw: String) -> String {
        let allowed = CharacterSet.alphanumerics.union(CharacterSet(charactersIn: "-_."))
        let cleaned = raw.unicodeScalars.map { allowed.contains($0) ? Character($0) : "-" }
        let collapsed = String(cleaned).trimmingCharacters(in: CharacterSet(charactersIn: "-."))
        return collapsed.isEmpty ? "custom-\(UUID().uuidString.prefix(8))" : collapsed
    }
}
