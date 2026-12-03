import Foundation

public enum AudioResampler {
    /// Converts interleaved multi-channel PCM Float32 samples into mono Float32 samples in [-1.0, 1.0].
    public static func downmixToMono(interleavedSamples: [Float], channels: Int) -> [Float] {
        guard channels > 0 else { return [] }
        if channels == 1 {
            return interleavedSamples.map { max(-1.0, min(1.0, $0)) }
        }
        let frameCount = interleavedSamples.count / channels
        var mono = [Float](repeating: 0, count: frameCount)
        let scale = 1.0 / Float(channels)
        for frame in 0..<frameCount {
            var sum: Float = 0
            let base = frame * channels
            for ch in 0..<channels {
                sum += interleavedSamples[base + ch]
            }
            mono[frame] = max(-1.0, min(1.0, sum * scale))
        }
        return mono
    }

    /// Resamples mono Float32 audio from `sourceSampleRate` to `targetSampleRate` using linear interpolation.
    public static func resampleMono(
        samples: [Float],
        from sourceSampleRate: Double,
        to targetSampleRate: Double = 16_000
    ) -> [Float] {
        guard !samples.isEmpty, sourceSampleRate > 0, targetSampleRate > 0 else { return [] }
        if abs(sourceSampleRate - targetSampleRate) < 1e-6 {
            return samples.map { max(-1.0, min(1.0, $0)) }
        }

        let ratio = sourceSampleRate / targetSampleRate
        let outputCount = max(1, Int((Double(samples.count) / ratio).rounded(.down)))
        var output = [Float](repeating: 0, count: outputCount)

        let lastIndex = samples.count - 1
        for i in 0..<outputCount {
            let srcPosition = Double(i) * ratio
            let idx0 = min(Int(srcPosition), lastIndex)
            let idx1 = min(idx0 + 1, lastIndex)
            let frac = Float(srcPosition - Double(idx0))
            let value = samples[idx0] * (1.0 - frac) + samples[idx1] * frac
            output[i] = max(-1.0, min(1.0, value))
        }
        return output
    }

    /// Downmixes and resamples interleaved audio to 16 kHz mono Float32 in [-1.0, 1.0].
    public static func convertTo16kHzMono(
        interleavedSamples: [Float],
        sourceSampleRate: Double,
        channels: Int
    ) -> [Float] {
        let mono = downmixToMono(interleavedSamples: interleavedSamples, channels: channels)
        return resampleMono(samples: mono, from: sourceSampleRate, to: 16_000)
    }
}
