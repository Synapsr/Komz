import SwiftUI

struct RootTabView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var selectedTab: Tab = .transcribe

    enum Tab: Hashable {
        case transcribe
        case history
        case settings
    }

    var body: some View {
        ZStack(alignment: .bottom) {
            TabView(selection: $selectedTab) {
                TranscribeView()
                    .tabItem {
                        Label(KomzStrings.text("main.nav.record"), systemImage: "waveform")
                    }
                    .tag(Tab.transcribe)

                HistoryView(onStartFirstRecording: {
                    selectedTab = .transcribe
                })
                    .tabItem {
                        Label(KomzStrings.text("main.nav.history"), systemImage: "clock")
                    }
                    .tag(Tab.history)

                SettingsView()
                    .tabItem {
                        Label(KomzStrings.text("main.nav.settings"), systemImage: "gearshape")
                    }
                    .tag(Tab.settings)
            }

            if let toast = appState.toastMessage {
                Text(toast)
                    .font(KomzTheme.Typography.callout)
                    .foregroundStyle(KomzTheme.Colors.textOnAccent)
                    .padding(.horizontal, KomzTheme.Spacing.space5)
                    .padding(.vertical, KomzTheme.Spacing.space3)
                    .background(KomzTheme.Colors.accent, in: Capsule())
                    .padding(.bottom, KomzTheme.Spacing.space16)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .accessibilityAddTraits(.isStaticText)
            }
        }
        .animation(
            reduceMotion ? .linear(duration: KomzTheme.Motion.instant) : .easeInOut(duration: KomzTheme.Motion.normal),
            value: appState.toastMessage
        )
    }
}
