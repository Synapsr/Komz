import Foundation

public struct AppConfiguration: Sendable {
    public let feedbackURL: String
    public let catalogURL: String
    public let appVersion: String
    public let applicationSupportDirectory: URL

    public init(bundle: Bundle = .main) {
        let info = bundle.infoDictionary ?? [:]
        self.feedbackURL = (info["KOMZ_FEEDBACK_URL"] as? String ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        self.catalogURL = (info["KOMZ_CATALOG_URL"] as? String ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        self.appVersion = info["CFBundleShortVersionString"] as? String ?? "0.1.0"

        let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        let komzDir = appSupport.appendingPathComponent("Komz", isDirectory: true)
        try? FileManager.default.createDirectory(at: komzDir, withIntermediateDirectories: true)
        self.applicationSupportDirectory = komzDir
    }
}
