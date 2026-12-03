import Foundation

public struct FeedbackMultipartPayload: Sendable, Equatable {
    public let boundary: String
    public let contentType: String
    public let body: Data
    public let metadataJSON: String

    public init(boundary: String, contentType: String, body: Data, metadataJSON: String) {
        self.boundary = boundary
        self.contentType = contentType
        self.body = body
        self.metadataJSON = metadataJSON
    }
}

public enum FeedbackMultipartBuilder {
    public static func build(
        audioWAVData: Data,
        metadata: FeedbackMetadata,
        boundary: String = "Boundary-\(UUID().uuidString)"
    ) throws -> FeedbackMultipartPayload {
        guard metadata.consent.accepted else {
            throw FeedbackError.consentNotAccepted
        }
        guard audioWAVData.count <= WAVCodec.maxFeedbackAudioBytes else {
            throw FeedbackError.audioTooLarge(
                bytes: audioWAVData.count,
                maxBytes: WAVCodec.maxFeedbackAudioBytes
            )
        }

        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]
        let metadataData = try encoder.encode(metadata)
        let metadataJSON = String(decoding: metadataData, as: UTF8.self)

        var body = Data(capacity: audioWAVData.count + metadataData.count + 512)
        let crlf = "\r\n"

        // Part 1: audio
        body.append(Data("--\(boundary)\(crlf)".utf8))
        body.append(Data("Content-Disposition: form-data; name=\"audio\"; filename=\"audio.wav\"\(crlf)".utf8))
        body.append(Data("Content-Type: audio/wav\(crlf)\(crlf)".utf8))
        body.append(audioWAVData)
        body.append(Data(crlf.utf8))

        // Part 2: metadata
        body.append(Data("--\(boundary)\(crlf)".utf8))
        body.append(Data("Content-Disposition: form-data; name=\"metadata\"\(crlf)".utf8))
        body.append(Data("Content-Type: application/json; charset=utf-8\(crlf)\(crlf)".utf8))
        body.append(metadataData)
        body.append(Data(crlf.utf8))

        // Closing boundary
        body.append(Data("--\(boundary)--\(crlf)".utf8))

        return FeedbackMultipartPayload(
            boundary: boundary,
            contentType: "multipart/form-data; boundary=\(boundary)",
            body: body,
            metadataJSON: metadataJSON
        )
    }

    public static func buildRequest(
        baseURLString: String,
        idempotencyKey: String,
        payload: FeedbackMultipartPayload
    ) throws -> URLRequest {
        let trimmed = baseURLString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            throw FeedbackError.serverNotConfigured
        }
        let normalizedBase = trimmed.hasSuffix("/") ? String(trimmed.dropLast()) : trimmed
        guard let url = URL(string: "\(normalizedBase)/v1/feedback"),
              let scheme = url.scheme?.lowercased(),
              scheme == "http" || scheme == "https",
              url.host != nil else {
            throw FeedbackError.invalidServerURL(baseURLString)
        }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue(payload.contentType, forHTTPHeaderField: "Content-Type")
        request.setValue(idempotencyKey, forHTTPHeaderField: "Idempotency-Key")
        request.setValue("\(payload.body.count)", forHTTPHeaderField: "Content-Length")
        request.httpBody = payload.body
        return request
    }
}
