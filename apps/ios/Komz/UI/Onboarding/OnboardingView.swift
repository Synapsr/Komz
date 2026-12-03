import KomzCore
import SwiftUI

struct OnboardingView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.horizontalSizeClass) private var horizontalSizeClass
    @State private var step = 0
    @State private var selectedPackID: String = PackDisplayHelper.lightPackID

    private var selectedPack: ModelPackDescriptor? {
        appState.modelManager.catalog.packs.first(where: { $0.id == selectedPackID })
            ?? appState.modelManager.catalog.packs.first
    }

    var body: some View {
        NavigationStack {
            Group {
                if step == 0 {
                    welcomeStep
                } else {
                    modelSelectionStep
                }
            }
            .background(KomzTheme.Colors.background)
            .navigationBarTitleDisplayMode(.inline)
            .onAppear {
                if let recommended = appState.modelManager.catalog.packs.first(where: { $0.isRecommendedForMobile }) {
                    selectedPackID = recommended.id
                } else if let first = appState.modelManager.catalog.packs.first {
                    selectedPackID = first.id
                }
            }
        }
    }

    private var welcomeStep: some View {
        ScrollView {
            VStack(spacing: KomzTheme.Spacing.space6) {
                Spacer(minLength: KomzTheme.Spacing.space4)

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
                        icon: "info.circle",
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
            }
            .padding(KomzTheme.Sizes.cardPadding)
        }
        .safeAreaInset(edge: .bottom, spacing: KomzTheme.Spacing.space0) {
            stickyFooterContainer {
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

                HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                    Image(systemName: "info.circle")
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.accent)
                    Text(KomzStrings.text("onboarding.welcome.temp_model_note"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textOnAccentSubtle)
                }
                .padding(KomzTheme.Spacing.space4)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(KomzTheme.Colors.accentSubtle, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))

                ForEach(appState.modelManager.catalog.packs) { pack in
                    OnboardingPackCard(
                        pack: pack,
                        isSelected: pack.id == selectedPack?.id,
                        onSelect: {
                            selectedPackID = pack.id
                        }
                    )
                }
            }
            .padding(KomzTheme.Sizes.cardPadding)
        }
        .safeAreaInset(edge: .bottom, spacing: KomzTheme.Spacing.space0) {
            onboardingPackStickyBar
        }
    }

    /// Sticky bottom bar pinning the Wi-Fi contextual hint and primary progression CTA
    /// above the safe area so it is always visible without scrolling.
    private var onboardingPackStickyBar: some View {
        stickyFooterContainer {
            VStack(spacing: KomzTheme.Spacing.space3) {
                HStack(alignment: .top, spacing: KomzTheme.Spacing.space2) {
                    Image(systemName: "wifi")
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                    Text(KomzStrings.text("onboarding.choose_pack.wifi_hint"))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)
                    Spacer(minLength: KomzTheme.Spacing.space0)
                }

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
                } else if let pack = selectedPack {
                    stickyDownloadAction(for: pack)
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
        }
    }

    @ViewBuilder
    private func stickyDownloadAction(for pack: ModelPackDescriptor) -> some View {
        let state = appState.modelManager.state(for: pack.id)
        let packName = PackDisplayHelper.displayName(for: pack)
        let sizeText = KomzFormatters.byteCount(pack.downloadSize)

        switch state {
        case .idle:
            Button {
                appState.modelManager.startOrResumeDownload(for: pack)
            } label: {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    Image(systemName: "arrow.down.circle")
                    Text(KomzStrings.format("onboarding.choose_pack.download_cta", packName, sizeText))
                }
                .font(KomzTheme.Typography.headline)
                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                .frame(maxWidth: .infinity)
                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
            }
            .buttonStyle(.plain)
            .accessibilityIdentifier("onboarding_primary_cta_button")

        case .downloading(let progress, let downloaded, let total):
            let pct = Int((progress * 100.0).rounded())
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                ProgressView(value: progress)
                    .tint(KomzTheme.Colors.accent)
                    .accessibilityLabel(KomzStrings.percent("a11y.download_progress", pct))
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

                actionPairLayout(
                    primary: {
                        Button {
                            appState.modelManager.pauseDownload(for: pack.id)
                        } label: {
                            Text(KomzStrings.override("packs.action.pause"))
                                .font(KomzTheme.Typography.headline)
                                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                                .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                        }
                        .buttonStyle(.plain)
                    },
                    secondary: {
                        Button(role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        } label: {
                            Text(KomzStrings.text("onboarding.downloading.cancel"))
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
                    }
                )
            }

        case .paused(let progress, _):
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                ProgressView(value: progress)
                    .tint(KomzTheme.Colors.accent)
                actionPairLayout(
                    primary: {
                        Button {
                            appState.modelManager.startOrResumeDownload(for: pack)
                        } label: {
                            Text(KomzStrings.text("onboarding.downloading.resume"))
                                .font(KomzTheme.Typography.headline)
                                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                                .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                        }
                        .buttonStyle(.plain)
                    },
                    secondary: {
                        Button(role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        } label: {
                            Text(KomzStrings.text("onboarding.downloading.cancel"))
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
                    }
                )
            }

        case .installing:
            HStack(spacing: KomzTheme.Spacing.space3) {
                ProgressView()
                    .tint(KomzTheme.Colors.accent)
                Text(KomzStrings.text("onboarding.downloading.verifying"))
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }
            .frame(maxWidth: .infinity)
            .frame(minHeight: KomzTheme.Sizes.buttonHeight)

        case .failed(let message):
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                Text(message)
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.danger)
                Button {
                    appState.modelManager.startOrResumeDownload(for: pack)
                } label: {
                    Text(KomzStrings.text("packs.action.retry"))
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                }
                .buttonStyle(.plain)
            }
        }
    }

    @ViewBuilder
    private func actionPairLayout<Primary: View, Secondary: View>(
        @ViewBuilder primary: () -> Primary,
        @ViewBuilder secondary: () -> Secondary
    ) -> some View {
        if horizontalSizeClass == .regular {
            HStack(spacing: KomzTheme.Spacing.space3) {
                secondary()
                primary()
            }
        } else {
            VStack(spacing: KomzTheme.Spacing.space3) {
                primary()
                secondary()
            }
        }
    }

    private func stickyFooterContainer<Content: View>(@ViewBuilder content: () -> Content) -> some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            Divider()
                .overlay(KomzTheme.Colors.border)
            content()
                .padding(.horizontal, KomzTheme.Sizes.cardPadding)
                .padding(.top, KomzTheme.Spacing.space3)
                .padding(.bottom, KomzTheme.Spacing.space4)
        }
        .background(KomzTheme.Colors.background)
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
    let isSelected: Bool
    let onSelect: () -> Void

    var body: some View {
        let isInstalled = appState.modelManager.isInstalled(packID: pack.id)
        let sizeText = KomzFormatters.byteCount(pack.downloadSize)

        Button(action: onSelect) {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                        Text(PackDisplayHelper.fullDisplayName(for: pack))
                            .font(KomzTheme.Typography.headline)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .multilineTextAlignment(.leading)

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
                                .multilineTextAlignment(.leading)
                        } else {
                            Text(sizeText)
                                .font(KomzTheme.Typography.callout)
                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                        }
                    }

                    Spacer(minLength: KomzTheme.Spacing.space2)

                    if isInstalled {
                        Image(systemName: "checkmark.circle.fill")
                            .font(KomzTheme.Typography.title)
                            .foregroundStyle(KomzTheme.Colors.success)
                            .accessibilityLabel(KomzStrings.text("packs.status.installed"))
                    } else {
                        Image(systemName: isSelected ? "largecircle.fill.circle" : "circle")
                            .font(KomzTheme.Typography.title)
                            .foregroundStyle(isSelected ? KomzTheme.Colors.accent : KomzTheme.Colors.controlBorder)
                            .accessibilityHidden(true)
                    }
                }
            }
            .padding(KomzTheme.Sizes.cardPadding)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(KomzTheme.Colors.surface, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.lg))
            .overlay(
                RoundedRectangle(cornerRadius: KomzTheme.Radius.lg)
                    .stroke(
                        isSelected ? KomzTheme.Colors.accent : KomzTheme.Colors.border,
                        lineWidth: isSelected ? 2 : 1
                    )
            )
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isSelected ? [.isSelected] : [])
        .accessibilityIdentifier("onboarding_pack_card_\(pack.id)")
    }
}
