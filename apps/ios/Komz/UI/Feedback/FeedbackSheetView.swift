import KomzCore
import SwiftUI

struct FeedbackSheetView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass

    let record: TranscriptionRecord?
    let transcript: String
    let audioSamples: [Float]?

    @State private var rating: FeedbackRating
    @State private var correctedText: String
    @State private var consentAccepted: Bool = false
    @State private var isSubmitting: Bool = false
    @State private var errorMessage: String?
    @State private var showPrivacySheet: Bool = false

    init(
        initialRating: FeedbackRating,
        record: TranscriptionRecord?,
        transcript: String,
        audioSamples: [Float]?
    ) {
        self.record = record
        self.transcript = transcript
        self.audioSamples = audioSamples
        _rating = State(initialValue: initialRating)
        _correctedText = State(initialValue: record?.correctedText ?? transcript)
    }

    var body: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            sheetHeader

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space5) {
                    Text(KomzStrings.text("feedback.sheet.subtitle"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                        Text(KomzStrings.text("feedback.correct_text.label"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                        TextEditor(text: $correctedText)
                            .frame(minHeight: 112)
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

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                        Button {
                            consentAccepted.toggle()
                        } label: {
                            HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                                KomzCheckboxView(isChecked: consentAccepted)
                                    .padding(.top, 2)

                                Text(KomzStrings.text("feedback.consent.label"))
                                    .font(KomzTheme.Typography.callout)
                                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                                    .multilineTextAlignment(.leading)
                                    .fixedSize(horizontal: false, vertical: true)
                            }
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .contentShape(Rectangle())
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(KomzStrings.text("a11y.consent_checkbox"))
                        .accessibilityValue(consentAccepted ? "1" : "0")
                        .accessibilityAddTraits(consentAccepted ? [.isSelected] : [])
                        .accessibilityIdentifier("feedback_consent_toggle")

                        Button {
                            showPrivacySheet = true
                        } label: {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                KomzIcon(.shieldCheck, size: 17)
                                Text(KomzStrings.text("feedback.consent.privacy_link"))
                                    .underline()
                            }
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.medium)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .padding(.leading, 36)
                            .frame(minHeight: 44, alignment: .leading)
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(KomzTheme.Spacing.space4)
                    .background(
                        KomzTheme.Colors.surfaceVariant,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                    )

                    if !consentAccepted {
                        Text(KomzStrings.text("feedback.consent.local_note"))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    } else if !appState.feedbackService.isServerConfigured {
                        Text(KomzStrings.text("feedback.status.unconfigured_body"))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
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

            feedbackActionBar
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
        }
    }

    private var sheetHeader: some View {
        HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
            Text(
                rating == .good
                    ? KomzStrings.text("feedback.sheet.title_good")
                    : KomzStrings.text("feedback.sheet.title_bad")
            )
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
            .accessibilityIdentifier("feedback_close_button")
        }
        .padding(.horizontal, KomzTheme.Spacing.space5)
        .padding(.top, KomzTheme.Spacing.space5)
        .padding(.bottom, KomzTheme.Spacing.space2)
    }

    private var feedbackActionBar: some View {
        Group {
            if horizontalSizeClass == .regular {
                HStack(spacing: KomzTheme.Spacing.space3) {
                    cancelButton
                    primarySubmitButton
                }
            } else {
                VStack(spacing: KomzTheme.Spacing.space2 + 2) {
                    primarySubmitButton
                    cancelButton
                }
            }
        }
        .padding(.horizontal, KomzTheme.Spacing.space5)
        .padding(.top, KomzTheme.Spacing.space3)
        .padding(.bottom, KomzTheme.Spacing.space4)
        .background(KomzTheme.Colors.surface)
    }

    private var primarySubmitButton: some View {
        Button {
            submit()
        } label: {
            HStack {
                Spacer()
                if isSubmitting {
                    ProgressView()
                        .tint(KomzTheme.Colors.textOnAccent)
                } else {
                    Text(
                        consentAccepted
                            ? KomzStrings.text("feedback.send")
                            : KomzStrings.text("feedback.save_local")
                    )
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
            .background(KomzTheme.Colors.accent, in: Capsule())
        }
        .buttonStyle(KomzPressButtonStyle())
        .disabled(isSubmitting)
        .accessibilityIdentifier("feedback_submit_button")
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
        .accessibilityLabel(KomzStrings.text("a11y.close_sheet"))
        .accessibilityIdentifier("feedback_cancel_button")
    }

    private func submit() {
        isSubmitting = true
        errorMessage = nil

        Task {
            do {
                let result = try await appState.feedbackService.submitFeedback(
                    historyItemID: record?.id,
                    rating: rating,
                    transcript: transcript,
                    correctedText: correctedText,
                    consentAccepted: consentAccepted,
                    audioSamples16kHz: audioSamples,
                    modelID: record?.modelId ?? appState.modelManager.activePack?.id ?? "unknown",
                    modelVersion: record?.modelVersion ?? appState.modelManager.activePack?.config.version,
                    source: record?.source ?? .mic,
                    durationMs: record?.durationMs ?? WAVCodec.durationMilliseconds(sampleCount: audioSamples?.count ?? 0)
                )

                await appState.reloadHistory()

                switch result {
                case .savedLocallyOnly:
                    appState.showToast(KomzStrings.text("feedback.status.local_saved_title"))
                case .uploadedImmediately:
                    appState.showToast(KomzStrings.text("feedback.status.sent_title"))
                case .queuedOffline:
                    appState.showToast(KomzStrings.text("feedback.status.queued_title"))
                case .queuedServerNotConfigured:
                    appState.showToast(KomzStrings.text("feedback.status.unconfigured_title"))
                }

                isSubmitting = false
                dismiss()
            } catch {
                isSubmitting = false
                errorMessage = error.localizedDescription
            }
        }
    }
}
