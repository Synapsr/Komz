import Foundation
import KomzCore

public struct AppConfiguration: Sendable {
    public static let defaultFeedbackURL = "https://feedback.komz.synapsr.io"
    public static let defaultCatalogURL = ModelCatalog.defaultCatalogURLString
    public static let fallbackCatalogURL = ModelCatalog.fallbackCatalogURLString

    public let feedbackURL: String
    public let catalogURL: String
    public let fallbackCatalogURL: String
    public let appVersion: String
    public let applicationSupportDirectory: URL

    public init(bundle: Bundle = .main) {
        self.init(infoDictionary: bundle.infoDictionary ?? [:])
    }

    public init(
        infoDictionary: [String: Any],
        applicationSupportDirectory: URL? = nil
    ) {
        let configuredFeedback = Self.sanitizedBuildValue(infoDictionary["KOMZ_FEEDBACK_URL"] as? String)
        self.feedbackURL = configuredFeedback.isEmpty ? Self.defaultFeedbackURL : configuredFeedback
        let configuredCatalog = Self.sanitizedBuildValue(infoDictionary["KOMZ_CATALOG_URL"] as? String)
        self.catalogURL = configuredCatalog.isEmpty ? Self.defaultCatalogURL : configuredCatalog
        self.fallbackCatalogURL = Self.fallbackCatalogURL
        self.appVersion = infoDictionary["CFBundleShortVersionString"] as? String ?? "0.1.0"

        if let applicationSupportDirectory {
            self.applicationSupportDirectory = applicationSupportDirectory
        } else {
            let appSupport = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
                ?? FileManager.default.temporaryDirectory
            let komzDir = appSupport.appendingPathComponent("Komz", isDirectory: true)
            try? FileManager.default.createDirectory(at: komzDir, withIntermediateDirectories: true)
            self.applicationSupportDirectory = komzDir
        }
    }

    internal static func sanitizedBuildValue(_ raw: String?) -> String {
        let trimmed = (raw ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
        if trimmed.hasPrefix("$(") && trimmed.hasSuffix(")") {
            return ""
        }
        return trimmed
    }
}
