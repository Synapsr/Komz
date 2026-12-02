import SwiftUI

struct RootTabView: View {
    @Environment(AppState.self) private var appState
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
                        Label(String(localized: "tab.transcribe"), systemImage: "waveform")
                    }
                    .tag(Tab.transcribe)

                HistoryView()
                    .tabItem {
                        Label(String(localized: "tab.history"), systemImage: "clock")
                    }
                    .tag(Tab.history)

                SettingsView()
                    .tabItem {
                        Label(String(localized: "tab.settings"), systemImage: "gearshape")
                    }
                    .tag(Tab.settings)
            }

            if let toast = appState.toastMessage {
                Text(toast)
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 18)
                    .padding(.vertical, 12)
                    .background(KomzTheme.accent, in: Capsule())
                    .shadow(radius: 6, y: 3)
                    .padding(.bottom, 70)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                    .accessibilityAddTraits(.isStaticText)
            }
        }
        .animation(.easeInOut(duration: 0.2), value: appState.toastMessage)
    }
}
