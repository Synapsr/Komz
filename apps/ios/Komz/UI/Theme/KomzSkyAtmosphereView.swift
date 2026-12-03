import SwiftUI

/// Wraps `design/sky/ios/KomzSkyView.swift` (Metal `ShaderLibrary.komzSky` on iOS 17+)
/// and pauses GPU shader rendering to a static pre-rendered grainy frame whenever the
/// app is backgrounded or the view leaves the screen.
public struct KomzSkyAtmosphereView: View {
    @Environment(\.scenePhase) private var scenePhase
    @Environment(\.colorScheme) private var colorScheme

    public let intensity: Double
    public let grain: Double
    public let vignette: Double
    public let fallbackLightAsset: String
    public let fallbackDarkAsset: String

    @State private var isOnScreen = true

    public init(
        intensity: Double = 0,
        grain: Double = 0.052,
        vignette: Double = 0,
        fallbackLightAsset: String = "komz-sky-hero-phone-light",
        fallbackDarkAsset: String = "komz-sky-hero-phone-dark"
    ) {
        self.intensity = intensity
        self.grain = grain
        self.vignette = vignette
        self.fallbackLightAsset = fallbackLightAsset
        self.fallbackDarkAsset = fallbackDarkAsset
    }

    public var body: some View {
        Group {
            if scenePhase == .active && isOnScreen {
                KomzSkyView(
                    intensity: intensity,
                    grain: grain,
                    vignette: vignette,
                    fallbackLightAsset: fallbackLightAsset,
                    fallbackDarkAsset: fallbackDarkAsset
                )
            } else {
                Image(colorScheme == .dark ? fallbackDarkAsset : fallbackLightAsset)
                    .resizable()
                    .scaledToFill()
                    .accessibilityHidden(true)
            }
        }
        .onAppear { isOnScreen = true }
        .onDisappear { isOnScreen = false }
    }
}
