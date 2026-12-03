import Foundation
import KomzCore
import SwiftUI

public enum AppLanguage: String, CaseIterable, Identifiable, Sendable {
    case fr
    case en

    public var id: String { rawValue }

    public var locale: Locale {
        Locale(identifier: rawValue == "fr" ? "fr_FR" : "en_US")
    }

    public var displayName: String {
        switch self {
        case .fr: return "Français"
        case .en: return "English"
        }
    }

    public static var systemDefault: AppLanguage {
        let preferred = Locale.preferredLanguages.first?.lowercased() ?? "fr"
        return preferred.hasPrefix("en") ? .en : .fr
    }
}

/// Helper for looking up strings from `design/generated/ios/Localizable.xcstrings`
/// and the tiny `KomzOverrides.strings` table for iOS-only / pending keys.
public enum KomzStrings {
    private static let languageKey = "komz.appLanguage"

    public static var activeLanguage: AppLanguage {
        if let raw = UserDefaults.standard.string(forKey: languageKey),
           let lang = AppLanguage(rawValue: raw) {
            return lang
        }
        return AppLanguage.systemDefault
    }

    public static var activeLocale: Locale {
        activeLanguage.locale
    }

    private static var activeBundle: Bundle {
        let code = activeLanguage.rawValue
        if let path = Bundle.main.path(forResource: code, ofType: "lproj"),
           let bundle = Bundle(path: path) {
            return bundle
        }
        return .main
    }

    public static func text(_ key: String) -> String {
        activeBundle.localizedString(forKey: key, value: nil, table: nil)
    }

    public static func format(_ key: String, _ arg1: String) -> String {
        String.localizedStringWithFormat(text(key), arg1)
    }

    public static func format(_ key: String, _ arg1: String, _ arg2: String) -> String {
        String.localizedStringWithFormat(text(key), arg1, arg2)
    }

    public static func format(_ key: String, _ arg1: String, _ arg2: String, _ percent: Int) -> String {
        String.localizedStringWithFormat(text(key), arg1, arg2, Int64(percent))
    }

    public static func percent(_ key: String, _ percent: Int) -> String {
        String.localizedStringWithFormat(text(key), Int64(percent))
    }

    public static func count(_ key: String, _ count: Int) -> String {
        String.localizedStringWithFormat(text(key), Int64(count))
    }

    public static func override(_ key: String) -> String {
        activeBundle.localizedString(forKey: key, value: nil, table: "KomzOverrides")
    }

    public static func overrideFormat(_ key: String, _ arg1: String) -> String {
        String.localizedStringWithFormat(override(key), arg1)
    }
}

public enum KomzFormatters {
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

    public static func relativeDateHeader(_ date: Date, locale: Locale = KomzStrings.activeLocale) -> String {
        let calendar = Calendar.current
        if calendar.isDateInToday(date) {
            return locale.language.languageCode?.identifier == "en" ? "Today" : "Aujourd’hui"
        }
        if calendar.isDateInYesterday(date) {
            return locale.language.languageCode?.identifier == "en" ? "Yesterday" : "Hier"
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

/// Resolves localized display names, badges, and descriptions for voice packs.
public enum PackDisplayHelper {
    public static let lightPackID = "fr-fastconformer-115m-int8"
    public static let proPackID = "fr-parakeet-tdt-0.6b-v3-int8"

    public static func displayName(for pack: ModelPackDescriptor, locale: Locale = KomzStrings.activeLocale) -> String {
        switch pack.id {
        case lightPackID:
            return KomzStrings.text("packs.light.name")
        case proPackID:
            return KomzStrings.text("packs.pro.name")
        default:
            return pack.localizedName(for: locale)
        }
    }

    public static func displayName(for installed: InstalledModelPack, locale: Locale = KomzStrings.activeLocale) -> String {
        displayName(packID: installed.id, config: installed.config, locale: locale)
    }

    public static func displayName(packID: String, config: ModelPackConfig?, locale: Locale = KomzStrings.activeLocale) -> String {
        switch packID {
        case lightPackID:
            return KomzStrings.text("packs.light.name")
        case proPackID:
            return KomzStrings.text("packs.pro.name")
        default:
            return config?.localizedName(for: locale) ?? packID
        }
    }

    public static func fullDisplayName(for pack: ModelPackDescriptor, locale: Locale = KomzStrings.activeLocale) -> String {
        switch pack.id {
        case lightPackID:
            return KomzStrings.text("packs.light.full_name")
        case proPackID:
            return KomzStrings.text("packs.pro.full_name")
        default:
            return pack.localizedName(for: locale)
        }
    }

    public static func fullDisplayName(packID: String, config: ModelPackConfig?, locale: Locale = KomzStrings.activeLocale) -> String {
        switch packID {
        case lightPackID:
            return KomzStrings.text("packs.light.full_name")
        case proPackID:
            return KomzStrings.text("packs.pro.full_name")
        default:
            return config?.localizedName(for: locale) ?? packID
        }
    }

    public static func badge(for pack: ModelPackDescriptor) -> String? {
        switch pack.id {
        case lightPackID:
            return KomzStrings.text("packs.light.badge")
        case proPackID:
            return KomzStrings.text("packs.pro.badge")
        default:
            return pack.isRecommendedForMobile ? KomzStrings.text("packs.light.badge") : nil
        }
    }

    public static func description(for pack: ModelPackDescriptor) -> String? {
        switch pack.id {
        case lightPackID:
            return KomzStrings.text("packs.light.description")
        case proPackID:
            return KomzStrings.text("packs.pro.description")
        default:
            return nil
        }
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
