import SwiftUI

struct SettingsView: View {
    @Environment(AppState.self) private var appState
    @State private var feedbackURLDraft: String = ""
    @State private var catalogURLDraft: String = ""

    var body: some View {
        @Bindable var bindableAppState = appState

        NavigationStack {
            VStack(spacing: KomzTheme.Spacing.space0) {
                KomzBrandHeader()

                ScrollView {
                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space6) {
                        Text(KomzStrings.text("settings.title"))
                            .font(KomzTheme.Typography.title)
                            .tracking(KomzTheme.Tracking.title)
                            .foregroundStyle(KomzTheme.Colors.textPrimary)

                        // MARK: Voice Models
                        sectionGroup(title: KomzStrings.text("settings.section.models")) {
                            NavigationLink(destination: ModelManagerView()) {
                                HStack(spacing: KomzTheme.Spacing.space3) {
                                    VStack(alignment: .leading, spacing: KomzTheme.Spacing.space1) {
                                        if let active = appState.modelManager.activePack {
                                            Text(PackDisplayHelper.fullDisplayName(packID: active.id, config: active.config))
                                                .font(KomzTheme.Typography.callout)
                                                .fontWeight(.semibold)
                                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                                .multilineTextAlignment(.leading)

                                            let packSize = appState.modelManager.catalog.packs
                                                .first(where: { $0.id == active.id })?.downloadSize ?? active.diskSizeBytes
                                            Text("\(KomzFormatters.byteCount(packSize)) · \(KomzStrings.text("main.offline_badge"))")
                                                .font(KomzTheme.Typography.caption)
                                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        } else {
                                            Text(KomzStrings.text("packs.title"))
                                                .font(KomzTheme.Typography.callout)
                                                .fontWeight(.semibold)
                                                .foregroundStyle(KomzTheme.Colors.textPrimary)
                                            Text(KomzStrings.override("main.tap_to_install_pack"))
                                                .font(KomzTheme.Typography.caption)
                                                .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        }
                                    }

                                    Spacer(minLength: KomzTheme.Spacing.space2)

                                    if appState.modelManager.activePack != nil {
                                        Text(KomzStrings.text("packs.status.active"))
                                            .font(KomzTheme.Typography.caption)
                                            .fontWeight(.semibold)
                                            .foregroundStyle(KomzTheme.Colors.textOnSuccessSubtle)
                                            .padding(.horizontal, KomzTheme.Spacing.space3)
                                            .padding(.vertical, KomzTheme.Spacing.space1)
                                            .background(KomzTheme.Colors.successSubtle, in: Capsule())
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

                        // MARK: Feedback
                        sectionGroup(title: KomzStrings.text("settings.section.feedback")) {
                            VStack(alignment: .leading, spacing: KomzTheme.Spacing.space4) {
                                VStack(alignment: .leading, spacing: KomzTheme.Spacing.space2) {
                                    Text(KomzStrings.text("settings.feedback_url.label"))
                                        .font(KomzTheme.Typography.callout)
                                        .fontWeight(.medium)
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
                                    .onSubmit {
                                        appState.feedbackService.feedbackURLOverride = feedbackURLDraft
                                    }
                                    .onChange(of: feedbackURLDraft) { _, newValue in
                                        appState.feedbackService.feedbackURLOverride = newValue
                                    }

                                    Text(KomzStrings.text("settings.feedback_url.helper"))
                                        .font(KomzTheme.Typography.caption)
                                        .foregroundStyle(KomzTheme.Colors.textSecondary)
                                        .fixedSize(horizontal: false, vertical: true)
                                }

                                if appState.feedbackService.pendingCount > 0 {
                                    HStack(spacing: KomzTheme.Spacing.space3) {
                                        Text(KomzStrings.count("feedback.queue.pending", appState.feedbackService.pendingCount))
                                            .font(KomzTheme.Typography.callout)
                                            .foregroundStyle(KomzTheme.Colors.textPrimary)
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
                                            }
                                            .foregroundStyle(KomzTheme.Colors.textOnAccent)
                                            .padding(.horizontal, KomzTheme.Spacing.space3)
                                            .frame(minHeight: 36)
                                            .background(KomzTheme.Colors.accent, in: Capsule())
                                        }
                                        .buttonStyle(KomzPressButtonStyle())
                                        .disabled(appState.feedbackService.isSyncing)
                                    }
                                }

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
                            }
                            .padding(KomzTheme.Spacing.space4)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .background(
                                KomzTheme.Colors.surfaceVariant,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
                            )
                        }

                        // MARK: Privacy & About
                        sectionGroup(title: KomzStrings.text("settings.section.privacy_about")) {
                            VStack(spacing: KomzTheme.Spacing.space0) {
                                NavigationLink(destination: PrivacyView()) {
                                    HStack(spacing: KomzTheme.Spacing.space3) {
                                        KomzIcon(.shieldCheck, size: KomzTheme.Sizes.iconSm)
                                            .foregroundStyle(KomzTheme.Colors.textPrimary)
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
                                        KomzIcon(.info, size: KomzTheme.Sizes.iconSm)
                                            .foregroundStyle(KomzTheme.Colors.textPrimary)
                                        Text(KomzStrings.text("settings.licenses.link"))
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
                            }
                            .background(
                                KomzTheme.Colors.surfaceVariant,
                                in: RoundedRectangle(cornerRadius: KomzTheme.Radius.md, style: .continuous)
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
            .onAppear {
                feedbackURLDraft = appState.feedbackService.feedbackURLOverride
                catalogURLDraft = appState.modelManager.remoteCatalogURLOverride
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
