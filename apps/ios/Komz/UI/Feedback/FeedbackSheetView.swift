import KomzCore
import SwiftUI

/// One-time privacy consent sheet shown only on the very first 👍 / 👎 tap.
/// Once accepted, consent is persisted in `UserDefaults` (toggleable anytime in Settings)
/// and subsequent 👍 / 👎 taps send immediately in 1 tap.
struct FeedbackConsentSheetView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    let rating: FeedbackRating
    let onAccept: () -> Void
    let onDecline: () -> Void

    @State private var showPrivacySheet: Bool = false

    var body: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
                ZStack {
                    Circle()
                        .fill(KomzTheme.Colors.recordingSubtle)
                        .frame(width: 44, height: 44)
                    KomzIcon(.shieldCheck, size: 22)
                        .foregroundStyle(KomzTheme.Colors.signature)
                }
                .accessibilityHidden(true)

                Text(KomzStrings.override("feedback.consent.sheet_title"))
                    .font(KomzTheme.Typography.title)
                    .tracking(KomzTheme.Tracking.title)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .lineLimit(2)

                Spacer()

                Button {
                    onDecline()
                    dismiss()
                } label: {
                    KomzIcon(.x, size: KomzTheme.Sizes.iconSm)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.close_sheet"))
                .accessibilityIdentifier("feedback_consent_close_button")
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space3)

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    Text(KomzStrings.override("feedback.consent.sheet_body"))
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .lineSpacing(4)
                        .fixedSize(horizontal: false, vertical: true)

                    Button {
                        showPrivacySheet = true
                    } label: {
                        Text(KomzStrings.text("feedback.consent.privacy_link"))
                            .underline()
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.medium)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .frame(minHeight: 36, alignment: .leading)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("feedback_consent_privacy_link")
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space1)
                .padding(.bottom, KomzTheme.Spacing.space4)
            }

            consentActionBar
        }
        .background(KomzTheme.Colors.surface.ignoresSafeArea())
        .sheet(isPresented: $showPrivacySheet) {
            NavigationStack {
                PrivacyView()
                    .toolbar {
                        ToolbarItem(placement: .confirmationAction) {
                            Button(KomzStrings.text("privacy.close")) {
                                showPrivacySheet = false
                            }
                        }
                    }
            }
            .presentationCornerRadius(KomzTheme.Radius.lg)
            .preferredColorScheme(appState.appearance.colorScheme)
        }
    }

    private var consentActionBar: some View {
        Group {
            if horizontalSizeClass == .regular {
                HStack(spacing: KomzTheme.Spacing.space3) {
                    declineButton
                    acceptButton
                }
            } else {
                VStack(spacing: KomzTheme.Spacing.space2 + 2) {
                    acceptButton
                    declineButton
                }
            }
        }
        .padding(.horizontal, KomzTheme.Spacing.space5)
        .padding(.top, KomzTheme.Spacing.space3)
        .padding(.bottom, KomzTheme.Spacing.space4)
        .background(KomzTheme.Colors.surface)
    }

    private var acceptButton: some View {
        Button {
            onAccept()
            dismiss()
        } label: {
            Text(KomzStrings.override("feedback.consent.accept_and_send"))
                .font(KomzTheme.Typography.callout)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                .lineLimit(1)
                .minimumScaleFactor(0.85)
                .frame(maxWidth: .infinity)
                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                .background(KomzTheme.Colors.accent, in: Capsule())
        }
        .buttonStyle(KomzPressButtonStyle())
        .accessibilityIdentifier("feedback_consent_accept_button")
    }

    private var declineButton: some View {
        Button {
            onDecline()
            dismiss()
        } label: {
            Text(KomzStrings.override("feedback.consent.not_now"))
                .font(KomzTheme.Typography.callout)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .frame(maxWidth: .infinity)
                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                .background(KomzTheme.Colors.surfaceVariant, in: Capsule())
        }
        .buttonStyle(KomzPressButtonStyle())
        .accessibilityIdentifier("feedback_consent_decline_button")
    }
}

/// Optional text correction sheet opened only when the user taps "Corriger le texte"
/// after their negative rating has already been sent in 1 tap.
struct FeedbackCorrectionSheetView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    let record: TranscriptionRecord?
    let transcript: String
    let audioSamples: [Float]?
    let onSubmitted: () -> Void

    @State private var correctedText: String
    @State private var isSubmitting: Bool = false
    @State private var errorMessage: String?

    init(
        record: TranscriptionRecord?,
        transcript: String,
        audioSamples: [Float]?,
        onSubmitted: @escaping () -> Void
    ) {
        self.record = record
        self.transcript = transcript
        self.audioSamples = audioSamples
        self.onSubmitted = onSubmitted
        _correctedText = State(initialValue: record?.correctedText ?? transcript)
    }

    private var canSubmit: Bool {
        !isSubmitting && !correctedText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    var body: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
                Text(KomzStrings.override("feedback.correction_sheet.title"))
                    .font(KomzTheme.Typography.title)
                    .tracking(KomzTheme.Tracking.title)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .lineLimit(2)

                Spacer()

                Button {
                    dismiss()
                } label: {
                    KomzIcon(.x, size: KomzTheme.Sizes.iconSm)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.close_sheet"))
                .accessibilityIdentifier("feedback_correction_close_button")
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space2)

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                        Text(KomzStrings.override("feedback.correction_sheet.label"))
                            .font(KomzTheme.Typography.caption)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)

                        TextEditor(text: $correctedText)
                            .frame(minHeight: 130)
                            .font(KomzTheme.Typography.body)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .padding(KomzTheme.Spacing.space3)
                            .scrollContentBackground(.hidden)
                            .background(
                                KomzTheme.Colors.surfaceVariant,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                                    .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1.5)
                            )
                            .accessibilityIdentifier("feedback_corrected_text_editor")
                    }

                    if let errorMessage {
                        Text(errorMessage)
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.danger)
                    }
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space2)
                .padding(.bottom, KomzTheme.Spacing.space5)
            }

            correctionActionBar
        }
        .background(KomzTheme.Colors.surface.ignoresSafeArea())
    }

    private var correctionActionBar: some View {
        Group {
            if horizontalSizeClass == .regular {
                HStack(spacing: KomzTheme.Spacing.space3) {
                    cancelButton
                    submitButton
                }
            } else {
                VStack(spacing: KomzTheme.Spacing.space2 + 2) {
                    submitButton
                    cancelButton
                }
            }
        }
        .padding(.horizontal, KomzTheme.Spacing.space5)
        .padding(.top, KomzTheme.Spacing.space3)
        .padding(.bottom, KomzTheme.Spacing.space4)
        .background(KomzTheme.Colors.surface)
    }

    private var submitButton: some View {
        Button {
            submitCorrection()
        } label: {
            HStack {
                Spacer()
                if isSubmitting {
                    ProgressView()
                        .tint(KomzTheme.Colors.textOnAccent)
                } else {
                    Text(KomzStrings.override("feedback.correction_sheet.send"))
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                }
                Spacer()
            }
            .frame(maxWidth: .infinity)
            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
            .background(KomzTheme.Colors.accent.opacity(canSubmit ? 1.0 : 0.45), in: Capsule())
        }
        .buttonStyle(KomzPressButtonStyle())
        .disabled(!canSubmit)
        .accessibilityIdentifier("feedback_correction_submit_button")
    }

    private var cancelButton: some View {
        Button {
            dismiss()
        } label: {
            Text(KomzStrings.text("feedback.cancel"))
                .font(KomzTheme.Typography.callout)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .frame(maxWidth: .infinity)
                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                .background(KomzTheme.Colors.surfaceVariant, in: Capsule())
        }
        .buttonStyle(KomzPressButtonStyle())
        .accessibilityIdentifier("feedback_correction_cancel_button")
    }

    private func submitCorrection() {
        isSubmitting = true
        errorMessage = nil

        Task {
            do {
                _ = try await appState.feedbackService.submitUsingStoredConsent(
                    historyItemID: record?.id,
                    rating: .bad,
                    transcript: transcript,
                    correctedText: correctedText,
                    audioSamples16kHz: audioSamples,
                    modelID: record?.modelId ?? appState.modelManager.activePack?.id ?? PackDisplayHelper.lightPackID,
                    modelVersion: record?.modelVersion ?? appState.modelManager.activePack?.config.version,
                    source: record?.source ?? .mic,
                    durationMs: record?.durationMs ?? WAVCodec.durationMilliseconds(sampleCount: audioSamples?.count ?? 0)
                )

                await appState.reloadHistory()
                isSubmitting = false
                onSubmitted()
                dismiss()
            } catch {
                isSubmitting = false
                errorMessage = error.localizedDescription
            }
        }
    }
}
