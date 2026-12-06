import SwiftUI
import UIKit

struct RootTabView: View {
    @Environment(AppState.self) private var appState
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    private var tabItems: [KomzBottomTabBar<AppState.MainTab>.Item] {
        [
            .init(
                id: .transcribe,
                title: KomzStrings.text("main.nav.record"),
                icon: .microphone,
                activeIcon: .microphoneFill,
                accessibilityIdentifier: "tab_record"
            ),
            .init(
                id: .history,
                title: KomzStrings.text("main.nav.history"),
                icon: .clockCounterClockwise,
                activeIcon: .clockCounterClockwiseFill,
                accessibilityIdentifier: "tab_history"
            ),
            .init(
                id: .settings,
                title: KomzStrings.text("main.nav.settings"),
                icon: .gearSix,
                activeIcon: .gearSixFill,
                accessibilityIdentifier: "tab_settings"
            )
        ]
    }

    var body: some View {
        @Bindable var bindableAppState = appState

        ZStack(alignment: .bottom) {
            VStack(spacing: KomzTheme.Spacing.space0) {
                Group {
                    switch appState.selectedTab {
                    case .transcribe:
                        TranscribeView()
                    case .history:
                        HistoryView(onStartFirstRecording: {
                            appState.selectedTab = .transcribe
                        })
                    case .settings:
                        SettingsView()
                    }
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)

                KomzBottomTabBar(items: tabItems, selection: $bindableAppState.selectedTab)
            }
            .background(KomzTheme.Colors.background.ignoresSafeArea())

            if let toast = appState.toastMessage {
                HStack(spacing: KomzTheme.Spacing.space2) {
                    KomzIcon(.check, size: 16)
                    Text(toast)
                        .font(KomzTheme.Typography.callout)
                        .fontWeight(.semibold)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .foregroundStyle(KomzTheme.Colors.textOnAccent)
                .padding(.horizontal, KomzTheme.Spacing.space5)
                .padding(.vertical, KomzTheme.Spacing.space3)
                .background(KomzTheme.Colors.accent, in: Capsule())
                .shadow(color: Color.black.opacity(0.16), radius: 12, x: 0, y: 6)
                .padding(.horizontal, KomzTheme.Spacing.space4)
                .padding(.bottom, KomzTheme.Spacing.space16 + KomzTheme.Spacing.space4)
                .transition(.move(edge: .bottom).combined(with: .opacity))
                .accessibilityAddTraits(.isStaticText)
                .onAppear {
                    UIAccessibility.post(notification: .announcement, argument: toast)
                }
            }
        }
        .animation(
            reduceMotion ? .linear(duration: KomzTheme.Motion.instant) : .timingCurve(0.16, 1, 0.3, 1, duration: KomzTheme.Motion.normal),
            value: appState.toastMessage
        )
        .sheet(isPresented: $bindableAppState.isShowingKeyboardSetup) {
            NavigationStack {
                KeyboardSetupView(isPresentedAsSheet: true)
            }
            .presentationCornerRadius(KomzTheme.Radius.lg)
            .preferredColorScheme(appState.appearance.colorScheme)
        }
    }
}
