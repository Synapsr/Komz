import SwiftUI

struct SettingsView: View {
    @Environment(AppState.self) private var appState
    @State private var feedbackURLDraft: String = ""
    @State private var catalogURLDraft: String = ""

    var body: some View {
        @Bindable var bindableAppState = appState

        NavigationStack {
            Form {
                Section(header: Text(KomzStrings.text("settings.section.models"))) {
                    NavigationLink(destination: ModelManagerView()) {
                        HStack(spacing: KomzTheme.Spacing.space3) {
                            Image(systemName: "cpu")
                                .foregroundStyle(KomzTheme.Colors.accent)
                            Text(KomzStrings.text("packs.title"))
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                            Spacer()
                            if let active = appState.modelManager.activePack {
                                Text(PackDisplayHelper.displayName(for: active))
                                    .font(KomzTheme.Typography.caption)
                                    .foregroundStyle(KomzTheme.Colors.textSecondary)
                                    .lineLimit(1)
                            }
                        }
                    }
                    .accessibilityIdentifier("settings_model_manager_link")
                }

                Section(header: Text(KomzStrings.text("settings.section.preferences"))) {
                    Picker(KomzStrings.text("settings.appearance.label"), selection: $bindableAppState.appearance) {
                        ForEach(AppAppearance.allCases) { option in
                            Text(option.localizedLabel).tag(option)
                        }
                    }
                }

                Section(
                    header: Text(KomzStrings.text("settings.section.feedback")),
                    footer: Text(KomzStrings.text("settings.feedback_url.helper"))
                ) {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                        Text(KomzStrings.text("settings.feedback_url.label"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                        TextField(
                            text: $feedbackURLDraft,
                            prompt: Text(
                                verbatim: appState.feedbackService.buildFeedbackURL.isEmpty
                                    ? KomzStrings.text("settings.feedback_url.placeholder")
                                    : appState.feedbackService.buildFeedbackURL
                            )
                        ) {
                            Text(KomzStrings.text("settings.feedback_url.label"))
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
                        Text(KomzStrings.count("feedback.queue.pending", appState.feedbackService.pendingCount))
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                        Spacer()
                        Text("\(appState.feedbackService.pendingCount)")
                            .foregroundStyle(KomzTheme.Colors.textSecondary)
                    }

                    if appState.feedbackService.pendingCount > 0 {
                        Button {
                            Task {
                                _ = await appState.feedbackService.flushQueue(forceAll: true)
                            }
                        } label: {
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                Image(systemName: "arrow.clockwise")
                                Text(KomzStrings.override("settings.feedback_retry_now"))
                                Spacer()
                                if appState.feedbackService.isSyncing {
                                    ProgressView()
                                }
                            }
                        }
                        .disabled(appState.feedbackService.isSyncing)
                    }

                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                        Text(KomzStrings.override("settings.catalog_url.label"))
                            .font(KomzTheme.Typography.callout)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                        TextField(
                            text: $catalogURLDraft,
                            prompt: Text(verbatim: "https://example.org/catalog.json")
                        ) {
                            Text(KomzStrings.override("settings.catalog_url.label"))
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
                            HStack(spacing: KomzTheme.Spacing.space2) {
                                Image(systemName: "arrow.triangle.2.circlepath")
                                Text(KomzStrings.override("settings.catalog_url.refresh"))
                                Spacer()
                                if appState.modelManager.isRefreshingCatalog {
                                    ProgressView()
                                }
                            }
                        }
                    }
                }

                Section(header: Text(KomzStrings.text("settings.section.privacy_about"))) {
                    NavigationLink(destination: PrivacyView()) {
                        HStack(spacing: KomzTheme.Spacing.space3) {
                            Image(systemName: "hand.raised.fill")
                                .foregroundStyle(KomzTheme.Colors.accent)
                            Text(KomzStrings.text("settings.privacy.link"))
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                        }
                    }
                    NavigationLink(destination: AboutLicensesView()) {
                        HStack(spacing: KomzTheme.Spacing.space3) {
                            Image(systemName: "info.circle")
                                .foregroundStyle(KomzTheme.Colors.accent)
                            Text(KomzStrings.text("settings.licenses.link"))
                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                        }
                    }
                }
            }
            .scrollContentBackground(.hidden)
            .background(KomzTheme.Colors.background)
            .navigationTitle(KomzStrings.text("settings.title"))
            .onAppear {
                feedbackURLDraft = appState.feedbackService.feedbackURLOverride
                catalogURLDraft = appState.modelManager.remoteCatalogURLOverride
            }
        }
    }
}
