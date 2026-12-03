import SwiftUI

struct LevelMeterView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let level: Float
    private let barCount = 18

    var body: some View {
        HStack(spacing: KomzTheme.Sizes.levelMeterBarGap) {
            ForEach(0..<barCount, id: \.self) { index in
                let threshold = Float(index + 1) / Float(barCount)
                let active = level >= threshold * 0.85
                let isPeak = active && index >= barCount - 3 && level > 0.82
                Capsule()
                    .fill(
                        isPeak
                            ? KomzTheme.Colors.meterPeak
                            : (active ? KomzTheme.Colors.meterActive : KomzTheme.Colors.meterInactive)
                    )
                    .frame(
                        width: KomzTheme.Sizes.levelMeterBarWidth,
                        height: barHeight(for: index, active: active)
                    )
                    .animation(
                        reduceMotion ? nil : .easeOut(duration: KomzTheme.Motion.fast),
                        value: level
                    )
            }
        }
        .frame(height: KomzTheme.Sizes.levelMeterHeight)
        .accessibilityLabel(KomzStrings.text("a11y.level_meter"))
        .accessibilityValue("\(Int(level * 100))%")
    }

    private func barHeight(for index: Int, active: Bool) -> CGFloat {
        let maxBar = KomzTheme.Sizes.levelMeterHeight
        let minBar = KomzTheme.Spacing.space2
        let center = Double(barCount - 1) / 2.0
        let distance = abs(Double(index) - center) / center
        let scaled = minBar + (maxBar - minBar) * CGFloat((1.0 - distance) * 0.65 + Double(level) * 0.35)
        return active ? min(maxBar, scaled) : minBar
    }
}
