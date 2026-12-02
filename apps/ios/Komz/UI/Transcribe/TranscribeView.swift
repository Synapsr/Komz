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
                VStack(spacing: KomzTheme.Spacing.space5) {
                    activeModelBanner

                    if case .error(let message) = appState.phase {
                        errorBanner(message: message)
                    }

                    switch appState.phase {
                    case .loadingModel:
                        statusCard(
                            title: KomzStrings.text("recording.status.transcribing"),
                            subtitle: nil,
                            progress: nil
                        )

                    case .importing(let progress):
                        importProgressCard(progress: progress)

                    case .finalizing:
                        statusCard(
                            title: KomzStrings.text("recording.status.finalizing"),
                            subtitle: nil,
                            progress: nil
                        )

                    case .recording:
                        recordingStatusCard
                        transcriptCard

                    case .result:
                        transcriptCard
                        feedbackPromptCard

                    case .idle, .error:
                        idleGuidanceCard
                    }
                }
                .padding(.horizontal, KomzTheme.Sizes.cardPadding)
                .padding(.top, KomzTheme.Spacing.space4)
                .padding(.bottom, KomzTheme.Spacing.space6)
            }
            .background(KomzTheme.Colors.background)
            .safeAreaInset(edge: .bottom, spacing: KomzTheme.Spacing.space0) {
                bottomRecordDock
            }
            .navigationTitle(KomzStrings.text("main.app_name"))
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
                                Button(KomzStrings.text("feedback.done")) {
                                    showModelSheet = false
                                }
                            }
                        }
                }
            }
        }
    }

    /// Docked above the tab bar via `safeAreaInset` so the round record button is
    /// always fully visible and never clipped by the tab bar, in all states and Dynamic Type sizes.
    private var bottomRecordDock: some View {
        VStack(spacing: KomzTheme.Spacing.space3) {
            Divider()
                .overlay(KomzTheme.Colors.border)

            VStack(spacing: KomzTheme.Spacing.space3) {
                RecordButtonView(
                    isRecording: appState.phase == .recording,
                    isProcessing: appState.phase == .loadingModel || appState.phase == .finalizing,
                    isDisabled: appState.phase == .loadingModel || appState.phase == .finalizing || isImportingPhase,
                    audioLevel: appState.liveAudioLevel
                ) {
                    appState.toggleRecording()
                }

                if appState.phase == .idle || isErrorPhase {
                    Button {
                        isImportingFile = true
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            Image(systemName: "doc.badge.arrow.up")
                                .font(KomzTheme.Typography.callout)
                            Text(KomzStrings.text("main.import_button"))
                                .font(KomzTheme.Typography.headline)
                        }
                        .foregroundStyle(KomzTheme.Colors.accent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(
                            KomzTheme.Colors.surface,
                            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                                .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(KomzStrings.text("a11y.import_audio"))
                    .accessibilityIdentifier("import_audio_button")
                }
            }
            .padding(.horizontal, KomzTheme.Sizes.cardPadding)
            .padding(.top, KomzTheme.Spacing.space2)
            .padding(.bottom, KomzTheme.Spacing.space4)
        }
        .background(KomzTheme.Colors.background)
    }

    private var isImportingPhase: Bool {
        if case .importing = appState.phase { return true }
        return false
    }

    private var isErrorPhase: Bool {
        if case .error = appState.phase { return true }
        return false
    }

    private var activeModelBanner: some View {
        let activePack = appState.modelManager.activePack
        return Button {
            showModelSheet = true
        } label: {
            HStack(spacing: KomzTheme.Spacing.space3) {
                Image(systemName: activePack != nil ? "checkmark.seal.fill" : "exclamationmark.triangle.fill")
                    .font(KomzTheme.Typography.headline)
                    .foregroundStyle(activePack != nil ? KomzTheme.Colors.success : KomzTheme.Colors.warning)

                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                    if let activePack {
                        Text(KomzStrings.format("main.active_pack", PackDisplayHelper.displayName(for: activePack)))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .lineLimit(1)
                    } else {
                        Text(KomzStrings.override("main.no_active_pack"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .lineLimit(1)
                        Text(KomzStrings.override("main.tap_to_install_pack"))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }
                }

                Spacer()

                if activePack != nil {
                    HStack(spacing: KomzTheme.Spacing.space1) {
                        Image(systemName: "checkmark.shield")
                        Text(KomzStrings.text("main.offline_badge"))
                    }
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
                    .padding(.horizontal, KomzTheme.Spacing.space2)
                    .padding(.vertical, KomzTheme.Spacing.space1)
                    .background(KomzTheme.Colors.successSubtle, in: Capsule())
                }

                Image(systemName: "chevron.right")
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }
            .padding(KomzTheme.Spacing.space4)
            .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
            .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
            .overlay(
                RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                    .stroke(KomzTheme.Colors.border, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("active_model_banner")
    }

    private func errorBanner(message: String) -> some View {
        HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
            Image(systemName: "exclamationmark.circle.fill")
                .foregroundStyle(KomzTheme.Colors.danger)
            Text(message)
                .font(KomzTheme.Typography.callout)
                .foregroundStyle(KomzTheme.Colors.textOnDangerSubtle)
            Spacer()
        }
        .padding(KomzTheme.Spacing.space4)
        .background(KomzTheme.Colors.dangerSubtle, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
    }

    private var idleGuidanceCard: some View {
        VStack(spacing: KomzTheme.Spacing.space3) {
            Text(KomzStrings.text("main.idle.hint"))
                .font(KomzTheme.Typography.body)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .multilineTextAlignment(.center)

            Text(KomzStrings.text("import.supported_formats"))
                .font(KomzTheme.Typography.caption)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(KomzTheme.Sizes.cardPadding)
    }

    private var recordingStatusCard: some View {
        let formattedTimer = KomzFormatters.duration(seconds: appState.elapsedSeconds)
        return VStack(spacing: KomzTheme.Spacing.space3) {
            HStack(spacing: KomzTheme.Spacing.space2) {
                Circle()
                    .fill(KomzTheme.Colors.recording)
                    .frame(width: KomzTheme.Spacing.space2, height: KomzTheme.Spacing.space2)
                Text(KomzStrings.text("recording.status.listening"))
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textOnRecordingSubtle)
            }
            .padding(.horizontal, KomzTheme.Spacing.space3)
            .padding(.vertical, KomzTheme.Spacing.space1)
            .background(KomzTheme.Colors.recordingSubtle, in: Capsule())

            Text(formattedTimer)
                .font(KomzTheme.Typography.timer)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .accessibilityLabel(KomzStrings.format("a11y.recording_timer", formattedTimer))
                .accessibilityIdentifier("recording_timer_label")

            LevelMeterView(level: appState.liveAudioLevel)

            Text(KomzStrings.text("recording.silence_hint"))
                .font(KomzTheme.Typography.caption)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
        }
        .frame(maxWidth: .infinity)
        .padding(KomzTheme.Sizes.cardPadding)
        .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                .stroke(KomzTheme.Colors.border, lineWidth: 1)
        )
    }

    private func statusCard(title: String, subtitle: String?, progress: Double?) -> some View {
        VStack(spacing: KomzTheme.Spacing.space3) {
            ProgressView()
                .tint(KomzTheme.Colors.accent)
            Text(title)
                .font(KomzTheme.Typography.headline)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
            if let subtitle {
                Text(subtitle)
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }
        }
        .frame(maxWidth: .infinity)
        .padding(KomzTheme.Sizes.cardPadding)
        .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                .stroke(KomzTheme.Colors.border, lineWidth: 1)
        )
    }

    private func importProgressCard(progress: Double) -> some View {
        let pct = Int((progress * 100.0).rounded())
        return VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            Text(KomzStrings.text("import.title"))
                .font(KomzTheme.Typography.headline)
                .foregroundStyle(KomzTheme.Colors.textPrimary)

            if let fileName = appState.importedFileName {
                Text(KomzStrings.format("import.file_label", fileName))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }

            ProgressView(value: progress)
                .tint(KomzTheme.Colors.accent)

            HStack {
                Text(KomzStrings.percent("import.progress", pct))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                Spacer()
                Button(KomzStrings.text("import.cancel"), role: .destructive) {
                    appState.resetForNewRecording()
                }
                .font(KomzTheme.Typography.callout)
            }
        }
        .padding(KomzTheme.Sizes.cardPadding)
        .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                .stroke(KomzTheme.Colors.border, lineWidth: 1)
        )
    }

    private var transcriptCard: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
            HStack {
                Text(KomzStrings.text("result.title"))
                    .font(KomzTheme.Typography.headline)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                Spacer()
                if let record = appState.lastCompletedRecord, appState.phase == .result {
                    let durationStr = KomzFormatters.duration(seconds: Double(record.durationMs) / 1000.0)
                    let packName = PackDisplayHelper.displayName(
                        packID: record.modelId,
                        config: appState.modelManager.activePack?.config
                    )
                    Text(KomzStrings.format("result.meta", durationStr, packName))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                } else if appState.phase == .recording || appState.phase == .finalizing {
                    ProgressView()
                        .controlSize(.small)
                }
            }

            if appState.currentTranscript.isEmpty {
                Text(
                    appState.phase == .recording
                        ? KomzStrings.text("recording.live_placeholder")
                        : KomzStrings.text("result.empty_speech")
                )
                .font(KomzTheme.Typography.body)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.vertical, KomzTheme.Spacing.space2)
            } else {
                Text(appState.currentTranscript)
                    .font(KomzTheme.Typography.body)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .textSelection(.enabled)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .accessibilityIdentifier("transcript_result_text")
            }

            if appState.phase == .result {
                Divider()
                    .overlay(KomzTheme.Colors.border)

                VStack(spacing: KomzTheme.Spacing.space3) {
                    if !appState.currentTranscript.isEmpty {
                        Button {
                            UIPasteboard.general.string = appState.currentTranscript
                            appState.showToast(KomzStrings.text("result.copied_toast"))
                        } label: {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                Image(systemName: "doc.on.doc")
                                Text(KomzStrings.text("result.copy"))
                            }
                            .font(KomzTheme.Typography.headline)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(
                                KomzTheme.Colors.accent,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                            )
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel(KomzStrings.text("a11y.copy_transcript"))
                        .accessibilityIdentifier("copy_transcript_button")

                        HStack(spacing: KomzTheme.Spacing.space3) {
                            ShareLink(item: appState.currentTranscript) {
                                HStack(spacing: KomzTheme.Spacing.space2) {
                                    Image(systemName: "square.and.arrow.up")
                                    Text(KomzStrings.text("result.share"))
                                }
                                .font(KomzTheme.Typography.callout)
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                                .background(
                                    KomzTheme.Colors.surface,
                                    in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                                        .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1)
                                )
                            }
                            .accessibilityLabel(KomzStrings.text("a11y.share_transcript"))

                            Button {
                                appState.resetForNewRecording()
                            } label: {
                                HStack(spacing: KomzTheme.Spacing.space2) {
                                    Image(systemName: "arrow.counterclockwise")
                                    Text(KomzStrings.text("result.new_recording"))
                                        .multilineTextAlignment(.center)
                                }
                                .font(KomzTheme.Typography.callout)
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                                .padding(.horizontal, KomzTheme.Spacing.space2)
                                .background(
                                    KomzTheme.Colors.surfaceVariant,
                                    in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                                        .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1)
                                )
                            }
                            .buttonStyle(.plain)
                            .accessibilityIdentifier("new_recording_button")
                        }
                    } else {
                        Button {
                            appState.resetForNewRecording()
                        } label: {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                Image(systemName: "arrow.counterclockwise")
                                Text(KomzStrings.text("result.new_recording"))
                            }
                            .font(KomzTheme.Typography.headline)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(
                                KomzTheme.Colors.accent,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
        .padding(KomzTheme.Sizes.cardPadding)
        .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                .stroke(KomzTheme.Colors.border, lineWidth: 1)
        )
    }

    private var feedbackPromptCard: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
            Text(KomzStrings.text("feedback.prompt"))
                .font(KomzTheme.Typography.headline)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .frame(maxWidth: .infinity, alignment: .center)

            if let record = appState.lastCompletedRecord, let rating = record.localRating {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    Image(systemName: rating == .good ? "hand.thumbsup.fill" : "hand.thumbsdown.fill")
                        .foregroundStyle(KomzTheme.Colors.accent)
                    Text(feedbackStateLabel(record.feedbackState))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }
                .frame(maxWidth: .infinity, alignment: .center)
            }

            HStack(spacing: KomzTheme.Spacing.space3) {
                Button {
                    feedbackInitialRating = .good
                } label: {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Image(systemName: "hand.thumbsup")
                        Text(KomzStrings.text("feedback.thumb_up"))
                    }
                    .font(KomzTheme.Typography.headline)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                    .background(
                        KomzTheme.Colors.surface,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                            .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(KomzStrings.text("a11y.feedback_good"))
                .accessibilityIdentifier("feedback_thumbs_up_button")

                Button {
                    feedbackInitialRating = .bad
                } label: {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Image(systemName: "hand.thumbsdown")
                        Text(KomzStrings.text("feedback.thumb_down"))
                    }
                    .font(KomzTheme.Typography.headline)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                    .background(
                        KomzTheme.Colors.surface,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: KomzTheme.Radius.md)
                            .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
                .accessibilityLabel(KomzStrings.text("a11y.feedback_bad"))
                .accessibilityIdentifier("feedback_thumbs_down_button")
            }
        }
        .padding(KomzTheme.Sizes.cardPadding)
        .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                .stroke(KomzTheme.Colors.border, lineWidth: 1)
        )
    }

    private func feedbackStateLabel(_ state: FeedbackSubmissionState) -> String {
        switch state {
        case .none: return ""
        case .localOnly: return KomzStrings.text("feedback.status.local_saved_title")
        case .queued: return KomzStrings.text("feedback.status.queued_title")
        case .sent: return KomzStrings.text("feedback.status.sent_title")
        case .failed: return KomzStrings.text("feedback.status.unconfigured_title")
        }
    }
}
