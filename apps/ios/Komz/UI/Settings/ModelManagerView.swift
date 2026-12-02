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
            if appState.modelManager.isOnCellular {
                Section {
                    HStack(alignment: .top, spacing: 12) {
                        Image(systemName: "wifi")
                            .foregroundStyle(KomzTheme.accent)
                        Text(String(localized: "models.wifi_hint"))
                            .font(.subheadline)
                    }
                }
            }

            if !appState.modelManager.installedPacks.isEmpty {
                Section(header: Text(String(localized: "models.section.installed"))) {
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

            Section(header: Text(String(localized: "models.section.available"))) {
                ForEach(appState.modelManager.catalog.packs) { pack in
                    CatalogPackRow(pack: pack)
                }
            }

            Section(
                header: Text(String(localized: "models.section.custom")),
                footer: Text(String(localized: "models.import_folder.footer"))
            ) {
                Button {
                    isImportingFolder = true
                } label: {
                    Label(String(localized: "models.import_folder"), systemImage: "folder.badge.plus")
                }
                .accessibilityIdentifier("import_model_folder_button")

                if let importError {
                    Text(importError)
                        .font(.caption)
                        .foregroundStyle(.red)
                }
            }
        }
        .listStyle(.insetGrouped)
        .navigationTitle(String(localized: "settings.model_manager"))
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
                            String(format: String(localized: "models.import_success"), imported.config.name)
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
            String(localized: "models.delete_confirm_title"),
            isPresented: Binding(
                get: { packPendingDeletion != nil },
                set: { if !$0 { packPendingDeletion = nil } }
            ),
            titleVisibility: .visible
        ) {
            if let target = packPendingDeletion {
                Button(String(localized: "common.delete"), role: .destructive) {
                    try? appState.deleteInstalledPack(id: target.id)
                    packPendingDeletion = nil
                }
            }
            Button(String(localized: "common.cancel"), role: .cancel) {
                packPendingDeletion = nil
            }
        } message: {
            if let target = packPendingDeletion {
                Text(target.config.name)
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
        HStack(spacing: 12) {
            Button(action: onSelect) {
                HStack(spacing: 12) {
                    Image(systemName: isActive ? "checkmark.circle.fill" : "circle")
                        .font(.title3)
                        .foregroundStyle(isActive ? KomzTheme.accent : .secondary)

                    VStack(alignment: .leading, spacing: 3) {
                        Text(pack.config.name)
                            .font(.headline)
                            .foregroundStyle(.primary)
                        Text("\(pack.config.language.uppercased()) • \(KomzTheme.formatByteCount(pack.diskSizeBytes)) • dim \(pack.config.featureDim)")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer()
                }
            }
            .buttonStyle(.plain)

            Button(role: .destructive, action: onDelete) {
                Image(systemName: "trash")
            }
            .buttonStyle(.borderless)
            .accessibilityLabel(String(localized: "common.delete"))
        }
        .padding(.vertical, 4)
    }
}

private struct CatalogPackRow: View {
    @Environment(AppState.self) private var appState
    let pack: ModelPackDescriptor

    var body: some View {
        let isInstalled = appState.modelManager.isInstalled(packID: pack.id)
        let state = appState.modelManager.state(for: pack.id)

        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 6) {
                        Text(pack.name)
                            .font(.headline)
                        if pack.isRecommendedForMobile {
                            Text(String(localized: "models.recommended_badge"))
                                .font(.caption2.weight(.semibold))
                                .padding(.horizontal, 7)
                                .padding(.vertical, 2)
                                .background(KomzTheme.accent.opacity(0.14), in: Capsule())
                                .foregroundStyle(KomzTheme.accent)
                        }
                    }
                    Text("\(KomzTheme.formatByteCount(pack.downloadSize)) • \(pack.id)")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                if isInstalled {
                    Image(systemName: "checkmark.seal.fill")
                        .foregroundStyle(.green)
                        .accessibilityLabel(String(localized: "models.installed"))
                }
            }

            switch state {
            case .idle:
                if !isInstalled {
                    Button {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    } label: {
                        Label(String(localized: "models.download"), systemImage: "arrow.down.circle")
                            .font(.subheadline.weight(.semibold))
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(KomzTheme.accent)
                }

            case .downloading(let progress, let downloaded, let total):
                VStack(alignment: .leading, spacing: 6) {
                    ProgressView(value: progress)
                        .tint(KomzTheme.accent)
                    HStack {
                        Text("\(KomzTheme.formatByteCount(downloaded)) / \(KomzTheme.formatByteCount(total))")
                            .font(.caption)
                            .foregroundStyle(.secondary)
                        Spacer()
                        Button(String(localized: "common.pause")) {
                            appState.modelManager.pauseDownload(for: pack.id)
                        }
                        .font(.caption.weight(.semibold))
                        Button(String(localized: "common.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                        .font(.caption.weight(.semibold))
                    }
                }

            case .paused(let progress, _):
                VStack(alignment: .leading, spacing: 6) {
                    ProgressView(value: progress)
                    HStack {
                        Button(String(localized: "common.resume")) {
                            appState.modelManager.startOrResumeDownload(for: pack)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(KomzTheme.accent)
                        Spacer()
                        Button(String(localized: "common.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                    }
                }

            case .installing:
                HStack(spacing: 8) {
                    ProgressView()
                    Text(String(localized: "models.installing"))
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }

            case .failed(let message):
                VStack(alignment: .leading, spacing: 6) {
                    Text(message)
                        .font(.caption)
                        .foregroundStyle(.red)
                    Button(String(localized: "common.retry")) {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    }
                    .buttonStyle(.bordered)
                }
            }
        }
        .padding(.vertical, 6)
    }
}
