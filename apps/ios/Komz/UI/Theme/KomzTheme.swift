import SwiftUI

public enum KomzTheme {
    /// Deep blue brand accent (#1E4E8C) with strong AA contrast.
    public static let accent = Color(red: 0x1E / 255.0, green: 0x4E / 255.0, blue: 0x8C / 255.0)
    public static let recordingRed = Color(red: 0xC6 / 255.0, green: 0x28 / 255.0, blue: 0x28 / 255.0)
    public static let cardCornerRadius: CGFloat = 18
    public static let standardPadding: CGFloat = 20

    public static func formatDuration(seconds: TimeInterval) -> String {
        let totalSeconds = max(0, Int(seconds.rounded(.down)))
        let minutes = totalSeconds / 60
        let secs = totalSeconds % 60
        return String(format: "%02d:%02d", minutes, secs)
    }

    public static func formatByteCount(_ bytes: Int64) -> String {
        ByteCountFormatter.string(fromByteCount: bytes, countStyle: .file)
    }
}
