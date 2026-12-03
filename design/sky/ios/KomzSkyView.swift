// Komz Sky — SwiftUI reference view (Apache-2.0)
// Uses Metal ShaderLibrary.komzSky on iOS 17+ (30 fps cap, static frame under
// Reduce Motion) and falls back to a bundled static grainy image below iOS 17.

import SwiftUI

public struct KomzSkyView: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    public let intensity: Double
    public let grain: Double
    public let vignette: Double
    public let fallbackLightAsset: String
    public let fallbackDarkAsset: String

    @State private var startDate = Date()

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
        if #available(iOS 17.0, macOS 14.0, *) {
            TimelineView(.animation(minimumInterval: 1.0 / 30.0, paused: reduceMotion)) { context in
                let elapsed = reduceMotion ? 1.8 : context.date.timeIntervalSince(startDate)
                GeometryReader { geo in
                    Rectangle()
                        .fill(.white)
                        .colorEffect(
                            ShaderLibrary.komzSky(
                                .float2(geo.size),
                                .float(elapsed),
                                .float(colorScheme == .dark ? 1.0 : 0.0),
                                .float(intensity),
                                .float(grain),
                                .float(vignette)
                            )
                        )
                }
            }
            .accessibilityHidden(true)
        } else {
            Image(colorScheme == .dark ? fallbackDarkAsset : fallbackLightAsset)
                .resizable()
                .scaledToFill()
                .accessibilityHidden(true)
        }
    }
}
