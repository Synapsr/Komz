import CoreFoundation
import Foundation

/// Cross-process Darwin notifications exchanged between `Komz` and `KomzKeyboard`.
public enum KeyboardDarwinNotification: String, CaseIterable, Sendable {
    case startDictation = "io.synapsr.komz.keyboard.startDictation"
    case stopDictation = "io.synapsr.komz.keyboard.stopDictation"
    case cancelDictation = "io.synapsr.komz.keyboard.cancelDictation"
    case stateChanged = "io.synapsr.komz.keyboard.stateChanged"
}

private final class DarwinObserverRegistry: @unchecked Sendable {
    static let shared = DarwinObserverRegistry()

    private let lock = NSLock()
    private var nextTokenID: Int = 1
    private var handlers: [Int: @Sendable () -> Void] = [:]

    func register(handler: @escaping @Sendable () -> Void) -> Int {
        lock.lock()
        let token = nextTokenID
        nextTokenID += 1
        handlers[token] = handler
        lock.unlock()
        return token
    }

    func unregister(token: Int) {
        lock.lock()
        handlers.removeValue(forKey: token)
        lock.unlock()
    }

    func handler(for token: Int) -> (@Sendable () -> Void)? {
        lock.lock()
        let callback = handlers[token]
        lock.unlock()
        return callback
    }
}

private func komzDarwinNotificationCallback(
    _ center: CFNotificationCenter?,
    _ observer: UnsafeMutableRawPointer?,
    _ name: CFNotificationName?,
    _ object: UnsafeRawPointer?,
    _ userInfo: CFDictionary?
) {
    guard let observer else { return }
    let token = Int(bitPattern: observer)
    if let handler = DarwinObserverRegistry.shared.handler(for: token) {
        handler()
    }
}

/// Lightweight, Swift-6-safe wrapper around `CFNotificationCenterGetDarwinNotifyCenter()`.
public final class KeyboardDarwinNotifier: @unchecked Sendable {
    private let lock = NSLock()
    private var registeredTokens: [(token: Int, name: KeyboardDarwinNotification)] = []

    public init() {}

    deinit {
        stopObservingAll()
    }

    public static func post(_ notification: KeyboardDarwinNotification) {
        let center = CFNotificationCenterGetDarwinNotifyCenter()
        CFNotificationCenterPostNotification(
            center,
            CFNotificationName(notification.rawValue as CFString),
            nil,
            nil,
            true
        )
    }

    public func observe(
        _ notification: KeyboardDarwinNotification,
        handler: @escaping @Sendable () -> Void
    ) {
        let token = DarwinObserverRegistry.shared.register(handler: handler)
        guard let observerPointer = UnsafeRawPointer(bitPattern: token) else {
            DarwinObserverRegistry.shared.unregister(token: token)
            return
        }

        lock.lock()
        registeredTokens.append((token: token, name: notification))
        lock.unlock()

        let center = CFNotificationCenterGetDarwinNotifyCenter()
        CFNotificationCenterAddObserver(
            center,
            observerPointer,
            komzDarwinNotificationCallback,
            notification.rawValue as CFString,
            nil,
            .deliverImmediately
        )
    }

    public func stopObservingAll() {
        lock.lock()
        let toRemove = registeredTokens
        registeredTokens.removeAll()
        lock.unlock()

        let center = CFNotificationCenterGetDarwinNotifyCenter()
        for entry in toRemove {
            DarwinObserverRegistry.shared.unregister(token: entry.token)
            if let observerPointer = UnsafeRawPointer(bitPattern: entry.token) {
                CFNotificationCenterRemoveObserver(
                    center,
                    observerPointer,
                    CFNotificationName(entry.name.rawValue as CFString),
                    nil
                )
            }
        }
    }
}

/// Atomic App Group UserDefaults store bridging `Komz` and `KomzKeyboard`.
public final class KeyboardBridgeStore: @unchecked Sendable {
    public static let sessionStateKey = "komz.keyboard.sessionState"
    public static let heartbeatKey = "komz.keyboard.heartbeat"
    public static let warmDurationKey = "komz.keyboard.warmSessionDuration"
    public static let languageCodeKey = "komz.keyboard.languageCode"

    private let userDefaults: UserDefaults
    private let lock = NSLock()

    public init(userDefaults: UserDefaults? = nil) {
        if let userDefaults {
            self.userDefaults = userDefaults
        } else {
            self.userDefaults = UserDefaults(suiteName: KeyboardBridgeConstants.appGroupIdentifier) ?? .standard
        }
    }

    // MARK: - Session State

    public func readSessionState() -> KeyboardSessionState {
        lock.lock()
        defer { lock.unlock() }
        return readSessionStateLocked()
    }

    public func writeSessionState(_ state: KeyboardSessionState) {
        lock.lock()
        writeSessionStateLocked(state)
        lock.unlock()
    }

    @discardableResult
    public func updateSessionState(
        now: Date = Date(),
        _ transform: (inout KeyboardSessionState) -> Void
    ) -> KeyboardSessionState {
        lock.lock()
        defer { lock.unlock() }
        var state = readSessionStateLocked()
        transform(&state)
        state.updatedAt = now
        writeSessionStateLocked(state)
        return state
    }

    @discardableResult
    public func publishTranscript(
        _ transcript: String,
        transcriptId: String = UUID().uuidString,
        now: Date = Date()
    ) -> KeyboardSessionState {
        updateSessionState(now: now) { state in
            state.status = .ready
            state.lastTranscript = transcript
            state.transcriptId = transcriptId
            state.errorMessage = nil
            state.audioLevel = 0
        }
    }

    /// Atomically returns the latest unconsumed transcript once and marks its ID as consumed.
    public func consumePendingTranscript(now: Date = Date()) -> String? {
        lock.lock()
        defer { lock.unlock() }
        var state = readSessionStateLocked()
        guard state.hasUnconsumedTranscript,
              let transcript = state.lastTranscript,
              let transcriptId = state.transcriptId else {
            return nil
        }
        state.consumedTranscriptId = transcriptId
        if state.status == .ready {
            state.status = .idle
        }
        state.updatedAt = now
        writeSessionStateLocked(state)
        return transcript
    }

    // MARK: - Heartbeat

    public func readHeartbeat() -> KeyboardHeartbeat? {
        lock.lock()
        defer { lock.unlock() }
        guard let data = userDefaults.data(forKey: Self.heartbeatKey) else {
            return nil
        }
        return try? makeDecoder().decode(KeyboardHeartbeat.self, from: data)
    }

    public func writeHeartbeat(_ heartbeat: KeyboardHeartbeat) {
        lock.lock()
        defer { lock.unlock() }
        if let data = try? makeEncoder().encode(heartbeat) {
            userDefaults.set(data, forKey: Self.heartbeatKey)
        }
    }

    // MARK: - Preferences

    public func readWarmSessionDuration() -> KeyboardWarmSessionDuration {
        lock.lock()
        defer { lock.unlock() }
        guard let raw = userDefaults.string(forKey: Self.warmDurationKey),
              let duration = KeyboardWarmSessionDuration(rawValue: raw) else {
            return KeyboardWarmSessionDuration.defaultDuration
        }
        return duration
    }

    public func writeWarmSessionDuration(_ duration: KeyboardWarmSessionDuration) {
        lock.lock()
        defer { lock.unlock() }
        userDefaults.set(duration.rawValue, forKey: Self.warmDurationKey)
    }

    public func readLanguageCode() -> String? {
        lock.lock()
        defer { lock.unlock() }
        return userDefaults.string(forKey: Self.languageCodeKey)
    }

    public func writeLanguageCode(_ languageCode: String) {
        lock.lock()
        defer { lock.unlock() }
        userDefaults.set(languageCode, forKey: Self.languageCodeKey)
    }

    // MARK: - Private Helpers

    private func readSessionStateLocked() -> KeyboardSessionState {
        guard let data = userDefaults.data(forKey: Self.sessionStateKey),
              let decoded = try? makeDecoder().decode(KeyboardSessionState.self, from: data) else {
            return KeyboardSessionState()
        }
        return decoded
    }

    private func writeSessionStateLocked(_ state: KeyboardSessionState) {
        if let data = try? makeEncoder().encode(state) {
            userDefaults.set(data, forKey: Self.sessionStateKey)
        }
    }

    private func makeEncoder() -> JSONEncoder {
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .millisecondsSince1970
        return encoder
    }

    private func makeDecoder() -> JSONDecoder {
        let decoder = JSONDecoder()
        decoder.dateDecodingStrategy = .millisecondsSince1970
        return decoder
    }
}
