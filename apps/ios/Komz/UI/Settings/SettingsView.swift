import KomzCore
import SwiftUI
import UIKit

struct SettingsView: View {
    @Environment(AppState.self) private var appState

    var body: some View {
        @Bindable var bindableAppState = appState
        @Bindable var bindableFeedback = appState.feedbackService
        @Bindable var bindableKeyboard = appState.keyboardController

        NavigationStack {
            VStack(spacing: KomzTheme.Spacing.space0) {
                KomzBrandHeader()

                ScrollView {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space5) {
                        Text(KomzStrings.text("settings.title"))
                            .font(KomzTheme.Typography.title)
                            .tracking(KomzTheme.Tracking.title)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                        // MARK: Breton Voice
                        sectionGroup(title: KomzStrings.override("settings.section.voice")) {
                            NavigationLink(destination: ModelManagerView()) {
                                HStack(spacing: KomzTheme.Spacing.space3) {
                                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                                        if let active = appState.modelManager.activePack {
                                            Text(PackDisplayHelper.displayName(for: active))
                                                .font(KomzTheme.Typography.callout)
                                                .fontWeight(.semibold)
                                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                                .multilineTextAlignment(.leading)

                                            Text(KomzStrings.text("main.offline_badge"))
                                                .font(KomzTheme.Typography.caption)
                                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        } else {
                                            Text(KomzStrings.override("packs.title"))
                                                .font(KomzTheme.Typography.callout)
                                                .fontWeight(.semibold)
                                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                            Text(KomzStrings.override("main.tap_to_install_pack"))
                                                .font(KomzTheme.Typography.caption)
                                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        }
                                    }

                                    Spacer(minLength: KomzTheme.Spacing.space2)

                                    if appState.modelManager.availableUpdatePack != nil {
                                        Text(KomzStrings.override("settings.voice.update_badge"))
                                            .font(KomzTheme.Typography.caption)
                                            .fontWeight(.semibold)
                                            .lineLimit(1)
                                            .foregroundStyle(KomzTheme.Colors.textOnRecordingSubtle)
                                            .padding(.horizontal, KomzTheme.Spacing.space3)
                                            .padding(.vertical, KomzTheme.Spacing.space1)
                                            .background(KomzTheme.Colors.recordingSubtle, in: Capsule())
                                            .fixedSize(horizontal: true, vertical: false)
                                    } else if appState.modelManager.activePack != nil {
                                        Text(KomzStrings.text("packs.status.active"))
                                            .font(KomzTheme.Typography.caption)
                                            .fontWeight(.semibold)
                                            .lineLimit(1)
                                            .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
                                            .padding(.horizontal, KomzTheme.Spacing.space3)
                                            .padding(.vertical, KomzTheme.Spacing.space1)
                                            .background(KomzTheme.Colors.successSubtle, in: Capsule())
                                            .fixedSize(horizontal: true, vertical: false)
                                    }

                                    KomzIcon(.caretRight, size: 18)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                }
                                .padding(KomzTheme.Spacing.space4)
                                .frame(minHeight: 64)
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(
                                    KomzTheme.Colors.surfaceVariant,
                                    in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                                )
                            }
                            .buttonStyle(.plain)
                            .accessibilityIdentifier("settings_model_manager_link")
                        }

                        // MARK: Komz iOS Keyboard
                        sectionGroup(title: KomzStrings.override("keyboard.settings.section")) {
                            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                                NavigationLink(destination: KeyboardSetupView()) {
                                    HStack(spacing: KomzTheme.Spacing.space3) {
                                        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                                            Text(KomzStrings.override("keyboard.settings.row_title"))
                                                .font(KomzTheme.Typography.callout)
                                                .fontWeight(.semibold)
                                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                                .multilineTextAlignment(.leading)

                                            Text(KomzStrings.override("keyboard.settings.row_subtitle"))
                                                .font(KomzTheme.Typography.caption)
                                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                                                .fixedSize(horizontal: false, vertical: true)
                                        }

                                        Spacer(minLength: KomzTheme.Spacing.space2)

                                        let isReady = appState.keyboardController.isKeyboardReady
                                        Text(
                                            isReady
                                                ? KomzStrings.override("keyboard.settings.status_ready")
                                                : KomzStrings.override("keyboard.settings.status_setup")
                                        )
                                        .font(KomzTheme.Typography.caption)
                                        .fontWeight(.semibold)
                                        .lineLimit(1)
                                        .foregroundStyle(
                                            isReady
                                                ? KomzTheme.Colors.textOnSuccessSubtle
                                                : KomzTheme.Colors.textOnRecordingSubtle
                                        )
                                        .padding(.horizontal, KomzTheme.Spacing.space3)
                                        .padding(.vertical, KomzTheme.Spacing.space1)
                                        .background(
                                            isReady
                                                ? KomzTheme.Colors.successSubtle
                                                : KomzTheme.Colors.recordingSubtle,
                                            in: Capsule()
                                        )
                                        .fixedSize(horizontal: true, vertical: false)

                                        KomzIcon(.caretRight, size: 18)
                                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                                    }
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityIdentifier("settings_keyboard_setup_link")

                                Rectangle()
                                    .fill(KomzTheme.Colors.border)
                                    .frame(height: 1)

                                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                                    Text(KomzStrings.override("keyboard.settings.warm_label"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.medium)
                                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                                    KomzSegmentedPill(
                                        options: KeyboardWarmSessionDuration.allCases,
                                        selection: $bindableKeyboard.warmSessionDuration,
                                        title: { $0.localizedLabel }
                                    )

                                    Text(KomzStrings.override("keyboard.settings.warm_helper"))
                                        .font(KomzTheme.Typography.caption)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        .fixedSize(horizontal: false, vertical: true)
                                }

                                if appState.keyboardController.isWarmSessionActive {
                                    Rectangle()
                                        .fill(KomzTheme.Colors.border)
                                        .frame(height: 1)

                                    HStack(spacing: KomzTheme.Spacing.space3) {
                                        Text(
                                            KomzStrings.overrideCount(
                                                "keyboard.warm.active_pill",
                                                appState.keyboardController.warmSessionRemainingMinutes
                                            )
                                        )
                                        .font(KomzTheme.Typography.caption)
                                        .fontWeight(.medium)
                                        .foregroundStyle(KomzTheme.Colors.signature)
                                        .monospacedDigit()

                                        Spacer()

                                        Button {
                                            appState.keyboardController.stopWarmSession()
                                        } label: {
                                            Text(KomzStrings.override("keyboard.warm.stop"))
                                                .font(KomzTheme.Typography.caption)
                                                .fontWeight(.semibold)
                                                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                                .padding(.horizontal, KomzTheme.Spacing.space3)
                                                .frame(minHeight: 32)
                                                .background(KomzTheme.Colors.accent, in: Capsule())
                                        }
                                        .buttonStyle(KomzPressButtonStyle())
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

                        // MARK: Voice Feedback Sharing
                        sectionGroup(title: KomzStrings.override("settings.section.feedback_sharing")) {
                            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                                Toggle(isOn: $bindableFeedback.hasAcceptedConsent) {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(KomzStrings.override("settings.feedback_sharing.toggle"))
                                            .font(KomzTheme.Typography.callout)
                                            .fontWeight(.semibold)
                                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                                        Text(KomzStrings.override("settings.feedback_sharing.helper"))
                                            .font(KomzTheme.Typography.caption)
                                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                                            .fixedSize(horizontal: false, vertical: true)
                                    }
                                }
                                .tint(KomzTheme.Colors.signature)
                                .accessibilityIdentifier("settings_feedback_consent_toggle")

                                if appState.feedbackService.pendingCount > 0 {
                                    Rectangle()
                                        .fill(KomzTheme.Colors.border)
                                        .frame(height: 1)

                                    HStack(spacing: KomzTheme.Spacing.space3) {
                                        Text(KomzStrings.count("feedback.queue.pending", appState.feedbackService.pendingCount))
                                            .font(KomzTheme.Typography.caption)
                                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                                            .monospacedDigit()

                                        Spacer()

                                        Button {
                                            Task {
                                                _ = await appState.feedbackService.flushQueue(forceAll: true)
                                            }
                                        } label: {
                                            HStack(spacing: KomzTheme.Spacing.space2) {
                                                if appState.feedbackService.isSyncing {
                                                    ProgressView()
                                                        .controlSize(.small)
                                                        .tint(KomzTheme.Colors.textOnAccent)
                                                }
                                                Text(KomzStrings.override("settings.feedback_retry_now"))
                                                    .font(KomzTheme.Typography.caption)
                                                    .fontWeight(.semibold)
                                                    .lineLimit(1)
                                            }
                                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                            .padding(.horizontal, KomzTheme.Spacing.space3)
                                            .frame(minHeight: 36)
                                            .background(KomzTheme.Colors.accent, in: Capsule())
                                            .fixedSize(horizontal: true, vertical: false)
                                        }
                                        .buttonStyle(KomzPressButtonStyle())
                                        .disabled(appState.feedbackService.isSyncing)
                                    }
                                }

                                Rectangle()
                                    .fill(KomzTheme.Colors.border)
                                    .frame(height: 1)

                                Button {
                                    UIPasteboard.general.string = appState.feedbackService.clientID
                                    appState.showToast(KomzStrings.override("settings.feedback_sharing.copied_id"))
                                } label: {
                                    HStack(spacing: KomzTheme.Spacing.space2) {
                                        Text(KomzStrings.override("settings.feedback_sharing.anonymous_id"))
                                            .font(KomzTheme.Typography.caption)
                                            .foregroundStyle(KomzTheme.Colors.textSecondary)

                                        Spacer(minLength: KomzTheme.Spacing.space2)

                                        Text(verbatim: String(appState.feedbackService.clientID.prefix(8)) + "…")
                                            .font(.system(.caption, design: .monospaced))
                                            .foregroundStyle(KomzTheme.Colors.textSecondary)

                                        KomzIcon(.copy, size: 14)
                                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                                    }
                                    .frame(minHeight: 32)
                                    .contentShape(Rectangle())
                                }
                                .buttonStyle(.plain)
                                .accessibilityIdentifier("settings_anonymous_id_button")
                            }
                            .padding(KomzTheme.Spacing.space4)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(
                                KomzTheme.Colors.surfaceVariant,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                            )
                        }

                        // MARK: Preferences
                        sectionGroup(title: KomzStrings.text("settings.section.preferences")) {
                            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                                    Text(KomzStrings.text("settings.appearance.label"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.medium)
                                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                                    KomzSegmentedPill(
                                        options: AppAppearance.allCases,
                                        selection: $bindableAppState.appearance,
                                        title: { $0.localizedLabel }
                                    )
                                }

                                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                                    Text(KomzStrings.text("settings.language.label"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.medium)
                                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                                    KomzSegmentedPill(
                                        options: AppLanguage.allCases,
                                        selection: $bindableAppState.language,
                                        title: { $0.displayName }
                                    )
                                }
                            }
                            .padding(KomzTheme.Spacing.space4)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(
                                KomzTheme.Colors.surfaceVariant,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                            )
                        }

                        // MARK: Anonymous Usage Telemetry
                        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                            Toggle(isOn: $bindableAppState.telemetryEnabled) {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(KomzStrings.override("settings.telemetry.toggle"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.semibold)
                                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                                    Text(KomzStrings.override("settings.telemetry.helper"))
                                        .font(KomzTheme.Typography.caption)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        .fixedSize(horizontal: false, vertical: true)
                                }
                            }
                            .tint(KomzTheme.Colors.signature)
                            .accessibilityIdentifier("settings_telemetry_toggle")
                        }
                        .padding(KomzTheme.Spacing.space4)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(
                            KomzTheme.Colors.surfaceVariant,
                            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                        )

                        // MARK: Privacy & About
                        VStack(spacing: KomzTheme.Spacing.space0) {
                            NavigationLink(destination: PrivacyView()) {
                                HStack(spacing: KomzTheme.Spacing.space3) {
                                    Text(KomzStrings.text("settings.privacy.link"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.medium)
                                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                                    Spacer()
                                    KomzIcon(.caretRight, size: 18)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                }
                                .padding(.horizontal, KomzTheme.Spacing.space4)
                                .frame(minHeight: 54)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)

                            Rectangle()
                                .fill(KomzTheme.Colors.border)
                                .frame(height: 1)
                                .padding(.leading, KomzTheme.Spacing.space4)

                            NavigationLink(destination: AboutLicensesView()) {
                                HStack(spacing: KomzTheme.Spacing.space3) {
                                    Text("\(KomzStrings.text("settings.about.title")) · \(KomzStrings.text("settings.licenses.link"))")
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.medium)
                                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                                        .multilineTextAlignment(.leading)
                                        .fixedSize(horizontal: false, vertical: true)
                                    Spacer()
                                    KomzIcon(.caretRight, size: 18)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                }
                                .padding(.horizontal, KomzTheme.Spacing.space4)
                                .padding(.vertical, KomzTheme.Spacing.space3)
                                .frame(minHeight: 54)
                                .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                        .background(
                            KomzTheme.Colors.surfaceVariant,
                            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                        )
                    }
                    .padding(.horizontal, KomzTheme.Spacing.space5)
                    .padding(.top, KomzTheme.Spacing.space2)
                    .padding(.bottom, KomzTheme.Spacing.space8)
                }
            }
            .background(KomzTheme.Colors.background)
            .toolbar(.hidden, for: .navigationBar)
            .onAppear {
                appState.keyboardController.refreshStatus()
            }
        }
    }

    private func sectionGroup<Content: View>(
        title: String,
        @ViewBuilder content: () -> Content
    ) -> some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
            Text(title)
                .font(KomzTheme.Typography.caption)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .padding(.horizontal, KomzTheme.Spacing.space1)

            content()
        }
    }
}
