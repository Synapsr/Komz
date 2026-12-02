import Foundation

public enum WAVCodecError: Error, LocalizedError, Equatable, Sendable {
    case invalidHeader
    case unsupportedFormat(audioFormat: UInt16, bitsPerSample: UInt16)
    case audioTooLarge(bytes: Int, maxBytes: Int)

    public var errorDescription: String? {
        switch self {
        case .invalidHeader:
            return "Invalid WAV file header"
        case .unsupportedFormat(let format, let bits):
            return "Unsupported WAV format (format=\(format), bits=\(bits))"
        case .audioTooLarge(let bytes, let maxBytes):
            return "Audio WAV size (\(bytes) bytes) exceeds maximum (\(maxBytes) bytes)"
        }
    }
}

public struct DecodedWAV: Sendable, Equatable {
    public let sampleRate: Int
    public let channels: Int
    public let samples: [Float]

    public init(sampleRate: Int, channels: Int, samples: [Float]) {
        self.sampleRate = sampleRate
        self.channels = channels
        self.samples = samples
    }
}

public enum WAVCodec {
    public static let targetSampleRate = 16_000
    public static let maxFeedbackAudioBytes = 25 * 1024 * 1024

    /// Encodes mono Float32 samples in [-1.0, 1.0] to 16-bit PCM mono WAV (default 16 kHz).
    public static func encodePCM16Mono(
        samples: [Float],
        sampleRate: Int = targetSampleRate,
        maxBytes: Int? = nil
    ) throws -> Data {
        let numChannels: UInt16 = 1
        let bitsPerSample: UInt16 = 16
        let bytesPerSample = Int(bitsPerSample / 8)
        let dataByteCount = samples.count * bytesPerSample
        let totalBytes = 44 + dataByteCount

        if let maxBytes, totalBytes > maxBytes {
            throw WAVCodecError.audioTooLarge(bytes: totalBytes, maxBytes: maxBytes)
        }

        var data = Data(capacity: totalBytes)
        let byteRate = UInt32(sampleRate) * UInt32(numChannels) * UInt32(bytesPerSample)
        let blockAlign = numChannels * UInt16(bytesPerSample)
        let chunkSize = UInt32(36 + dataByteCount)
        let subchunk2Size = UInt32(dataByteCount)

        // RIFF header
        data.append(contentsOf: [0x52, 0x49, 0x46, 0x46]) // "RIFF"
        appendLittleEndian(chunkSize, to: &data)
        data.append(contentsOf: [0x57, 0x41, 0x56, 0x45]) // "WAVE"

        // fmt subchunk
        data.append(contentsOf: [0x66, 0x6D, 0x74, 0x20]) // "fmt "
        appendLittleEndian(UInt32(16), to: &data)          // Subchunk1Size (PCM)
        appendLittleEndian(UInt16(1), to: &data)           // AudioFormat = 1 (PCM)
        appendLittleEndian(numChannels, to: &data)
        appendLittleEndian(UInt32(sampleRate), to: &data)
        appendLittleEndian(byteRate, to: &data)
        appendLittleEndian(blockAlign, to: &data)
        appendLittleEndian(bitsPerSample, to: &data)

        // data subchunk
        data.append(contentsOf: [0x64, 0x61, 0x74, 0x61]) // "data"
        appendLittleEndian(subchunk2Size, to: &data)

        for sample in samples {
            let clamped = max(-1.0 as Float, min(1.0 as Float, sample))
            let scaled = clamped >= 1.0 ? Int16.max : Int16(clamped * 32767.0)
            appendLittleEndian(scaled, to: &data)
        }

        return data
    }

    /// Decodes a standard PCM 16-bit or IEEE Float 32-bit WAV buffer into interleaved Float32 samples.
    public static func decode(_ data: Data) throws -> DecodedWAV {
        guard data.count >= 44 else {
            throw WAVCodecError.invalidHeader
        }
        let riff = String(decoding: data[0..<4], as: UTF8.self)
        let wave = String(decoding: data[8..<12], as: UTF8.self)
        guard riff == "RIFF", wave == "WAVE" else {
            throw WAVCodecError.invalidHeader
        }

        var offset = 12
        var audioFormat: UInt16 = 0
        var channels: UInt16 = 0
        var sampleRate: UInt32 = 0
        var bitsPerSample: UInt16 = 0
        var pcmDataRange: Range<Int>?

        while offset + 8 <= data.count {
            let chunkID = String(decoding: data[offset..<(offset + 4)], as: UTF8.self)
            let chunkSize = Int(readUInt32LE(data, at: offset + 4))
            let chunkStart = offset + 8
            let chunkEnd = min(chunkStart + chunkSize, data.count)

            if chunkID == "fmt " && chunkStart + 16 <= data.count {
                audioFormat = readUInt16LE(data, at: chunkStart)
                channels = readUInt16LE(data, at: chunkStart + 2)
                sampleRate = readUInt32LE(data, at: chunkStart + 4)
                bitsPerSample = readUInt16LE(data, at: chunkStart + 14)
            } else if chunkID == "data" {
                pcmDataRange = chunkStart..<chunkEnd
                break
            }

            offset = chunkStart + chunkSize + (chunkSize % 2)
        }

        guard let range = pcmDataRange, channels > 0, sampleRate > 0 else {
            throw WAVCodecError.invalidHeader
        }

        var samples: [Float] = []
        if audioFormat == 1 && bitsPerSample == 16 {
            let count = (range.upperBound - range.lowerBound) / 2
            samples.reserveCapacity(count)
            var idx = range.lowerBound
            while idx + 2 <= range.upperBound {
                let raw = Int16(bitPattern: readUInt16LE(data, at: idx))
                samples.append(max(-1.0, min(1.0, Float(raw) / 32768.0)))
                idx += 2
            }
        } else if audioFormat == 3 && bitsPerSample == 32 {
            let count = (range.upperBound - range.lowerBound) / 4
            samples.reserveCapacity(count)
            var idx = range.lowerBound
            while idx + 4 <= range.upperBound {
                let bits = readUInt32LE(data, at: idx)
                let val = Float(bitPattern: bits)
                samples.append(max(-1.0, min(1.0, val)))
                idx += 4
            }
        } else {
            throw WAVCodecError.unsupportedFormat(audioFormat: audioFormat, bitsPerSample: bitsPerSample)
        }

        return DecodedWAV(sampleRate: Int(sampleRate), channels: Int(channels), samples: samples)
    }

    public static func durationMilliseconds(sampleCount: Int, sampleRate: Int = targetSampleRate) -> Int {
        guard sampleRate > 0, sampleCount > 0 else { return 0 }
        return Int((Double(sampleCount) / Double(sampleRate) * 1000.0).rounded())
    }

    private static func appendLittleEndian<T: FixedWidthInteger>(_ value: T, to data: inout Data) {
        var le = value.littleEndian
        withUnsafeBytes(of: &le) { data.append(contentsOf: $0) }
    }

    private static func readUInt16LE(_ data: Data, at offset: Int) -> UInt16 {
        UInt16(data[offset]) | (UInt16(data[offset + 1]) << 8)
    }

    private static func readUInt32LE(_ data: Data, at offset: Int) -> UInt32 {
        UInt32(data[offset])
            | (UInt32(data[offset + 1]) << 8)
            | (UInt32(data[offset + 2]) << 16)
            | (UInt32(data[offset + 3]) << 24)
    }
}
