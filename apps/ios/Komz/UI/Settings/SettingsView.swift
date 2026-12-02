import SwiftUI

struct SettingsView: View {
    @Environment(AppState.self) private var appState
    @State private var feedbackURLDraft: String = ""
    @State private var catalogURLDraft: String = ""

    var body: some View {
        NavigationStack {
            Form {
                Section(header: Text(String(localized: "settings.section.models"))) {
                    NavigationLink(destination: ModelManagerView()) {
                        HStack {
                            Label(String(localized: "settings.model_manager"), systemImage: "cpu")
                            Spacer()
                            if let active = appState.modelManager.activePack {
                                Text(active.config.name)
                                    .font(.caption)
                                    .foregroundStyle(.secondary)
                                    .lineLimit(1)
                            }
                        }
                    }
                    .accessibilityIdentifier("settings_model_manager_link")
                }

                Section(
                    header: Text(String(localized: "settings.section.advanced")),
                    footer: Text(String(localized: "settings.feedback_url.footer"))
                ) {
                    VStack(alignment: .leading, spacing: 6) {
                        Text(String(localized: "settings.feedback_url.label"))
                            .font(.subheadline.weight(.medium))
                        TextField(
                            text: $feedbackURLDraft,
                            prompt: Text(
                                verbatim: appState.feedbackService.buildFeedbackURL.isEmpty
                                    ? "https://feedback.komz.bzh"
                                    : appState.feedbackService.buildFeedbackURL
                            )
                        ) {
                            Text(String(localized: "settings.feedback_url.label"))
                        }
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .onSubmit {
                            appState.feedbackService.feedbackURLOverride = feedbackURLDraft
                        }
                        .onChange(of: feedbackURLDraft) { _, newValue in
                            appState.feedbackService.feedbackURLOverride = newValue
                        }
                    }

                    HStack {
                        Text(String(localized: "settings.pending_feedback"))
                        Spacer()
                        Text("\(appState.feedbackService.pendingCount)")
                            .foregroundStyle(.secondary)
                    }

                    if appState.feedbackService.pendingCount > 0 {
                        Button {
                            Task {
                                _ = await appState.feedbackService.flushQueue(forceAll: true)
                            }
                        } label: {
                            HStack {
                                Label(String(localized: "settings.retry_feedback_now"), systemImage: "arrow.clockwise")
                                Spacer()
                                if appState.feedbackService.isSyncing {
                                    ProgressView()
                                }
                            }
                        }
                        .disabled(appState.feedbackService.isSyncing)
                    }

                    VStack(alignment: .leading, spacing: 6) {
                        Text(String(localized: "settings.catalog_url.label"))
                            .font(.subheadline.weight(.medium))
                        TextField(
                            text: $catalogURLDraft,
                            prompt: Text(verbatim: "https://example.org/catalog.json")
                        ) {
                            Text(String(localized: "settings.catalog_url.label"))
                        }
                        .keyboardType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .onChange(of: catalogURLDraft) { _, newValue in
                            appState.modelManager.remoteCatalogURLOverride = newValue
                        }
                    }

                    if !catalogURLDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                        Button {
                            Task {
                                await appState.modelManager.refreshCatalogIfConfigured()
                            }
                        } label: {
                            HStack {
                                Label(String(localized: "settings.refresh_catalog"), systemImage: "arrow.triangle.2.circlepath")
                                Spacer()
                                if appState.modelManager.isRefreshingCatalog {
                                    ProgressView()
                                }
                            }
                        }
                    }
                }

                Section(header: Text(String(localized: "settings.section.info"))) {
                    NavigationLink(destination: PrivacyView()) {
                        Label(String(localized: "settings.privacy"), systemImage: "hand.raised.fill")
                    }
                    NavigationLink(destination: AboutLicensesView()) {
                        Label(String(localized: "settings.about_licenses"), systemImage: "info.circle")
                    }
                }
            }
            .navigationTitle(String(localized: "tab.settings"))
            .onAppear {
                feedbackURLDraft = appState.feedbackService.feedbackURLOverride
                catalogURLDraft = appState.modelManager.remoteCatalogURLOverride
            }
        }
    }
}
