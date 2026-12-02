import KomzCore
import SwiftUI

struct FeedbackSheetView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss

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
            Form {
                Section {
                    Picker(KomzStrings.text("feedback.prompt"), selection: $rating) {
                        Text(KomzStrings.text("feedback.thumb_up"))
                            .tag(FeedbackRating.good)
                        Text(KomzStrings.text("feedback.thumb_down"))
                            .tag(FeedbackRating.bad)
                    }
                    .pickerStyle(.segmented)
                    .accessibilityIdentifier("feedback_rating_picker")
                }

                Section(
                    header: Text(KomzStrings.text("feedback.correct_text.label")),
                    footer: Text(KomzStrings.text("feedback.sheet.subtitle"))
                ) {
                    TextEditor(text: $correctedText)
                        .frame(minHeight: KomzTheme.Spacing.space16 * 1.75)
                        .font(KomzTheme.Typography.body)
                        .accessibilityIdentifier("feedback_corrected_text_editor")
                }

                Section {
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
                            Image(systemName: "hand.raised")
                            Text(KomzStrings.text("feedback.consent.privacy_link"))
                        }
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.accent)
                    }
                } footer: {
                    if !consentAccepted {
                        Text(KomzStrings.text("feedback.consent.local_note"))
                    } else if !appState.feedbackService.isServerConfigured {
                        Text(KomzStrings.text("feedback.status.unconfigured_body"))
                    }
                }

                if let errorMessage {
                    Section {
                        Text(errorMessage)
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.danger)
                    }
                }

                Section {
                    Button {
                        submit()
                    } label: {
                        HStack {
                            Spacer()
                            if isSubmitting {
                                ProgressView()
                            } else {
                                Text(
                                    consentAccepted
                                        ? KomzStrings.text("feedback.send")
                                        : KomzStrings.text("feedback.save_local")
                                )
                                .font(KomzTheme.Typography.headline)
                                .foregroundStyle(KomzTheme.Colors.accent)
                            }
                            Spacer()
                        }
                        .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                    }
                    .disabled(isSubmitting)
                    .accessibilityIdentifier("feedback_submit_button")
                }
            }
            .navigationTitle(
                rating == .good
                    ? KomzStrings.text("feedback.sheet.title_good")
                    : KomzStrings.text("feedback.sheet.title_bad")
            )
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(KomzStrings.text("feedback.cancel")) {
                        dismiss()
                    }
                    .accessibilityLabel(KomzStrings.text("a11y.close_sheet"))
                }
            }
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
