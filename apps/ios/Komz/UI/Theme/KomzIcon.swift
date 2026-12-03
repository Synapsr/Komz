import SwiftUI

public enum KomzGlyph: String, Sendable {
    case arrowLeft = "ph-arrow-left"
    case caretRight = "ph-caret-right"
    case check = "ph-check"
    case clockCounterClockwise = "ph-clock-counter-clockwise"
    case clockCounterClockwiseFill = "ph-clock-counter-clockwise-fill"
    case cloudSlash = "ph-cloud-slash"
    case copy = "ph-copy"
    case downloadSimple = "ph-download-simple"
    case export = "ph-export"
    case fileArrowUp = "ph-file-arrow-up"
    case fileX = "ph-file-x"
    case folderOpen = "ph-folder-open"
    case gearSix = "ph-gear-six"
    case gearSixFill = "ph-gear-six-fill"
    case hardDrive = "ph-hard-drive"
    case info = "ph-info"
    case microphone = "ph-microphone"
    case microphoneFill = "ph-microphone-fill"
    case microphoneSlash = "ph-microphone-slash"
    case pause = "ph-pause"
    case play = "ph-play"
    case plus = "ph-plus"
    case shieldCheck = "ph-shield-check"
    case thumbsDown = "ph-thumbs-down"
    case thumbsUp = "ph-thumbs-up"
    case trash = "ph-trash"
    case warningCircle = "ph-warning-circle"
    case wifiHigh = "ph-wifi-high"
    case x = "ph-x"
}

public struct KomzIcon: View {
    private let glyph: KomzGlyph
    private let size: CGFloat

    public init(_ glyph: KomzGlyph, size: CGFloat = KomzTheme.Sizes.iconMd) {
        self.glyph = glyph
        self.size = size
    }

    public var body: some View {
        Image(glyph.rawValue)
            .renderingMode(.template)
            .resizable()
            .scaledToFit()
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}
