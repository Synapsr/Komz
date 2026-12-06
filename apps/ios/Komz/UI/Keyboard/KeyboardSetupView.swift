import KomzCore
import SwiftUI
import UIKit

struct KeyboardSetupView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.openURL) private var openURL

    let isPresentedAsSheet: Bool

    @State private var sampleText: String = ""
    @State private var isRequestingMic = false
    @State private var livePollTask: Task<Void, Never>?
    @FocusState private var isSampleFieldFocused: Bool

    init(isPresentedAsSheet: Bool = false) {
        self.isPresentedAsSheet = isPresentedAsSheet
    }

    private var hasSampleText: Bool {
        !sampleText.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty
    }

    private var progress: KeyboardSetupProgress {
        appState.keyboardController.setupProgress(hasTriedDictation: hasSampleText)
    }

    var body: some View {
        @Bindable var controller = appState.keyboardController

        VStack(spacing: KomzTheme.Spacing.space0) {
            headerBar

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    if progress.isFullyVerified {
                        readyCelebrationCard
                    } else {
                        Text(KomzStrings.override("keyboard.setup.subtitle"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    step1MicrophoneCard
                    step2EnableKeyboardCard
                    step3TryHereCard

                    warmSessionCard(controller: controller)
                    actionButtonTipCard
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space2)
                .padding(.bottom, KomzTheme.Spacing.space8)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .background(KomzTheme.Colors.background)
        .toolbar(.hidden, for: .navigationBar)
        .onAppear {
            appState.keyboardController.refreshStatus()
            startLiveStatusPolling()
        }
        .onDisappear {
            livePollTask?.cancel()
            livePollTask = nil
        }
        .onChange(of: scenePhase) { _, newPhase in
            if newPhase == .active {
                appState.keyboardController.refreshStatus()
            }
        }
        .onReceive(NotificationCenter.default.publisher(for: UITextInputMode.currentInputModeDidChangeNotification)) { _ in
            appState.keyboardController.refreshStatus()
        }
    }

    // MARK: - Header

    private var headerBar: some View {
        HStack(spacing: KomzTheme.Spacing.space3) {
            Button {
                dismiss()
            } label: {
                KomzIcon(isPresentedAsSheet ? .x : .arrowLeft, size: KomzTheme.Sizes.iconSm)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                    .background(KomzTheme.Colors.surfaceVariant, in: Circle())
            }
            .buttonStyle(KomzPressButtonStyle())
            .accessibilityLabel(KomzStrings.text("a11y.back"))
            .accessibilityIdentifier("keyboard_setup_close_button")

            Text(KomzStrings.override("keyboard.setup.title"))
                .font(KomzTheme.Typography.title)
                .tracking(KomzTheme.Tracking.title)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .lineLimit(1)
                .minimumScaleFactor(0.85)
                .accessibilityIdentifier("keyboard_setup_title")

            Spacer(minLength: KomzTheme.Spacing.space2)

            statusBadge
        }
        .padding(.horizontal, KomzTheme.Spacing.space5)
        .padding(.top, KomzTheme.Spacing.space3)
        .padding(.bottom, KomzTheme.Spacing.space3)
    }

    private var statusBadge: some View {
        let ready = progress.isReady
        return Text(
            ready
                ? KomzStrings.override("keyboard.settings.status_ready")
                : KomzStrings.override("keyboard.settings.status_setup")
        )
        .font(KomzTheme.Typography.caption)
        .fontWeight(.semibold)
        .lineLimit(1)
        .foregroundStyle(ready ? KomzTheme.Colors.textOnSuccessSubtle : KomzTheme.Colors.textSecondary)
        .padding(.horizontal, KomzTheme.Spacing.space3)
        .padding(.vertical, KomzTheme.Spacing.space1)
        .background(
            ready ? KomzTheme.Colors.successSubtle : KomzTheme.Colors.surfaceVariant,
            in: Capsule()
        )
        .fixedSize(horizontal: true, vertical: false)
    }

    // MARK: - Celebration Banner

    private var readyCelebrationCard: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            HStack(spacing: KomzTheme.Spacing.space3) {
                ZStack {
                    Circle()
                        .fill(KomzTheme.Colors.success)
                        .frame(width: 36, height: 36)
                    KomzIcon(.check, size: 18)
                        .foregroundStyle(KomzTheme.Colors.textOnSuccess)
                }

                VStack(alignment: .leading, spacing: 2) {
                    Text(KomzStrings.override("keyboard.setup.ready_title"))
                        .font(KomzTheme.Typography.headline)
                        .tracking(KomzTheme.Tracking.headline)
                        .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)

                    Text(KomzStrings.override("keyboard.setup.ready_body"))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }

            Button {
                isSampleFieldFocused = false
                dismiss()
            } label: {
                Text(KomzStrings.override("keyboard.setup.done"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: 46)
                    .background(KomzTheme.Colors.accent, in: Capsule())
            }
            .buttonStyle(KomzPressButtonStyle())
            .accessibilityIdentifier("keyboard_setup_done_button")
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.successSubtle,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
        .accessibilityIdentifier("keyboard_setup_ready_banner")
    }

    // MARK: - Step 1: Microphone

    private var step1MicrophoneCard: some View {
        let complete = progress.isStep1Complete
        let denied = appState.keyboardController.isMicrophoneDenied

        return stepCard(
            number: 1,
            title: KomzStrings.override("keyboard.setup.step1.title"),
            isComplete: complete
        ) {
            if complete {
                Text(KomzStrings.override("keyboard.setup.step1.done"))
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
            } else {
                Text(KomzStrings.override("keyboard.setup.step1.body"))
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)

                if denied {
                    Button {
                        openSystemSettings()
                    } label: {
                        Text(KomzStrings.override("keyboard.setup.step1.denied_cta"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 46)
                            .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                    .accessibilityIdentifier("keyboard_setup_mic_settings_button")
                } else {
                    Button {
                        guard !isRequestingMic else { return }
                        isRequestingMic = true
                        Task {
                            _ = await appState.keyboardController.requestMicrophonePermission()
                            isRequestingMic = false
                        }
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            if isRequestingMic {
                                ProgressView()
                                    .controlSize(.small)
                                    .tint(KomzTheme.Colors.textOnAccent)
                            }
                            Text(KomzStrings.override("keyboard.setup.step1.cta"))
                                .font(KomzTheme.Typography.callout)
                                .fontWeight(.semibold)
                        }
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 46)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                    .disabled(isRequestingMic)
                    .accessibilityIdentifier("keyboard_setup_mic_continue_button")
                }
            }
        }
    }

    // MARK: - Step 2: Enable Keyboard & Full Access

    private var step2EnableKeyboardCard: some View {
        let complete = progress.isStep2Complete
        let enabledWithoutFullAccess = progress.keyboardEnabled && !progress.fullAccessGranted

        return stepCard(
            number: 2,
            title: KomzStrings.override("keyboard.setup.step2.title"),
            isComplete: complete
        ) {
            if complete {
                Text(KomzStrings.override("keyboard.setup.step2.done"))
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
            } else {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1 + 2) {
                    guideStepRow(
                        text: KomzStrings.override("keyboard.setup.step2.guide_line1"),
                        isDone: progress.keyboardEnabled
                    )
                    guideStepRow(
                        text: KomzStrings.override("keyboard.setup.step2.guide_line2"),
                        isDone: progress.fullAccessGranted
                    )
                }
                .padding(KomzTheme.Spacing.space3)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(
                    KomzTheme.Colors.background,
                    in: RoundedRectangle(cornerRadius: KomzTheme.Radius.sm, style: .continuous)
                )

                if enabledWithoutFullAccess {
                    Text(KomzStrings.override("keyboard.setup.step2.missing_full_access"))
                        .font(KomzTheme.Typography.caption)
                        .fontWeight(.medium)
                        .foregroundStyle(KomzTheme.Colors.signature)
                        .fixedSize(horizontal: false, vertical: true)
                }

                HStack(alignment: .top, spacing: KomzTheme.Spacing.space2) {
                    KomzIcon(.shieldCheck, size: 16)
                        .foregroundStyle(KomzTheme.Colors.signature)
                        .padding(.top, 2)

                    Text(KomzStrings.override("keyboard.setup.step2.privacy_note"))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Button {
                    openSystemSettings()
                } label: {
                    Text(KomzStrings.override("keyboard.setup.step2.cta"))
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 46)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityIdentifier("keyboard_setup_open_settings_button")
            }
        }
    }

    private func guideStepRow(text: String, isDone: Bool) -> some View {
        HStack(spacing: KomzTheme.Spacing.space2) {
            ZStack {
                Circle()
                    .fill(isDone ? KomzTheme.Colors.success : KomzTheme.Colors.surfaceVariant)
                    .frame(width: 20, height: 20)
                if isDone {
                    KomzIcon(.check, size: 12)
                        .foregroundStyle(KomzTheme.Colors.textOnSuccess)
                } else {
                    Circle()
                        .fill(KomzTheme.Colors.signature)
                        .frame(width: 6, height: 6)
                }
            }

            Text(text)
                .font(KomzTheme.Typography.callout)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
        }
    }

    // MARK: - Step 3: Try Here

    private var step3TryHereCard: some View {
        stepCard(
            number: 3,
            title: KomzStrings.override("keyboard.setup.step3.title"),
            isComplete: progress.isStep3Complete
        ) {
            Text(KomzStrings.override("keyboard.setup.step3.guide"))
                .font(KomzTheme.Typography.callout)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .fixedSize(horizontal: false, vertical: true)

            TextField(
                KomzStrings.override("keyboard.setup.step3.placeholder"),
                text: $sampleText,
                axis: .vertical
            )
            .font(KomzTheme.Typography.body)
            .foregroundStyle(KomzTheme.Colors.textPrimary)
            .focused($isSampleFieldFocused)
            .lineLimit(2...5)
            .padding(KomzTheme.Spacing.space3)
            .background(
                KomzTheme.Colors.background,
                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.sm, style: .continuous)
            )
            .overlay(
                RoundedRectangle(cornerRadius: KomzTheme.Radius.sm, style: .continuous)
                    .stroke(
                        isSampleFieldFocused ? KomzTheme.Colors.signature : KomzTheme.Colors.border,
                        lineWidth: isSampleFieldFocused ? 1.5 : 1
                    )
            )
            .accessibilityIdentifier("keyboard_setup_test_field")
            .onChange(of: sampleText) { _, _ in
                appState.keyboardController.refreshStatus()
            }
        }
    }

    // MARK: - Warm Session & Action Button Tip

    private func warmSessionCard(controller: KeyboardWarmSessionController) -> some View {
        @Bindable var bindableController = controller
        return VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            VStack(alignment: .leading, spacing: 2) {
                Text(KomzStrings.override("keyboard.settings.warm_label"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)

                Text(KomzStrings.override("keyboard.settings.warm_helper"))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            KomzSegmentedPill(
                options: KeyboardWarmSessionDuration.allCases,
                selection: $bindableController.warmSessionDuration,
                title: { $0.localizedLabel }
            )
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }

    private var actionButtonTipCard: some View {
        HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
            KomzIcon(.microphone, size: KomzTheme.Sizes.iconSm)
                .foregroundStyle(KomzTheme.Colors.signature)
                .padding(.top, 2)

            VStack(alignment: .leading, spacing: 2) {
                Text(KomzStrings.override("keyboard.setup.shortcut_tip.title"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)

                Text(KomzStrings.override("keyboard.setup.shortcut_tip.body"))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }

    // MARK: - Reusable Step Container

    private func stepCard<Content: View>(
        number: Int,
        title: String,
        isComplete: Bool,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            HStack(spacing: KomzTheme.Spacing.space3) {
                ZStack {
                    Circle()
                        .fill(isComplete ? KomzTheme.Colors.success : KomzTheme.Colors.accent)
                        .frame(width: 28, height: 28)

                    if isComplete {
                        KomzIcon(.check, size: 14)
                            .foregroundStyle(KomzTheme.Colors.textOnSuccess)
                    } else {
                        Text("\(number)")
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .monospacedDigit()
                    }
                }

                Text(title)
                    .font(KomzTheme.Typography.headline)
                    .tracking(KomzTheme.Tracking.headline)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            content()
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }

    // MARK: - Helpers

    private func openSystemSettings() {
        if let settingsURL = URL(string: UIApplication.openSettingsURLString) {
            openURL(settingsURL)
        }
    }

    private func startLiveStatusPolling() {
        livePollTask?.cancel()
        livePollTask = Task { @MainActor in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(1))
                appState.keyboardController.refreshStatus()
            }
        }
    }
}
