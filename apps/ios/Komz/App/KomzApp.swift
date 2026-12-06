import SwiftUI

@main
struct KomzApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @State private var appState: AppState

    init() {
        _ = KomzTheme.Typography.registerFonts()
        _appState = State(initialValue: AppState())
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if appState.hasCompletedOnboarding {
                    RootTabView()
                } else {
                    OnboardingView()
                }
            }
            .id(appState.language)
            .environment(\.locale, appState.language.locale)
            .environment(appState)
            .tint(KomzTheme.Colors.accent)
            .preferredColorScheme(appState.appearance.colorScheme)
            .onChange(of: scenePhase) { _, newPhase in
                appState.onScenePhaseChanged(newPhase)
            }
            .onOpenURL { url in
                appState.handleDeepLink(url)
            }
        }
    }
}
