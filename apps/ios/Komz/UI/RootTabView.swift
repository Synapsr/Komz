import SwiftUI
import UIKit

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
                        Label(KomzStrings.text("main.nav.record"), systemImage: "mic.fill")
                    }
                    .tag(Tab.transcribe)

                HistoryView(onStartFirstRecording: {
                    selectedTab = .transcribe
                })
                    .tabItem {
                        Label(KomzStrings.text("main.nav.history"), systemImage: "clock.arrow.circlepath")
                    }
                    .tag(Tab.history)

                SettingsView()
                    .tabItem {
                        Label(KomzStrings.text("main.nav.settings"), systemImage: "gearshape")
                    }
                    .tag(Tab.settings)
            }

            if let toast = appState.toastMessage {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    Image(systemName: "checkmark")
                        .font(KomzTheme.Typography.callout)
                    Text(toast)
                        .font(KomzTheme.Typography.callout)
                }
                .foregroundStyle(KomzTheme.Colors.background)
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.vertical, KomzTheme.Spacing.space3)
                .background(KomzTheme.Colors.textPrimary, in: Capsule())
                .padding(.bottom, KomzTheme.Spacing.space16)
                .transition(.move(edge: .bottom).combined(with: .opacity))
                .accessibilityAddTraits(.isStaticText)
                .onAppear {
                    UIAccessibility.post(notification: .announcement, argument: toast)
                }
            }
        }
        .animation(
            reduceMotion ? .linear(duration: KomzTheme.Motion.instant) : .easeInOut(duration: KomzTheme.Motion.normal),
            value: appState.toastMessage
        )
    }
}
