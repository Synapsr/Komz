import KomzCore
import SwiftUI

struct OnboardingView: View {
    @Environment(AppState.self) private var appState
    @State private var selectedPackID: String = PackDisplayHelper.lightPackID
    @State private var showOtherModelSheet = false
    @State private var packPendingDownloadConfirmation: ModelPackDescriptor?

    private var selectedPack: ModelPackDescriptor? {
        appState.modelManager.catalog.packs.first(where: { $0.id == selectedPackID })
            ?? appState.modelManager.defaultPack
            ?? appState.modelManager.catalog.packs.first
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
            if !appState.modelManager.installedPacks.isEmpty {
                doneView
            } else if let pack = activeDownloadPack {
                downloadingView(for: pack)
            } else {
                heroChoosePackView
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(KomzTheme.Colors.background.ignoresSafeArea())
        .onAppear {
            if let defaultPack = appState.modelManager.defaultPack {
                selectedPackID = defaultPack.id
            }
        }
        .sheet(isPresented: $showOtherModelSheet) {
            OtherModelSheetView(
                selectedPackID: $selectedPackID,
                onStartInstall: { pack in
                    selectedPackID = pack.id
                    showOtherModelSheet = false
                    appState.modelManager.startOrResumeDownload(for: pack)
                },
                onSkip: {
                    showOtherModelSheet = false
                    appState.hasCompletedOnboarding = true
                }
            )
            .presentationDetents([.fraction(0.72), .large])
            .presentationDragIndicator(.visible)
            .presentationCornerRadius(KomzTheme.Radius.lg)
            .preferredColorScheme(appState.appearance.colorScheme)
        }
        .komzDownloadConfirmationAlert(pack: $packPendingDownloadConfirmation) { confirmedPack in
            appState.modelManager.startOrResumeDownload(for: confirmedPack)
        }
    }

    // MARK: - Single-Screen Onboarding Hero (onboarding-choose-pack)

    private var heroChoosePackView: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space6) {
                ZStack {
                    KomzSkyAtmosphereView(
                        intensity: 0,
                        grain: 0.052,
                        vignette: 0,
                        fallbackLightAsset: "komz-sky-hero-phone-light",
                        fallbackDarkAsset: "komz-sky-hero-phone-dark"
                    )
                    KomzWaveformMark()
                }
                .frame(maxWidth: .infinity)
                .frame(height: 256)
                .clipShape(RoundedRectangle(cornerRadius: KomzTheme.Radius.lg, style: .continuous))
                .accessibilityHidden(true)

                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                    Text(KomzStrings.text("onboarding.welcome.title"))
                        .font(KomzTheme.Typography.display)
                        .tracking(KomzTheme.Tracking.display)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .multilineTextAlignment(.leading)
                        .fixedSize(horizontal: false, vertical: true)

                    Text(KomzStrings.text("onboarding.welcome.subtitle"))
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .multilineTextAlignment(.leading)
                        .lineSpacing(3)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Text(KomzStrings.override("onboarding.breton_badge"))
                    .font(KomzTheme.Typography.caption)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .multilineTextAlignment(.leading)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.horizontal, KomzTheme.Spacing.space4)
                    .padding(.vertical, KomzTheme.Spacing.space2)
                    .background(
                        KomzTheme.Colors.surfaceVariant,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                    )

                if let pack = selectedPack,
                   case .failed(let message) = appState.modelManager.state(for: pack.id) {
                    HStack(alignment: .top, spacing: KomzTheme.Spacing.space2) {
                        KomzIcon(.warningCircle, size: KomzTheme.Sizes.iconSm)
                            .foregroundStyle(KomzTheme.Colors.danger)
                        Text(message)
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textOnDangerSubtle)
                    }
                    .padding(KomzTheme.Spacing.space4)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(KomzTheme.Colors.dangerSubtle, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous))
                }
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space4)
            .padding(.bottom, KomzTheme.Spacing.space6)
            .frame(maxWidth: 560, alignment: .leading)
            .frame(maxWidth: .infinity)
        }
        .safeAreaInset(edge: .bottom, spacing: KomzTheme.Spacing.space0) {
            onboardingStickyFooter
        }
    }

    private var onboardingStickyFooter: some View {
        VStack(spacing: KomzTheme.Spacing.space2) {
            if let pack = selectedPack {
                let packName = PackDisplayHelper.displayName(for: pack)
                let approximateSize = KomzFormatters.approximateSize(pack.downloadSize)

                Button {
                    packPendingDownloadConfirmation = pack
                } label: {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        KomzIcon(.downloadSimple, size: KomzTheme.Sizes.iconSm)
                        Text(KomzStrings.format("onboarding.install_cta_with_size", packName, approximateSize))
                            .lineLimit(1)
                            .minimumScaleFactor(0.82)
                    }
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                    .padding(.horizontal, KomzTheme.Spacing.space4)
                    .background(KomzTheme.Colors.accent, in: Capsule())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityIdentifier("onboarding_primary_cta_button")
            }

            ViewThatFits(in: .horizontal) {
                HStack(spacing: KomzTheme.Spacing.space5) {
                    otherModelButton(compact: true)
                    laterButton(compact: true)
                }

                VStack(spacing: KomzTheme.Spacing.space1) {
                    otherModelButton(compact: false)
                    laterButton(compact: false)
                }
            }

            if let pack = selectedPack {
                Text(
                    KomzStrings.overrideFormat(
                        "onboarding.wifi_hint_size",
                        KomzFormatters.approximateSize(pack.downloadSize)
                    )
                )
                .font(KomzTheme.Typography.allo(12, weight: .regular, relativeTo: .caption2))
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.bottom, KomzTheme.Spacing.space1)
                .accessibilityIdentifier("onboarding_download_size_hint")
            }
        }
        .padding(.horizontal, KomzTheme.Spacing.space5)
        .padding(.top, KomzTheme.Spacing.space3)
        .padding(.bottom, KomzTheme.Spacing.space4)
        .frame(maxWidth: 560)
        .frame(maxWidth: .infinity)
        .background(KomzTheme.Colors.background)
    }

    private func otherModelButton(compact: Bool) -> some View {
        Button {
            showOtherModelSheet = true
        } label: {
            Text(KomzStrings.override("onboarding.choose_pack.other_model"))
                .font(KomzTheme.Typography.callout)
                .fontWeight(.medium)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .lineLimit(compact ? 1 : 2)
                .fixedSize(horizontal: compact, vertical: false)
                .padding(.horizontal, compact ? KomzTheme.Spacing.space2 : KomzTheme.Spacing.space0)
                .frame(maxWidth: compact ? nil : .infinity)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("onboarding_other_model_button")
    }

    private func laterButton(compact: Bool) -> some View {
        Button {
            appState.hasCompletedOnboarding = true
        } label: {
            Text(KomzStrings.text("onboarding.choose_pack.later"))
                .font(KomzTheme.Typography.callout)
                .fontWeight(.medium)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .lineLimit(compact ? 1 : 2)
                .fixedSize(horizontal: compact, vertical: false)
                .padding(.horizontal, compact ? KomzTheme.Spacing.space2 : KomzTheme.Spacing.space0)
                .frame(maxWidth: compact ? nil : .infinity)
                .frame(minHeight: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityIdentifier("onboarding_later_button")
    }

    // MARK: - Downloading / Paused / Verifying

    private func downloadingView(for pack: ModelPackDescriptor) -> some View {
        let state = appState.modelManager.state(for: pack.id)
        let packName = PackDisplayHelper.displayName(for: pack)

        return VStack(spacing: KomzTheme.Spacing.space0) {
            Spacer()

            VStack(spacing: KomzTheme.Spacing.space5) {
                ZStack {
                    Circle()
                        .fill(KomzTheme.Colors.recordingSubtle)
                        .frame(width: 60, height: 60)

                    switch state {
                    case .paused:
                        KomzIcon(.pause, size: 26)
                            .foregroundStyle(KomzTheme.Colors.signature)
                    default:
                        KomzIcon(.downloadSimple, size: 26)
                            .foregroundStyle(KomzTheme.Colors.signature)
                    }
                }
                .accessibilityHidden(true)

                VStack(spacing: KomzTheme.Spacing.space2) {
                    Text(
                        {
                            if case .paused = state {
                                return KomzStrings.text("onboarding.downloading.paused")
                            }
                            return KomzStrings.text("onboarding.downloading.title")
                        }()
                    )
                    .font(KomzTheme.Typography.title)
                    .tracking(KomzTheme.Tracking.title)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .multilineTextAlignment(.center)

                    Text(KomzStrings.format("onboarding.downloading.subtitle", packName))
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .multilineTextAlignment(.center)
                }

                VStack(spacing: KomzTheme.Spacing.space3) {
                    switch state {
                    case .downloading(let progress, let downloaded, let total):
                        let pct = Int((progress * 100.0).rounded())
                        KomzProgressBar(value: progress)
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
                        .monospacedDigit()

                    case .paused(let progress, _):
                        let pct = Int((progress * 100.0).rounded())
                        KomzProgressBar(value: progress)
                            .accessibilityLabel(KomzStrings.percent("a11y.download_progress", pct))
                        Text("\(pct) %")
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .monospacedDigit()

                    case .installing:
                        KomzProgressBar(value: 1.0)
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            ProgressView()
                                .controlSize(.small)
                                .tint(KomzTheme.Colors.signature)
                            Text(KomzStrings.text("onboarding.downloading.verifying"))
                                .font(KomzTheme.Typography.caption)
                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                        }

                    case .idle, .failed:
                        EmptyView()
                    }
                }
                .padding(.top, KomzTheme.Spacing.space2)
            }
            .padding(.horizontal, KomzTheme.Spacing.space6)

            Spacer()

            VStack(spacing: KomzTheme.Spacing.space3) {
                switch state {
                case .downloading:
                    Button {
                        appState.modelManager.pauseDownload(for: pack.id)
                    } label: {
                        Text(KomzStrings.text("onboarding.downloading.pause"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(KomzTheme.Colors.surfaceVariant, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())

                    Button(role: .destructive) {
                        appState.modelManager.cancelDownload(for: pack.id)
                    } label: {
                        Text(KomzStrings.text("onboarding.downloading.cancel"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.medium)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 44)
                    }
                    .buttonStyle(.plain)

                case .paused:
                    Button {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    } label: {
                        Text(KomzStrings.text("onboarding.downloading.resume"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())

                    Button(role: .destructive) {
                        appState.modelManager.cancelDownload(for: pack.id)
                    } label: {
                        Text(KomzStrings.text("onboarding.downloading.cancel"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                            .background(KomzTheme.Colors.surfaceVariant, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())

                default:
                    EmptyView()
                }
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space6)
        }
    }

    // MARK: - Done State (onboarding-done)

    private var doneView: some View {
        let packName = appState.modelManager.activePack.map { PackDisplayHelper.displayName(for: $0) }
            ?? KomzStrings.override("packs.mini.name")

        return VStack(spacing: KomzTheme.Spacing.space0) {
            Spacer()

            VStack(spacing: KomzTheme.Spacing.space5) {
                ZStack {
                    Circle()
                        .fill(KomzTheme.Colors.successSubtle)
                        .frame(width: 60, height: 60)
                    KomzIcon(.check, size: 28)
                        .foregroundStyle(KomzTheme.Colors.success)
                }
                .accessibilityHidden(true)

                VStack(spacing: KomzTheme.Spacing.space2) {
                    Text(KomzStrings.text("onboarding.done.title"))
                        .font(KomzTheme.Typography.display)
                        .tracking(KomzTheme.Tracking.display)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .multilineTextAlignment(.center)

                    Text(KomzStrings.overrideFormat("onboarding.done.subtitle", packName))
                        .font(KomzTheme.Typography.body)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .multilineTextAlignment(.center)
                }
            }
            .padding(.horizontal, KomzTheme.Spacing.space6)

            Spacer()

            Button {
                appState.hasCompletedOnboarding = true
            } label: {
                Text(KomzStrings.text("onboarding.done.start_cta"))
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .frame(maxWidth: .infinity)
                    .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                    .background(KomzTheme.Colors.accent, in: Capsule())
            }
            .buttonStyle(KomzPressButtonStyle())
            .accessibilityIdentifier("onboarding_start_button")
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space6)
        }
    }
}

// MARK: - Other Model Sheet (onboarding-other-model)

private struct OtherModelSheetView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss

    @Binding var selectedPackID: String
    let onStartInstall: (ModelPackDescriptor) -> Void
    let onSkip: () -> Void

    @State private var infoSheetPack: ModelPackDescriptor?
    @State private var packPendingDownloadConfirmation: ModelPackDescriptor?

    private var selectedPack: ModelPackDescriptor? {
        appState.modelManager.catalog.packs.first(where: { $0.id == selectedPackID })
            ?? appState.modelManager.defaultPack
            ?? appState.modelManager.catalog.packs.first
    }

    var body: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
                Text(KomzStrings.override("onboarding.choose_pack.title"))
                    .font(KomzTheme.Typography.title)
                    .tracking(KomzTheme.Tracking.title)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .lineLimit(2)

                Spacer()

                Button {
                    dismiss()
                } label: {
                    KomzIcon(.x, size: KomzTheme.Sizes.iconSm)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.close_sheet"))
                .accessibilityIdentifier("other_model_close_button")
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space5)
            .padding(.bottom, KomzTheme.Spacing.space2)

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    Text(KomzStrings.text("onboarding.choose_pack.subtitle"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)

                    ForEach(appState.modelManager.catalog.packs) { pack in
                        OtherModelPackRow(
                            pack: pack,
                            isSelected: pack.id == selectedPack?.id,
                            onSelect: {
                                selectedPackID = pack.id
                            },
                            onShowInfo: {
                                infoSheetPack = pack
                            }
                        )
                    }
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space2)
                .padding(.bottom, KomzTheme.Spacing.space4)
            }

            VStack(spacing: KomzTheme.Spacing.space2) {
                if let pack = selectedPack {
                    let packName = PackDisplayHelper.displayName(for: pack)
                    let approximateSize = KomzFormatters.approximateSize(pack.downloadSize)

                    Button {
                        packPendingDownloadConfirmation = pack
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            KomzIcon(.downloadSimple, size: KomzTheme.Sizes.iconSm)
                            Text(KomzStrings.format("onboarding.install_cta_with_size", packName, approximateSize))
                                .lineLimit(1)
                                .minimumScaleFactor(0.82)
                        }
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.buttonHeight)
                        .padding(.horizontal, KomzTheme.Spacing.space4)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                    .accessibilityIdentifier("other_model_install_button")
                }

                Button {
                    onSkip()
                } label: {
                    Text(KomzStrings.override("onboarding.choose_pack.skip"))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 40)
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("onboarding_skip_button")
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space2)
            .padding(.bottom, KomzTheme.Spacing.space4)
        }
        .background(KomzTheme.Colors.surface.ignoresSafeArea())
        .sheet(item: $infoSheetPack) { pack in
            ModelPackInfoSheet(pack: pack)
                .presentationDetents([.medium])
                .presentationDragIndicator(.visible)
                .presentationCornerRadius(KomzTheme.Radius.lg)
                .preferredColorScheme(appState.appearance.colorScheme)
        }
        .komzDownloadConfirmationAlert(pack: $packPendingDownloadConfirmation) { confirmedPack in
            onStartInstall(confirmedPack)
        }
    }
}

private struct OtherModelPackRow: View {
    let pack: ModelPackDescriptor
    let isSelected: Bool
    let onSelect: () -> Void
    let onShowInfo: () -> Void

    var body: some View {
        let packName = PackDisplayHelper.displayName(for: pack)
        let subtleSize = KomzFormatters.approximateSize(pack.downloadSize)

        HStack(alignment: .top, spacing: KomzTheme.Spacing.space2) {
            Button(action: onSelect) {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    Text(packName)
                        .font(KomzTheme.Typography.headline)
                        .tracking(KomzTheme.Tracking.headline)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)

                    if let badge = PackDisplayHelper.badge(for: pack) {
                        Text(badge)
                            .font(KomzTheme.Typography.allo(11, weight: .semibold, relativeTo: .caption2))
                            .lineLimit(1)
                            .fixedSize(horizontal: true, vertical: false)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .padding(.horizontal, KomzTheme.Spacing.space3)
                            .padding(.vertical, 4)
                            .background(KomzTheme.Colors.accent, in: Capsule())
                    }

                    if let description = PackDisplayHelper.description(for: pack) {
                        Text(description)
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .multilineTextAlignment(.leading)
                            .fixedSize(horizontal: false, vertical: true)
                    }

                    Text(subtleSize)
                        .font(KomzTheme.Typography.allo(11, weight: .regular, relativeTo: .caption2))
                        .foregroundStyle(KomzTheme.Colors.textSecondary.opacity(0.8))
                        .monospacedDigit()
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityAddTraits(isSelected ? [.isSelected] : [])
            .accessibilityIdentifier("onboarding_pack_card_\(pack.id)")

            VStack(alignment: .trailing, spacing: KomzTheme.Spacing.space3) {
                Button(action: onSelect) {
                    ZStack {
                        Circle()
                            .stroke(
                                isSelected ? KomzTheme.Colors.accent : KomzTheme.Colors.controlBorder,
                                lineWidth: 2
                            )
                            .frame(width: 22, height: 22)

                        if isSelected {
                            Circle()
                                .fill(KomzTheme.Colors.accent)
                                .frame(width: 11, height: 11)
                        }
                    }
                    .frame(width: 32, height: 32)
                }
                .buttonStyle(.plain)
                .accessibilityHidden(true)

                Button(action: onShowInfo) {
                    KomzIcon(.info, size: 18)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .frame(width: 32, height: 32)
                        .contentShape(Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(KomzStrings.overrideFormat("packs.info.a11y", packName))
                .accessibilityIdentifier("model_info_button_\(pack.id)")
            }
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.surfaceVariant,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                .stroke(isSelected ? KomzTheme.Colors.accent : Color.clear, lineWidth: 2)
        )
    }
}
