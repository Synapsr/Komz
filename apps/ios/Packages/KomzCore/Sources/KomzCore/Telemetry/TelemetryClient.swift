import Foundation

/// Fire-and-forget anonymous telemetry client posting JSON events to `${baseURL}/v1/telemetry`.
///
/// Design invariants:
/// - Opt-out respected immediately via `isEnabled()`; emits zero network requests when disabled.
/// - Never blocks callers (`track(_:)` dispatches on a detached utility task).
/// - Strict 8-second request timeout.
/// - All encoding, network, and non-2xx HTTP errors are silently swallowed.
public struct TelemetryClient: Sendable {
    public static let preferenceKey = "komz.telemetryEnabled"
    public static let requestTimeoutSeconds: TimeInterval = 8

    public let baseURLString: String
    private let transport: any HTTPTransportProtocol
    private let isEnabled: @Sendable () -> Bool

    public init(
        baseURLString: String,
        transport: any HTTPTransportProtocol = URLSessionHTTPTransport(),
        isEnabled: @escaping @Sendable () -> Bool = { true }
    ) {
        self.baseURLString = baseURLString
        self.transport = transport
        self.isEnabled = isEnabled
    }

    /// Asynchronously sends `event` without blocking the caller. Any failure is silently ignored.
    public func track(_ event: TelemetryEvent) {
        guard isEnabled() else { return }
        guard let request = Self.buildRequest(baseURLString: baseURLString, event: event) else { return }
        let transport = self.transport
        Task.detached(priority: .utility) {
            _ = try? await transport.send(request)
        }
    }

    /// Awaits a single telemetry POST, swallowing all errors. Primarily useful for deterministic tests.
    /// Returns `true` when the server replies with a 2xx status code; otherwise `false`.
    @discardableResult
    public func send(_ event: TelemetryEvent) async -> Bool {
        guard isEnabled() else { return false }
        guard let request = Self.buildRequest(baseURLString: baseURLString, event: event) else { return false }
        do {
            let response = try await transport.send(request)
            return (200...299).contains(response.statusCode)
        } catch {
            return false
        }
    }

    /// Builds the `POST ${baseURL}/v1/telemetry` JSON request with an 8-second timeout.
    public static func buildRequest(
        baseURLString: String,
        event: TelemetryEvent
    ) -> URLRequest? {
        let trimmed = baseURLString.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }

        let normalizedBase = trimmed.hasSuffix("/") ? String(trimmed.dropLast()) : trimmed
        guard let url = URL(string: "\(normalizedBase)/v1/telemetry"),
              let scheme = url.scheme?.lowercased(),
              scheme == "http" || scheme == "https",
              url.host != nil else {
            return nil
        }

        let encoder = JSONEncoder()
        encoder.outputFormatting = [.sortedKeys]
        guard let body = try? encoder.encode(event) else { return nil }

        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.timeoutInterval = Self.requestTimeoutSeconds
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = body
        return request
    }
}
