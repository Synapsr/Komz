@preconcurrency import AVFoundation
import Foundation
@testable import Komz
import KomzCore
import XCTest

private final class SendableTapBox<T>: @unchecked Sendable {
    let value: T
    init(_ value: T) { self.value = value }
}

@MainActor
private final class MainActorTranscriptBox {
    var text = ""
}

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

    /// End-to-end integration test that mirrors live microphone capture:
    /// pushes real AVAudioPCMBuffer chunks through `AudioTapProcessor.makeTapBlock()`
    /// on a background DispatchQueue (off-main), streams 16 kHz mono chunks into
    /// Silero VAD -> sherpa-onnx OfflineRecognizer, and verifies a non-empty transcript.
    @MainActor
    func testCaptureTapToVADToRecognizerPipelineOffMainThread() async throws {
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

        let vadURL = try XCTUnwrap(
            SherpaOnnxVADEngine.bundledModelURL(bundle: .main),
            "Bundled silero_vad.onnx not found in app bundle"
        )

        let audioFile = try AVAudioFile(forReading: wavURL)
        let sourceFormat = audioFile.processingFormat
        let targetFormat = try XCTUnwrap(
            AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: 16_000, channels: 1, interleaved: false)
        )
        let converter = try XCTUnwrap(AVAudioConverter(from: sourceFormat, to: targetFormat))

        let (stream, continuation) = AsyncStream<AudioCaptureEvent>.makeStream(bufferingPolicy: .unbounded)
        let processor = AudioTapProcessor(
            converter: converter,
            targetFormat: targetFormat,
            sourceSampleRate: sourceFormat.sampleRate,
            continuation: continuation
        )
        let tapBlockBox = SendableTapBox(processor.makeTapBlock())

        // Pre-read real AVAudioPCMBuffer chunks from the French test WAV.
        var buffers: [AVAudioPCMBuffer] = []
        let chunkFrames: AVAudioFrameCount = 2_048
        while audioFile.framePosition < audioFile.length {
            let buf = try XCTUnwrap(AVAudioPCMBuffer(pcmFormat: sourceFormat, frameCapacity: chunkFrames))
            try audioFile.read(into: buf, frameCount: chunkFrames)
            guard buf.frameLength > 0 else { break }
            buffers.append(buf)
        }
        XCTAssertFalse(buffers.isEmpty)

        let asrEngine = SherpaOnnxASREngine()
        let config = try await asrEngine.loadModel(at: modelDir)
        let vadEngine = try SherpaOnnxVADEngine(modelURL: vadURL)
        let pipeline = VADSegmentationPipeline(vad: vadEngine, asr: asrEngine, sampleRate: config.sampleRate)

        // Feed every PCM buffer through the tap block on a background queue (simulating AVFAudio).
        let feedQueue = DispatchQueue(label: "io.synapsr.komz.test.realtimetap", qos: .userInitiated)
        let sampleRate = sourceFormat.sampleRate
        let buffersBox = SendableTapBox(buffers)
        feedQueue.async {
            dispatchPrecondition(condition: .notOnQueue(.main))
            var sampleTime: AVAudioFramePosition = 0
            for buf in buffersBox.value {
                let time = AVAudioTime(sampleTime: sampleTime, atRate: sampleRate)
                tapBlockBox.value(buf, time)
                sampleTime += AVAudioFramePosition(buf.frameLength)
            }
            processor.waitForIdle()
            processor.finish()
        }

        let transcriptBox = MainActorTranscriptBox()
        var totalSamples = 0
        for await event in stream {
            if case .chunk(let chunk) = event {
                totalSamples += chunk.samples.count
                _ = try await pipeline.process(samples: chunk.samples) { @Sendable update in
                    Task { @MainActor in
                        transcriptBox.text = update.fullText
                    }
                }
            }
        }

        let finalTranscript = try await pipeline.finish { @Sendable update in
            Task { @MainActor in
                transcriptBox.text = update.fullText
            }
        }

        XCTAssertGreaterThan(totalSamples, 8_000)
        XCTAssertFalse(
            finalTranscript.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
            "Off-main capture tap -> VAD -> recognizer pipeline must produce non-empty transcript"
        )
        // Allow MainActor callback tasks to drain cleanly
        await Task.yield()
        _ = transcriptBox.text
    }
}
