// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json
// Regenerate with: pnpm --dir design build

import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

public enum KomzTheme {
    public enum Colors {
        public static let accent = KomzTheme.adaptiveColor(light: 0x1E4E8C, dark: 0x7BB3F5)
        public static let accentHover = KomzTheme.adaptiveColor(light: 0x173D70, dark: 0x9AC6F8)
        public static let accentSubtle = KomzTheme.adaptiveColor(light: 0xE6EFFA, dark: 0x1A3861)
        public static let textOnAccent = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x071529)
        public static let textOnAccentSubtle = KomzTheme.adaptiveColor(light: 0x143561, dark: 0xDDEAF8)
        public static let background = KomzTheme.adaptiveColor(light: 0xF7F9FC, dark: 0x0E131A)
        public static let surface = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x161E29)
        public static let surfaceVariant = KomzTheme.adaptiveColor(light: 0xEAF0F6, dark: 0x202B3A)
        public static let border = KomzTheme.adaptiveColor(light: 0xD3DDE8, dark: 0x324155)
        public static let borderStrong = KomzTheme.adaptiveColor(light: 0x6C819A, dark: 0x6E85A3)
        public static let controlBorder = KomzTheme.adaptiveColor(light: 0x6C819A, dark: 0x6E85A3)
        public static let textPrimary = KomzTheme.adaptiveColor(light: 0x111B27, dark: 0xF1F5FA)
        public static let textSecondary = KomzTheme.adaptiveColor(light: 0x44556B, dark: 0xA6B7CC)
        public static let recording = KomzTheme.adaptiveColor(light: 0xC43425, dark: 0xF47A6B)
        public static let recordingHover = KomzTheme.adaptiveColor(light: 0xA6281B, dark: 0xF7968A)
        public static let recordingSubtle = KomzTheme.adaptiveColor(light: 0xFDECE9, dark: 0x441814)
        public static let textOnRecording = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x1E0705)
        public static let textOnRecordingSubtle = KomzTheme.adaptiveColor(light: 0x8F1F14, dark: 0xFAD4CE)
        public static let success = KomzTheme.adaptiveColor(light: 0x176B3E, dark: 0x5ED492)
        public static let successSubtle = KomzTheme.adaptiveColor(light: 0xE6F5EC, dark: 0x113823)
        public static let textOnSuccess = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x062414)
        public static let textOnSuccessSubtle = KomzTheme.adaptiveColor(light: 0x0E4D2B, dark: 0xCCF2DC)
        public static let warning = KomzTheme.adaptiveColor(light: 0x8A4F00, dark: 0xF0B64D)
        public static let warningSubtle = KomzTheme.adaptiveColor(light: 0xFEF3DC, dark: 0x3E2A09)
        public static let textOnWarning = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x241602)
        public static let textOnWarningSubtle = KomzTheme.adaptiveColor(light: 0x6B3C00, dark: 0xFCE6BA)
        public static let danger = KomzTheme.adaptiveColor(light: 0xB52622, dark: 0xF57B74)
        public static let dangerSubtle = KomzTheme.adaptiveColor(light: 0xFDEBEB, dark: 0x471614)
        public static let textOnDanger = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x240605)
        public static let textOnDangerSubtle = KomzTheme.adaptiveColor(light: 0x8A1916, dark: 0xFBD5D2)
        public static let focusRing = KomzTheme.adaptiveColor(light: 0x1E4E8C, dark: 0x7BB3F5)
        public static let meterInactive = KomzTheme.adaptiveColor(light: 0xD3DDE8, dark: 0x324155)
        public static let meterActive = KomzTheme.adaptiveColor(light: 0x1E4E8C, dark: 0x7BB3F5)
        public static let meterPeak = KomzTheme.adaptiveColor(light: 0xC43425, dark: 0xF47A6B)
        public static let scrim = KomzTheme.adaptiveColor(light: 0x111B27, lightAlpha: 0.4196, dark: 0x000000, darkAlpha: 0.6392)

        // Brand scale (#1E4E8C primary anchor)
        public static let brand50 = KomzTheme.fixedColor(hex: 0xEFF5FC)
        public static let brand100 = KomzTheme.fixedColor(hex: 0xDDEAF8)
        public static let brand200 = KomzTheme.fixedColor(hex: 0xBBD4F1)
        public static let brand300 = KomzTheme.fixedColor(hex: 0x8CB6E8)
        public static let brand400 = KomzTheme.fixedColor(hex: 0x5D96DC)
        public static let brand500 = KomzTheme.fixedColor(hex: 0x3370BD)
        public static let brand600 = KomzTheme.fixedColor(hex: 0x1E4E8C)
        public static let brand700 = KomzTheme.fixedColor(hex: 0x173D70)
        public static let brand800 = KomzTheme.fixedColor(hex: 0x123059)
        public static let brand900 = KomzTheme.fixedColor(hex: 0x0D2240)
        public static let brand950 = KomzTheme.fixedColor(hex: 0x071529)
    }

    public enum Typography {
        // Built on native system text styles so Dynamic Type scales automatically.
        public static let display: Font = .system(.largeTitle, design: .default).weight(.bold)
        public static let title: Font = .system(.title2, design: .default).weight(.bold)
        public static let headline: Font = .system(.headline, design: .default).weight(.semibold)
        public static let body: Font = .system(.body, design: .default).weight(.regular)
        public static let callout: Font = .system(.callout, design: .default).weight(.medium)
        public static let caption: Font = .system(.footnote, design: .default).weight(.regular)
        public static let timer: Font = .system(.title2, design: .default).weight(.semibold).monospacedDigit()
    }

    public enum Spacing {
        public static let space0: CGFloat = 0
        public static let space1: CGFloat = 4
        public static let space2: CGFloat = 8
        public static let space3: CGFloat = 12
        public static let space4: CGFloat = 16
        public static let space5: CGFloat = 20
        public static let space6: CGFloat = 24
        public static let space8: CGFloat = 32
        public static let space10: CGFloat = 40
        public static let space12: CGFloat = 48
        public static let space16: CGFloat = 64
    }

    public enum Radius {
        public static let none: CGFloat = 0
        public static let sm: CGFloat = 8
        public static let md: CGFloat = 12
        public static let lg: CGFloat = 16
        public static let xl: CGFloat = 24
        public static let full: CGFloat = 9999
    }

    public enum Sizes {
        public static let recordButton: CGFloat = 96
        public static let recordButtonStop: CGFloat = 32
        public static let recordButtonRing: CGFloat = 116
        public static let minTouchTarget: CGFloat = 48
        public static let buttonHeight: CGFloat = 52
        public static let levelMeterHeight: CGFloat = 48
        public static let levelMeterBarWidth: CGFloat = 6
        public static let levelMeterBarGap: CGFloat = 4
        public static let cardPadding: CGFloat = 20
        public static let sheetMaxWidth: CGFloat = 520
        public static let sheetHandleWidth: CGFloat = 36
        public static let sheetHandleHeight: CGFloat = 4
        public static let maxContentWidthDesktop: CGFloat = 720
        public static let progressBarHeight: CGFloat = 8
        public static let iconSm: CGFloat = 18
        public static let iconMd: CGFloat = 24
        public static let iconLg: CGFloat = 32
    }

    public enum Motion {
        // Duration constants in seconds. Respect @Environment(\.accessibilityReduceMotion).
        public static let instant: Double = 0.000
        public static let fast: Double = 0.150
        public static let normal: Double = 0.250
        public static let slow: Double = 0.400
        public static let pulse: Double = 1.400
    }

    private static func fixedColor(hex: UInt32, alpha: Double = 1.0) -> Color {
        Color(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0,
            opacity: alpha
        )
    }

    private static func adaptiveColor(
        light: UInt32,
        lightAlpha: Double = 1.0,
        dark: UInt32,
        darkAlpha: Double = 1.0
    ) -> Color {
        #if canImport(UIKit)
        return Color(uiColor: UIColor { traits in
            let isDark = traits.userInterfaceStyle == .dark
            let hex = isDark ? dark : light
            let alpha = isDark ? darkAlpha : lightAlpha
            return UIColor(
                red: CGFloat((hex >> 16) & 0xFF) / 255.0,
                green: CGFloat((hex >> 8) & 0xFF) / 255.0,
                blue: CGFloat(hex & 0xFF) / 255.0,
                alpha: CGFloat(alpha)
            )
        })
        #elseif canImport(AppKit)
        return Color(nsColor: NSColor(name: nil) { appearance in
            let isDark = appearance.bestMatch(from: [.darkAqua, .aqua]) == .darkAqua
            let hex = isDark ? dark : light
            let alpha = isDark ? darkAlpha : lightAlpha
            return NSColor(
                srgbRed: CGFloat((hex >> 16) & 0xFF) / 255.0,
                green: CGFloat((hex >> 8) & 0xFF) / 255.0,
                blue: CGFloat(hex & 0xFF) / 255.0,
                alpha: CGFloat(alpha)
            )
        })
        #else
        return fixedColor(hex: light, alpha: lightAlpha)
        #endif
    }
}
