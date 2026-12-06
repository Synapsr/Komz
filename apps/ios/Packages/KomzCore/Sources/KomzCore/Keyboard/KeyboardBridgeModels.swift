import Foundation

/// Shared identifiers and constants for the Komz main app <-> `KomzKeyboard` extension bridge.
public enum KeyboardBridgeConstants {
    public static let appGroupIdentifier = "group.io.synapsr.komz"
    public static let keyboardExtensionBundleIdentifier = "io.synapsr.komz.keyboard"
    public static let urlScheme = "komz"
    public static let setupURL = URL(string: "komz://keyboard/setup")!
    public static let dictateURL = URL(string: "komz://keyboard/dictate")!
}

/// Lifecycle state of keyboard-initiated offline Breton dictation.
public enum KeyboardDictationState: String, Codable, Sendable, Equatable {
    case idle
    case starting
    case listening
    case transcribing
    case ready
    case error
}

/// User-configurable duration for keeping the warm microphone session ready in the background.
public enum KeyboardWarmSessionDuration: String, Codable, Sendable, Equatable, CaseIterable, Identifiable {
    case off
    case fiveMinutes
    case fifteenMinutes
    case oneHour

    public static let defaultDuration: KeyboardWarmSessionDuration = .fifteenMinutes

    public var id: String { rawValue }

    public var seconds: TimeInterval {
        switch self {
        case .off: return 0
        case .fiveMinutes: return 5 * 60
        case .fifteenMinutes: return 15 * 60
        case .oneHour: return 60 * 60
        }
    }

    public var minutes: Int {
        switch self {
        case .off: return 0
        case .fiveMinutes: return 5
        case .fifteenMinutes: return 15
        case .oneHour: return 60
        }
    }
}

/// Shared dictation & warm-session state written by the main app and read by `KomzKeyboard`.
public struct KeyboardSessionState: Codable, Sendable, Equatable {
    public var status: KeyboardDictationState
    public var warmSessionExpiresAt: Date?
    public var modelName: String?
    public var hasInstalledModel: Bool
    public var lastTranscript: String?
    public var transcriptId: String?
    public var consumedTranscriptId: String?
    public var errorMessage: String?
    public var audioLevel: Float
    public var updatedAt: Date

    public init(
        status: KeyboardDictationState = .idle,
        warmSessionExpiresAt: Date? = nil,
        modelName: String? = nil,
        hasInstalledModel: Bool = false,
        lastTranscript: String? = nil,
        transcriptId: String? = nil,
        consumedTranscriptId: String? = nil,
        errorMessage: String? = nil,
        audioLevel: Float = 0,
        updatedAt: Date = Date()
    ) {
        self.status = status
        self.warmSessionExpiresAt = warmSessionExpiresAt
        self.modelName = modelName
        self.hasInstalledModel = hasInstalledModel
        self.lastTranscript = lastTranscript
        self.transcriptId = transcriptId
        self.consumedTranscriptId = consumedTranscriptId
        self.errorMessage = errorMessage
        self.audioLevel = max(0, min(1, audioLevel))
        self.updatedAt = updatedAt
    }

    public func isWarmSessionActive(at now: Date = Date()) -> Bool {
        guard let warmSessionExpiresAt else { return false }
        return warmSessionExpiresAt > now
    }

    public func remainingWarmSeconds(at now: Date = Date()) -> TimeInterval {
        guard let warmSessionExpiresAt else { return 0 }
        return max(0, warmSessionExpiresAt.timeIntervalSince(now))
    }

    public func remainingWarmMinutesRoundedUp(at now: Date = Date()) -> Int {
        let remaining = remainingWarmSeconds(at: now)
        guard remaining > 0 else { return 0 }
        return max(1, Int(ceil(remaining / 60.0)))
    }

    public var hasUnconsumedTranscript: Bool {
        guard let transcript = lastTranscript,
              !transcript.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty,
              let transcriptId,
              !transcriptId.isEmpty else {
            return false
        }
        return transcriptId != consumedTranscriptId
    }
}

/// Presence & Full Access heartbeat published by `KomzKeyboard` whenever it appears or disappears.
public struct KeyboardHeartbeat: Codable, Sendable, Equatable {
    public var hasFullAccess: Bool
    public var lastSeenAt: Date
    public var isActive: Bool

    public init(
        hasFullAccess: Bool,
        lastSeenAt: Date = Date(),
        isActive: Bool
    ) {
        self.hasFullAccess = hasFullAccess
        self.lastSeenAt = lastSeenAt
        self.isActive = isActive
    }

    public func isRecentlySeen(within seconds: TimeInterval = 86_400, at now: Date = Date()) -> Bool {
        now.timeIntervalSince(lastSeenAt) <= seconds
    }
}

/// Supported `komz://keyboard/...` deep links between the keyboard extension, shortcuts, and main app.
public enum KeyboardDeepLink: Equatable, Sendable {
    case setup
    case dictate

    public static func parse(_ url: URL) -> KeyboardDeepLink? {
        guard let scheme = url.scheme?.lowercased(),
              scheme == KeyboardBridgeConstants.urlScheme else {
            return nil
        }

        let host = url.host?.lowercased() ?? ""
        let trimmedPath = url.path.trimmingCharacters(in: CharacterSet(charactersIn: "/")).lowercased()

        if host == "keyboard" {
            switch trimmedPath {
            case "setup":
                return .setup
            case "dictate":
                return .dictate
            default:
                return nil
            }
        }
        return nil
    }
}

/// Pure progress model for the 3-step guided keyboard setup checklist.
public struct KeyboardSetupProgress: Equatable, Sendable {
    public let microphoneGranted: Bool
    public let keyboardEnabled: Bool
    public let fullAccessGranted: Bool
    public let hasTriedDictation: Bool

    public init(
        microphoneGranted: Bool,
        keyboardEnabled: Bool,
        fullAccessGranted: Bool,
        hasTriedDictation: Bool
    ) {
        self.microphoneGranted = microphoneGranted
        self.keyboardEnabled = keyboardEnabled
        self.fullAccessGranted = fullAccessGranted
        self.hasTriedDictation = hasTriedDictation
    }

    public var isStep1Complete: Bool {
        microphoneGranted
    }

    public var isStep2Complete: Bool {
        keyboardEnabled && fullAccessGranted
    }

    public var isStep3Complete: Bool {
        isStep2Complete && hasTriedDictation
    }

    public var isReady: Bool {
        isStep1Complete && isStep2Complete
    }

    public var isFullyVerified: Bool {
        isReady && hasTriedDictation
    }

    public var completedStepsCount: Int {
        var count = 0
        if isStep1Complete { count += 1 }
        if isStep2Complete { count += 1 }
        if isStep3Complete { count += 1 }
        return count
    }
}
