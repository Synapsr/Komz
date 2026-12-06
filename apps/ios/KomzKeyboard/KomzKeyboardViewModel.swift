import Foundation
import KomzCore
import Observation
import UIKit

enum KeyboardDisplayMode: Equatable, Sendable {
    case dictation
    case azerty
}

enum AzertyPage: Equatable, Sendable {
    case letters
    case numbers
    case symbols
}

@MainActor
@Observable
final class KomzKeyboardViewModel {
    private let store: KeyboardBridgeStore
    private let darwinNotifier = KeyboardDarwinNotifier()

    var mode: KeyboardDisplayMode = .azerty
    var azertyPage: AzertyPage = .letters
    var isShifted: Bool = false
    var isCapsLocked: Bool = false
    var hasFullAccess: Bool = false
    var needsInputModeSwitchKey: Bool = true
    var returnKeyType: UIReturnKeyType = .default
    var language: KeyboardLanguage = .fr
    var sessionState: KeyboardSessionState = KeyboardSessionState()
    var fullAccessBannerVisible: Bool = false
    var transientStatusMessage: String?

    private var bannerDismissTask: Task<Void, Never>?
    private var transientStatusTask: Task<Void, Never>?
    private var countdownTask: Task<Void, Never>?
    private var deleteRepeatTask: Task<Void, Never>?
    private var lastShiftTapDate: Date?
    private var warmMinutesTick: Int = 0

    // Callbacks wired by KomzKeyboardViewController
    var onInsertText: ((String) -> Void)?
    var onDeleteBackward: (() -> Void)?
    var onAdvanceToNextInputMode: (() -> Void)?
    var onDocumentContextBeforeInput: (() -> String?)?
    var onOpenURL: ((URL) -> Void)?

    init(store: KeyboardBridgeStore = KeyboardBridgeStore()) {
        self.store = store
        self.language = KeyboardLanguage.resolve(from: store)
        self.sessionState = store.readSessionState()
    }

    var isWarmSessionActive: Bool {
        _ = warmMinutesTick
        return sessionState.isWarmSessionActive()
    }

    var warmRemainingMinutes: Int {
        _ = warmMinutesTick
        return sessionState.remainingWarmMinutesRoundedUp()
    }

    var isDictationActive: Bool {
        switch sessionState.status {
        case .starting, .listening, .transcribing:
            return true
        case .idle, .ready, .error:
            return false
        }
    }

    var returnKeyLabel: String {
        switch returnKeyType {
        case .send:
            return KeyboardCopy.sendKey(language)
        case .search:
            return KeyboardCopy.searchKey(language)
        case .go:
            return KeyboardCopy.goKey(language)
        default:
            return KeyboardCopy.returnKey(language)
        }
    }

    var statusHeadline: String {
        if let transientStatusMessage {
            return transientStatusMessage
        }
        switch sessionState.status {
        case .starting:
            return KeyboardCopy.starting(language)
        case .listening:
            return KeyboardCopy.listening(language)
        case .transcribing:
            return KeyboardCopy.transcribing(language)
        case .error:
            if let message = sessionState.errorMessage, !message.isEmpty {
                return message
            }
            return KeyboardCopy.tapToSpeak(language)
        case .idle, .ready:
            if !sessionState.hasInstalledModel && sessionState.modelName == nil {
                return KeyboardCopy.tapToSpeak(language)
            }
            return KeyboardCopy.tapToSpeak(language)
        }
    }

    // MARK: - Lifecycle

    func handleAppear(
        hasFullAccess: Bool,
        needsInputModeSwitchKey: Bool,
        returnKeyType: UIReturnKeyType
    ) {
        self.hasFullAccess = hasFullAccess
        self.needsInputModeSwitchKey = needsInputModeSwitchKey
        self.returnKeyType = returnKeyType
        self.language = KeyboardLanguage.resolve(from: store)
        self.mode = hasFullAccess ? .dictation : .azerty

        publishHeartbeat(isActive: true)
        reloadSessionAndConsumeTranscriptIfAvailable()
        startObservingDarwin()
        startCountdownTicker()
    }

    func handleDisappear() {
        stopDeleteRepeat()
        countdownTask?.cancel()
        countdownTask = nil
        bannerDismissTask?.cancel()
        bannerDismissTask = nil
        transientStatusTask?.cancel()
        transientStatusTask = nil
        darwinNotifier.stopObservingAll()
        publishHeartbeat(isActive: false)
    }

    func handleTextContextChanged(
        hasFullAccess: Bool,
        needsInputModeSwitchKey: Bool,
        returnKeyType: UIReturnKeyType
    ) {
        let accessChanged = self.hasFullAccess != hasFullAccess
        self.hasFullAccess = hasFullAccess
        self.needsInputModeSwitchKey = needsInputModeSwitchKey
        self.returnKeyType = returnKeyType
        if accessChanged {
            self.mode = hasFullAccess ? .dictation : .azerty
            publishHeartbeat(isActive: true)
        }
    }

    // MARK: - Mode Switching & Dictation

    func switchToAzerty() {
        triggerLightHaptic()
        mode = .azerty
        azertyPage = .letters
    }

    func handleAzertyMicTap() {
        if !hasFullAccess {
            showFullAccessBanner()
            return
        }
        triggerLightHaptic()
        mode = .dictation
        handleDictationMicTap()
    }

    func handleDictationMicTap() {
        guard hasFullAccess else {
            mode = .azerty
            showFullAccessBanner()
            return
        }

        triggerMediumHaptic()
        sessionState = store.readSessionState()

        switch sessionState.status {
        case .listening, .starting:
            sessionState.status = .transcribing
            KeyboardDarwinNotifier.post(.stopDictation)
        case .transcribing:
            break
        case .idle, .ready, .error:
            if sessionState.isWarmSessionActive() {
                sessionState.status = .starting
                sessionState.errorMessage = nil
                KeyboardDarwinNotifier.post(.startDictation)
            } else {
                onOpenURL?(KeyboardBridgeConstants.dictateURL)
            }
        }
    }

    func handleCancelDictation() {
        triggerLightHaptic()
        sessionState.status = .idle
        sessionState.errorMessage = nil
        sessionState.audioLevel = 0
        KeyboardDarwinNotifier.post(.cancelDictation)
    }

    func openKomzSetup() {
        triggerLightHaptic()
        onOpenURL?(KeyboardBridgeConstants.setupURL)
    }

    // MARK: - Key Input

    func insertCharacter(_ text: String) {
        triggerLightHaptic()
        let output: String
        if azertyPage == .letters && (isShifted || isCapsLocked) {
            output = text.uppercased()
        } else {
            output = text
        }
        onInsertText?(output)
        if isShifted && !isCapsLocked {
            isShifted = false
        }
    }

    func insertBretonQuickCharacter(_ text: String) {
        triggerLightHaptic()
        let output: String
        if isShifted || isCapsLocked {
            output = text.prefix(1).uppercased() + text.dropFirst()
        } else {
            output = text
        }
        onInsertText?(output)
        if isShifted && !isCapsLocked {
            isShifted = false
        }
    }

    func insertSpace() {
        triggerLightHaptic()
        onInsertText?(" ")
    }

    func insertReturn() {
        triggerLightHaptic()
        onInsertText?("\n")
    }

    func handleShiftTap() {
        triggerLightHaptic()
        let now = Date()
        if isCapsLocked {
            isCapsLocked = false
            isShifted = false
        } else if isShifted, let lastTap = lastShiftTapDate, now.timeIntervalSince(lastTap) < 0.35 {
            isCapsLocked = true
            isShifted = true
        } else {
            isShifted.toggle()
        }
        lastShiftTapDate = now
    }

    func toggleNumbersPage() {
        triggerLightHaptic()
        if azertyPage == .letters {
            azertyPage = .numbers
        } else {
            azertyPage = .letters
        }
    }

    func toggleSymbolsPage() {
        triggerLightHaptic()
        azertyPage = (azertyPage == .symbols) ? .numbers : .symbols
    }

    func advanceToNextInputMode() {
        triggerLightHaptic()
        onAdvanceToNextInputMode?()
    }

    func startDeleteRepeat() {
        stopDeleteRepeat()
        triggerLightHaptic()
        onDeleteBackward?()
        deleteRepeatTask = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .milliseconds(420))
            while !Task.isCancelled {
                guard let self else { break }
                self.onDeleteBackward?()
                try? await Task.sleep(for: .milliseconds(85))
            }
        }
    }

    func stopDeleteRepeat() {
        deleteRepeatTask?.cancel()
        deleteRepeatTask = nil
    }

    // MARK: - Private Bridge Sync

    private func publishHeartbeat(isActive: Bool) {
        guard hasFullAccess else { return }
        store.writeHeartbeat(
            KeyboardHeartbeat(
                hasFullAccess: hasFullAccess,
                lastSeenAt: Date(),
                isActive: isActive
            )
        )
    }

    private func startObservingDarwin() {
        darwinNotifier.stopObservingAll()
        darwinNotifier.observe(.stateChanged) { [weak self] in
            Task { @MainActor [weak self] in
                self?.reloadSessionAndConsumeTranscriptIfAvailable()
            }
        }
    }

    private func reloadSessionAndConsumeTranscriptIfAvailable() {
        language = KeyboardLanguage.resolve(from: store)
        sessionState = store.readSessionState()

        if let pendingTranscript = store.consumePendingTranscript() {
            let beforeContext = onDocumentContextBeforeInput?()
            let formatted = KeyboardTextSpacing.formattedInsertion(
                transcript: pendingTranscript,
                documentContextBeforeInput: beforeContext
            )
            if !formatted.isEmpty {
                onInsertText?(formatted)
                triggerSuccessHaptic()
                showTransientStatus(KeyboardCopy.readyInserted(language))
            }
            sessionState = store.readSessionState()
        }
    }

    private func startCountdownTicker() {
        countdownTask?.cancel()
        countdownTask = Task { @MainActor [weak self] in
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(15))
                guard let self else { break }
                self.sessionState = self.store.readSessionState()
                self.warmMinutesTick &+= 1
            }
        }
    }

    private func showFullAccessBanner() {
        fullAccessBannerVisible = true
        bannerDismissTask?.cancel()
        bannerDismissTask = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .seconds(8))
            guard !Task.isCancelled else { return }
            self?.fullAccessBannerVisible = false
        }
    }

    private func showTransientStatus(_ text: String) {
        transientStatusMessage = text
        transientStatusTask?.cancel()
        transientStatusTask = Task { @MainActor [weak self] in
            try? await Task.sleep(for: .seconds(2))
            guard !Task.isCancelled else { return }
            self?.transientStatusMessage = nil
        }
    }

    private func triggerLightHaptic() {
        guard hasFullAccess else { return }
        let generator = UIImpactFeedbackGenerator(style: .light)
        generator.impactOccurred()
    }

    private func triggerMediumHaptic() {
        guard hasFullAccess else { return }
        let generator = UIImpactFeedbackGenerator(style: .medium)
        generator.impactOccurred()
    }

    private func triggerSuccessHaptic() {
        guard hasFullAccess else { return }
        let generator = UINotificationFeedbackGenerator()
        generator.notificationOccurred(.success)
    }
}
