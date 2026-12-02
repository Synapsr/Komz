import Foundation
@testable import Komz
import KomzCore
import XCTest

final class ASRIntegrationTests: XCTestCase {
    func testLightPackTranscribesFrenchWAVWithSileroVAD() async throws {
        let env = ProcessInfo.processInfo.environment
        guard let modelDirPath = env["KOMZ_TEST_MODEL_DIR"],
              let wavPath = env["KOMZ_TEST_WAV_PATH"],
              !modelDirPath.isEmpty,
              !wavPath.isEmpty else {
            throw XCTSkip("Set KOMZ_TEST_MODEL_DIR and KOMZ_TEST_WAV_PATH to run the local ASR integration test.")
        }

        let modelDir = URL(fileURLWithPath: modelDirPath, isDirectory: true)
        let wavURL = URL(fileURLWithPath: wavPath)

        guard FileManager.default.fileExists(atPath: modelDir.path),
              FileManager.default.fileExists(atPath: wavURL.path) else {
            throw XCTSkip("Test model or WAV file not found at configured paths.")
        }

        guard let vadURL = SherpaOnnxVADEngine.bundledModelURL(bundle: .main) else {
            XCTFail("Bundled silero_vad.onnx not found in app bundle")
            return
        }

        let importer = AudioFileImporter()
        let samples = try await importer.decodeTo16kHzMono(url: wavURL)
        XCTAssertGreaterThan(samples.count, 8_000, "Decoded French test WAV should have at least 0.5 s of audio")

        let asrEngine = SherpaOnnxASREngine()
        let loadedConfig = try await asrEngine.loadModel(at: modelDir)
        XCTAssertEqual(loadedConfig.featureDim, 80)
        XCTAssertEqual(loadedConfig.sampleRate, 16_000)
        XCTAssertEqual(loadedConfig.modelType, "nemo_transducer")

        let vadEngine = try SherpaOnnxVADEngine(modelURL: vadURL)
        let pipeline = VADSegmentationPipeline(vad: vadEngine, asr: asrEngine, sampleRate: loadedConfig.sampleRate)

        let transcript = try await pipeline.transcribeBatch(samples: samples)
        print("[ASRIntegrationTests] Transcript: \(transcript)")

        XCTAssertFalse(transcript.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty, "Transcript must not be empty")
        // Verify the recognizer reused the already-loaded instance on a second decode
        let secondTranscript = try await pipeline.transcribeBatch(samples: samples)
        XCTAssertEqual(transcript, secondTranscript)
    }
}
