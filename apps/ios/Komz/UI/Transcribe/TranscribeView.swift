import KomzCore
import SwiftUI
import UniformTypeIdentifiers
import UIKit

struct TranscribeView: View {
    @Environment(AppState.self) private var appState
    @State private var isImportingFile = false
    @State private var feedbackInitialRating: FeedbackRating?
    @State private var showModelSheet = false

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 22) {
                    activeModelBanner

                    if case .error(let message) = appState.phase {
                        errorBanner(message: message)
                    }

                    if !appState.currentTranscript.isEmpty || appState.phase == .result {
                        transcriptCard
                    }

                    if appState.phase == .result {
                        feedbackPromptCard
                    }

                    recorderControlSection
                }
                .padding(KomzTheme.standardPadding)
            }
            .background(Color(.systemGroupedBackground))
            .navigationTitle("Komz")
            .fileImporter(
                isPresented: $isImportingFile,
                allowedContentTypes: [.audio],
                allowsMultipleSelection: false
            ) { result in
                switch result {
                case .success(let urls):
                    if let url = urls.first {
                        appState.importAudioFile(url: url)
                    }
                case .failure(let error):
                    appState.phase = .error(error.localizedDescription)
                }
            }
            .sheet(item: $feedbackInitialRating) { rating in
                FeedbackSheetView(
                    initialRating: rating,
                    record: appState.lastCompletedRecord,
                    transcript: appState.currentTranscript,
                    audioSamples: appState.lastSessionAudioSamples
                )
            }
            .sheet(isPresented: $showModelSheet) {
                NavigationStack {
                    ModelManagerView()
                        .toolbar {
                            ToolbarItem(placement: .confirmationAction) {
                                Button(String(localized: "common.done")) {
                                    showModelSheet = false
                                }
                            }
                        }
                }
            }
        }
    }

    private var activeModelBanner: some View {
        Button {
            showModelSheet = true
        } label: {
            HStack(spacing: 10) {
                Image(systemName: appState.modelManager.activePack != nil ? "checkmark.seal.fill" : "exclamationmark.triangle.fill")
                    .foregroundStyle(appState.modelManager.activePack != nil ? KomzTheme.accent : .orange)
                VStack(alignment: .leading, spacing: 2) {
                    Text(
                        appState.modelManager.activePack?.config.name
                            ?? String(localized: "transcribe.no_model_title")
                    )
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.primary)
                    .lineLimit(1)
                    Text(
                        appState.modelManager.activePack != nil
                            ? String(localized: "transcribe.offline_ready")
                            : String(localized: "transcribe.tap_to_download_model")
                    )
                    .font(.caption)
                    .foregroundStyle(.secondary)
                }
                Spacer()
                Image(systemName: "chevron.right")
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(.secondary)
            }
            .padding(14)
            .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: 14))
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("active_model_banner")
    }

    private func errorBanner(message: String) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: "exclamationmark.circle.fill")
                .foregroundStyle(.red)
            Text(message)
                .font(.subheadline)
                .foregroundStyle(.primary)
            Spacer()
        }
        .padding(14)
        .background(Color.red.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
    }

    private var transcriptCard: some View {
        VStack(alignment: .leading, spacing: 16) {
            HStack {
                Text(String(localized: "transcribe.result_title"))
                    .font(.headline)
                    .foregroundStyle(.secondary)
                Spacer()
                if appState.phase == .recording || appState.phase == .finalizing {
                    ProgressView()
                        .controlSize(.small)
                }
            }

            if appState.currentTranscript.isEmpty {
                Text(String(localized: "transcribe.no_speech_detected"))
                    .font(.body)
                    .foregroundStyle(.secondary)
                    .italic()
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.vertical, 8)
            } else {
                Text(appState.currentTranscript)
                    .font(.title3)
                    .foregroundStyle(.primary)
                    .textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityIdentifier("transcript_result_text")
            }

            if appState.phase == .result {
                Divider()

                VStack(spacing: 10) {
                    if !appState.currentTranscript.isEmpty {
                        Button {
                            UIPasteboard.general.string = appState.currentTranscript
                            appState.showToast(String(localized: "transcribe.copied_toast"))
                        } label: {
                            Label(String(localized: "common.copy"), systemImage: "doc.on.doc.fill")
                                .font(.headline)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 50)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(KomzTheme.accent)
                        .accessibilityIdentifier("copy_transcript_button")

                        HStack(spacing: 12) {
                            ShareLink(item: appState.currentTranscript) {
                                Label(String(localized: "common.share"), systemImage: "square.and.arrow.up")
                                    .font(.subheadline.weight(.semibold))
                                    .frame(maxWidth: .infinity)
                                    .frame(minHeight: 46)
                            }
                            .buttonStyle(.bordered)
                            .tint(KomzTheme.accent)

                            Button {
                                appState.resetForNewRecording()
                            } label: {
                                Label(String(localized: "transcribe.new_recording"), systemImage: "arrow.counterclockwise")
                                    .font(.subheadline.weight(.semibold))
                                    .frame(maxWidth: .infinity)
                                    .frame(minHeight: 46)
                            }
                            .buttonStyle(.bordered)
                            .accessibilityIdentifier("new_recording_button")
                        }
                    } else {
                        Button {
                            appState.resetForNewRecording()
                        } label: {
                            Label(String(localized: "transcribe.new_recording"), systemImage: "arrow.counterclockwise")
                                .font(.headline)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 48)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(KomzTheme.accent)
                    }
                }
            }
        }
        .padding(20)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: KomzTheme.cardCornerRadius))
    }

    private var feedbackPromptCard: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(String(localized: "feedback.prompt_question"))
                .font(.headline)
                .frame(maxWidth: .infinity, alignment: .center)

            if let record = appState.lastCompletedRecord, let rating = record.localRating {
                HStack(spacing: 8) {
                    Image(systemName: rating == .good ? "hand.thumbsup.fill" : "hand.thumbsdown.fill")
                        .foregroundStyle(KomzTheme.accent)
                    Text(feedbackStateLabel(record.feedbackState))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                .frame(maxWidth: .infinity, alignment: .center)
            }

            HStack(spacing: 14) {
                Button {
                    feedbackInitialRating = .good
                } label: {
                    Label(String(localized: "feedback.good_short"), systemImage: "hand.thumbsup.fill")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 50)
                }
                .buttonStyle(.bordered)
                .tint(KomzTheme.accent)
                .accessibilityLabel(String(localized: "feedback.thumbs_up_accessibility"))
                .accessibilityIdentifier("feedback_thumbs_up_button")

                Button {
                    feedbackInitialRating = .bad
                } label: {
                    Label(String(localized: "feedback.bad_short"), systemImage: "hand.thumbsdown.fill")
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 50)
                }
                .buttonStyle(.bordered)
                .tint(KomzTheme.accent)
                .accessibilityLabel(String(localized: "feedback.thumbs_down_accessibility"))
                .accessibilityIdentifier("feedback_thumbs_down_button")
            }
        }
        .padding(18)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: KomzTheme.cardCornerRadius))
    }

    private var recorderControlSection: some View {
        VStack(spacing: 18) {
            switch appState.phase {
            case .loadingModel:
                VStack(spacing: 10) {
                    ProgressView()
                        .controlSize(.large)
                    Text(String(localized: "transcribe.loading_model"))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 24)

            case .importing(let progress):
                VStack(spacing: 12) {
                    ProgressView(value: progress)
                        .tint(KomzTheme.accent)
                    Text(String(localized: "transcribe.importing_audio"))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                    Button(String(localized: "common.cancel"), role: .destructive) {
                        appState.resetForNewRecording()
                    }
                    .font(.subheadline.weight(.semibold))
                }
                .padding(18)
                .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: KomzTheme.cardCornerRadius))

            case .finalizing:
                VStack(spacing: 10) {
                    ProgressView()
                        .controlSize(.large)
                    Text(String(localized: "transcribe.finalizing"))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                .padding(.vertical, 24)

            default:
                if appState.phase == .recording {
                    VStack(spacing: 10) {
                        Text(KomzTheme.formatDuration(seconds: appState.elapsedSeconds))
                            .font(.system(.title, design: .monospaced).weight(.semibold))
                            .foregroundStyle(.primary)
                            .accessibilityIdentifier("recording_timer_label")
                        LevelMeterView(level: appState.liveAudioLevel)
                    }
                } else if appState.phase == .idle {
                    Text(String(localized: "transcribe.tap_to_record"))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }

                RecordButtonView(
                    isRecording: appState.phase == .recording,
                    isDisabled: appState.phase == .loadingModel || appState.phase == .finalizing,
                    audioLevel: appState.liveAudioLevel
                ) {
                    appState.toggleRecording()
                }

                if appState.phase != .recording {
                    Button {
                        isImportingFile = true
                    } label: {
                        Label(String(localized: "transcribe.import_audio"), systemImage: "folder.badge.plus")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 50)
                    }
                    .buttonStyle(.bordered)
                    .tint(KomzTheme.accent)
                    .accessibilityIdentifier("import_audio_button")
                }
            }
        }
        .padding(.top, 8)
    }

    private func feedbackStateLabel(_ state: FeedbackSubmissionState) -> String {
        switch state {
        case .none: return ""
        case .localOnly: return String(localized: "feedback.status.local_only")
        case .queued: return String(localized: "feedback.status.queued")
        case .sent: return String(localized: "feedback.status.sent")
        case .failed: return String(localized: "feedback.status.failed")
        }
    }
}
