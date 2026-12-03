// GENERATED FILE — DO NOT EDIT DIRECTLY.
// Source: design/tokens.json
// Regenerate with: pnpm --dir design build

import CoreText
import SwiftUI
#if canImport(UIKit)
import UIKit
#elseif canImport(AppKit)
import AppKit
#endif

public enum KomzTheme {
    public enum Colors {
        public static let accent = KomzTheme.adaptiveColor(light: 0x0A0A0B, dark: 0xFFFFFF)
        public static let accentHover = KomzTheme.adaptiveColor(light: 0x262629, dark: 0xE5E5EA)
        public static let accentSubtle = KomzTheme.adaptiveColor(light: 0xF4F4F4, dark: 0x232326)
        public static let textOnAccent = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x141416)
        public static let textOnAccentSubtle = KomzTheme.adaptiveColor(light: 0x0A0A0B, dark: 0xFFFFFF)
        public static let background = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x141416)
        public static let surface = KomzTheme.adaptiveColor(light: 0xFBFBFB, dark: 0x1B1B1E)
        public static let surfaceVariant = KomzTheme.adaptiveColor(light: 0xF4F4F4, dark: 0x232326)
        public static let surfacePressed = KomzTheme.adaptiveColor(light: 0xE7E7E7, dark: 0x2C2C30)
        public static let border = KomzTheme.adaptiveColor(light: 0xECECEE, dark: 0x27272B)
        public static let borderStrong = KomzTheme.adaptiveColor(light: 0x76767C, dark: 0x7A7A82)
        public static let controlBorder = KomzTheme.adaptiveColor(light: 0x76767C, dark: 0x7A7A82)
        public static let textPrimary = KomzTheme.adaptiveColor(light: 0x0A0A0B, dark: 0xFFFFFF)
        public static let textSecondary = KomzTheme.adaptiveColor(light: 0x636369, dark: 0xA1A1A6)
        public static let signature = KomzTheme.adaptiveColor(light: 0x0F766E, dark: 0x2DD4BF)
        public static let signatureMid = KomzTheme.adaptiveColor(light: 0x14B8A6, dark: 0x14B8A6)
        public static let signatureMist = KomzTheme.adaptiveColor(light: 0x99E6D8, dark: 0x5EEAD4)
        public static let signatureSand = KomzTheme.adaptiveColor(light: 0xF0D5B8, dark: 0xE7CAA6)
        public static let textOnSignature = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x06211E)
        public static let recording = KomzTheme.adaptiveColor(light: 0x0F766E, dark: 0x2DD4BF)
        public static let recordingHover = KomzTheme.adaptiveColor(light: 0x0B5C56, dark: 0x5EEAD4)
        public static let recordingSubtle = KomzTheme.adaptiveColor(light: 0xE6F6F3, dark: 0x0E3330)
        public static let textOnRecording = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x06211E)
        public static let textOnRecordingSubtle = KomzTheme.adaptiveColor(light: 0x0B534D, dark: 0xB5F5EB)
        public static let recordingDot = KomzTheme.adaptiveColor(light: 0xD9383E, dark: 0xFF6B6B)
        public static let success = KomzTheme.adaptiveColor(light: 0x16794B, dark: 0x4CD495)
        public static let successSubtle = KomzTheme.adaptiveColor(light: 0xE7F6EE, dark: 0x113525)
        public static let textOnSuccess = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x062114)
        public static let textOnSuccessSubtle = KomzTheme.adaptiveColor(light: 0x0E5434, dark: 0xC7F5DE)
        public static let warning = KomzTheme.adaptiveColor(light: 0x9A5800, dark: 0xF0B94D)
        public static let warningSubtle = KomzTheme.adaptiveColor(light: 0xFEF4E0, dark: 0x3A290B)
        public static let textOnWarning = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x241702)
        public static let textOnWarningSubtle = KomzTheme.adaptiveColor(light: 0x6B3D00, dark: 0xFDE8BC)
        public static let danger = KomzTheme.adaptiveColor(light: 0xC92A2A, dark: 0xF57670)
        public static let dangerSubtle = KomzTheme.adaptiveColor(light: 0xFDECEC, dark: 0x421716)
        public static let textOnDanger = KomzTheme.adaptiveColor(light: 0xFFFFFF, dark: 0x240605)
        public static let textOnDangerSubtle = KomzTheme.adaptiveColor(light: 0x8F1B1B, dark: 0xFBD5D2)
        public static let focusRing = KomzTheme.adaptiveColor(light: 0x0A0A0B, dark: 0xFFFFFF)
        public static let meterInactive = KomzTheme.adaptiveColor(light: 0xC7C7CC, dark: 0x46464C)
        public static let meterActive = KomzTheme.adaptiveColor(light: 0x0F766E, dark: 0x2DD4BF)
        public static let meterPeak = KomzTheme.adaptiveColor(light: 0x0D8A7E, dark: 0x5EEAD4)
        public static let scrim = KomzTheme.adaptiveColor(light: 0x0A0A0B, lightAlpha: 0.4, dark: 0x000000, darkAlpha: 0.6392)

        // Brand / signature scale (Breton sea-glass #0F766E anchor)
        public static let brand50 = KomzTheme.fixedColor(hex: 0xEFFAF7)
        public static let brand100 = KomzTheme.fixedColor(hex: 0xD4F4EC)
        public static let brand200 = KomzTheme.fixedColor(hex: 0x99E6D8)
        public static let brand300 = KomzTheme.fixedColor(hex: 0x5EEAD4)
        public static let brand400 = KomzTheme.fixedColor(hex: 0x2DD4BF)
        public static let brand500 = KomzTheme.fixedColor(hex: 0x14B8A6)
        public static let brand600 = KomzTheme.fixedColor(hex: 0x0F766E)
        public static let brand700 = KomzTheme.fixedColor(hex: 0x0B5C56)
        public static let brand800 = KomzTheme.fixedColor(hex: 0x0A4643)
        public static let brand900 = KomzTheme.fixedColor(hex: 0x073131)
        public static let brand950 = KomzTheme.fixedColor(hex: 0x052020)
    }

    public enum Typography {
        // Uses bundled Allo (Round 0, OFL-1.1) when registered, falling back
        // gracefully to native system fonts. All styles scale with Dynamic Type.
        public static let display: Font = KomzTheme.Typography.allo(32, weight: .semibold, display: true, relativeTo: .largeTitle)
        public static let title: Font = KomzTheme.Typography.allo(24, weight: .semibold, display: true, relativeTo: .title2)
        public static let headline: Font = KomzTheme.Typography.allo(18, weight: .semibold, display: false, relativeTo: .headline)
        public static let transcript: Font = KomzTheme.Typography.allo(20, weight: .regular, display: false, relativeTo: .title3)
        public static let body: Font = KomzTheme.Typography.allo(17, weight: .regular, display: false, relativeTo: .body)
        public static let callout: Font = KomzTheme.Typography.allo(15, weight: .medium, display: false, relativeTo: .callout)
        public static let caption: Font = KomzTheme.Typography.allo(13, weight: .regular, display: false, relativeTo: .footnote)
        public static let timer: Font = KomzTheme.Typography.allo(28, weight: .semibold, display: true, relativeTo: .title2).monospacedDigit()

        /// Register bundled AlloRound0.woff2 once per process (if present in Bundle.main).
        @discardableResult
        public static func registerFonts() -> Bool {
            fontsRegistered
        }

        public static func allo(
            _ size: CGFloat,
            weight: Font.Weight = .regular,
            display: Bool = false,
            relativeTo style: Font.TextStyle
        ) -> Font {
            if registerFonts() {
                let cut: String
                switch weight {
                case .medium: cut = "Medium"
                case .semibold: cut = "SemiBold"
                case .bold, .heavy, .black: cut = "Bold"
                default: cut = "Regular"
                }
                return Font.custom("AlloVariable-\(display ? "Display" : "")\(cut)", size: size, relativeTo: style)
            }
            return .system(style, design: .default).weight(weight)
        }

        private static let fontsRegistered: Bool = {
            guard let url = Bundle.main.url(forResource: "AlloRound0", withExtension: "woff2") else {
                return false
            }
            return CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }()
    }

    public enum Tracking {
        public static let display: CGFloat = -1.12
        public static let title: CGFloat = -0.67
        public static let headline: CGFloat = -0.27
        public static let transcript: CGFloat = -0.16
        public static let timer: CGFloat = -0.84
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
        public static let xs: CGFloat = 8
        public static let sm: CGFloat = 12
        public static let md: CGFloat = 18
        public static let lg: CGFloat = 28
        public static let xl: CGFloat = 35
        public static let full: CGFloat = 9999
    }

    public enum Sizes {
        public static let recordButton: CGFloat = 96
        public static let recordButtonIdle: CGFloat = 104
        public static let recordButtonStop: CGFloat = 26
        public static let recordButtonRing: CGFloat = 148
        public static let minTouchTarget: CGFloat = 48
        public static let buttonHeight: CGFloat = 52
        public static let levelMeterHeight: CGFloat = 44
        public static let levelMeterBarWidth: CGFloat = 5
        public static let levelMeterBarGap: CGFloat = 5
        public static let cardPadding: CGFloat = 20
        public static let sheetMaxWidth: CGFloat = 500
        public static let sheetHandleWidth: CGFloat = 36
        public static let sheetHandleHeight: CGFloat = 4
        public static let maxContentWidthDesktop: CGFloat = 640
        public static let progressBarHeight: CGFloat = 6
        public static let iconSm: CGFloat = 19
        public static let iconMd: CGFloat = 22
        public static let iconLg: CGFloat = 34
    }

    public enum Motion {
        // Duration constants in seconds. Respect @Environment(\.accessibilityReduceMotion).
        public static let instant: Double = 0.000
        public static let fast: Double = 0.200
        public static let normal: Double = 0.250
        public static let slow: Double = 0.360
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
