import SwiftUI

struct LevelMeterView: View {
    let level: Float
    private let barCount = 18

    var body: some View {
        HStack(spacing: 4) {
            ForEach(0..<barCount, id: \.self) { index in
                let threshold = Float(index + 1) / Float(barCount)
                let active = level >= threshold * 0.85
                Capsule()
                    .fill(active ? KomzTheme.accent : Color(.systemGray4))
                    .frame(width: 6, height: barHeight(for: index, active: active))
                    .animation(.easeOut(duration: 0.08), value: level)
            }
        }
        .frame(height: 36)
        .accessibilityLabel(String(localized: "transcribe.level_meter"))
        .accessibilityValue("\(Int(level * 100))%")
    }

    private func barHeight(for index: Int, active: Bool) -> CGFloat {
        let center = Double(barCount - 1) / 2.0
        let distance = abs(Double(index) - center) / center
        let base = 10.0 + (1.0 - distance) * 18.0
        return active ? CGFloat(base + Double(level) * 8.0) : 8.0
    }
}
