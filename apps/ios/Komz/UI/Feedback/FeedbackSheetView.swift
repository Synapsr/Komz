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
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space5) {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                        Text(KomzStrings.text("feedback.sheet.subtitle"))
                            .font(KomzTheme.Typography.body)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)

                        Picker(KomzStrings.text("feedback.prompt"), selection: $rating) {
                            Text(KomzStrings.text("feedback.thumb_up"))
                                .tag(FeedbackRating.good)
                            Text(KomzStrings.text("feedback.thumb_down"))
                                .tag(FeedbackRating.bad)
                        }
                        .pickerStyle(.segmented)
                        .accessibilityIdentifier("feedback_rating_picker")
                    }

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                        Text(KomzStrings.text("feedback.correct_text.label"))
                            .font(KomzTheme.Typography.headline)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                        TextEditor(text: $correctedText)
                            .frame(minHeight: KomzTheme.Spacing.space16 * 1.75)
                            .font(KomzTheme.Typography.body)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .padding(KomzTheme.Spacing.space3)
                            .scrollContentBackground(.hidden)
                            .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                            .overlay(
                                RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                                    .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1.5)
                            )
                            .accessibilityIdentifier("feedback_corrected_text_editor")
                    }

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                        Toggle(isOn: $consentAccepted) {
                            Text(KomzStrings.text("feedback.consent.label"))
                                .font(KomzTheme.Typography.callout)
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                        .tint(KomzTheme.Colors.accent)
                        .accessibilityLabel(KomzStrings.text("a11y.consent_checkbox"))
                        .accessibilityIdentifier("feedback_consent_toggle")

                        Button {
                            showPrivacySheet = true
                        } label: {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                Image(systemName: "checkmark.shield")
                                Text(KomzStrings.text("feedback.consent.privacy_link"))
                                    .underline()
                            }
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.accent)
                            .frame(minHeight: KomzTheme.Sizes.minTouchTarget, alignment: .leading)
                        }
                        .buttonStyle(.plain)
                    }
                    .padding(KomzTheme.Spacing.space4)
                    .background(
                        consentAccepted ? KomzTheme.Colors.accentSubtle : KomzTheme.Colors.surface,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                            .stroke(
                                consentAccepted ? KomzTheme.Colors.accent : KomzTheme.Colors.controlBorder,
                                lineWidth: 1.5
                            )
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
                .padding(KomzTheme.Sizes.cardPadding)
            }
            .background(KomzTheme.Colors.background)
            .safeAreaInset(edge: .bottom, spacing: KomzTheme.Spacing.space0) {
                feedbackActionBar
            }
            .navigationTitle(
                rating == .good
                    ? KomzStrings.text("feedback.sheet.title_good")
                    : KomzStrings.text("feedback.sheet.title_bad")
            )
            .navigationBarTitleDisplayMode(.inline)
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
            }
        }
        .presentationDragIndicator(.visible)
    }

    /// Stacked full-width action pair on phones (primary on top, cancel below) so French labels
    /// such as "Enregistrer en local" never wrap; side-by-side (cancel left, primary right) on regular width.
    private var feedbackActionBar: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            Divider()
                .overlay(KomzTheme.Colors.border)

            Group {
                if horizontalSizeClass == .regular {
                    HStack(spacing: KomzTheme.Spacing.space3) {
                        cancelButton
                        primarySubmitButton
                    }
                } else {
                    VStack(spacing: KomzTheme.Spacing.space3) {
                        primarySubmitButton
                        cancelButton
                    }
                }
            }
            .padding(.horizontal, KomzTheme.Sizes.cardPadding)
            .padding(.top, KomzTheme.Spacing.space3)
            .padding(.bottom, KomzTheme.Spacing.space4)
        }
        .background(KomzTheme.Colors.background)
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
                    .font(KomzTheme.Typography.headline)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
                }
                Spacer()
            }
            .frame(maxWidth: .infinity)
            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
            .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
        }
        .buttonStyle(.plain)
        .disabled(isSubmitting)
        .accessibilityIdentifier("feedback_submit_button")
    }

    private var cancelButton: some View {
        Button {
            dismiss()
        } label: {
            Text(KomzStrings.text("feedback.cancel"))
                .font(KomzTheme.Typography.headline)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .frame(maxWidth: .infinity)
                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                .overlay(
                    RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                        .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1.5)
                )
        }
        .buttonStyle(.plain)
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
