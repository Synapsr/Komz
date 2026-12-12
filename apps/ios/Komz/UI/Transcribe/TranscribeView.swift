import KomzCore
import SwiftUI
import UniformTypeIdentifiers
import UIKit

struct TranscribeView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.openURL) private var openURL
    @State private var isImportingFile = false
    @State private var pendingConsentRating: FeedbackRating?
    @State private var showOptionalCorrectionPrompt = false
    @State private var showCorrectionSheet = false
    @State private var isSubmittingFeedback = false
    @State private var feedbackErrorMessage: String?
    @State private var showModelSheet = false
    @State private var packPendingDownloadConfirmation: ModelPackDescriptor?

    private var defaultDownloadPack: ModelPackDescriptor? {
        appState.modelManager.defaultPack ?? appState.modelManager.catalog.packs.first
    }

    private var activeDownloadPack: ModelPackDescriptor? {
        for pack in appState.modelManager.catalog.packs {
            switch appState.modelManager.state(for: pack.id) {
            case .downloading, .paused, .installing:
                return pack
            case .idle, .failed:
                continue
            }
        }
        return nil
    }

    var body: some View {
        Group {
            switch appState.phase {
            case .idle:
                idleView
            case .loadingModel:
                workingStatusView(title: KomzStrings.text("recording.status.transcribing"))
            case .finalizing:
                workingStatusView(title: KomzStrings.text("recording.status.finalizing"))
            case .recording:
                recordingView
            case .importing(let progress):
                importingView(progress: progress)
            case .result:
                resultView
            case .error(let message):
                errorView(message: message)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KomzTheme.Colors.background)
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
        .onChange(of: appState.lastCompletedRecord?.id) { _, _ in
            showOptionalCorrectionPrompt = false
            feedbackErrorMessage = nil
        }
        .sheet(item: $pendingConsentRating) { rating in
            FeedbackConsentSheetView(
                rating: rating,
                onAccept: {
                    appState.feedbackService.hasAcceptedConsent = true
                    sendOneTapFeedback(rating: rating)
                },
                onDecline: {
                    // Privacy first: consent remains off and nothing leaves the device.
                }
            )
            .presentationDetents([.fraction(0.48), .medium])
            .presentationDragIndicator(.visible)
            .presentationCornerRadius(KomzTheme.Radius.lg)
            .preferredColorScheme(appState.appearance.colorScheme)
        }
        .sheet(isPresented: $showCorrectionSheet) {
            FeedbackCorrectionSheetView(
                record: appState.lastCompletedRecord,
                transcript: appState.currentTranscript,
                audioSamples: appState.lastSessionAudioSamples,
                onSubmitted: {
                    showOptionalCorrectionPrompt = false
                    appState.showToast(KomzStrings.override("feedback.correction_sent_toast"))
                }
            )
            .presentationDetents([.fraction(0.68), .large])
            .presentationDragIndicator(.visible)
            .presentationCornerRadius(KomzTheme.Radius.lg)
            .preferredColorScheme(appState.appearance.colorScheme)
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
            .presentationCornerRadius(KomzTheme.Radius.lg)
        }
        .komzDownloadConfirmationAlert(pack: $packPendingDownloadConfirmation) { confirmedPack in
            appState.modelManager.startOrResumeDownload(for: confirmedPack, activateOnCompletion: true)
        }
    }

    // MARK: - Idle (main-idle)

    private var idleView: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            KomzBrandHeader()

            if appState.modelManager.activePack == nil {
                if let downloadingPack = activeDownloadPack {
                    activeDownloadBanner(for: downloadingPack)
                        .padding(.horizontal, KomzTheme.Spacing.space5)
                        .padding(.top, KomzTheme.Spacing.space2)
                } else if let defaultPack = defaultDownloadPack {
                    noModelBanner(for: defaultPack)
                        .padding(.horizontal, KomzTheme.Spacing.space5)
                        .padding(.top, KomzTheme.Spacing.space2)
                }
            } else if appState.keyboardController.isWarmSessionActive {
                warmSessionActivePill
                    .padding(.horizontal, KomzTheme.Spacing.space5)
                    .padding(.top, KomzTheme.Spacing.space2)
            } else if !appState.keyboardController.isKeyboardReady
                && !appState.keyboardController.isSetupBannerDismissed {
                keyboardInvitationCard
                    .padding(.horizontal, KomzTheme.Spacing.space5)
                    .padding(.top, KomzTheme.Spacing.space2)
            }

            Spacer()

            VStack(spacing: KomzTheme.Spacing.space6) {
                RecordButtonView(
                    isRecording: false,
                    isProcessing: false,
                    isDisabled: false,
                    audioLevel: 0
                ) {
                    if appState.modelManager.activePack == nil {
                        promptForRequiredModelDownload()
                    } else {
                        appState.toggleRecording()
                    }
                }

                Text(
                    appState.modelManager.activePack == nil
                        ? KomzStrings.override("main.tap_to_install_pack")
                        : KomzStrings.text("main.idle.hint")
                )
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .multilineTextAlignment(.center)

                Button {
                    if appState.modelManager.activePack == nil {
                        promptForRequiredModelDownload()
                    } else {
                        isImportingFile = true
                    }
                } label: {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        KomzIcon(.fileArrowUp, size: KomzTheme.Sizes.iconSm)
                        Text(KomzStrings.text("main.import_button"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.medium)
                    }
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .padding(.horizontal, KomzTheme.Spacing.space5)
                    .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                    .background(KomzTheme.Colors.surfaceVariant, in: Capsule())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.import_audio"))
                .accessibilityIdentifier("import_audio_button")
                .padding(.top, KomzTheme.Spacing.space2)
            }
            .padding(.horizontal, KomzTheme.Spacing.space6)

            Spacer()
        }
    }

    private func promptForRequiredModelDownload() {
        if activeDownloadPack != nil {
            showModelSheet = true
        } else if let pack = defaultDownloadPack {
            packPendingDownloadConfirmation = pack
        } else {
            showModelSheet = true
        }
    }

    private func noModelBanner(for pack: ModelPackDescriptor) -> some View {
        let packName = PackDisplayHelper.displayName(for: pack)
        let sizeText = KomzFormatters.approximateSize(pack.downloadSize)

        return VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                Text(KomzStrings.text("main.no_model.title"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)

                Text(KomzStrings.format("main.no_model.subtitle", packName, sizeText))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            ViewThatFits(in: .horizontal) {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    noModelDownloadButton(pack: pack, sizeText: sizeText)
                    noModelOtherVoiceButton
                }
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    noModelDownloadButton(pack: pack, sizeText: sizeText)
                    noModelOtherVoiceButton
                }
            }
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }

    private func noModelDownloadButton(pack: ModelPackDescriptor, sizeText: String) -> some View {
        Button {
            packPendingDownloadConfirmation = pack
        } label: {
            HStack(spacing: KomzTheme.Spacing.space2) {
                KomzIcon(.downloadSimple, size: KomzTheme.Sizes.iconSm)
                Text(KomzStrings.format("packs.download.confirm_cta", sizeText))
                    .lineLimit(1)
            }
            .font(KomzTheme.Typography.caption)
            .fontWeight(.semibold)
            .foregroundStyle(KomzTheme.Colors.textOnAccent)
            .padding(.horizontal, KomzTheme.Spacing.space4)
            .frame(minHeight: 40)
            .background(KomzTheme.Colors.accent, in: Capsule())
            .fixedSize(horizontal: true, vertical: false)
        }
        .buttonStyle(KomzPressButtonStyle())
        .accessibilityIdentifier("record_install_model_button")
    }

    private var noModelOtherVoiceButton: some View {
        Button {
            showModelSheet = true
        } label: {
            Text(KomzStrings.override("onboarding.choose_pack.other_model"))
                .font(KomzTheme.Typography.caption)
                .fontWeight(.medium)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .lineLimit(1)
                .padding(.horizontal, KomzTheme.Spacing.space2)
                .frame(minHeight: 40)
                .fixedSize(horizontal: true, vertical: false)
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("record_manage_models_button")
    }

    private func activeDownloadBanner(for pack: ModelPackDescriptor) -> some View {
        let state = appState.modelManager.state(for: pack.id)
        let packName = PackDisplayHelper.displayName(for: pack)

        return Button {
            showModelSheet = true
        } label: {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    Text(packName)
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                    Spacer()

                    switch state {
                    case .downloading(let progress, _, _):
                        let pct = Int((progress * 100.0).rounded())
                        Text(KomzStrings.percent("packs.status.downloading", pct))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .monospacedDigit()
                    case .paused(let progress, _):
                        let pct = Int((progress * 100.0).rounded())
                        Text("\(KomzStrings.text("onboarding.downloading.paused")) · \(pct) %")
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .monospacedDigit()
                    case .installing:
                        Text(KomzStrings.text("onboarding.downloading.verifying"))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    case .idle, .failed:
                        EmptyView()
                    }
                }

                switch state {
                case .downloading(let progress, _, _):
                    KomzProgressBar(value: progress)
                case .paused(let progress, _):
                    KomzProgressBar(value: progress)
                case .installing:
                    KomzProgressBar(value: 1.0)
                case .idle, .failed:
                    EmptyView()
                }
            }
            .padding(KomzTheme.Spacing.space4)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(
                KomzTheme.Colors.surfaceVariant,
                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
            )
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("record_active_download_banner")
    }

    private var warmSessionActivePill: some View {
        HStack(spacing: KomzTheme.Spacing.space3) {
            HStack(spacing: KomzTheme.Spacing.space2) {
                Circle()
                    .fill(KomzTheme.Colors.signature)
                    .frame(width: 8, height: 8)
                Text(
                    KomzStrings.overrideCount(
                        "keyboard.warm.active_pill",
                        appState.keyboardController.warmSessionRemainingMinutes
                    )
                )
                .font(KomzTheme.Typography.caption)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.textOnRecordingSubtle)
                .monospacedDigit()
            }

            Spacer(minLength: KomzTheme.Spacing.space2)

            Button {
                appState.keyboardController.stopWarmSession()
            } label: {
                Text(KomzStrings.override("keyboard.warm.stop"))
                    .font(KomzTheme.Typography.caption)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnSignature)
                    .padding(.horizontal, KomzTheme.Spacing.space3)
                    .frame(minHeight: 30)
                    .background(KomzTheme.Colors.signature, in: Capsule())
            }
            .buttonStyle(KomzPressButtonStyle())
            .accessibilityIdentifier("warm_session_stop_button")
        }
        .padding(.horizontal, KomzTheme.Spacing.space4)
        .padding(.vertical, KomzTheme.Spacing.space2 + 2)
        .background(KomzTheme.Colors.recordingSubtle, in: Capsule())
    }

    private var keyboardInvitationCard: some View {
        HStack(spacing: KomzTheme.Spacing.space3) {
            Button {
                appState.isShowingKeyboardSetup = true
            } label: {
                HStack(spacing: KomzTheme.Spacing.space3) {
                    ZStack {
                        Circle()
                            .fill(KomzTheme.Colors.recordingSubtle)
                            .frame(width: 36, height: 36)
                        KomzIcon(.microphone, size: 17)
                            .foregroundStyle(KomzTheme.Colors.signature)
                    }

                    VStack(alignment: .leading, spacing: 2) {
                        Text(KomzStrings.override("keyboard.banner.title"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)

                        Text(KomzStrings.override("keyboard.banner.cta"))
                            .font(KomzTheme.Typography.caption)
                            .fontWeight(.medium)
                            .foregroundStyle(KomzTheme.Colors.signature)
                            .lineLimit(1)
                    }

                    Spacer(minLength: KomzTheme.Spacing.space1)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("keyboard_setup_invitation_cta")

            Button {
                appState.keyboardController.isSetupBannerDismissed = true
            } label: {
                KomzIcon(.x, size: 15)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .frame(width: 32, height: 32)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(KomzStrings.override("keyboard.banner.dismiss_a11y"))
            .accessibilityIdentifier("keyboard_setup_invitation_dismiss")
        }
        .padding(.horizontal, KomzTheme.Spacing.space4)
        .padding(.vertical, KomzTheme.Spacing.space3)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }

    // MARK: - Recording (recording-active)

    private var hasLiveTranscriptText: Bool {
        !appState.committedTranscript.isEmpty || !appState.provisionalTranscript.isEmpty
    }

    private var isVoiceDetected: Bool {
        appState.isSpeechActive || appState.liveAudioLevel > 0.06
    }

    private func pulseFactor(at date: Date) -> Double {
        guard !reduceMotion else { return 1.0 }
        let period = max(0.2, KomzTheme.Motion.pulse)
        let angle = (date.timeIntervalSinceReferenceDate / period) * 2.0 * .pi
        return 0.5 + 0.5 * sin(angle)
    }

    private var recordingView: some View {
        let formattedTimer = KomzFormatters.duration(seconds: appState.elapsedSeconds)

        return VStack(spacing: KomzTheme.Spacing.space0) {
            HStack(spacing: KomzTheme.Spacing.space3) {
                TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { context in
                    let pulse = pulseFactor(at: context.date)
                    ZStack {
                        Circle()
                            .fill(KomzTheme.Colors.recordingDot.opacity(reduceMotion ? 0.18 : 0.12 + 0.16 * pulse))
                            .frame(width: 20, height: 20)
                            .scaleEffect(reduceMotion ? 1.0 : 0.94 + 0.12 * pulse)
                        Circle()
                            .fill(KomzTheme.Colors.recordingDot)
                            .frame(width: 9, height: 9)
                    }
                }
                .accessibilityHidden(true)

                Text(formattedTimer)
                    .font(KomzTheme.Typography.timer)
                    .tracking(KomzTheme.Tracking.timer)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .accessibilityLabel(KomzStrings.format("a11y.recording_timer", formattedTimer))
                    .accessibilityIdentifier("recording_timer_label")
            }
            .padding(.top, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space4)

            ScrollViewReader { proxy in
                ScrollView {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                        if !hasLiveTranscriptText {
                            liveListeningPlaceholder
                                .frame(maxWidth: .infinity, alignment: .leading)
                        } else {
                            liveTranscriptWithCursor
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }

                        Color.clear
                            .frame(height: 1)
                            .id("live_transcript_bottom")
                    }
                    .padding(.horizontal, KomzTheme.Spacing.space6)
                    .padding(.top, KomzTheme.Spacing.space4)
                    .padding(.bottom, KomzTheme.Spacing.space6)
                }
                .onChange(of: appState.currentTranscript) { _, _ in
                    if reduceMotion {
                        proxy.scrollTo("live_transcript_bottom", anchor: .bottom)
                    } else {
                        withAnimation(.timingCurve(0.16, 1, 0.3, 1, duration: KomzTheme.Motion.normal)) {
                            proxy.scrollTo("live_transcript_bottom", anchor: .bottom)
                        }
                    }
                }
            }

            VStack(spacing: KomzTheme.Spacing.space4) {
                LevelMeterView(level: appState.liveAudioLevel)

                RecordButtonView(
                    isRecording: true,
                    isProcessing: false,
                    isDisabled: false,
                    audioLevel: appState.liveAudioLevel
                ) {
                    appState.toggleRecording()
                }
            }
            .padding(.horizontal, KomzTheme.Spacing.space6)
            .padding(.top, KomzTheme.Spacing.space2)
            .padding(.bottom, KomzTheme.Spacing.space4)
            .background(KomzTheme.Colors.background)
        }
    }

    private var liveListeningPlaceholder: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { context in
            let pulse = pulseFactor(at: context.date)
            let cursorOpacity = reduceMotion ? 1.0 : (0.32 + 0.68 * pulse)

            if isVoiceDetected {
                HStack(alignment: .center, spacing: KomzTheme.Spacing.space2 + 2) {
                    Circle()
                        .fill(KomzTheme.Colors.signature.opacity(reduceMotion ? 1.0 : 0.45 + 0.55 * pulse))
                        .frame(width: 8, height: 8)
                        .scaleEffect(reduceMotion ? 1.0 : 0.88 + 0.24 * pulse)
                        .accessibilityHidden(true)

                    Text(KomzStrings.text("recording.status.transcribing"))
                        .font(KomzTheme.Typography.transcript)
                        .tracking(KomzTheme.Tracking.transcript)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }
                .lineSpacing(6)
                .accessibilityIdentifier("live_listening_indicator")
            } else {
                let placeholder = Text(verbatim: KomzStrings.text("recording.live_placeholder"))
                    .font(KomzTheme.Typography.transcript)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                let cursor = Text(verbatim: " |")
                    .font(KomzTheme.Typography.transcript)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.signature.opacity(cursorOpacity))

                Text("\(placeholder)\(cursor)")
                    .tracking(KomzTheme.Tracking.transcript)
                    .lineSpacing(6)
                    .fixedSize(horizontal: false, vertical: true)
                    .accessibilityLabel(KomzStrings.text("recording.live_placeholder"))
            }
        }
        .animation(
            reduceMotion ? nil : .easeInOut(duration: KomzTheme.Motion.normal),
            value: isVoiceDetected
        )
    }

    private var liveTranscriptWithCursor: some View {
        TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { context in
            let pulse = pulseFactor(at: context.date)
            let cursorOpacity = reduceMotion ? 1.0 : (0.32 + 0.68 * pulse)
            let committed = appState.committedTranscript
            let provisional = appState.provisionalTranscript
            let separator = (!committed.isEmpty && !provisional.isEmpty) ? " " : ""

            let committedPart = Text(verbatim: committed)
                .font(KomzTheme.Typography.transcript)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
            let separatorPart = Text(verbatim: separator)
                .font(KomzTheme.Typography.transcript)
            let provisionalPart = Text(verbatim: provisional)
                .font(KomzTheme.Typography.transcript)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
            let cursorPart = Text(verbatim: " |")
                .font(KomzTheme.Typography.transcript)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.signature.opacity(cursorOpacity))

            Text("\(committedPart)\(separatorPart)\(provisionalPart)\(cursorPart)")
                .tracking(KomzTheme.Tracking.transcript)
                .lineSpacing(6)
                .fixedSize(horizontal: false, vertical: true)
                .accessibilityLabel(appState.currentTranscript)
                .accessibilityIdentifier("live_transcript_text")
        }
    }

    // MARK: - Loading / Finalizing

    private func workingStatusView(title: String) -> some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            KomzBrandHeader()

            Spacer()

            VStack(spacing: KomzTheme.Spacing.space5) {
                RecordButtonView(
                    isRecording: false,
                    isProcessing: true,
                    isDisabled: true,
                    audioLevel: 0,
                    action: {}
                )

                Text(title)
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }
            .padding(.horizontal, KomzTheme.Spacing.space6)

            Spacer()
        }
    }

    // MARK: - Importing (importing-progress)

    private func importingView(progress: Double) -> some View {
        let pct = Int((progress * 100.0).rounded())

        return VStack(spacing: KomzTheme.Spacing.space0) {
            KomzBrandHeader()

            Spacer()

            VStack(spacing: KomzTheme.Spacing.space5) {
                ZStack {
                    Circle()
                        .fill(KomzTheme.Colors.recordingSubtle)
                        .frame(width: 60, height: 60)
                    KomzIcon(.fileArrowUp, size: 26)
                        .foregroundStyle(KomzTheme.Colors.signature)
                }
                .accessibilityHidden(true)

                VStack(spacing: KomzTheme.Spacing.space2) {
                    Text(KomzStrings.percent("import.progress", pct))
                        .font(KomzTheme.Typography.title)
                        .tracking(KomzTheme.Tracking.title)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .monospacedDigit()

                    if let fileName = appState.importedFileName {
                        Text(KomzStrings.format("import.file_label", fileName))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .lineLimit(1)
                            .truncationMode(.middle)
                    }
                }

                KomzProgressBar(value: progress)
                    .padding(.horizontal, KomzTheme.Spacing.space2)

                if !appState.currentTranscript.isEmpty {
                    Text(appState.currentTranscript)
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .lineLimit(3)
                        .multilineTextAlignment(.center)
                }
            }
            .padding(.horizontal, KomzTheme.Spacing.space6)

            Spacer()

            Button(role: .destructive) {
                appState.resetForNewRecording()
            } label: {
                Text(KomzStrings.text("import.cancel"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                    .background(KomzTheme.Colors.surfaceVariant, in: Capsule())
            }
            .buttonStyle(KomzPressButtonStyle())
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space6)
        }
    }

    // MARK: - Result (result)

    private var resultView: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            resultTopBar

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    if appState.currentTranscript.isEmpty {
                        Text(KomzStrings.text("result.empty_speech"))
                            .font(KomzTheme.Typography.transcript)
                            .tracking(KomzTheme.Tracking.transcript)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    } else {
                        Text(appState.currentTranscript)
                            .font(KomzTheme.Typography.transcript)
                            .tracking(KomzTheme.Tracking.transcript)
                            .lineSpacing(7)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .textSelection(.enabled)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .accessibilityIdentifier("transcript_result_text")
                    }
                }
                .padding(.horizontal, KomzTheme.Spacing.space6)
                .padding(.top, KomzTheme.Spacing.space4)
                .padding(.bottom, KomzTheme.Spacing.space6)
            }

            resultBottomDock
        }
    }

    private var resultTopBar: some View {
        HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
            if let record = appState.lastCompletedRecord {
                let dateLabel = KomzFormatters.relativeDateHeader(record.createdAt)
                let durationStr = KomzFormatters.duration(seconds: Double(record.durationMs) / 1000.0)
                Text("\(dateLabel) · \(durationStr)")
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .monospacedDigit()
            } else {
                Text(KomzStrings.text("result.title"))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }

            Spacer()

            Button {
                appState.resetForNewRecording()
            } label: {
                HStack(spacing: KomzTheme.Spacing.space1 + 2) {
                    KomzIcon(.plus, size: 16)
                    Text(KomzStrings.text("result.new_short"))
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.medium)
                        .lineLimit(1)
                }
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .padding(.horizontal, KomzTheme.Spacing.space3)
                .frame(minHeight: 44)
                .fixedSize(horizontal: true, vertical: false)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(KomzStrings.text("result.new_recording"))
            .accessibilityIdentifier("new_recording_button")
        }
        .padding(.horizontal, KomzTheme.Spacing.space6)
        .padding(.top, KomzTheme.Spacing.space3)
        .padding(.bottom, KomzTheme.Spacing.space2)
    }

    private var resultBottomDock: some View {
        VStack(spacing: KomzTheme.Spacing.space3) {
            if !appState.currentTranscript.isEmpty {
                HStack(spacing: KomzTheme.Spacing.space3) {
                    Button {
                        UIPasteboard.general.string = appState.currentTranscript
                        appState.showToast(KomzStrings.text("result.copied_toast"))
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            KomzIcon(.copy, size: KomzTheme.Sizes.iconSm)
                            Text(KomzStrings.text("result.copy"))
                        }
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                    .accessibilityLabel(KomzStrings.text("a11y.copy_transcript"))
                    .accessibilityIdentifier("copy_transcript_button")

                    ShareLink(item: appState.currentTranscript) {
                        KomzIcon(.export, size: 20)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .frame(width: KomzTheme.Sizes.buttonHeight, height: KomzTheme.Sizes.buttonHeight)
                            .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                    .accessibilityLabel(KomzStrings.text("a11y.share_transcript"))
                    .accessibilityIdentifier("share_transcript_button")
                }

                inlineFeedbackStrip

                if let feedbackErrorMessage {
                    HStack(alignment: .top, spacing: KomzTheme.Spacing.space2) {
                        KomzIcon(.warningCircle, size: 16)
                            .foregroundStyle(KomzTheme.Colors.danger)
                            .padding(.top, 1)
                        Text(feedbackErrorMessage)
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textOnDangerSubtle)
                            .fixedSize(horizontal: false, vertical: true)
                    }
                    .padding(.horizontal, KomzTheme.Spacing.space4)
                    .padding(.vertical, KomzTheme.Spacing.space3)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(
                        KomzTheme.Colors.dangerSubtle,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                    )
                    .accessibilityIdentifier("feedback_error_message")
                }

                if showOptionalCorrectionPrompt {
                    optionalCorrectionPromptCard
                        .transition(.opacity.combined(with: .move(edge: .bottom)))
                }
            } else {
                Button {
                    appState.resetForNewRecording()
                } label: {
                    Text(KomzStrings.text("result.new_recording"))
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                }
                .buttonStyle(KomzPressButtonStyle())
            }
        }
        .padding(.horizontal, KomzTheme.Spacing.space5)
        .padding(.top, KomzTheme.Spacing.space2)
        .padding(.bottom, KomzTheme.Spacing.space4)
        .background(KomzTheme.Colors.background)
    }

    private var inlineFeedbackStrip: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            HStack(alignment: .firstTextBaseline, spacing: KomzTheme.Spacing.space2) {
                Text(KomzStrings.text("feedback.prompt"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.medium)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)

                Spacer(minLength: KomzTheme.Spacing.space2)

                if let record = appState.lastCompletedRecord,
                   record.localRating != nil,
                   record.feedbackState != .none {
                    Text(feedbackStateLabel(record.feedbackState))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .lineLimit(1)
                }
            }

            HStack(spacing: KomzTheme.Spacing.space2) {
                feedbackThumbButton(
                    rating: .good,
                    glyph: .thumbsUp,
                    label: KomzStrings.override("feedback.thumb_good"),
                    a11yLabel: KomzStrings.text("a11y.feedback_good"),
                    identifier: "feedback_thumbs_up_button"
                )

                feedbackThumbButton(
                    rating: .bad,
                    glyph: .thumbsDown,
                    label: KomzStrings.override("feedback.thumb_bad"),
                    a11yLabel: KomzStrings.text("a11y.feedback_bad"),
                    identifier: "feedback_thumbs_down_button"
                )
            }
        }
        .padding(.horizontal, KomzTheme.Spacing.space4)
        .padding(.vertical, KomzTheme.Spacing.space3)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }

    private func feedbackThumbButton(
        rating: FeedbackRating,
        glyph: KomzGlyph,
        label: String,
        a11yLabel: String,
        identifier: String
    ) -> some View {
        let isSelected = appState.lastCompletedRecord?.localRating == rating
        return Button {
            handleFeedbackTap(rating)
        } label: {
            HStack(spacing: KomzTheme.Spacing.space2) {
                KomzIcon(glyph, size: 18)
                Text(label)
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .lineLimit(1)
                    .minimumScaleFactor(0.85)
            }
            .foregroundStyle(isSelected ? KomzTheme.Colors.textOnAccent : KomzTheme.Colors.textPrimary)
            .frame(maxWidth: .infinity)
            .frame(minHeight: 44)
            .padding(.horizontal, KomzTheme.Spacing.space3)
            .background(
                isSelected ? KomzTheme.Colors.accent : KomzTheme.Colors.background,
                in: Capsule()
            )
            .shadow(
                color: Color.black.opacity(colorScheme == .dark ? 0.25 : 0.06),
                radius: 6,
                x: 0,
                y: 2
            )
        }
        .buttonStyle(KomzPressButtonStyle())
        .disabled(isSubmittingFeedback)
        .accessibilityLabel(a11yLabel)
        .accessibilityIdentifier(identifier)
    }

    private var optionalCorrectionPromptCard: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            Text(KomzStrings.override("feedback.correction_prompt.text"))
                .font(KomzTheme.Typography.callout)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .fixedSize(horizontal: false, vertical: true)

            ViewThatFits(in: .horizontal) {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    correctTextButton
                    dismissCorrectionButton
                }
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    correctTextButton
                    dismissCorrectionButton
                }
            }
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }

    private var correctTextButton: some View {
        Button {
            showCorrectionSheet = true
        } label: {
            Text(KomzStrings.override("feedback.correction_prompt.cta"))
                .font(KomzTheme.Typography.caption)
                .fontWeight(.semibold)
                .lineLimit(1)
                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                .padding(.horizontal, KomzTheme.Spacing.space4)
                .frame(minHeight: 40)
                .background(KomzTheme.Colors.accent, in: Capsule())
                .fixedSize(horizontal: true, vertical: false)
        }
        .buttonStyle(KomzPressButtonStyle())
        .accessibilityIdentifier("feedback_correct_text_button")
    }

    private var dismissCorrectionButton: some View {
        Button {
            showOptionalCorrectionPrompt = false
        } label: {
            Text(KomzStrings.override("feedback.correction_prompt.dismiss"))
                .font(KomzTheme.Typography.caption)
                .fontWeight(.medium)
                .lineLimit(1)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .padding(.horizontal, KomzTheme.Spacing.space3)
                .frame(minHeight: 40)
                .fixedSize(horizontal: true, vertical: false)
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("feedback_dismiss_correction_button")
    }

    private func handleFeedbackTap(_ rating: FeedbackRating) {
        guard !isSubmittingFeedback else { return }
        if !appState.feedbackService.hasAcceptedConsent {
            pendingConsentRating = rating
            return
        }
        sendOneTapFeedback(rating: rating)
    }

    private func sendOneTapFeedback(rating: FeedbackRating) {
        guard !isSubmittingFeedback else { return }
        isSubmittingFeedback = true
        feedbackErrorMessage = nil
        let record = appState.lastCompletedRecord
        let transcript = appState.currentTranscript
        let samples = appState.lastSessionAudioSamples

        Task {
            do {
                _ = try await appState.feedbackService.submitUsingStoredConsent(
                    historyItemID: record?.id,
                    rating: rating,
                    transcript: transcript,
                    correctedText: nil,
                    audioSamples16kHz: samples,
                    modelID: record?.modelId ?? appState.modelManager.activePack?.id ?? PackDisplayHelper.lightPackID,
                    modelVersion: record?.modelVersion ?? appState.modelManager.activePack?.config.version,
                    source: record?.source ?? .mic,
                    durationMs: record?.durationMs ?? WAVCodec.durationMilliseconds(sampleCount: samples?.count ?? 0)
                )
                await appState.reloadHistory()
                isSubmittingFeedback = false
                appState.showToast(KomzStrings.override("feedback.thanks_toast"))
                showOptionalCorrectionPrompt = (rating == .bad)
            } catch let error as WAVCodecError {
                isSubmittingFeedback = false
                if case .audioTooLarge = error {
                    feedbackErrorMessage = KomzStrings.override("feedback.error.audio_too_large")
                } else {
                    feedbackErrorMessage = error.localizedDescription
                }
            } catch let error as FeedbackError {
                isSubmittingFeedback = false
                if case .audioTooLarge = error {
                    feedbackErrorMessage = KomzStrings.override("feedback.error.audio_too_large")
                } else {
                    feedbackErrorMessage = error.localizedDescription
                }
            } catch {
                isSubmittingFeedback = false
                feedbackErrorMessage = error.localizedDescription
            }
        }
    }

    // MARK: - Error (error-*)

    private func errorView(message: String) -> some View {
        let isMicError = message.localizedCaseInsensitiveContains("micro")
            || message.localizedCaseInsensitiveContains("permission")
        let isModelError = appState.modelManager.activePack == nil
            || message.localizedCaseInsensitiveContains("modèle")
            || message.localizedCaseInsensitiveContains("model")

        let title: String
        let icon: KomzGlyph
        if isMicError {
            title = KomzStrings.text("errors.mic_denied.title")
            icon = .microphoneSlash
        } else if isModelError {
            title = KomzStrings.text("errors.model_load_failed.title")
            icon = .warningCircle
        } else {
            title = KomzStrings.text("errors.unsupported_file.title")
            icon = .fileX
        }

        return VStack(spacing: KomzTheme.Spacing.space0) {
            KomzBrandHeader()

            Spacer()

            VStack(spacing: KomzTheme.Spacing.space5) {
                ZStack {
                    Circle()
                        .fill(KomzTheme.Colors.dangerSubtle)
                        .frame(width: 60, height: 60)
                    KomzIcon(icon, size: 26)
                        .foregroundStyle(KomzTheme.Colors.danger)
                }
                .accessibilityHidden(true)

                VStack(spacing: KomzTheme.Spacing.space2) {
                    Text(title)
                        .font(KomzTheme.Typography.title)
                        .tracking(KomzTheme.Tracking.title)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .multilineTextAlignment(.center)

                    Text(message)
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .multilineTextAlignment(.center)
                }
            }
            .padding(.horizontal, KomzTheme.Spacing.space6)

            Spacer()

            VStack(spacing: KomzTheme.Spacing.space3) {
                if isMicError {
                    Button {
                        if let settingsURL = URL(string: UIApplication.openSettingsURLString) {
                            openURL(settingsURL)
                        }
                    } label: {
                        Text(KomzStrings.text("errors.mic_denied.action"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                } else if isModelError {
                    Button {
                        showModelSheet = true
                    } label: {
                        Text(KomzStrings.text("errors.model_load_failed.action"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                } else {
                    Button {
                        isImportingFile = true
                    } label: {
                        Text(KomzStrings.text("errors.unsupported_file.action"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                }

                Button {
                    appState.resetForNewRecording()
                } label: {
                    Text(KomzStrings.text("errors.dismiss"))
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.surfaceVariant, in: Capsule())
                }
                .buttonStyle(KomzPressButtonStyle())
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space6)
        }
    }

    private func feedbackStateLabel(_ state: FeedbackSubmissionState) -> String {
        switch state {
        case .none: return ""
        case .localOnly: return KomzStrings.text("feedback.status.local_saved_title")
        case .queued, .sent, .failed: return KomzStrings.override("feedback.status.sent_short")
        }
    }
}
