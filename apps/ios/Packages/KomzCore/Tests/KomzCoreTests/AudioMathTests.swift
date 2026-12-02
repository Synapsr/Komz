import Foundation
import KomzCore
import XCTest

final class AudioMathTests: XCTestCase {
    func testWAVEncodeAndDecodeRoundTrip() throws {
        let input: [Float] = [-1.5, -1.0, -0.5, 0.0, 0.25, 0.75, 1.0, 1.8]
        let wav = try WAVCodec.encodePCM16Mono(samples: input, sampleRate: 16_000)

        XCTAssertEqual(wav.count, 44 + input.count * 2)
        XCTAssertEqual(String(decoding: wav[0..<4], as: UTF8.self), "RIFF")
        XCTAssertEqual(String(decoding: wav[8..<12], as: UTF8.self), "WAVE")

        let decoded = try WAVCodec.decode(wav)
        XCTAssertEqual(decoded.sampleRate, 16_000)
        XCTAssertEqual(decoded.channels, 1)
        XCTAssertEqual(decoded.samples.count, input.count)

        let expectedClamped: [Float] = [-1.0, -1.0, -0.5, 0.0, 0.25, 0.75, 1.0, 1.0]
        for (actual, expected) in zip(decoded.samples, expectedClamped) {
            XCTAssertEqual(actual, expected, accuracy: 0.001)
        }
    }

    func testWAVEnforcesMaxByteLimit() {
        let samples = [Float](repeating: 0.1, count: 1_000)
        XCTAssertThrowsError(try WAVCodec.encodePCM16Mono(samples: samples, maxBytes: 100)) { error in
            guard case WAVCodecError.audioTooLarge = error else {
                return XCTFail("Expected audioTooLarge, got \(error)")
            }
        }
    }

    func testStereoDownmixAndResampleTo16kHz() {
        // 1 second of 48 kHz stereo where left = 0.6 and right = 0.2 -> mono average = 0.4
        let frames48k = 48_000
        var stereo = [Float](repeating: 0, count: frames48k * 2)
        for i in 0..<frames48k {
            stereo[i * 2] = 0.6
            stereo[i * 2 + 1] = 0.2
        }

        let resampled = AudioResampler.convertTo16kHzMono(
            interleavedSamples: stereo,
            sourceSampleRate: 48_000,
            channels: 2
        )

        XCTAssertEqual(resampled.count, 16_000)
        XCTAssertEqual(resampled[0], 0.4, accuracy: 0.001)
        XCTAssertEqual(resampled[8_000], 0.4, accuracy: 0.001)
        XCTAssertEqual(resampled[15_999], 0.4, accuracy: 0.001)
    }

    func testAudioLevelMeterBounds() {
        XCTAssertEqual(AudioLevelMeter.normalizedLevel(for: []), 0)
        XCTAssertEqual(AudioLevelMeter.normalizedLevel(for: [Float](repeating: 0, count: 512)), 0)
        let loud = AudioLevelMeter.normalizedLevel(for: [Float](repeating: 0.9, count: 512))
        let quiet = AudioLevelMeter.normalizedLevel(for: [Float](repeating: 0.01, count: 512))
        XCTAssertGreaterThan(loud, 0.9)
        XCTAssertGreaterThan(quiet, 0.0)
        XCTAssertLessThan(quiet, loud)
    }
}
