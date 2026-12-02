import KomzCore
import SwiftUI

struct OnboardingView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var step = 0

    var body: some View {
        NavigationStack {
            VStack(spacing: KomzTheme.Spacing.space0) {
                if step == 0 {
                    welcomeStep
                } else {
                    modelSelectionStep
                }
            }
            .background(KomzTheme.Colors.background)
            .navigationBarTitleDisplayMode(.inline)
        }
    }

    private var welcomeStep: some View {
        ScrollView {
            VStack(spacing: KomzTheme.Spacing.space6) {
                Spacer(minLength: KomzTheme.Spacing.space6)

                ZStack {
                    Circle()
                        .fill(KomzTheme.Colors.accentSubtle)
                        .frame(
                            width: KomzTheme.Sizes.recordButtonRing,
                            height: KomzTheme.Sizes.recordButtonRing
                        )
                    Image(systemName: "waveform.circle.fill")
                        .resizable()
                        .scaledToFit()
                        .frame(
                            width: KomzTheme.Spacing.space16,
                            height: KomzTheme.Spacing.space16
                        )
                        .foregroundStyle(KomzTheme.Colors.accent)
                }
                .accessibilityHidden(true)

                VStack(spacing: KomzTheme.Spacing.space3) {
                    Text(KomzStrings.text("onboarding.welcome.title"))
                        .font(KomzTheme.Typography.display)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .multilineTextAlignment(.center)

                    Text(KomzStrings.text("onboarding.welcome.subtitle"))
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .multilineTextAlignment(.center)
                }

                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    featureRow(
                        icon: "wifi.slash",
                        title: KomzStrings.text("privacy.point_offline.title"),
                        detail: KomzStrings.text("privacy.point_offline.body")
                    )
                    featureRow(
                        icon: "hand.raised.fill",
                        title: KomzStrings.text("privacy.point_no_tracking.title"),
                        detail: KomzStrings.text("privacy.point_no_tracking.body")
                    )
                    featureRow(
                        icon: "doc.text.magnifyingglass",
                        title: KomzStrings.text("packs.title"),
                        detail: KomzStrings.text("onboarding.welcome.temp_model_note")
                    )
                }
                .padding(KomzTheme.Sizes.cardPadding)
                .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
                .overlay(
                    RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                        .stroke(KomzTheme.Colors.border, lineWidth: 1)
                )

                Button {
                    if reduceMotion {
                        step = 1
                    } else {
                        withAnimation(.easeInOut(duration: KomzTheme.Motion.normal)) {
                            step = 1
                        }
                    }
                } label: {
                    Text(KomzStrings.override("onboarding.welcome.continue_cta"))
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("onboarding_continue_button")
            }
            .padding(KomzTheme.Sizes.cardPadding)
        }
    }

    private var modelSelectionStep: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space5) {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    Text(KomzStrings.text("onboarding.choose_pack.title"))
                        .font(KomzTheme.Typography.title)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                    Text(KomzStrings.text("onboarding.choose_pack.subtitle"))
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }

                if appState.modelManager.isOnCellular {
                    HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                        Image(systemName: "wifi")
                            .foregroundStyle(KomzTheme.Colors.textOnAccentSubtle)
                            .font(KomzTheme.Typography.headline)
                        Text(KomzStrings.text("onboarding.choose_pack.wifi_hint"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textOnAccentSubtle)
                    }
                    .padding(KomzTheme.Spacing.space4)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(KomzTheme.Colors.accentSubtle, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                }

                ForEach(appState.modelManager.catalog.packs) { pack in
                    OnboardingPackCard(pack: pack)
                }

                VStack(spacing: KomzTheme.Spacing.space3) {
                    if !appState.modelManager.installedPacks.isEmpty {
                        Button {
                            appState.hasCompletedOnboarding = true
                        } label: {
                            Text(KomzStrings.text("onboarding.done.start_cta"))
                                .font(KomzTheme.Typography.headline)
                                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                                .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                        }
                        .buttonStyle(.plain)
                        .accessibilityIdentifier("onboarding_start_button")
                    }

                    Button {
                        appState.hasCompletedOnboarding = true
                    } label: {
                        Text(KomzStrings.override("onboarding.choose_pack.skip"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                    }
                    .buttonStyle(.plain)
                    .accessibilityIdentifier("onboarding_skip_button")
                }
                .padding(.top, KomzTheme.Spacing.space2)
            }
            .padding(KomzTheme.Sizes.cardPadding)
        }
    }

    private func featureRow(icon: String, title: String, detail: String) -> some View {
        HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
            Image(systemName: icon)
                .font(KomzTheme.Typography.headline)
                .foregroundStyle(KomzTheme.Colors.accent)
                .frame(width: KomzTheme.Sizes.iconMd)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                Text(title)
                    .font(KomzTheme.Typography.headline)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                Text(detail)
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }
        }
    }
}

private struct OnboardingPackCard: View {
    @Environment(AppState.self) private var appState
    let pack: ModelPackDescriptor

    var body: some View {
        let isInstalled = appState.modelManager.isInstalled(packID: pack.id)
        let state = appState.modelManager.state(for: pack.id)
        let packName = PackDisplayHelper.displayName(for: pack)
        let sizeText = KomzFormatters.byteCount(pack.downloadSize)

        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            HStack(alignment: .top, spacing: KomzTheme.Spacing.space2) {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Text(PackDisplayHelper.fullDisplayName(for: pack))
                            .font(KomzTheme.Typography.headline)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                    }

                    if let badge = PackDisplayHelper.badge(for: pack) {
                        Text(badge)
                            .font(KomzTheme.Typography.caption)
                            .padding(.horizontal, KomzTheme.Spacing.space2)
                            .padding(.vertical, KomzTheme.Spacing.space1)
                            .background(KomzTheme.Colors.accentSubtle, in: Capsule())
                            .foregroundStyle(KomzTheme.Colors.textOnAccentSubtle)
                    }

                    if let description = PackDisplayHelper.description(for: pack) {
                        Text(description)
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    } else {
                        Text(sizeText)
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }
                }
                Spacer()
                if isInstalled {
                    HStack(spacing: KomzTheme.Spacing.space1) {
                        Image(systemName: "checkmark.circle.fill")
                        Text(KomzStrings.text("packs.status.installed"))
                    }
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.success)
                }
            }

            switch state {
            case .idle:
                if !isInstalled {
                    Button {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            Image(systemName: "arrow.down.circle.fill")
                            Text(KomzStrings.format("onboarding.choose_pack.download_cta", packName, sizeText))
                        }
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                    }
                    .buttonStyle(.plain)
                }

            case .downloading(let progress, let downloaded, let total):
                let pct = Int((progress * 100.0).rounded())
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    ProgressView(value: progress)
                        .tint(KomzTheme.Colors.accent)
                        .accessibilityLabel(KomzStrings.percent("a11y.download_progress", pct))
                    HStack {
                        Text(
                            KomzStrings.format(
                                "onboarding.downloading.progress",
                                KomzFormatters.byteCount(downloaded),
                                KomzFormatters.byteCount(total),
                                pct
                            )
                        )
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        Spacer()
                        Button(KomzStrings.override("packs.action.pause")) {
                            appState.modelManager.pauseDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.callout)
                        Button(KomzStrings.text("onboarding.downloading.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.callout)
                    }
                }

            case .paused(let progress, _):
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    ProgressView(value: progress)
                        .tint(KomzTheme.Colors.accent)
                    HStack {
                        Button(KomzStrings.text("onboarding.downloading.resume")) {
                            appState.modelManager.startOrResumeDownload(for: pack)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(KomzTheme.Colors.accent)
                        Spacer()
                        Button(KomzStrings.text("onboarding.downloading.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                    }
                }

            case .installing:
                HStack(spacing: KomzTheme.Spacing.space3) {
                    ProgressView()
                    Text(KomzStrings.text("onboarding.downloading.verifying"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }

            case .failed(let message):
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    Text(message)
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.danger)
                    Button(KomzStrings.text("packs.action.retry")) {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(KomzTheme.Colors.accent)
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
}
