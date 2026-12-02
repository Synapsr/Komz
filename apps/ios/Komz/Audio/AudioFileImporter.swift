@preconcurrency import AVFoundation
import Foundation
import KomzCore

public enum AudioFileImportError: Error, LocalizedError, Sendable {
    case unreadableFile(String)
    case noAudioTrack
    case converterUnavailable
    case emptyAudio

    public var errorDescription: String? {
        switch self {
        case .unreadableFile(let reason):
            return "Could not decode audio file: \(reason)"
        case .noAudioTrack:
            return "The selected file contains no audio track."
        case .converterUnavailable:
            return "Unable to convert audio file to 16 kHz mono."
        case .emptyAudio:
            return "The selected audio file contains no playable audio."
        }
    }
}

public struct AudioFileImporter: Sendable {
    public init() {}

    /// Decodes a user-selected audio file into 16 kHz mono Float32 PCM in [-1.0, 1.0].
    public func decodeTo16kHzMono(
        url: URL,
        onProgress: (@Sendable (Double) -> Void)? = nil
    ) async throws -> [Float] {
        let accessed = url.startAccessingSecurityScopedResource()
        defer {
            if accessed {
                url.stopAccessingSecurityScopedResource()
            }
        }

        // Fast path: AVAudioFile + AVAudioConverter (WAV, CAF, MP3, M4A/AAC, FLAC, AIFF)
        if let samples = try? decodeWithAVAudioFile(url: url, onProgress: onProgress), !samples.isEmpty {
            return samples
        }

        // Fallback: AVAssetReader (broader container/codec support)
        let samples = try await decodeWithAVAssetReader(url: url, onProgress: onProgress)
        guard !samples.isEmpty else {
            throw AudioFileImportError.emptyAudio
        }
        return samples
    }

    private func decodeWithAVAudioFile(
        url: URL,
        onProgress: (@Sendable (Double) -> Void)?
    ) throws -> [Float] {
        let audioFile = try AVAudioFile(forReading: url)
        let sourceFormat = audioFile.processingFormat
        let totalFrames = max(1, audioFile.length)

        guard let targetFormat = AVAudioFormat(
            commonFormat: .pcmFormatFloat32,
            sampleRate: 16_000,
            channels: 1,
            interleaved: false
        ) else {
            throw AudioFileImportError.converterUnavailable
        }

        guard let converter = AVAudioConverter(from: sourceFormat, to: targetFormat) else {
            throw AudioFileImportError.converterUnavailable
        }

        let readChunkFrames: AVAudioFrameCount = 16_384
        let ratio = targetFormat.sampleRate / max(1.0, sourceFormat.sampleRate)
        let outputCapacity = AVAudioFrameCount(ceil(Double(readChunkFrames) * ratio)) + 128

        guard let readBuffer = AVAudioPCMBuffer(pcmFormat: sourceFormat, frameCapacity: readChunkFrames),
              let outBuffer = AVAudioPCMBuffer(pcmFormat: targetFormat, frameCapacity: outputCapacity) else {
            throw AudioFileImportError.converterUnavailable
        }

        var result: [Float] = []
        result.reserveCapacity(Int(Double(totalFrames) * ratio) + 1024)

        while audioFile.framePosition < audioFile.length {
            readBuffer.frameLength = 0
            try audioFile.read(into: readBuffer, frameCount: readChunkFrames)
            guard readBuffer.frameLength > 0 else { break }

            final class ReadBox: @unchecked Sendable {
                var consumed = false
                let buffer: AVAudioPCMBuffer
                init(_ buffer: AVAudioPCMBuffer) { self.buffer = buffer }
            }
            let box = ReadBox(readBuffer)

            outBuffer.frameLength = 0
            var error: NSError?
            let status = converter.convert(to: outBuffer, error: &error) { _, outStatus in
                if box.consumed {
                    outStatus.pointee = .noDataNow
                    return nil
                }
                box.consumed = true
                outStatus.pointee = .haveData
                return box.buffer
            }

            if let error {
                throw AudioFileImportError.unreadableFile(error.localizedDescription)
            }

            if status != .error, outBuffer.frameLength > 0, let ptr = outBuffer.floatChannelData?[0] {
                let count = Int(outBuffer.frameLength)
                for i in 0..<count {
                    result.append(max(-1.0, min(1.0, ptr[i])))
                }
            }

            let progress = min(1.0, Double(audioFile.framePosition) / Double(totalFrames))
            onProgress?(progress * 0.4)
        }

        return result
    }

    private func decodeWithAVAssetReader(
        url: URL,
        onProgress: (@Sendable (Double) -> Void)?
    ) async throws -> [Float] {
        let asset = AVURLAsset(url: url)
        let tracks = try await asset.loadTracks(withMediaType: .audio)
        guard let audioTrack = tracks.first else {
            throw AudioFileImportError.noAudioTrack
        }

        let duration = try await asset.load(.duration)
        let totalSeconds = CMTimeGetSeconds(duration)

        let reader = try AVAssetReader(asset: asset)
        let outputSettings: [String: Any] = [
            AVFormatIDKey: kAudioFormatLinearPCM,
            AVSampleRateKey: 16_000,
            AVNumberOfChannelsKey: 1,
            AVLinearPCMBitDepthKey: 32,
            AVLinearPCMIsFloatKey: true,
            AVLinearPCMIsBigEndianKey: false,
            AVLinearPCMIsNonInterleaved: false,
        ]
        let output = AVAssetReaderTrackOutput(track: audioTrack, outputSettings: outputSettings)
        output.alwaysCopiesSampleData = false
        guard reader.canAdd(output) else {
            throw AudioFileImportError.converterUnavailable
        }
        reader.add(output)
        guard reader.startReading() else {
            throw AudioFileImportError.unreadableFile(reader.error?.localizedDescription ?? "Unknown reader error")
        }

        var result: [Float] = []
        while reader.status == .reading {
            try Task.checkCancellation()
            guard let sampleBuffer = output.copyNextSampleBuffer() else { break }
            if let blockBuffer = CMSampleBufferGetDataBuffer(sampleBuffer) {
                var length = 0
                var dataPointer: UnsafeMutablePointer<Int8>?
                let status = CMBlockBufferGetDataPointer(
                    blockBuffer,
                    atOffset: 0,
                    lengthAtOffsetOut: nil,
                    totalLengthOut: &length,
                    dataPointerOut: &dataPointer
                )
                if status == kCMBlockBufferNoErr, let dataPointer, length > 0 {
                    let floatCount = length / MemoryLayout<Float>.size
                    dataPointer.withMemoryRebound(to: Float.self, capacity: floatCount) { floats in
                        for i in 0..<floatCount {
                            result.append(max(-1.0, min(1.0, floats[i])))
                        }
                    }
                }
            }

            if totalSeconds.isFinite && totalSeconds > 0 {
                let pts = CMTimeGetSeconds(CMSampleBufferGetPresentationTimeStamp(sampleBuffer))
                if pts.isFinite && pts >= 0 {
                    onProgress?(min(1.0, pts / totalSeconds) * 0.4)
                }
            }
        }

        if reader.status == .failed {
            throw AudioFileImportError.unreadableFile(reader.error?.localizedDescription ?? "Asset reader failed")
        }

        return result
    }
}
