import SwiftUI

struct RecordButtonView: View {
    let isRecording: Bool
    let isDisabled: Bool
    let audioLevel: Float
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            ZStack {
                if isRecording {
                    Circle()
                        .fill(KomzTheme.recordingRed.opacity(0.18))
                        .frame(
                            width: 118 + CGFloat(audioLevel) * 34,
                            height: 118 + CGFloat(audioLevel) * 34
                        )
                        .animation(.easeOut(duration: 0.1), value: audioLevel)
                }

                Circle()
                    .fill(isRecording ? KomzTheme.recordingRed : KomzTheme.accent)
                    .frame(width: 108, height: 108)
                    .shadow(color: (isRecording ? KomzTheme.recordingRed : KomzTheme.accent).opacity(0.32), radius: 10, y: 4)

                if isRecording {
                    RoundedRectangle(cornerRadius: 8)
                        .fill(.white)
                        .frame(width: 34, height: 34)
                } else {
                    Image(systemName: "mic.fill")
                        .font(.system(size: 40, weight: .semibold))
                        .foregroundStyle(.white)
                }
            }
            .frame(width: 156, height: 156)
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .disabled(isDisabled)
        .opacity(isDisabled ? 0.5 : 1.0)
        .accessibilityLabel(
            isRecording
                ? String(localized: "transcribe.stop_recording")
                : String(localized: "transcribe.start_recording")
        )
        .accessibilityHint(
            isRecording
                ? String(localized: "transcribe.stop_recording.hint")
                : String(localized: "transcribe.start_recording.hint")
        )
        .accessibilityIdentifier("main_record_button")
    }
}
