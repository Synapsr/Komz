import KomzCore
import SwiftUI

struct OnboardingView: View {
    @Environment(AppState.self) private var appState
    @State private var step = 0

    var body: some View {
        NavigationStack {
            VStack(spacing: 0) {
                if step == 0 {
                    welcomeStep
                } else {
                    modelSelectionStep
                }
            }
            .background(Color(.systemGroupedBackground))
            .navigationBarTitleDisplayMode(.inline)
        }
    }

    private var welcomeStep: some View {
        ScrollView {
            VStack(spacing: 28) {
                Spacer(minLength: 24)

                ZStack {
                    Circle()
                        .fill(KomzTheme.accent.opacity(0.14))
                        .frame(width: 112, height: 112)
                    Image(systemName: "waveform.circle.fill")
                        .resizable()
                        .scaledToFit()
                        .frame(width: 72, height: 72)
                        .foregroundStyle(KomzTheme.accent)
                }
                .accessibilityHidden(true)

                VStack(spacing: 12) {
                    Text("Komz")
                        .font(.largeTitle.weight(.bold))
                        .foregroundStyle(.primary)

                    Text(String(localized: "onboarding.welcome.subtitle"))
                        .font(.title3)
                        .foregroundStyle(.secondary)
                        .multilineTextAlignment(.center)
                }

                VStack(alignment: .leading, spacing: 18) {
                    featureRow(
                        icon: "wifi.slash",
                        title: String(localized: "onboarding.feature.offline.title"),
                        detail: String(localized: "onboarding.feature.offline.detail")
                    )
                    featureRow(
                        icon: "hand.raised.fill",
                        title: String(localized: "onboarding.feature.privacy.title"),
                        detail: String(localized: "onboarding.feature.privacy.detail")
                    )
                    featureRow(
                        icon: "doc.text.magnifyingglass",
                        title: String(localized: "onboarding.feature.temporary_model.title"),
                        detail: String(localized: "onboarding.feature.temporary_model.detail")
                    )
                }
                .padding(20)
                .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: KomzTheme.cardCornerRadius))

                Button {
                    withAnimation {
                        step = 1
                    }
                } label: {
                    Text(String(localized: "onboarding.continue"))
                        .font(.headline)
                        .frame(maxWidth: .infinity)
                        .frame(minHeight: 54)
                }
                .buttonStyle(.borderedProminent)
                .tint(KomzTheme.accent)
                .accessibilityIdentifier("onboarding_continue_button")
            }
            .padding(KomzTheme.standardPadding)
        }
    }

    private var modelSelectionStep: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                VStack(alignment: .leading, spacing: 8) {
                    Text(String(localized: "onboarding.models.title"))
                        .font(.title2.weight(.bold))
                    Text(String(localized: "onboarding.models.subtitle"))
                        .font(.body)
                        .foregroundStyle(.secondary)
                }

                if appState.modelManager.isOnCellular {
                    HStack(alignment: .top, spacing: 12) {
                        Image(systemName: "wifi")
                            .foregroundStyle(KomzTheme.accent)
                            .font(.title3)
                        Text(String(localized: "models.wifi_hint"))
                            .font(.subheadline)
                            .foregroundStyle(.primary)
                    }
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(KomzTheme.accent.opacity(0.1), in: RoundedRectangle(cornerRadius: 12))
                }

                ForEach(appState.modelManager.catalog.packs) { pack in
                    OnboardingPackCard(pack: pack)
                }

                VStack(spacing: 12) {
                    if !appState.modelManager.installedPacks.isEmpty {
                        Button {
                            appState.hasCompletedOnboarding = true
                        } label: {
                            Text(String(localized: "onboarding.start"))
                                .font(.headline)
                                .frame(maxWidth: .infinity)
                                .frame(minHeight: 54)
                        }
                        .buttonStyle(.borderedProminent)
                        .tint(KomzTheme.accent)
                        .accessibilityIdentifier("onboarding_start_button")
                    }

                    Button {
                        appState.hasCompletedOnboarding = true
                    } label: {
                        Text(String(localized: "onboarding.skip_for_now"))
                            .font(.subheadline.weight(.medium))
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 44)
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(.secondary)
                    .accessibilityIdentifier("onboarding_skip_button")
                }
                .padding(.top, 8)
            }
            .padding(KomzTheme.standardPadding)
        }
    }

    private func featureRow(icon: String, title: String, detail: String) -> some View {
        HStack(alignment: .top, spacing: 14) {
            Image(systemName: icon)
                .font(.title3)
                .foregroundStyle(KomzTheme.accent)
                .frame(width: 28)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .font(.headline)
                Text(detail)
                    .font(.subheadline)
                    .foregroundStyle(.secondary)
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

        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 8) {
                        Text(pack.name)
                            .font(.headline)
                        if pack.isRecommendedForMobile {
                            Text(String(localized: "models.recommended_badge"))
                                .font(.caption.weight(.semibold))
                                .padding(.horizontal, 8)
                                .padding(.vertical, 3)
                                .background(KomzTheme.accent.opacity(0.15), in: Capsule())
                                .foregroundStyle(KomzTheme.accent)
                        }
                    }
                    Text(KomzTheme.formatByteCount(pack.downloadSize))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                if isInstalled {
                    Label(String(localized: "models.installed"), systemImage: "checkmark.circle.fill")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(.green)
                }
            }

            switch state {
            case .idle:
                if !isInstalled {
                    Button {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    } label: {
                        Label(String(localized: "models.download"), systemImage: "arrow.down.circle.fill")
                            .font(.headline)
                            .frame(maxWidth: .infinity)
                            .frame(minHeight: 46)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(KomzTheme.accent)
                }

            case .downloading(let progress, let downloaded, let total):
                VStack(alignment: .leading, spacing: 8) {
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
                        .font(.subheadline.weight(.medium))
                        Button(String(localized: "common.cancel"), role: .destructive) {
                            appState.modelManager.cancelDownload(for: pack.id)
                        }
                        .font(.subheadline.weight(.medium))
                    }
                }

            case .paused(let progress, _):
                VStack(alignment: .leading, spacing: 8) {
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
                HStack(spacing: 10) {
                    ProgressView()
                    Text(String(localized: "models.installing"))
                        .font(.subheadline)
                        .foregroundStyle(.secondary)
                }

            case .failed(let message):
                VStack(alignment: .leading, spacing: 8) {
                    Text(message)
                        .font(.caption)
                        .foregroundStyle(.red)
                    Button(String(localized: "common.retry")) {
                        appState.modelManager.startOrResumeDownload(for: pack)
                    }
                    .buttonStyle(.borderedProminent)
                    .tint(KomzTheme.accent)
                }
            }
        }
        .padding(18)
        .background(Color(.secondarySystemGroupedBackground), in: RoundedRectangle(cornerRadius: KomzTheme.cardCornerRadius))
    }
}
