import Foundation

public enum AudioLevelMeter {
    /// Computes a normalized audio level in [0.0, 1.0] from Float32 samples using RMS dBFS mapping (-55 dB .. 0 dB).
    public static func normalizedLevel(for samples: [Float]) -> Float {
        guard !samples.isEmpty else { return 0 }
        var sumSquares: Double = 0
        for sample in samples {
            let value = Double(sample)
            sumSquares += value * value
        }
        let rms = sqrt(sumSquares / Double(samples.count))
        guard rms > 1e-7 else { return 0 }
        let db = 20.0 * log10(rms)
        let minDB = -55.0
        let normalized = (db - minDB) / abs(minDB)
        return Float(max(0.0, min(1.0, normalized)))
    }
}
