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
                Section(header: Text(String(localized: "feedback.rating_section"))) {
                    Picker(String(localized: "feedback.rating_section"), selection: $rating) {
                        Label(String(localized: "feedback.good_short"), systemImage: "hand.thumbsup.fill")
                            .tag(FeedbackRating.good)
                        Label(String(localized: "feedback.bad_short"), systemImage: "hand.thumbsdown.fill")
                            .tag(FeedbackRating.bad)
                    }
                    .pickerStyle(.segmented)
                    .accessibilityIdentifier("feedback_rating_picker")
                }

                Section(
                    header: Text(String(localized: "feedback.corrected_text_label")),
                    footer: Text(String(localized: "feedback.corrected_text_footer"))
                ) {
                    TextEditor(text: $correctedText)
                        .frame(minHeight: 110)
                        .font(.body)
                        .accessibilityIdentifier("feedback_corrected_text_editor")
                }

                Section {
                    Toggle(isOn: $consentAccepted) {
                        Text(String(localized: "feedback.consent_text"))
                            .font(.subheadline)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .tint(KomzTheme.accent)
                    .accessibilityIdentifier("feedback_consent_toggle")

                    Button {
                        showPrivacySheet = true
                    } label: {
                        Label(String(localized: "feedback.privacy_link"), systemImage: "hand.raised")
                            .font(.subheadline)
                    }
                } footer: {
                    if !consentAccepted {
                        Text(String(localized: "feedback.no_consent_footer"))
                    } else if !appState.feedbackService.isServerConfigured {
                        Text(String(localized: "feedback.server_not_configured_notice"))
                    }
                }

                if let errorMessage {
                    Section {
                        Text(errorMessage)
                            .font(.subheadline)
                            .foregroundStyle(.red)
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
                                        ? String(localized: "feedback.send_button")
                                        : String(localized: "feedback.save_local_button")
                                )
                                .font(.headline)
                            }
                            Spacer()
                        }
                        .frame(minHeight: 44)
                    }
                    .disabled(isSubmitting)
                    .accessibilityIdentifier("feedback_submit_button")
                }
            }
            .navigationTitle(String(localized: "feedback.sheet_title"))
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button(String(localized: "common.cancel")) {
                        dismiss()
                    }
                }
            }
            .sheet(isPresented: $showPrivacySheet) {
                NavigationStack {
                    PrivacyView()
                        .toolbar {
                            ToolbarItem(placement: .confirmationAction) {
                                Button(String(localized: "common.done")) {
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
                    appState.showToast(String(localized: "feedback.toast.saved_locally"))
                case .uploadedImmediately:
                    appState.showToast(String(localized: "feedback.toast.sent"))
                case .queuedOffline:
                    appState.showToast(String(localized: "feedback.toast.queued_offline"))
                case .queuedServerNotConfigured:
                    appState.showToast(String(localized: "feedback.toast.queued_no_server"))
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
