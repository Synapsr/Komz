import KomzCore
import SwiftUI

struct ModelManagerView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @State private var packPendingDeletion: InstalledModelPack?
    @State private var infoSheetPack: ModelPackDescriptor?
    @State private var packPendingDownloadConfirmation: ModelPackDescriptor?

    private var legacyInstalledPacks: [InstalledModelPack] {
        let catalogIDs = Set(appState.modelManager.catalog.packs.map(\.id))
        return appState.modelManager.installedPacks.filter { !catalogIDs.contains($0.id) }
    }

    var body: some View {
        VStack(spacing: KomzTheme.Spacing.space0) {
            HStack(spacing: KomzTheme.Spacing.space3) {
                Button {
                    dismiss()
                } label: {
                    KomzIcon(.arrowLeft, size: KomzTheme.Sizes.iconSm)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .frame(width: KomzTheme.Sizes.minTouchTarget, height: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.surfaceVariant, in: Circle())
                }
                .buttonStyle(KomzPressButtonStyle())
                .accessibilityLabel(KomzStrings.text("a11y.back"))

                Text(KomzStrings.override("packs.title"))
                    .font(KomzTheme.Typography.title)
                    .tracking(KomzTheme.Tracking.title)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)
                    .accessibilityIdentifier("model_manager_title")

                Spacer()
            }
            .padding(.horizontal, KomzTheme.Spacing.space5)
            .padding(.top, KomzTheme.Spacing.space3)
            .padding(.bottom, KomzTheme.Spacing.space3)

            ScrollView {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                    Text(KomzStrings.override("packs.subtitle"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)

                    if let updatePack = appState.modelManager.availableUpdatePack,
                       !appState.modelManager.state(for: updatePack.id).isBusy {
                        updateAvailableBanner(for: updatePack)
                    }

                    if appState.modelManager.isOnCellular {
                        HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                            KomzIcon(.wifiHigh, size: KomzTheme.Sizes.iconSm)
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                            Text(KomzStrings.text("onboarding.choose_pack.wifi_hint"))
                                .font(KomzTheme.Typography.callout)
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                        }
                        .padding(KomzTheme.Spacing.space4)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(
                            KomzTheme.Colors.surfaceVariant,
                            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                        )
                    }

                    ForEach(appState.modelManager.catalog.packs) { pack in
                        UnifiedPackCard(
                            pack: pack,
                            installedPack: appState.modelManager.installedPacks.first(where: { $0.id == pack.id }),
                            isActive: appState.modelManager.activePack?.id == pack.id,
                            hasUpdate: appState.modelManager.isUpdateAvailable(for: pack),
                            onActivate: {
                                appState.switchActivePack(id: pack.id)
                            },
                            onDelete: { installed in
                                packPendingDeletion = installed
                            },
                            onShowInfo: {
                                infoSheetPack = pack
                            },
                            onRequestDownload: { requestedPack in
                                packPendingDownloadConfirmation = requestedPack
                            }
                        )
                    }

                    ForEach(legacyInstalledPacks) { legacyPack in
                        LegacyInstalledPackCard(
                            pack: legacyPack,
                            isActive: appState.modelManager.activePack?.id == legacyPack.id,
                            onActivate: {
                                appState.switchActivePack(id: legacyPack.id)
                            },
                            onDelete: {
                                packPendingDeletion = legacyPack
                            }
                        )
                    }
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space2)
                .padding(.bottom, KomzTheme.Spacing.space8)
            }
        }
        .background(KomzTheme.Colors.background)
        .toolbar(.hidden, for: .navigationBar)
        .sheet(item: $infoSheetPack) { pack in
            ModelPackInfoSheet(pack: pack)
                .presentationDetents([.medium])
                .presentationDragIndicator(.visible)
                .presentationCornerRadius(KomzTheme.Radius.lg)
                .preferredColorScheme(appState.appearance.colorScheme)
        }
        .confirmationDialog(
            packPendingDeletion.map {
                KomzStrings.format("packs.delete.confirm_title", PackDisplayHelper.displayName(for: $0))
            } ?? "",
            isPresented: Binding(
                get: { packPendingDeletion != nil },
                set: { if !$0 { packPendingDeletion = nil } }
            ),
            titleVisibility: .visible
        ) {
            if let target = packPendingDeletion {
                Button(KomzStrings.text("packs.delete.confirm_cta"), role: .destructive) {
                    try? appState.deleteInstalledPack(id: target.id)
                    packPendingDeletion = nil
                }
            }
            Button(KomzStrings.text("packs.delete.cancel"), role: .cancel) {
                packPendingDeletion = nil
            }
        } message: {
            if let target = packPendingDeletion {
                Text(
                    KomzStrings.format(
                        "packs.delete.confirm_body",
                        KomzFormatters.byteCount(target.diskSizeBytes)
                    )
                )
            }
        }
        .komzDownloadConfirmationAlert(pack: $packPendingDownloadConfirmation) { confirmedPack in
            appState.modelManager.startOrResumeDownload(for: confirmedPack, activateOnCompletion: true)
        }
    }

    private func updateAvailableBanner(for pack: ModelPackDescriptor) -> some View {
        let packName = PackDisplayHelper.displayName(for: pack)
        let approximateSize = KomzFormatters.approximateSize(pack.downloadSize)
        let isLegacyMigration = appState.modelManager.hasLegacyPackOnly
        let title = isLegacyMigration
            ? KomzStrings.override("packs.legacy_banner.title")
            : KomzStrings.override("packs.update_banner.title")
        let bodyText = isLegacyMigration
            ? KomzStrings.overrideFormat("packs.legacy_banner.body", packName)
            : KomzStrings.overrideFormat("packs.update_banner.body", packName)

        return VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            Text(title)
                .font(KomzTheme.Typography.headline)
                .tracking(KomzTheme.Tracking.headline)
                .foregroundStyle(KomzTheme.Colors.textOnRecordingSubtle)

            Text(bodyText)
                .font(KomzTheme.Typography.callout)
                .foregroundStyle(KomzTheme.Colors.textOnRecordingSubtle)
                .fixedSize(horizontal: false, vertical: true)

            Button {
                packPendingDownloadConfirmation = pack
            } label: {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    KomzIcon(.downloadSimple, size: KomzTheme.Sizes.iconSm)
                    Text(KomzStrings.format("packs.action.update_with_size", approximateSize))
                }
                .font(KomzTheme.Typography.callout)
                .fontWeight(.semibold)
                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                .background(KomzTheme.Colors.accent, in: Capsule())
            }
            .buttonStyle(KomzPressButtonStyle())
            .accessibilityIdentifier("model_update_banner_cta")
        }
        .padding(KomzTheme.Spacing.space4)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(
            KomzTheme.Colors.recordingSubtle,
            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
        )
    }
}

private struct UnifiedPackCard: View {
    @Environment(AppState.self) private var appState
    let pack: ModelPackDescriptor
    let installedPack: InstalledModelPack?
    let isActive: Bool
    let hasUpdate: Bool
    let onActivate: () -> Void
    let onDelete: (InstalledModelPack) -> Void
    let onShowInfo: () -> Void
    let onRequestDownload: (ModelPackDescriptor) -> Void

    var body: some View {
        let state = appState.modelManager.state(for: pack.id)
        let packName = PackDisplayHelper.displayName(for: pack)
        let subtleSize = KomzFormatters.approximateSize(pack.downloadSize)

        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                HStack(alignment: .center, spacing: KomzTheme.Spacing.space2) {
                    Text(packName)
                        .font(KomzTheme.Typography.headline)
                        .tracking(KomzTheme.Tracking.headline)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .lineLimit(1)
                        .minimumScaleFactor(0.85)
                        .layoutPriority(1)

                    Spacer(minLength: KomzTheme.Spacing.space2)

                    Button(action: onShowInfo) {
                        KomzIcon(.info, size: 18)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .frame(width: 32, height: 32)
                            .contentShape(Circle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(KomzStrings.overrideFormat("packs.info.a11y", packName))
                    .accessibilityIdentifier("model_info_button_\(pack.id)")

                    statusBadge
                }

                if hasUpdate {
                    Text(KomzStrings.override("packs.update_banner.title"))
                        .font(KomzTheme.Typography.allo(11, weight: .semibold, relativeTo: .caption2))
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .foregroundStyle(KomzTheme.Colors.textOnRecordingSubtle)
                        .padding(.horizontal, KomzTheme.Spacing.space3)
                        .padding(.vertical, 4)
                        .background(KomzTheme.Colors.recordingSubtle, in: Capsule())
                } else if let badge = PackDisplayHelper.badge(for: pack), !isActive {
                    Text(badge)
                        .font(KomzTheme.Typography.allo(11, weight: .semibold, relativeTo: .caption2))
                        .lineLimit(1)
                        .fixedSize(horizontal: true, vertical: false)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .padding(.horizontal, KomzTheme.Spacing.space3)
                        .padding(.vertical, 4)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                }
            }

            if let description = PackDisplayHelper.description(for: pack) {
                Text(description)
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                    .fixedSize(horizontal: false, vertical: true)
            }

            Text(subtleSize)
                .font(KomzTheme.Typography.allo(11, weight: .regular, relativeTo: .caption2))
                .foregroundStyle(KomzTheme.Colors.textSecondary.opacity(0.8))
                .monospacedDigit()

            switch state {
            case .idle:
                if hasUpdate {
                    Button {
                        onRequestDownload(pack)
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            KomzIcon(.downloadSimple, size: KomzTheme.Sizes.iconSm)
                            Text(KomzStrings.format("packs.action.update_with_size", subtleSize))
                        }
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .padding(.horizontal, KomzTheme.Spacing.space5)
                        .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                    .accessibilityIdentifier("model_update_button_\(pack.id)")
                } else if let installed = installedPack, !isActive {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Button(action: onActivate) {
                            Text(KomzStrings.text("packs.action.set_active"))
                                .font(KomzTheme.Typography.callout)
                                .fontWeight(.semibold)
                                .lineLimit(1)
                                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                .padding(.horizontal, KomzTheme.Spacing.space5)
                                .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                                .background(KomzTheme.Colors.accent, in: Capsule())
                                .fixedSize(horizontal: true, vertical: false)
                        }
                        .buttonStyle(KomzPressButtonStyle())

                        Button(role: .destructive) {
                            onDelete(installed)
                        } label: {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                KomzIcon(.trash, size: 17)
                                Text(KomzStrings.text("packs.action.delete"))
                                    .lineLimit(1)
                            }
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnDangerSubtle)
                            .padding(.horizontal, KomzTheme.Spacing.space4)
                            .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                            .background(KomzTheme.Colors.dangerSubtle, in: Capsule())
                            .fixedSize(horizontal: true, vertical: false)
                        }
                        .buttonStyle(KomzPressButtonStyle())
                    }
                } else if let installed = installedPack, isActive, appState.modelManager.installedPacks.count > 1 {
                    Button(role: .destructive) {
                        onDelete(installed)
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            KomzIcon(.trash, size: 17)
                            Text(KomzStrings.text("packs.action.delete"))
                        }
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnDangerSubtle)
                        .padding(.horizontal, KomzTheme.Spacing.space4)
                        .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.dangerSubtle, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                } else if installedPack == nil {
                    Button {
                        onRequestDownload(pack)
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            KomzIcon(.downloadSimple, size: KomzTheme.Sizes.iconSm)
                            Text(KomzStrings.format("packs.action.download", subtleSize))
                        }
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .padding(.horizontal, KomzTheme.Spacing.space5)
                        .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                    .accessibilityIdentifier("model_install_button_\(pack.id)")
                }

            case .downloading(let progress, _, _):
                let pct = Int((progress * 100.0).rounded())
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    KomzProgressBar(value: progress)
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Text(KomzStrings.percent("packs.status.downloading", pct))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .lineLimit(1)
                            .minimumScaleFactor(0.85)
                            .monospacedDigit()
                        Spacer(minLength: KomzTheme.Spacing.space2)
                        Button(KomzStrings.text("onboarding.downloading.pause")) {
                            appState.modelManager.pauseDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.caption)
                        .fontWeight(.semibold)
                        .lineLimit(1)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .fixedSize(horizontal: true, vertical: false)

                        Button(KomzStrings.text("packs.action.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.caption)
                        .fontWeight(.semibold)
                        .lineLimit(1)
                        .foregroundStyle(KomzTheme.Colors.danger)
                        .fixedSize(horizontal: true, vertical: false)
                        .padding(.leading, KomzTheme.Spacing.space2)
                    }
                }

            case .paused(let progress, _):
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                    KomzProgressBar(value: progress)
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Button {
                            appState.modelManager.startOrResumeDownload(for: pack, activateOnCompletion: true)
                        } label: {
                            Text(KomzStrings.text("onboarding.downloading.resume"))
                                .font(KomzTheme.Typography.callout)
                                .fontWeight(.semibold)
                                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 44)
                                .background(KomzTheme.Colors.accent, in: Capsule())
                        }
                        .buttonStyle(KomzPressButtonStyle())

                        Button(role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        } label: {
                            Text(KomzStrings.text("packs.action.cancel"))
                                .font(KomzTheme.Typography.callout)
                                .fontWeight(.semibold)
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                .padding(.horizontal, KomzTheme.Spacing.space4)
                                .frame(minHeight: 44)
                                .background(KomzTheme.Colors.background, in: Capsule())
                        }
                        .buttonStyle(KomzPressButtonStyle())
                    }
                }

            case .installing:
                HStack(spacing: KomzTheme.Spacing.space2) {
                    ProgressView()
                        .controlSize(.small)
                        .tint(KomzTheme.Colors.signature)
                    Text(KomzStrings.text("onboarding.downloading.verifying"))
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }

            case .failed(let message):
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    Text(message)
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.danger)
                    Button {
                        onRequestDownload(pack)
                    } label: {
                        Text(KomzStrings.text("packs.action.retry"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 44)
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
        .overlay(
            RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                .stroke(isActive ? KomzTheme.Colors.accent : Color.clear, lineWidth: 2)
        )
    }

    @ViewBuilder
    private var statusBadge: some View {
        if isActive {
            HStack(spacing: KomzTheme.Spacing.space1) {
                KomzIcon(.check, size: 13)
                Text(KomzStrings.text("packs.status.active"))
                    .lineLimit(1)
            }
            .font(KomzTheme.Typography.caption)
            .fontWeight(.semibold)
            .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
            .padding(.horizontal, KomzTheme.Spacing.space3)
            .padding(.vertical, KomzTheme.Spacing.space1)
            .background(KomzTheme.Colors.successSubtle, in: Capsule())
            .fixedSize(horizontal: true, vertical: false)
        } else if installedPack != nil {
            Text(KomzStrings.text("packs.status.installed"))
                .font(KomzTheme.Typography.caption)
                .fontWeight(.medium)
                .lineLimit(1)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .padding(.horizontal, KomzTheme.Spacing.space3)
                .padding(.vertical, KomzTheme.Spacing.space1)
                .background(KomzTheme.Colors.background, in: Capsule())
                .fixedSize(horizontal: true, vertical: false)
        } else {
            Text(KomzStrings.text("packs.status.available"))
                .font(KomzTheme.Typography.caption)
                .fontWeight(.medium)
                .lineLimit(1)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .padding(.horizontal, KomzTheme.Spacing.space3)
                .padding(.vertical, KomzTheme.Spacing.space1)
                .background(KomzTheme.Colors.background, in: Capsule())
                .fixedSize(horizontal: true, vertical: false)
        }
    }
}

private struct LegacyInstalledPackCard: View {
    let pack: InstalledModelPack
    let isActive: Bool
    let onActivate: () -> Void
    let onDelete: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                    Text(PackDisplayHelper.displayName(for: pack))
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                    Text(KomzFormatters.approximateSize(pack.diskSizeBytes))
                        .font(KomzTheme.Typography.allo(11, weight: .regular, relativeTo: .caption2))
                        .foregroundStyle(KomzTheme.Colors.textSecondary.opacity(0.8))
                }

                Spacer()

                if isActive {
                    HStack(spacing: KomzTheme.Spacing.space1) {
                        KomzIcon(.check, size: 13)
                        Text(KomzStrings.text("packs.status.active"))
                            .lineLimit(1)
                    }
                    .font(KomzTheme.Typography.caption)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
                    .padding(.horizontal, KomzTheme.Spacing.space3)
                    .padding(.vertical, KomzTheme.Spacing.space1)
                    .background(KomzTheme.Colors.successSubtle, in: Capsule())
                    .fixedSize(horizontal: true, vertical: false)
                }
            }

            HStack(spacing: KomzTheme.Spacing.space2) {
                if !isActive {
                    Button(action: onActivate) {
                        Text(KomzStrings.text("packs.action.set_active"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                            .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                }

                Button(role: .destructive, action: onDelete) {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        KomzIcon(.trash, size: 17)
                        Text(KomzStrings.text("packs.action.delete"))
                    }
                    .font(KomzTheme.Typography.callout)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnDangerSubtle)
                    .padding(.horizontal, KomzTheme.Spacing.space4)
                    .frame(maxWidth: isActive ? .infinity : nil)
                    .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                    .background(KomzTheme.Colors.dangerSubtle, in: Capsule())
                }
                .buttonStyle(KomzPressButtonStyle())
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
                .stroke(isActive ? KomzTheme.Colors.accent : Color.clear, lineWidth: 2)
        )
    }
}
