import Foundation
import KomzCore
import SwiftUI

public enum AppLanguage: String, CaseIterable, Identifiable, Sendable {
    case fr
    case en

    public var id: String { rawValue }

    public var locale: Locale {
        switch self {
        case .fr: return Locale(identifier: "fr_FR")
        case .en: return Locale(identifier: "en_US")
        }
    }

    public var displayName: String {
        switch self {
        case .fr: return "Français"
        case .en: return "English"
        }
    }

    public static func resolveSystemDefault(preferredLanguages: [String] = Locale.preferredLanguages) -> AppLanguage {
        let preferred = preferredLanguages.first?.lowercased() ?? "fr"
        if preferred.hasPrefix("fr") || preferred.hasPrefix("br") { return .fr }
        return .en
    }

    public static var systemDefault: AppLanguage {
        resolveSystemDefault(preferredLanguages: Locale.preferredLanguages)
    }

    public static func resolve(
        savedRawValue: String?,
        preferredLanguages: [String] = Locale.preferredLanguages
    ) -> AppLanguage {
        let normalized = savedRawValue?.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() ?? ""
        if !normalized.isEmpty {
            if normalized.hasPrefix("br") { return .fr }
            if let lang = AppLanguage(rawValue: normalized) {
                return lang
            }
        }
        return resolveSystemDefault(preferredLanguages: preferredLanguages)
    }
}

/// Helper for looking up strings from `design/generated/ios/Localizable.xcstrings`
/// and the `KomzOverrides.strings` table for iOS-specific / updated copy,
/// supporting runtime in-app language switching across FR and EN.
public enum KomzStrings {
    private static let languageKey = "komz.appLanguage"

    public static var activeLanguage: AppLanguage {
        AppLanguage.resolve(savedRawValue: UserDefaults.standard.string(forKey: languageKey))
    }

    public static var activeLocale: Locale {
        activeLanguage.locale
    }

    public static func bundle(for language: AppLanguage, baseBundle: Bundle = .main) -> Bundle {
        let code = language.rawValue
        if let path = baseBundle.path(forResource: code, ofType: "lproj"),
           let localizedBundle = Bundle(path: path) {
            return localizedBundle
        }
        return baseBundle
    }

    public static func text(_ key: String, language: AppLanguage = activeLanguage, baseBundle: Bundle = .main) -> String {
        bundle(for: language, baseBundle: baseBundle).localizedString(forKey: key, value: nil, table: nil)
    }

    public static func format(_ key: String, _ arg1: String, language: AppLanguage = activeLanguage) -> String {
        String(format: text(key, language: language), locale: language.locale, arg1)
    }

    public static func format(_ key: String, _ arg1: String, _ arg2: String, language: AppLanguage = activeLanguage) -> String {
        String(format: text(key, language: language), locale: language.locale, arg1, arg2)
    }

    public static func format(_ key: String, _ arg1: String, _ arg2: String, _ percent: Int, language: AppLanguage = activeLanguage) -> String {
        String(format: text(key, language: language), locale: language.locale, arg1, arg2, Int64(percent))
    }

    public static func percent(_ key: String, _ percent: Int, language: AppLanguage = activeLanguage) -> String {
        String(format: text(key, language: language), locale: language.locale, Int64(percent))
    }

    public static func count(_ key: String, _ count: Int, language: AppLanguage = activeLanguage) -> String {
        String(format: text(key, language: language), locale: language.locale, Int64(count))
    }

    public static func override(_ key: String, language: AppLanguage = activeLanguage, baseBundle: Bundle = .main) -> String {
        bundle(for: language, baseBundle: baseBundle).localizedString(forKey: key, value: nil, table: "KomzOverrides")
    }

    public static func overrideFormat(_ key: String, _ arg1: String, language: AppLanguage = activeLanguage) -> String {
        String(format: override(key, language: language), locale: language.locale, arg1)
    }

    public static func overrideFormat(_ key: String, _ arg1: String, _ arg2: String, language: AppLanguage = activeLanguage) -> String {
        String(format: override(key, language: language), locale: language.locale, arg1, arg2)
    }

    public static func overrideCount(_ key: String, _ count: Int, language: AppLanguage = activeLanguage) -> String {
        String(format: override(key, language: language), locale: language.locale, Int64(count))
    }
}

public enum KomzFormatters {
    private static func usesOctetUnits(_ locale: Locale) -> Bool {
        let code = locale.language.languageCode?.identifier.lowercased()
        return code == "fr"
    }

    public static func duration(seconds: TimeInterval) -> String {
        let totalSeconds = max(0, Int(seconds.rounded(.down)))
        let hours = totalSeconds / 3600
        let minutes = (totalSeconds % 3600) / 60
        let secs = totalSeconds % 60
        if hours > 0 {
            return String(format: "%d:%02d:%02d", hours, minutes, secs)
        }
        return String(format: "%02d:%02d", minutes, secs)
    }

    public static func byteCount(_ bytes: Int64, locale: Locale = KomzStrings.activeLocale) -> String {
        ByteSizeFormatter.format(bytes, locale: locale)
    }

    /// Subtle approximate size label for non-technical model cards (e.g. `~177 Mo`, `~922 Mo`).
    public static func approximateSize(_ bytes: Int64, locale: Locale = KomzStrings.activeLocale) -> String {
        let safeBytes = max(0, bytes)
        let octet = usesOctetUnits(locale)
        if safeBytes >= 1_000_000 && safeBytes < 1_000_000_000 {
            let megabytes = safeBytes / 1_000_000
            return octet ? "~\(megabytes) Mo" : "~\(megabytes) MB"
        }
        return "~\(ByteSizeFormatter.format(safeBytes, locale: locale))"
    }

    /// Exact size label with one decimal place for the model info sheet (e.g. `177,8 Mo`, `922,7 Mo`).
    public static func exactMegabytes(_ bytes: Int64, locale: Locale = KomzStrings.activeLocale) -> String {
        let safeBytes = max(0, bytes)
        let octet = usesOctetUnits(locale)
        if safeBytes < 1_000_000 {
            return ByteSizeFormatter.format(safeBytes, locale: locale)
        }
        let value = Double(safeBytes) / 1_000_000.0
        let formatter = NumberFormatter()
        formatter.locale = locale
        formatter.numberStyle = .decimal
        formatter.usesGroupingSeparator = false
        formatter.minimumFractionDigits = 1
        formatter.maximumFractionDigits = 1
        formatter.roundingMode = .halfUp
        let formatted = formatter.string(from: NSNumber(value: value)) ?? String(format: "%.1f", value)
        return octet ? "\(formatted) Mo" : "\(formatted) MB"
    }

    public static func relativeDateHeader(_ date: Date, locale: Locale = KomzStrings.activeLocale) -> String {
        let calendar = Calendar.current
        let code = locale.language.languageCode?.identifier.lowercased()
        if calendar.isDateInToday(date) {
            switch code {
            case "en": return "Today"
            default: return "Aujourd’hui"
            }
        }
        if calendar.isDateInYesterday(date) {
            switch code {
            case "en": return "Yesterday"
            default: return "Hier"
            }
        }
        let formatter = DateFormatter()
        formatter.locale = locale
        formatter.dateFormat = "d MMM"
        return formatter.string(from: date)
    }

    public static func timeString(_ date: Date, locale: Locale = KomzStrings.activeLocale) -> String {
        let formatter = DateFormatter()
        formatter.locale = locale
        formatter.dateFormat = "HH:mm"
        return formatter.string(from: date)
    }
}

/// Resolves consumer-friendly localized display names, badges, and descriptions for Breton voice packs.
public enum PackDisplayHelper {
    public static let lightPackID = "komz-mini-v4"
    public static let proPackID = "komz-pro-v4"

    public static func isMiniTier(_ pack: ModelPackDescriptor) -> Bool {
        pack.id == lightPackID || pack.resolvedTier == "mini"
    }

    public static func isProTier(_ pack: ModelPackDescriptor) -> Bool {
        pack.id == proPackID || pack.resolvedTier == "pro"
    }

    public static func displayName(for pack: ModelPackDescriptor, locale: Locale = KomzStrings.activeLocale) -> String {
        if isMiniTier(pack) {
            return KomzStrings.override("packs.mini.name")
        }
        if isProTier(pack) {
            return KomzStrings.override("packs.pro.name")
        }
        return pack.localizedName(for: locale)
    }

    public static func displayName(for installed: InstalledModelPack, locale: Locale = KomzStrings.activeLocale) -> String {
        displayName(packID: installed.id, config: installed.config, locale: locale)
    }

    public static func displayName(packID: String, config: ModelPackConfig?, locale: Locale = KomzStrings.activeLocale) -> String {
        let tier = config?.tier?.lowercased()
        let lowerID = packID.lowercased()
        if packID == lightPackID || tier == "mini" || lowerID.hasPrefix("komz-mini") {
            return KomzStrings.override("packs.mini.name")
        }
        if packID == proPackID || tier == "pro" || lowerID.hasPrefix("komz-pro") {
            return KomzStrings.override("packs.pro.name")
        }
        if let localized = config?.localizedName(for: locale), !localized.isEmpty, localized != packID {
            return localized
        }
        return KomzStrings.override("packs.legacy.name")
    }

    public static func fullDisplayName(for pack: ModelPackDescriptor, locale: Locale = KomzStrings.activeLocale) -> String {
        displayName(for: pack, locale: locale)
    }

    public static func fullDisplayName(packID: String, config: ModelPackConfig?, locale: Locale = KomzStrings.activeLocale) -> String {
        displayName(packID: packID, config: config, locale: locale)
    }

    public static func badge(for pack: ModelPackDescriptor) -> String? {
        if isMiniTier(pack) || pack.isRecommendedForMobile {
            return KomzStrings.override("packs.mini.badge")
        }
        return nil
    }

    public static func description(for pack: ModelPackDescriptor) -> String? {
        if isMiniTier(pack) {
            return KomzStrings.override("packs.mini.description")
        }
        if isProTier(pack) {
            return KomzStrings.override("packs.pro.description")
        }
        return nil
    }

    public static func languageLabel(for pack: ModelPackDescriptor) -> String {
        if isProTier(pack) {
            return KomzStrings.override("packs.pro.language")
        }
        if pack.language.lowercased() == "br" {
            return KomzStrings.override("packs.mini.language")
        }
        return pack.language.uppercased()
    }
}

public enum AppAppearance: String, CaseIterable, Identifiable, Sendable {
    case system
    case light
    case dark

    public var id: String { rawValue }

    public var colorScheme: ColorScheme? {
        switch self {
        case .system: return nil
        case .light: return .light
        case .dark: return .dark
        }
    }

    public var localizedLabel: String {
        switch self {
        case .system: return KomzStrings.text("settings.appearance.system")
        case .light: return KomzStrings.text("settings.appearance.light")
        case .dark: return KomzStrings.text("settings.appearance.dark")
        }
    }
}

public extension KeyboardWarmSessionDuration {
    var localizedLabel: String {
        switch self {
        case .off: return KomzStrings.override("keyboard.settings.warm_off")
        case .fiveMinutes: return KomzStrings.override("keyboard.settings.warm_5m")
        case .fifteenMinutes: return KomzStrings.override("keyboard.settings.warm_15m")
        case .oneHour: return KomzStrings.override("keyboard.settings.warm_1h")
        }
    }
}
