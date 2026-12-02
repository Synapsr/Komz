import KomzCore
import SwiftUI
import UniformTypeIdentifiers

struct ModelManagerView: View {
    @Environment(AppState.self) private var appState
    @State private var isImportingFolder = false
    @State private var importError: String?
    @State private var packPendingDeletion: InstalledModelPack?

    var body: some View {
        List {
            Section {
                HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                    Image(systemName: "info.circle.fill")
                        .foregroundStyle(KomzTheme.Colors.accent)
                    Text(KomzStrings.text("packs.temp_banner"))
                        .font(KomzTheme.Typography.callout)
                        .foregroundStyle(KomzTheme.Colors.textPrimary)
                }
            }

            if appState.modelManager.isOnCellular {
                Section {
                    HStack(alignment: .top, spacing: KomzTheme.Spacing.space3) {
                        Image(systemName: "wifi")
                            .foregroundStyle(KomzTheme.Colors.accent)
                        Text(KomzStrings.text("onboarding.choose_pack.wifi_hint"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                    }
                }
            }

            if !appState.modelManager.installedPacks.isEmpty {
                Section(header: Text(KomzStrings.text("packs.status.installed"))) {
                    ForEach(appState.modelManager.installedPacks) { pack in
                        InstalledPackRow(
                            pack: pack,
                            isActive: appState.modelManager.activePack?.id == pack.id,
                            onSelect: {
                                appState.switchActivePack(id: pack.id)
                            },
                            onDelete: {
                                packPendingDeletion = pack
                            }
                        )
                    }
                }
            }

            Section(header: Text(KomzStrings.text("packs.status.available"))) {
                ForEach(appState.modelManager.catalog.packs) { pack in
                    CatalogPackRow(pack: pack)
                }
            }

            Section(
                header: Text(KomzStrings.text("packs.import_folder.title")),
                footer: Text(KomzStrings.text("errors.invalid_model_folder.body"))
            ) {
                Button {
                    isImportingFolder = true
                } label: {
                    HStack(spacing: KomzTheme.Spacing.space3) {
                        Image(systemName: "folder.badge.plus")
                            .foregroundStyle(KomzTheme.Colors.accent)
                        VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                            Text(KomzStrings.text("packs.import_folder.cta"))
                                .font(KomzTheme.Typography.headline)
                                .foregroundStyle(KomzTheme.Colors.accent)
                            Text(KomzStrings.text("packs.import_folder.description"))
                                .font(KomzTheme.Typography.caption)
                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                        }
                    }
                    .padding(.vertical, KomzTheme.Spacing.space1)
                }
                .buttonStyle(.plain)
                .accessibilityIdentifier("import_model_folder_button")

                if let importError {
                    Text(importError)
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.danger)
                }
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
        .background(KomzTheme.Colors.background)
        .navigationTitle(KomzStrings.text("packs.title"))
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

private struct InstalledPackRow: View {
    let pack: InstalledModelPack
    let isActive: Bool
    let onSelect: () -> Void
    let onDelete: () -> Void

    var body: some View {
        HStack(spacing: KomzTheme.Spacing.space3) {
            Button(action: onSelect) {
                HStack(spacing: KomzTheme.Spacing.space3) {
                    Image(systemName: isActive ? "checkmark.circle.fill" : "circle")
                        .font(KomzTheme.Typography.title)
                        .foregroundStyle(isActive ? KomzTheme.Colors.accent : KomzTheme.Colors.textSecondary)

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            Text(PackDisplayHelper.displayName(for: pack))
                                .font(KomzTheme.Typography.headline)
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                            if isActive {
                                Text(KomzStrings.text("packs.status.active"))
                                    .font(KomzTheme.Typography.caption)
                                    .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
                                    .padding(.horizontal, KomzTheme.Spacing.space2)
                                    .padding(.vertical, KomzTheme.Spacing.space1)
                                    .background(KomzTheme.Colors.successSubtle, in: Capsule())
                            }
                        }
                        Text("\(pack.config.language.uppercased()) · \(KomzFormatters.byteCount(pack.diskSizeBytes))")
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }
                    Spacer()
                }
            }
            .buttonStyle(.plain)

            Button(role: .destructive, action: onDelete) {
                Image(systemName: "trash")
                    .foregroundStyle(KomzTheme.Colors.danger)
            }
            .buttonStyle(.borderless)
            .accessibilityLabel(KomzStrings.text("packs.action.delete"))
        }
        .padding(.vertical, KomzTheme.Spacing.space1)
    }
}

private struct CatalogPackRow: View {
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
                        Text(packName)
                            .font(KomzTheme.Typography.headline)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                        if let badge = PackDisplayHelper.badge(for: pack) {
                            Text(badge)
                                .font(KomzTheme.Typography.caption)
                                .padding(.horizontal, KomzTheme.Spacing.space2)
                                .padding(.vertical, KomzTheme.Spacing.space1)
                                .background(KomzTheme.Colors.accentSubtle, in: Capsule())
                                .foregroundStyle(KomzTheme.Colors.textOnAccentSubtle)
                        }
                    }

                    if let description = PackDisplayHelper.description(for: pack) {
                        Text(description)
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }

                    Text("\(sizeText) · \(pack.id)")
                        .font(KomzTheme.Typography.caption)
                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                }
                Spacer()
                if isInstalled {
                    Image(systemName: "checkmark.seal.fill")
                        .foregroundStyle(KomzTheme.Colors.success)
                        .accessibilityLabel(KomzStrings.text("packs.status.installed"))
                }
            }

            switch state {
            case .idle:
                if !isInstalled {
                    // Explicit HStack (not Label) inside List row so the icon renders cleanly without a left gap.
                    Button {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    } label: {
                        HStack(spacing: KomzTheme.Spacing.space2) {
                            Image(systemName: "arrow.down.circle.fill")
                            Text(KomzStrings.format("packs.action.download", sizeText))
                        }
                        .font(KomzTheme.Typography.headline)
                        .foregroundStyle(KomzTheme.Colors.textOnAccent)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: KomzTheme.Sizes.minTouchTarget)
                        .background(KomzTheme.Colors.accent, in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md))
                    }
                    .buttonStyle(.plain)
                }

            case .downloading(let progress, _, _):
                let pct = Int((progress * 100.0).rounded())
                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                    ProgressView(value: progress)
                        .tint(KomzTheme.Colors.accent)
                    HStack {
                        Text(KomzStrings.percent("packs.status.downloading", pct))
                            .font(KomzTheme.Typography.caption)
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                        Spacer()
                        Button(KomzStrings.override("packs.action.pause")) {
                            appState.modelManager.pauseDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.caption)
                        .buttonStyle(.borderless)
                        Button(KomzStrings.text("packs.action.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                        .font(KomzTheme.Typography.caption)
                        .buttonStyle(.borderless)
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
                        Button(KomzStrings.text("packs.action.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                        .buttonStyle(.borderless)
                    }
                }

            case .installing:
                HStack(spacing: KomzTheme.Spacing.space2) {
                    ProgressView()
                    Text(KomzStrings.text("onboarding.downloading.verifying"))
                        .font(KomzTheme.Typography.caption)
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
                    .buttonStyle(.bordered)
                }
            }
        }
        .padding(.vertical, KomzTheme.Spacing.space2)
    }
}
