import SwiftUI

struct LevelMeterView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let level: Float
    private let barCount = 19

    var body: some View {
        let clamped = max(0, min(1, level))
        let activeGradient = LinearGradient(
            colors: [KomzTheme.Colors.signatureMist, KomzTheme.Colors.signature],
            startPoint: .top,
            endPoint: .bottom
        )

        HStack(spacing: KomzTheme.Sizes.levelMeterBarGap) {
            ForEach(0..<barCount, id: \.self) { index in
                let center = Double(barCount - 1) / 2.0
                let normalizedDistance = abs(Double(index) - center) / center
                let active = Double(clamped) >= normalizedDistance * 0.85 && clamped > 0.04
                let barHeight = computeBarHeight(
                    index: index,
                    normalizedDistance: normalizedDistance,
                    level: Double(clamped),
                    active: active
                )

                Capsule()
                    .fill(active ? AnyShapeStyle(activeGradient) : AnyShapeStyle(KomzTheme.Colors.meterInactive))
                    .frame(
                        width: KomzTheme.Sizes.levelMeterBarWidth,
                        height: barHeight
                    )
                    .animation(
                        reduceMotion ? nil : .timingCurve(0.16, 1, 0.3, 1, duration: KomzTheme.Motion.fast),
                        value: level
                    )
            }
        }
        .frame(height: KomzTheme.Sizes.levelMeterHeight)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(KomzStrings.text("a11y.level_meter"))
        .accessibilityValue("\(Int(clamped * 100))%")
    }

    private func computeBarHeight(
        index: Int,
        normalizedDistance: Double,
        level: Double,
        active: Bool
    ) -> CGFloat {
        let maxBar = KomzTheme.Sizes.levelMeterHeight
        let minBar: CGFloat = 6
        guard active else { return minBar }

        // Smooth organic modulation across the symmetric bell curve.
        let bell = pow(max(0, 1.0 - normalizedDistance), 0.72)
        let ripple = 0.82 + 0.18 * sin(Double(index) * 1.35 + level * 8.0)
        let scaled = minBar + (maxBar - minBar) * CGFloat(bell * (0.45 + level * 0.55) * ripple)
        return max(minBar, min(maxBar, scaled))
    }
}
