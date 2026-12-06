import Foundation
import KomzCore
import Network
import Observation

public enum PackDownloadState: Sendable, Equatable {
    case idle
    case downloading(progress: Double, downloadedBytes: Int64, totalBytes: Int64)
    case paused(progress: Double, canResume: Bool)
    case installing
    case failed(String)

    public var isBusy: Bool {
        switch self {
        case .downloading, .installing:
            return true
        case .idle, .paused, .failed:
            return false
        }
    }
}

internal final class DownloadDelegateBridge: NSObject, URLSessionDownloadDelegate, @unchecked Sendable {
    internal static let minProgressIntervalSeconds: TimeInterval = 0.08
    internal static let minProgressBytesDelta: Int64 = 65_536
    internal static let minProgressFractionDelta: Double = 0.01

    private struct ProgressCheckpoint {
        var timestamp: TimeInterval
        var bytesWritten: Int64
    }

    private let lock = NSLock()
    private var _onProgress: (@Sendable (Int, Int64, Int64) -> Void)?
    private var _onFinished: (@Sendable (Int, URL) -> Void)?
    private var _onError: (@Sendable (Int, Error, Data?) -> Void)?
    private var lastProgressByTaskID: [Int: ProgressCheckpoint] = [:]
    private let nowProvider: @Sendable () -> TimeInterval

    init(nowProvider: @escaping @Sendable () -> TimeInterval = { ProcessInfo.processInfo.systemUptime }) {
        self.nowProvider = nowProvider
        super.init()
    }

    func configure(
        onProgress: @escaping @Sendable (Int, Int64, Int64) -> Void,
        onFinished: @escaping @Sendable (Int, URL) -> Void,
        onError: @escaping @Sendable (Int, Error, Data?) -> Void
    ) {
        lock.lock()
        _onProgress = onProgress
        _onFinished = onFinished
        _onError = onError
        lock.unlock()
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didWriteData bytesWritten: Int64,
        totalBytesWritten: Int64,
        totalBytesExpectedToWrite: Int64
    ) {
        let now = nowProvider()
        let taskID = downloadTask.taskIdentifier
        let isCompleted = totalBytesExpectedToWrite > 0 && totalBytesWritten >= totalBytesExpectedToWrite

        lock.lock()
        let callback = _onProgress
        let shouldEmit: Bool
        if let last = lastProgressByTaskID[taskID], !isCompleted {
            let elapsed = now - last.timestamp
            let bytesDelta = totalBytesWritten - last.bytesWritten
            let fractionDelta: Double = totalBytesExpectedToWrite > 0
                ? Double(bytesDelta) / Double(totalBytesExpectedToWrite)
                : 0
            shouldEmit = elapsed >= Self.minProgressIntervalSeconds
                && (bytesDelta >= Self.minProgressBytesDelta
                    || fractionDelta >= Self.minProgressFractionDelta
                    || elapsed >= 0.25)
        } else {
            shouldEmit = true
        }
        if shouldEmit {
            lastProgressByTaskID[taskID] = ProgressCheckpoint(timestamp: now, bytesWritten: totalBytesWritten)
        }
        lock.unlock()

        if shouldEmit {
            callback?(taskID, totalBytesWritten, totalBytesExpectedToWrite)
        }
    }

    func urlSession(
        _ session: URLSession,
        downloadTask: URLSessionDownloadTask,
        didFinishDownloadingTo location: URL
    ) {
        // Move out of ephemeral URLSession temp location synchronously before returning!
        let stagingDir = FileManager.default.temporaryDirectory
            .appendingPathComponent("komz-dl", isDirectory: true)
        try? FileManager.default.createDirectory(at: stagingDir, withIntermediateDirectories: true)
        let persistedTemp = stagingDir.appendingPathComponent("\(UUID().uuidString).part")
        lock.lock()
        lastProgressByTaskID.removeValue(forKey: downloadTask.taskIdentifier)
        let finishedCallback = _onFinished
        let errorCallback = _onError
        lock.unlock()
        do {
            try FileManager.default.moveItem(at: location, to: persistedTemp)
            finishedCallback?(downloadTask.taskIdentifier, persistedTemp)
        } catch {
            errorCallback?(downloadTask.taskIdentifier, error, nil)
        }
    }

    func urlSession(
        _ session: URLSession,
        task: URLSessionTask,
        didCompleteWithError error: Error?
    ) {
        lock.lock()
        lastProgressByTaskID.removeValue(forKey: task.taskIdentifier)
        let callback = _onError
        lock.unlock()
        guard let error else { return }
        let nsError = error as NSError
        let resumeData = nsError.userInfo[NSURLSessionDownloadTaskResumeData] as? Data
        callback?(task.taskIdentifier, error, resumeData)
    }
}

@MainActor
@Observable
public final class ModelDownloadManager {
    private static let activePackKey = "komz.activeModelPackId"

    public private(set) var catalog: ModelCatalog = .embeddedDefault
    public private(set) var installedPacks: [InstalledModelPack] = []
    public private(set) var activePackID: String?
    public private(set) var downloadStates: [String: PackDownloadState] = [:]
    public private(set) var isOnCellular: Bool = false
    public private(set) var isRefreshingCatalog: Bool = false
    public private(set) var lastCatalogRefreshDate: Date?
    public var onPackInstalled: (@MainActor (InstalledModelPack) -> Void)?

    public let modelsRoot: URL
    private let installer = ModelPackInstaller()
    private let diskChecker = DiskSpaceChecker()
    private let buildCatalogURL: String
    private let fallbackCatalogURL: String
    private let userDefaults: UserDefaults
    private let telemetryClient: TelemetryClient?
    private let appVersion: String
    private let nowProvider: () -> TimeInterval

    private let pathMonitor = NWPathMonitor()
    private let pathQueue = DispatchQueue(label: "io.synapsr.komz.modelnetwork")

    private let delegateBridge = DownloadDelegateBridge()
    private var urlSession: URLSession!

    private struct ActiveDownloadContext {
        let pack: ModelPackDescriptor
        let fileQueue: [(name: String, url: URL, expectedBytes: Int64)]
        let activateOnCompletion: Bool
        var currentFileIndex: Int
        var completedBytesBeforeCurrentFile: Int64
        var downloadedFiles: [String: URL]
        var task: URLSessionDownloadTask?
        var startedAt: TimeInterval
        var accumulatedDuration: TimeInterval
    }

    private var activeContexts: [String: ActiveDownloadContext] = [:]
    private var taskIDToPackID: [Int: String] = [:]
    private var resumeDataByPack: [String: (fileIndex: Int, resumeData: Data, completedBytes: Int64, downloadedFiles: [String: URL], activateOnCompletion: Bool, accumulatedDuration: TimeInterval)] = [:]

    /// Builds a fast, non-discretionary default `URLSessionConfiguration` for foreground model
    /// downloads (avoids `nsurlsessiond` background throttling and per-launch session leaks).
    public nonisolated static func makeDownloadSessionConfiguration() -> URLSessionConfiguration {
        let config = URLSessionConfiguration.default
        config.waitsForConnectivity = true
        config.httpMaximumConnectionsPerHost = 6
        config.timeoutIntervalForRequest = 30
        config.timeoutIntervalForResource = 3600
        config.requestCachePolicy = .reloadIgnoringLocalCacheData
        config.isDiscretionary = false
        return config
    }

    internal var downloadSessionConfiguration: URLSessionConfiguration {
        urlSession.configuration
    }

    public init(
        baseDirectory: URL,
        buildCatalogURL: String = ModelCatalog.defaultCatalogURLString,
        fallbackCatalogURL: String = ModelCatalog.fallbackCatalogURLString,
        userDefaults: UserDefaults = .standard,
        telemetryClient: TelemetryClient? = nil,
        appVersion: String = "0.1.0",
        nowProvider: @escaping () -> TimeInterval = { ProcessInfo.processInfo.systemUptime }
    ) {
        self.buildCatalogURL = buildCatalogURL
        self.fallbackCatalogURL = fallbackCatalogURL
        self.userDefaults = userDefaults
        self.telemetryClient = telemetryClient
        self.appVersion = appVersion
        self.nowProvider = nowProvider
        self.modelsRoot = (try? installer.ensureModelsRoot(at: baseDirectory))
            ?? baseDirectory.appendingPathComponent("Models", isDirectory: true)

        let config = Self.makeDownloadSessionConfiguration()
        self.urlSession = URLSession(configuration: config, delegate: delegateBridge, delegateQueue: nil)

        wireSessionCallbacks()
        startNetworkMonitoring()
        reloadInstalledPacks()
    }

    public var activePack: InstalledModelPack? {
        if let activePackID, let found = installedPacks.first(where: { $0.id == activePackID }) {
            return found
        }
        return preferredInstalledPack()
    }

    public var effectiveCatalogURLString: String {
        let trimmed = buildCatalogURL.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? ModelCatalog.defaultCatalogURLString : trimmed
    }

    public var catalogCandidateURLs: [URL] {
        var urls: [URL] = []
        if let primary = URL(string: effectiveCatalogURLString) {
            urls.append(primary)
        }
        let trimmedFallback = fallbackCatalogURL.trimmingCharacters(in: .whitespacesAndNewlines)
        if !trimmedFallback.isEmpty,
           let fallback = URL(string: trimmedFallback),
           !urls.contains(fallback) {
            urls.append(fallback)
        }
        return urls
    }

    public var defaultPack: ModelPackDescriptor? {
        catalog.packs.first(where: { $0.id == PackDisplayHelper.lightPackID })
            ?? catalog.packs.first(where: { $0.resolvedTier == "mini" })
            ?? catalog.packs.first(where: { $0.isRecommendedForMobile })
            ?? catalog.packs.first
    }

    public var hasLegacyPackOnly: Bool {
        !installedPacks.isEmpty && installedPacks.allSatisfy { isLegacyPack($0.id) }
    }

    /// Returns `true` if `packID` is an unknown/retired legacy pack absent from the active catalog
    /// and without a recognized active tier (`mini` / `pro`).
    public func isLegacyPack(_ packID: String) -> Bool {
        !catalog.packs.contains(where: { $0.id == packID }) && Self.inferTier(from: packID) == nil
    }

    public func isInstalled(packID: String) -> Bool {
        installedPacks.contains { $0.id == packID }
    }

    public func state(for packID: String) -> PackDownloadState {
        downloadStates[packID] ?? .idle
    }

    /// Returns `true` when `pack` represents a newer version or generation than what the user
    /// currently has installed (for the same pack ID, same tier, or migrating from an unknown legacy pack).
    public func isUpdateAvailable(for pack: ModelPackDescriptor) -> Bool {
        if let installedSameID = installedPacks.first(where: { $0.id == pack.id }) {
            if let remoteVersion = pack.version, !remoteVersion.isEmpty,
               let installedVersion = installedSameID.config.version, !installedVersion.isEmpty {
                return remoteVersion != installedVersion
            }
            return false
        }

        if let packTier = pack.resolvedTier {
            let hasOlderSameTier = installedPacks.contains { installed in
                let installedTier = installed.config.tier?.lowercased()
                    ?? Self.inferTier(from: installed.id)
                return installedTier == packTier && installed.id != pack.id
            }
            if hasOlderSameTier {
                return true
            }
        }

        if hasLegacyPackOnly, pack.id == defaultPack?.id {
            return true
        }

        return false
    }

    /// First catalog pack that offers a 1-tap update for the user's currently installed voice.
    public var availableUpdatePack: ModelPackDescriptor? {
        if hasLegacyPackOnly {
            return defaultPack
        }
        if let active = activePack {
            let activeTier = active.config.tier?.lowercased() ?? Self.inferTier(from: active.id)
            if let matchingTierUpdate = catalog.packs.first(where: { pack in
                pack.resolvedTier == activeTier && isUpdateAvailable(for: pack)
            }) {
                return matchingTierUpdate
            }
        }
        return catalog.packs.first(where: { isUpdateAvailable(for: $0) })
    }

    public func reloadInstalledPacks() {
        installedPacks = installer.listInstalledPacks(in: modelsRoot)
        let savedID = userDefaults.string(forKey: Self.activePackKey)
        if let savedID, installedPacks.contains(where: { $0.id == savedID }) {
            activePackID = savedID
        } else {
            activePackID = preferredInstalledPack()?.id
            if let activePackID {
                userDefaults.set(activePackID, forKey: Self.activePackKey)
            }
        }
    }

    public func setActivePack(id: String) {
        guard installedPacks.contains(where: { $0.id == id }) else { return }
        activePackID = id
        userDefaults.set(id, forKey: Self.activePackKey)
    }

    /// Silently refreshes the model catalog from the primary OTA URL, falling back to the
    /// GitHub raw mirror and finally keeping `.embeddedDefault` when offline.
    public func refreshCatalogIfConfigured(
        force: Bool = false,
        fetcher: (@Sendable (URL) async throws -> ModelCatalog)? = nil
    ) async {
        if !force,
           let last = lastCatalogRefreshDate,
           Date().timeIntervalSince(last) < 1800 {
            return
        }
        let urls = catalogCandidateURLs
        guard !urls.isEmpty else {
            catalog = .embeddedDefault
            return
        }
        isRefreshingCatalog = true
        defer { isRefreshingCatalog = false }

        let remoteCatalog: ModelCatalog?
        if let fetcher {
            remoteCatalog = await ModelCatalog.fetchRemoteWithFallback(urls: urls, fetcher: fetcher)
        } else {
            remoteCatalog = await ModelCatalog.fetchRemoteWithFallback(urls: urls)
        }
        if let remoteCatalog {
            catalog = remoteCatalog
            lastCatalogRefreshDate = Date()
        }
    }

    public func startOrResumeDownload(for pack: ModelPackDescriptor, activateOnCompletion: Bool = true) {
        // Check disk space first
        do {
            try diskChecker.ensureSufficientSpace(requiredBytes: pack.requiredDiskSpaceBytes, at: modelsRoot)
        } catch {
            downloadStates[pack.id] = .failed(error.localizedDescription)
            reportDownloadTelemetry(pack: pack, success: false, durationMs: 0)
            return
        }

        let fileQueue: [(name: String, url: URL, expectedBytes: Int64)]
        if let archive = pack.archive {
            fileQueue = [(name: "archive.tar.bz2", url: archive.url, expectedBytes: pack.downloadSize)]
        } else if let files = pack.files, !files.isEmpty {
            fileQueue = files.map { (name: $0.name, url: $0.url, expectedBytes: $0.size ?? 0) }
        } else {
            downloadStates[pack.id] = .failed(ModelPackError.invalidPackDescriptor("No download source").localizedDescription)
            reportDownloadTelemetry(pack: pack, success: false, durationMs: 0)
            return
        }

        let startTime = nowProvider()

        if let saved = resumeDataByPack.removeValue(forKey: pack.id) {
            var context = ActiveDownloadContext(
                pack: pack,
                fileQueue: fileQueue,
                activateOnCompletion: saved.activateOnCompletion || activateOnCompletion,
                currentFileIndex: saved.fileIndex,
                completedBytesBeforeCurrentFile: saved.completedBytes,
                downloadedFiles: saved.downloadedFiles,
                task: nil,
                startedAt: startTime,
                accumulatedDuration: saved.accumulatedDuration
            )
            let task = urlSession.downloadTask(withResumeData: saved.resumeData)
            context.task = task
            activeContexts[pack.id] = context
            taskIDToPackID[task.taskIdentifier] = pack.id
            let total = max(1, pack.downloadSize)
            downloadStates[pack.id] = .downloading(
                progress: Double(saved.completedBytes) / Double(total),
                downloadedBytes: saved.completedBytes,
                totalBytes: pack.downloadSize
            )
            task.resume()
            return
        }

        let context = ActiveDownloadContext(
            pack: pack,
            fileQueue: fileQueue,
            activateOnCompletion: activateOnCompletion,
            currentFileIndex: 0,
            completedBytesBeforeCurrentFile: 0,
            downloadedFiles: [:],
            task: nil,
            startedAt: startTime,
            accumulatedDuration: 0
        )
        activeContexts[pack.id] = context
        downloadStates[pack.id] = .downloading(progress: 0, downloadedBytes: 0, totalBytes: pack.downloadSize)
        launchCurrentFileTask(for: pack.id)
    }

    public func pauseDownload(for packID: String) {
        guard let context = activeContexts[packID], let task = context.task else { return }
        let taskID = task.taskIdentifier
        taskIDToPackID.removeValue(forKey: taskID)
        activeContexts.removeValue(forKey: packID)

        let currentProgress: Double
        if case .downloading(let p, _, _) = downloadStates[packID] {
            currentProgress = p
        } else {
            currentProgress = 0
        }

        let currentFileIndex = context.currentFileIndex
        let completedBytesBeforeCurrentFile = context.completedBytesBeforeCurrentFile
        let downloadedFiles = context.downloadedFiles
        let activateOnCompletion = context.activateOnCompletion
        let accumulatedDuration = context.accumulatedDuration + max(0, nowProvider() - context.startedAt)

        Self.cancelDownloadTask(task) { [weak self] resumeData in
            Task { @MainActor [weak self] in
                guard let self else { return }
                if let resumeData {
                    self.resumeDataByPack[packID] = (
                        fileIndex: currentFileIndex,
                        resumeData: resumeData,
                        completedBytes: completedBytesBeforeCurrentFile,
                        downloadedFiles: downloadedFiles,
                        activateOnCompletion: activateOnCompletion,
                        accumulatedDuration: accumulatedDuration
                    )
                    self.downloadStates[packID] = .paused(progress: currentProgress, canResume: true)
                } else {
                    self.cleanupDownloadedTempFiles(downloadedFiles)
                    self.downloadStates[packID] = .paused(progress: 0, canResume: false)
                }
            }
        }
    }

    /// Cancels a `URLSessionDownloadTask` from a non-isolated context so the Obj-C
    /// completion block invoked on URLSession's delegate queue never inherits MainActor isolation.
    internal nonisolated static func cancelDownloadTask(
        _ task: URLSessionDownloadTask,
        onResumeData: @escaping @Sendable (Data?) -> Void
    ) {
        task.cancel(byProducingResumeData: makeResumeDataBlock(onResumeData: onResumeData))
    }

    internal nonisolated static func makeResumeDataBlock(
        onResumeData: @escaping @Sendable (Data?) -> Void
    ) -> @Sendable (Data?) -> Void {
        { resumeData in
            onResumeData(resumeData)
        }
    }

    public func cancelDownload(for packID: String) {
        if let context = activeContexts.removeValue(forKey: packID) {
            if let task = context.task {
                taskIDToPackID.removeValue(forKey: task.taskIdentifier)
                task.cancel()
            }
            cleanupDownloadedTempFiles(context.downloadedFiles)
        }
        if let saved = resumeDataByPack.removeValue(forKey: packID) {
            cleanupDownloadedTempFiles(saved.downloadedFiles)
        }
        downloadStates[packID] = .idle
    }

    public func deleteInstalledPack(id: String) throws {
        try installer.deletePack(id: id, in: modelsRoot)
        reloadInstalledPacks()
    }

    private func preferredInstalledPack() -> InstalledModelPack? {
        installedPacks.first(where: { $0.id == PackDisplayHelper.lightPackID })
            ?? installedPacks.first(where: { !isLegacyPack($0.id) })
            ?? installedPacks.first
    }

    private static func inferTier(from packID: String) -> String? {
        let lower = packID.lowercased()
        if lower.contains("mini") { return "mini" }
        if lower.contains("pro") { return "pro" }
        return nil
    }

    private func launchCurrentFileTask(for packID: String) {
        guard var context = activeContexts[packID],
              context.currentFileIndex < context.fileQueue.count else { return }
        let entry = context.fileQueue[context.currentFileIndex]
        let task = urlSession.downloadTask(with: entry.url)
        context.task = task
        activeContexts[packID] = context
        taskIDToPackID[task.taskIdentifier] = packID
        task.resume()
    }

    private func wireSessionCallbacks() {
        delegateBridge.configure(
            onProgress: { @Sendable [weak self] taskID, written, expected in
                Task { @MainActor [weak self] in
                    self?.handleProgress(taskID: taskID, written: written, expected: expected)
                }
            },
            onFinished: { @Sendable [weak self] taskID, tempFileURL in
                Task { @MainActor [weak self] in
                    self?.handleFileFinished(taskID: taskID, tempFileURL: tempFileURL)
                }
            },
            onError: { @Sendable [weak self] taskID, error, resumeData in
                Task { @MainActor [weak self] in
                    self?.handleError(taskID: taskID, error: error, resumeData: resumeData)
                }
            }
        )
    }

    private func handleProgress(taskID: Int, written: Int64, expected: Int64) {
        guard let packID = taskIDToPackID[taskID],
              let context = activeContexts[packID] else { return }
        let totalExpected = max(context.pack.downloadSize, expected > 0 ? expected : 1)
        let overallWritten = min(totalExpected, context.completedBytesBeforeCurrentFile + written)
        let fraction = max(0.0, min(1.0, Double(overallWritten) / Double(totalExpected)))
        downloadStates[packID] = .downloading(
            progress: fraction,
            downloadedBytes: overallWritten,
            totalBytes: totalExpected
        )
    }

    private func handleFileFinished(taskID: Int, tempFileURL: URL) {
        guard let packID = taskIDToPackID.removeValue(forKey: taskID),
              var context = activeContexts[packID] else {
            try? FileManager.default.removeItem(at: tempFileURL)
            return
        }

        let currentEntry = context.fileQueue[context.currentFileIndex]
        context.downloadedFiles[currentEntry.name] = tempFileURL

        let actualSize = (try? FileManager.default.attributesOfItem(atPath: tempFileURL.path)[.size] as? NSNumber)?.int64Value ?? currentEntry.expectedBytes
        context.completedBytesBeforeCurrentFile += actualSize
        context.currentFileIndex += 1
        context.task = nil

        if context.currentFileIndex < context.fileQueue.count {
            activeContexts[packID] = context
            launchCurrentFileTask(for: packID)
        } else {
            activeContexts.removeValue(forKey: packID)
            let downloadDuration = context.accumulatedDuration + max(0, nowProvider() - context.startedAt)
            installDownloadedPack(
                context.pack,
                downloadedFiles: context.downloadedFiles,
                activateOnCompletion: context.activateOnCompletion,
                downloadDuration: downloadDuration
            )
        }
    }

    private func handleError(taskID: Int, error: Error, resumeData: Data?) {
        guard let packID = taskIDToPackID.removeValue(forKey: taskID),
              let context = activeContexts.removeValue(forKey: packID) else {
            return
        }

        let nsError = error as NSError
        if nsError.domain == NSURLErrorDomain && nsError.code == NSURLErrorCancelled {
            return
        }

        let elapsed = context.accumulatedDuration + max(0, nowProvider() - context.startedAt)
        let durationMs = max(0, Int((elapsed * 1000.0).rounded()))

        if let resumeData {
            resumeDataByPack[packID] = (
                fileIndex: context.currentFileIndex,
                resumeData: resumeData,
                completedBytes: context.completedBytesBeforeCurrentFile,
                downloadedFiles: context.downloadedFiles,
                activateOnCompletion: context.activateOnCompletion,
                accumulatedDuration: elapsed
            )
        } else {
            cleanupDownloadedTempFiles(context.downloadedFiles)
        }
        downloadStates[packID] = .failed(error.localizedDescription)
        reportDownloadTelemetry(pack: context.pack, success: false, durationMs: durationMs)
    }

    private func installDownloadedPack(
        _ pack: ModelPackDescriptor,
        downloadedFiles: [String: URL],
        activateOnCompletion: Bool,
        downloadDuration: TimeInterval
    ) {
        downloadStates[pack.id] = .installing
        let root = modelsRoot
        let packInstaller = installer
        let installStart = nowProvider()

        Task {
            do {
                let installed = try await Task.detached(priority: .userInitiated) {
                    if pack.isArchivePack {
                        guard let archiveURL = downloadedFiles["archive.tar.bz2"] else {
                            throw ModelPackError.invalidArchive("Missing downloaded archive")
                        }
                        return try packInstaller.installFromArchive(
                            archiveURL: archiveURL,
                            pack: pack,
                            modelsRoot: root
                        )
                    } else {
                        return try packInstaller.installFromDownloadedFiles(
                            fileMap: downloadedFiles,
                            pack: pack,
                            modelsRoot: root
                        )
                    }
                }.value

                cleanupDownloadedTempFiles(downloadedFiles)
                reloadInstalledPacks()
                let currentIsLegacy = activePackID.map { isLegacyPack($0) } ?? false
                if activateOnCompletion || activePackID == nil || currentIsLegacy {
                    setActivePack(id: installed.id)
                }
                onPackInstalled?(installed)
                downloadStates[pack.id] = .idle
                let totalSeconds = downloadDuration + max(0, nowProvider() - installStart)
                let durationMs = max(0, Int((totalSeconds * 1000.0).rounded()))
                reportDownloadTelemetry(pack: pack, success: true, durationMs: durationMs)
            } catch {
                cleanupDownloadedTempFiles(downloadedFiles)
                downloadStates[pack.id] = .failed(error.localizedDescription)
                let totalSeconds = downloadDuration + max(0, nowProvider() - installStart)
                let durationMs = max(0, Int((totalSeconds * 1000.0).rounded()))
                reportDownloadTelemetry(pack: pack, success: false, durationMs: durationMs)
            }
        }
    }

    internal func reportDownloadTelemetry(pack: ModelPackDescriptor, success: Bool, durationMs: Int) {
        telemetryClient?.track(
            .modelDownload(
                TelemetryEvent.ModelDownloadPayload(
                    modelId: pack.id,
                    modelVersion: pack.version,
                    platform: TelemetryEvent.iosPlatform,
                    appVersion: appVersion,
                    success: success,
                    durationMs: max(0, durationMs)
                )
            )
        )
    }

    private func cleanupDownloadedTempFiles(_ files: [String: URL]) {
        for url in files.values {
            try? FileManager.default.removeItem(at: url)
        }
    }

    private func startNetworkMonitoring() {
        pathMonitor.pathUpdateHandler = Self.makePathUpdateHandler { [weak self] expensive in
            Task { @MainActor [weak self] in
                self?.isOnCellular = expensive
            }
        }
        pathMonitor.start(queue: pathQueue)
    }

    internal nonisolated static func makePathUpdateHandler(
        onCellularChanged: @escaping @Sendable (Bool) -> Void
    ) -> @Sendable (NWPath) -> Void {
        { path in
            let expensive = path.isExpensive || path.usesInterfaceType(.cellular)
            onCellularChanged(expensive)
        }
    }
}
