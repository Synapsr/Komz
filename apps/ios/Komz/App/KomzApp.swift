import SwiftUI

@main
struct KomzApp: App {
    @Environment(\.scenePhase) private var scenePhase
    @State private var appState = AppState()

    var body: some Scene {
        WindowGroup {
            Group {
                if appState.hasCompletedOnboarding {
                    RootTabView()
                } else {
                    OnboardingView()
                }
            }
            .environment(appState)
            .tint(KomzTheme.Colors.accent)
            .preferredColorScheme(appState.appearance.colorScheme)
            .onChange(of: scenePhase) { _, newPhase in
                appState.onScenePhaseChanged(newPhase)
            }
        }
    }
}
