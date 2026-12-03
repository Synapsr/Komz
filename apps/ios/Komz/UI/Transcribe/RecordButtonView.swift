import SwiftUI

struct RecordButtonView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.colorScheme) private var colorScheme

    let isRecording: Bool
    let isProcessing: Bool
    let isDisabled: Bool
    let audioLevel: Float
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            ZStack {
                if isRecording {
                    KomzSkyAtmosphereView(
                        intensity: Double(audioLevel),
                        grain: 0.052,
                        vignette: 1.0,
                        fallbackLightAsset: "komz-sky-halo-light",
                        fallbackDarkAsset: "komz-sky-halo-dark"
                    )
                    .frame(
                        width: KomzTheme.Sizes.recordButtonRing,
                        height: KomzTheme.Sizes.recordButtonRing
                    )
                    .clipShape(Circle())
                    .scaleEffect(!reduceMotion ? (1.0 + CGFloat(audioLevel) * 0.06) : 1.0)
                    .animation(
                        reduceMotion ? nil : .timingCurve(0.16, 1, 0.3, 1, duration: KomzTheme.Motion.fast),
                        value: audioLevel
                    )
                    .accessibilityHidden(true)
                } else if !isProcessing {
                    Circle()
                        .stroke(KomzTheme.Colors.border, lineWidth: 1)
                        .frame(width: 144, height: 144)
                        .accessibilityHidden(true)
                }

                if isProcessing {
                    Circle()
                        .fill(KomzTheme.Colors.surfaceVariant)
                        .frame(
                            width: KomzTheme.Sizes.recordButton,
                            height: KomzTheme.Sizes.recordButton
                        )
                    ProgressView()
                        .tint(KomzTheme.Colors.accent)
                        .controlSize(.large)
                } else if isRecording {
                    Circle()
                        .fill(KomzTheme.Colors.signature)
                        .frame(
                            width: KomzTheme.Sizes.recordButton,
                            height: KomzTheme.Sizes.recordButton
                        )
                        .shadow(
                            color: KomzTheme.Colors.signature.opacity(colorScheme == .dark ? 0.32 : 0.24),
                            radius: 16,
                            x: 0,
                            y: 6
                        )

                    RoundedRectangle(cornerRadius: 7, style: .continuous)
                        .fill(KomzTheme.Colors.textOnSignature)
                        .frame(
                            width: KomzTheme.Sizes.recordButtonStop,
                            height: KomzTheme.Sizes.recordButtonStop
                        )
                } else {
                    Circle()
                        .fill(KomzTheme.Colors.accent)
                        .frame(
                            width: KomzTheme.Sizes.recordButtonIdle,
                            height: KomzTheme.Sizes.recordButtonIdle
                        )
                        .shadow(
                            color: Color.black.opacity(colorScheme == .dark ? 0.25 : 0.14),
                            radius: 18,
                            x: 0,
                            y: 8
                        )

                    KomzIcon(.microphoneFill, size: KomzTheme.Sizes.iconLg)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                }
            }
            .frame(
                width: KomzTheme.Sizes.recordButtonRing,
                height: KomzTheme.Sizes.recordButtonRing
            )
            .contentShape(Circle())
        }
        .buttonStyle(KomzPressButtonStyle())
        .disabled(isDisabled)
        .opacity(isDisabled ? 0.5 : 1.0)
        .accessibilityLabel(accessibilityLabelText)
        .accessibilityIdentifier("main_record_button")
    }

    private var accessibilityLabelText: String {
        if isProcessing {
            return KomzStrings.text("a11y.record_button_processing")
        }
        return isRecording
            ? KomzStrings.text("a11y.record_button_stop")
            : KomzStrings.text("a11y.record_button_start")
    }
}
