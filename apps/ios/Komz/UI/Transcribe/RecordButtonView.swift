import SwiftUI

struct RecordButtonView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let isRecording: Bool
    let isProcessing: Bool
    let isDisabled: Bool
    let audioLevel: Float
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            ZStack {
                if isRecording {
                    Circle()
                        .fill(KomzTheme.Colors.recordingSubtle)
                        .overlay(
                            Circle()
                                .stroke(KomzTheme.Colors.recording, lineWidth: 2)
                        )
                        .frame(
                            width: KomzTheme.Sizes.recordButtonRing,
                            height: KomzTheme.Sizes.recordButtonRing
                        )
                        .scaleEffect(!reduceMotion ? (1.0 + CGFloat(audioLevel) * 0.12) : 1.0)
                        .animation(
                            reduceMotion ? nil : .easeOut(duration: KomzTheme.Motion.fast),
                            value: audioLevel
                        )
                }

                if isProcessing {
                    Circle()
                        .fill(KomzTheme.Colors.surfaceVariant)
                        .overlay(
                            Circle()
                                .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1.5)
                        )
                        .frame(
                            width: KomzTheme.Sizes.recordButton,
                            height: KomzTheme.Sizes.recordButton
                        )
                    ProgressView()
                        .tint(KomzTheme.Colors.accent)
                        .controlSize(.large)
                } else {
                    Circle()
                        .fill(isRecording ? KomzTheme.Colors.recording : KomzTheme.Colors.accent)
                        .frame(
                            width: KomzTheme.Sizes.recordButton,
                            height: KomzTheme.Sizes.recordButton
                        )

                    if isRecording {
                        RoundedRectangle(cornerRadius: KomzTheme.Radius.sm)
                            .fill(KomzTheme.Colors.textOnRecording)
                            .frame(
                                width: KomzTheme.Sizes.recordButtonStop,
                                height: KomzTheme.Sizes.recordButtonStop
                            )
                    } else {
                        Image(systemName: "mic.fill")
                            .resizable()
                            .scaledToFit()
                            .frame(width: KomzTheme.Sizes.iconLg, height: KomzTheme.Sizes.iconLg)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    }
                }
            }
            .frame(
                width: KomzTheme.Sizes.recordButtonRing,
                height: KomzTheme.Sizes.recordButtonRing
            )
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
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
