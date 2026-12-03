import Foundation
import KomzCore
import SwiftUI

/// Helper for looking up strings from `design/generated/ios/Localizable.xcstrings`
/// and the tiny `KomzOverrides.strings` table for iOS-only / pending keys.
public enum KomzStrings {
    public static func text(_ key: String) -> String {
        NSLocalizedString(key, comment: "")
    }

    public static func format(_ key: String, _ arg1: String) -> String {
        String.localizedStringWithFormat(NSLocalizedString(key, comment: ""), arg1)
    }

    public static func format(_ key: String, _ arg1: String, _ arg2: String) -> String {
        String.localizedStringWithFormat(NSLocalizedString(key, comment: ""), arg1, arg2)
    }

    public static func format(_ key: String, _ arg1: String, _ arg2: String, _ percent: Int) -> String {
        String.localizedStringWithFormat(NSLocalizedString(key, comment: ""), arg1, arg2, Int64(percent))
    }

    public static func percent(_ key: String, _ percent: Int) -> String {
        String.localizedStringWithFormat(NSLocalizedString(key, comment: ""), Int64(percent))
    }

    public static func count(_ key: String, _ count: Int) -> String {
        String.localizedStringWithFormat(NSLocalizedString(key, comment: ""), Int64(count))
    }

    public static func override(_ key: String) -> String {
        NSLocalizedString(key, tableName: "KomzOverrides", comment: "")
    }

    public static func overrideFormat(_ key: String, _ arg1: String) -> String {
        String.localizedStringWithFormat(NSLocalizedString(key, tableName: "KomzOverrides", comment: ""), arg1)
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

    public static func byteCount(_ bytes: Int64, locale: Locale = .current) -> String {
        ByteSizeFormatter.format(bytes, locale: locale)
    }
}

/// Resolves localized display names, badges, and descriptions for voice packs:
/// - Known catalog packs (`fr-fastconformer-115m-int8`, `fr-parakeet-tdt-0.6b-v3-int8`)
///   use the shared design-system strings (`packs.light.*`, `packs.pro.*`).
/// - Other/future packs use the catalog `names` map (`{"fr": ..., "en": ...}`),
///   falling back to `name`.
public enum PackDisplayHelper {
    public static let lightPackID = "fr-fastconformer-115m-int8"
    public static let proPackID = "fr-parakeet-tdt-0.6b-v3-int8"

    public static func displayName(for pack: ModelPackDescriptor, locale: Locale = .current) -> String {
        switch pack.id {
        case lightPackID:
            return KomzStrings.text("packs.light.name")
        case proPackID:
            return KomzStrings.text("packs.pro.name")
        default:
            return pack.localizedName(for: locale)
        }
    }

    public static func displayName(for installed: InstalledModelPack, locale: Locale = .current) -> String {
        displayName(packID: installed.id, config: installed.config, locale: locale)
    }

    public static func displayName(packID: String, config: ModelPackConfig?, locale: Locale = .current) -> String {
        switch packID {
        case lightPackID:
            return KomzStrings.text("packs.light.name")
        case proPackID:
            return KomzStrings.text("packs.pro.name")
        default:
            return config?.localizedName(for: locale) ?? packID
        }
    }

    public static func fullDisplayName(for pack: ModelPackDescriptor, locale: Locale = .current) -> String {
        switch pack.id {
        case lightPackID:
            return KomzStrings.text("packs.light.full_name")
        case proPackID:
            return KomzStrings.text("packs.pro.full_name")
        default:
            return pack.localizedName(for: locale)
        }
    }

    public static func fullDisplayName(packID: String, config: ModelPackConfig?, locale: Locale = .current) -> String {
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
