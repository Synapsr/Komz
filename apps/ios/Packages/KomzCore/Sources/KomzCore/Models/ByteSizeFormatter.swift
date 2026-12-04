import Foundation

/// Formats byte counts using decimal SI units (base 1000) matching Komz Android & Desktop:
/// - Bytes below 1,000: integer bytes (`344 o` / `344 B`)
/// - Values >= 100 in a unit: no decimal places (`107 Mo`, `671 Mo`, `107 MB`, `671 MB`)
/// - Values < 100 in a unit: one decimal place with locale-aware separator (`68,7 Go`, `68.7 GB`)
public enum ByteSizeFormatter {
    private static let frenchUnits = ["o", "ko", "Mo", "Go", "To"]
    private static let englishUnits = ["B", "KB", "MB", "GB", "TB"]

    public static func format(_ bytes: Int64, locale: Locale = .current) -> String {
        let safeBytes = max(0, bytes)
        let units = unitSymbols(for: locale)

        if safeBytes < 1_000 {
            return "\(safeBytes) \(units[0])"
        }

        var value = Double(safeBytes) / 1_000.0
        var unitIndex = 1

        while value >= 1_000.0 && unitIndex < units.count - 1 {
            value /= 1_000.0
            unitIndex += 1
        }

        let fractionDigits: Int
        if value >= 100.0 {
            let roundedInt = value.rounded()
            if roundedInt >= 1_000.0 && unitIndex < units.count - 1 {
                value = roundedInt / 1_000.0
                unitIndex += 1
                fractionDigits = 1
            } else {
                value = roundedInt
                fractionDigits = 0
            }
        } else {
            let roundedTenth = (value * 10.0).rounded() / 10.0
            if roundedTenth >= 100.0 {
                value = roundedTenth
                fractionDigits = 0
            } else {
                value = roundedTenth
                fractionDigits = 1
            }
        }

        let formatter = NumberFormatter()
        formatter.locale = locale
        formatter.numberStyle = .decimal
        formatter.usesGroupingSeparator = false
        formatter.minimumFractionDigits = fractionDigits
        formatter.maximumFractionDigits = fractionDigits
        formatter.roundingMode = .halfUp

        let formattedNumber = formatter.string(from: NSNumber(value: value)) ?? "\(value)"
        return "\(formattedNumber) \(units[unitIndex])"
    }

    private static func unitSymbols(for locale: Locale) -> [String] {
        let code = locale.language.languageCode?.identifier.lowercased()
        if code == "fr" || code == "br" {
            return frenchUnits
        }
        return englishUnits
    }
}
