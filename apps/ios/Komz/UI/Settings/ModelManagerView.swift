import KomzCore
import SwiftUI
import UniformTypeIdentifiers

struct ModelManagerView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.dismiss) private var dismiss
    @State private var isImportingFolder = false
    @State private var importError: String?
    @State private var packPendingDeletion: InstalledModelPack?
    @State private var catalogURLDraft: String = ""

    private var customInstalledPacks: [InstalledModelPack] {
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

                Text(KomzStrings.text("packs.title"))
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
                    Text(KomzStrings.text("packs.temp_banner"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                        .fixedSize(horizontal: false, vertical: true)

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
                            onActivate: {
                                appState.switchActivePack(id: pack.id)
                            },
                            onDelete: { installed in
                                packPendingDeletion = installed
                            }
                        )
                    }

                    ForEach(customInstalledPacks) { customPack in
                        CustomInstalledPackCard(
                            pack: customPack,
                            isActive: appState.modelManager.activePack?.id == customPack.id,
                            onActivate: {
                                appState.switchActivePack(id: customPack.id)
                            },
                            onDelete: {
                                packPendingDeletion = customPack
                            }
                        )
                    }

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                        Text(KomzStrings.text("packs.import_folder.title"))
                            .font(KomzTheme.Typography.headline)
                            .tracking(KomzTheme.Tracking.headline)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                        Text(KomzStrings.text("packs.import_folder.description"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)

                        Button {
                            isImportingFolder = true
                        } label: {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                KomzIcon(.folderOpen, size: KomzTheme.Sizes.iconSm)
                                Text(KomzStrings.text("packs.import_folder.cta"))
                            }
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.semibold)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                            .padding(.horizontal, KomzTheme.Spacing.space5)
                            .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                            .background(KomzTheme.Colors.background, in: Capsule())
                        }
                        .buttonStyle(KomzPressButtonStyle())
                        .accessibilityIdentifier("import_model_folder_button")

                        if let importError {
                            Text(importError)
                                .font(KomzTheme.Typography.caption)
                                .foregroundStyle(KomzTheme.Colors.danger)
                        }

                        Text(KomzStrings.text("errors.invalid_model_folder.body"))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }
                    .padding(KomzTheme.Spacing.space4)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(
                        KomzTheme.Colors.surfaceVariant,
                        in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                    )

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                        Text(KomzStrings.override("settings.catalog_url.label"))
                            .font(KomzTheme.Typography.callout)
                            .fontWeight(.medium)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                        TextField(
                            text: $catalogURLDraft,
                            prompt: Text(verbatim: "https://example.org/catalog.json")
                        ) {
                            Text(KomzStrings.override("settings.catalog_url.label"))
                        }
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .padding(.horizontal, KomzTheme.Spacing.space4)
                        .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                        .background(
                            KomzTheme.Colors.background,
                            in: RoundedRectangle(cornerRadius: KomzTheme.Radius.sm, style: .continuous)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: KomzTheme.Radius.sm, style: .continuous)
                                .stroke(KomzTheme.Colors.controlBorder, lineWidth: 1.5)
                        )
                        .onChange(of: catalogURLDraft) { _, newValue in
                            appState.modelManager.remoteCatalogURLOverride = newValue
                        }

                        if !catalogURLDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                            Button {
                                Task {
                                    await appState.modelManager.refreshCatalogIfConfigured()
                                }
                            } label: {
                                HStack(spacing: KomzTheme.Spacing.space2) {
                                    if appState.modelManager.isRefreshingCatalog {
                                        ProgressView()
                                            .controlSize(.small)
                                    }
                                    Text(KomzStrings.override("settings.catalog_url.refresh"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.semibold)
                                }
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 44)
                                .background(KomzTheme.Colors.background, in: Capsule())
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
                }
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.top, KomzTheme.Spacing.space2)
                .padding(.bottom, KomzTheme.Spacing.space8)
            }
        }
        .background(KomzTheme.Colors.background)
        .toolbar(.hidden, for: .navigationBar)
        .onAppear {
            catalogURLDraft = appState.modelManager.remoteCatalogURLOverride
        }
        .fileImporter(
            isPresented: $isImportingFolder,
            allowedContentTypes: [.folder],
            allowsMultipleSelection: false
        ) { result in
            switch result {
            case .success(let urls):
                guard let url = urls.first else { return }
                importError = nil
                Task {
                    do {
                        let imported = try await appState.modelManager.importCustomFolder(from: url)
                        appState.showToast(
                            KomzStrings.overrideFormat(
                                "packs.import_folder.success",
                                PackDisplayHelper.displayName(for: imported)
                            )
                        )
                    } catch {
                        importError = error.localizedDescription
                    }
                }
            case .failure(let error):
                importError = error.localizedDescription
            }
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
    }
}

private struct UnifiedPackCard: View {
    @Environment(AppState.self) private var appState
    let pack: ModelPackDescriptor
    let installedPack: InstalledModelPack?
    let isActive: Bool
    let onActivate: () -> Void
    let onDelete: (InstalledModelPack) -> Void

    var body: some View {
        let state = appState.modelManager.state(for: pack.id)
        let packName = PackDisplayHelper.displayName(for: pack)
        let sizeText = KomzFormatters.byteCount(pack.downloadSize)

        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            HStack(alignment: .center, spacing: KomzTheme.Spacing.space3) {
                Text("\(packName) · \(sizeText)")
                    .font(KomzTheme.Typography.headline)
                    .tracking(KomzTheme.Tracking.headline)
                    .foregroundStyle(KomzTheme.Colors.textPrimary)

                Spacer(minLength: KomzTheme.Spacing.space2)

                statusBadge
            }

            if let description = PackDisplayHelper.description(for: pack) {
                Text(description)
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textSecondary)
            }

            switch state {
            case .idle:
                if let installed = installedPack, !isActive {
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Button(action: onActivate) {
                            Text(KomzStrings.text("packs.action.set_active"))
                                .font(KomzTheme.Typography.callout)
                                .fontWeight(.semibold)
                                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                .padding(.horizontal, KomzTheme.Spacing.space5)
                                .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                                .background(KomzTheme.Colors.accent, in: Capsule())
                        }
                        .buttonStyle(KomzPressButtonStyle())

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
                        appState.modelManager.startOrResumeDownload(for: pack)
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            KomzIcon(.downloadSimple, size: KomzTheme.Sizes.iconSm)
                            Text(KomzStrings.format("packs.action.download", sizeText))
                        }
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .padding(.horizontal, KomzTheme.Spacing.space5)
                        .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.accent, in: Capsule())
                    }
                    .buttonStyle(KomzPressButtonStyle())
                }

            case .downloading(let progress, _, _):
                let pct = Int((progress * 100.0).rounded())
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    KomzProgressBar(value: progress)
                    HStack {
                        Text(KomzStrings.percent("packs.status.downloading", pct))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                            .monospacedDigit()
                        Spacer()
                        Button(KomzStrings.text("onboarding.downloading.pause")) {
                            appState.modelManager.pauseDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.caption)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                        Button(KomzStrings.text("packs.action.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.caption)
                        .fontWeight(.semibold)
                        .foregroundStyle(KomzTheme.Colors.danger)
                        .padding(.leading, KomzTheme.Spacing.space3)
                    }
                }

            case .paused(let progress, _):
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
                    KomzProgressBar(value: progress)
                    HStack(spacing: KomzTheme.Spacing.space2) {
                        Button {
                            appState.modelManager.startOrResumeDownload(for: pack)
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
                        appState.modelManager.startOrResumeDownload(for: pack)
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
            }
            .font(KomzTheme.Typography.caption)
            .fontWeight(.semibold)
            .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
            .padding(.horizontal, KomzTheme.Spacing.space3)
            .padding(.vertical, KomzTheme.Spacing.space1)
            .background(KomzTheme.Colors.successSubtle, in: Capsule())
        } else if installedPack != nil {
            Text(KomzStrings.text("packs.status.installed"))
                .font(KomzTheme.Typography.caption)
                .fontWeight(.medium)
                .foregroundStyle(KomzTheme.Colors.textPrimary)
                .padding(.horizontal, KomzTheme.Spacing.space3)
                .padding(.vertical, KomzTheme.Spacing.space1)
                .background(KomzTheme.Colors.background, in: Capsule())
        } else {
            Text(KomzStrings.text("packs.status.available"))
                .font(KomzTheme.Typography.caption)
                .fontWeight(.medium)
                .foregroundStyle(KomzTheme.Colors.textSecondary)
                .padding(.horizontal, KomzTheme.Spacing.space3)
                .padding(.vertical, KomzTheme.Spacing.space1)
                .background(KomzTheme.Colors.background, in: Capsule())
        }
    }
}

private struct CustomInstalledPackCard: View {
    let pack: InstalledModelPack
    let isActive: Bool
    let onActivate: () -> Void
    let onDelete: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space3) {
            HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                    Text(PackDisplayHelper.fullDisplayName(packID: pack.id, config: pack.config))
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)

                    Text("\(pack.config.language.uppercased()) · \(KomzFormatters.byteCount(pack.diskSizeBytes))")
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }

                Spacer()

                if isActive {
                    HStack(spacing: KomzTheme.Spacing.space1) {
                        KomzIcon(.check, size: 13)
                        Text(KomzStrings.text("packs.status.active"))
                    }
                    .font(KomzTheme.Typography.caption)
                    .fontWeight(.semibold)
                    .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
                    .padding(.horizontal, KomzTheme.Spacing.space3)
                    .padding(.vertical, KomzTheme.Spacing.space1)
                    .background(KomzTheme.Colors.successSubtle, in: Capsule())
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
