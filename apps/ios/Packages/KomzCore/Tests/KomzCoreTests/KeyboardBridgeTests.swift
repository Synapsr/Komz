import Foundation
@testable import KomzCore
import XCTest

private final class AtomicIntBox: @unchecked Sendable {
    private let lock = NSLock()
    private var _value = 0

    func increment() {
        lock.lock()
        _value += 1
        lock.unlock()
    }

    var value: Int {
        lock.lock()
        defer { lock.unlock() }
        return _value
    }
}

final class KeyboardBridgeTests: XCTestCase {
    private var suiteName: String!
    private var defaults: UserDefaults!
    private var store: KeyboardBridgeStore!

    override func setUpWithError() throws {
        suiteName = "io.synapsr.komz.keyboard.tests.\(UUID().uuidString)"
        defaults = try XCTUnwrap(UserDefaults(suiteName: suiteName))
        store = KeyboardBridgeStore(userDefaults: defaults)
    }

    override func tearDownWithError() throws {
        if let suiteName {
            defaults?.removePersistentDomain(forName: suiteName)
        }
        store = nil
        defaults = nil
    }

    func testSessionStateAndHeartbeatRoundTripThroughAppGroupStore() {
        let now = Date(timeIntervalSince1970: 1_765_000_000.5)
        let expires = now.addingTimeInterval(900)

        let state = KeyboardSessionState(
            status: .listening,
            warmSessionExpiresAt: expires,
            modelName: "Komz Mini",
            hasInstalledModel: true,
            lastTranscript: "Demat deoc’h",
            transcriptId: "tx-1",
            consumedTranscriptId: nil,
            errorMessage: nil,
            audioLevel: 0.72,
            updatedAt: now
        )
        store.writeSessionState(state)

        let reloaded = store.readSessionState()
        XCTAssertEqual(reloaded.status, .listening)
        XCTAssertEqual(reloaded.modelName, "Komz Mini")
        XCTAssertTrue(reloaded.hasInstalledModel)
        XCTAssertEqual(reloaded.lastTranscript, "Demat deoc’h")
        XCTAssertEqual(reloaded.transcriptId, "tx-1")
        XCTAssertNil(reloaded.consumedTranscriptId)
        XCTAssertEqual(reloaded.audioLevel, 0.72, accuracy: 0.001)
        XCTAssertEqual(reloaded.warmSessionExpiresAt?.timeIntervalSince1970 ?? 0, expires.timeIntervalSince1970, accuracy: 0.01)

        let heartbeat = KeyboardHeartbeat(hasFullAccess: true, lastSeenAt: now, isActive: true)
        store.writeHeartbeat(heartbeat)
        let reloadedHeartbeat = store.readHeartbeat()
        XCTAssertEqual(reloadedHeartbeat?.hasFullAccess, true)
        XCTAssertEqual(reloadedHeartbeat?.isActive, true)
        XCTAssertEqual(reloadedHeartbeat?.lastSeenAt.timeIntervalSince1970 ?? 0, now.timeIntervalSince1970, accuracy: 0.01)
    }

    func testTranscriptIsConsumedExactlyOnceAndNewTranscriptCanBeConsumed() {
        XCTAssertNil(store.consumePendingTranscript())

        store.publishTranscript("Demat e Brest", transcriptId: "id-1")
        XCTAssertTrue(store.readSessionState().hasUnconsumedTranscript)

        let firstRead = store.consumePendingTranscript()
        XCTAssertEqual(firstRead, "Demat e Brest")
        XCTAssertFalse(store.readSessionState().hasUnconsumedTranscript)
        XCTAssertEqual(store.readSessionState().consumedTranscriptId, "id-1")
        XCTAssertEqual(store.readSessionState().status, .idle)

        // Second attempt must return nil (single-consumption guarantee)
        XCTAssertNil(store.consumePendingTranscript())

        // Publishing a fresh transcript with a new ID makes it consumable once
        store.publishTranscript("Kenavo emberr", transcriptId: "id-2")
        XCTAssertTrue(store.readSessionState().hasUnconsumedTranscript)
        XCTAssertEqual(store.consumePendingTranscript(), "Kenavo emberr")
        XCTAssertNil(store.consumePendingTranscript())
    }

    func testWarmSessionExpirationAndRemainingTimeCalculations() {
        let base = Date(timeIntervalSince1970: 1_765_000_000)

        let noExpiry = KeyboardSessionState(warmSessionExpiresAt: nil)
        XCTAssertFalse(noExpiry.isWarmSessionActive(at: base))
        XCTAssertEqual(noExpiry.remainingWarmSeconds(at: base), 0)
        XCTAssertEqual(noExpiry.remainingWarmMinutesRoundedUp(at: base), 0)

        let active = KeyboardSessionState(warmSessionExpiresAt: base.addingTimeInterval(14 * 60 + 10))
        XCTAssertTrue(active.isWarmSessionActive(at: base))
        XCTAssertEqual(active.remainingWarmSeconds(at: base), 850, accuracy: 0.001)
        XCTAssertEqual(active.remainingWarmMinutesRoundedUp(at: base), 15)

        let almostExpired = KeyboardSessionState(warmSessionExpiresAt: base.addingTimeInterval(5))
        XCTAssertTrue(almostExpired.isWarmSessionActive(at: base))
        XCTAssertEqual(almostExpired.remainingWarmMinutesRoundedUp(at: base), 1)

        let expired = KeyboardSessionState(warmSessionExpiresAt: base.addingTimeInterval(-1))
        XCTAssertFalse(expired.isWarmSessionActive(at: base))
        XCTAssertEqual(expired.remainingWarmSeconds(at: base), 0)
        XCTAssertEqual(expired.remainingWarmMinutesRoundedUp(at: base), 0)

        // Warm session duration preference defaults to 15 minutes and persists changes
        XCTAssertEqual(store.readWarmSessionDuration(), .fifteenMinutes)
        XCTAssertEqual(KeyboardWarmSessionDuration.off.seconds, 0)
        XCTAssertEqual(KeyboardWarmSessionDuration.fiveMinutes.seconds, 300)
        XCTAssertEqual(KeyboardWarmSessionDuration.fifteenMinutes.seconds, 900)
        XCTAssertEqual(KeyboardWarmSessionDuration.oneHour.seconds, 3600)

        store.writeWarmSessionDuration(.oneHour)
        XCTAssertEqual(store.readWarmSessionDuration(), .oneHour)
        store.writeWarmSessionDuration(.off)
        XCTAssertEqual(store.readWarmSessionDuration(), .off)
    }

    func testKeyboardTextSpacingHandlesAllDocumentContexts() {
        // Empty or whitespace-only transcript
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "", documentContextBeforeInput: "Hello"), "")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "   \n ", documentContextBeforeInput: "Hello"), "")

        // Empty or nil prior context -> no leading space
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "Demat", documentContextBeforeInput: nil), "Demat")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "  Demat  ", documentContextBeforeInput: ""), "Demat")

        // Trailing whitespace or newline -> no duplicate space
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "deoc’h", documentContextBeforeInput: "Demat "), "deoc’h")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "Demat", documentContextBeforeInput: "Line 1\n"), "Demat")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "Demat", documentContextBeforeInput: "Tab\t"), "Demat")

        // After word or sentence punctuation -> inserts single space
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "deoc’h", documentContextBeforeInput: "Demat"), " deoc’h")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "Mont a ra", documentContextBeforeInput: "Demat."), " Mont a ra")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "ya", documentContextBeforeInput: "Mat eo,"), " ya")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "Trugarez", documentContextBeforeInput: "Petra ?"), " Trugarez")

        // After opening brackets, quotes, apostrophes, hyphens -> attaches directly
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "brezhoneg", documentContextBeforeInput: "("), "brezhoneg")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "amzer", documentContextBeforeInput: "an "), "amzer")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "ho", documentContextBeforeInput: "c’"), "ho")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "un", documentContextBeforeInput: "d'"), "un")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "komz", documentContextBeforeInput: "@"), "komz")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: "du", documentContextBeforeInput: "gwinizh-"), "du")

        // Transcript starting with attaching punctuation -> no extra space
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: ", trugarez", documentContextBeforeInput: "Demat"), ", trugarez")
        XCTAssertEqual(KeyboardTextSpacing.formattedInsertion(transcript: ".", documentContextBeforeInput: "Demat"), ".")
    }

    func testKeyboardDeepLinkParsing() throws {
        XCTAssertEqual(KeyboardDeepLink.parse(KeyboardBridgeConstants.setupURL), .setup)
        XCTAssertEqual(KeyboardDeepLink.parse(KeyboardBridgeConstants.dictateURL), .dictate)
        XCTAssertEqual(KeyboardDeepLink.parse(try XCTUnwrap(URL(string: "KOMZ://keyboard/setup/"))), .setup)
        XCTAssertEqual(KeyboardDeepLink.parse(try XCTUnwrap(URL(string: "komz://KEYBOARD/DICTATE"))), .dictate)

        XCTAssertNil(KeyboardDeepLink.parse(try XCTUnwrap(URL(string: "https://komz.bzh/keyboard/setup"))))
        XCTAssertNil(KeyboardDeepLink.parse(try XCTUnwrap(URL(string: "komz://other/setup"))))
        XCTAssertNil(KeyboardDeepLink.parse(try XCTUnwrap(URL(string: "komz://keyboard/unknown"))))
    }

    func testKeyboardSetupProgressChecklistProgression() {
        let initial = KeyboardSetupProgress(
            microphoneGranted: false,
            keyboardEnabled: false,
            fullAccessGranted: false,
            hasTriedDictation: false
        )
        XCTAssertFalse(initial.isStep1Complete)
        XCTAssertFalse(initial.isStep2Complete)
        XCTAssertFalse(initial.isStep3Complete)
        XCTAssertFalse(initial.isReady)
        XCTAssertFalse(initial.isFullyVerified)
        XCTAssertEqual(initial.completedStepsCount, 0)

        let afterMic = KeyboardSetupProgress(
            microphoneGranted: true,
            keyboardEnabled: false,
            fullAccessGranted: false,
            hasTriedDictation: false
        )
        XCTAssertTrue(afterMic.isStep1Complete)
        XCTAssertFalse(afterMic.isStep2Complete)
        XCTAssertFalse(afterMic.isReady)
        XCTAssertEqual(afterMic.completedStepsCount, 1)

        // Keyboard enabled without Full Access is NOT yet complete for Step 2
        let noFullAccess = KeyboardSetupProgress(
            microphoneGranted: true,
            keyboardEnabled: true,
            fullAccessGranted: false,
            hasTriedDictation: true
        )
        XCTAssertFalse(noFullAccess.isStep2Complete)
        XCTAssertFalse(noFullAccess.isStep3Complete)
        XCTAssertFalse(noFullAccess.isReady)
        XCTAssertEqual(noFullAccess.completedStepsCount, 1)

        let readyUntested = KeyboardSetupProgress(
            microphoneGranted: true,
            keyboardEnabled: true,
            fullAccessGranted: true,
            hasTriedDictation: false
        )
        XCTAssertTrue(readyUntested.isStep1Complete)
        XCTAssertTrue(readyUntested.isStep2Complete)
        XCTAssertFalse(readyUntested.isStep3Complete)
        XCTAssertTrue(readyUntested.isReady)
        XCTAssertFalse(readyUntested.isFullyVerified)
        XCTAssertEqual(readyUntested.completedStepsCount, 2)

        let fullyVerified = KeyboardSetupProgress(
            microphoneGranted: true,
            keyboardEnabled: true,
            fullAccessGranted: true,
            hasTriedDictation: true
        )
        XCTAssertTrue(fullyVerified.isReady)
        XCTAssertTrue(fullyVerified.isFullyVerified)
        XCTAssertEqual(fullyVerified.completedStepsCount, 3)
    }

    func testDarwinNotifierObservesPostsAndStopsCleanly() async {
        let notifier = KeyboardDarwinNotifier()
        let count = AtomicIntBox()
        let exp = expectation(description: "Darwin stateChanged delivered")
        exp.assertForOverFulfill = false

        notifier.observe(.stateChanged) {
            count.increment()
            exp.fulfill()
        }

        KeyboardDarwinNotifier.post(.stateChanged)
        await fulfillment(of: [exp], timeout: 3.0)
        XCTAssertGreaterThanOrEqual(count.value, 1)

        notifier.stopObservingAll()
        let countAfterStop = count.value
        KeyboardDarwinNotifier.post(.stateChanged)
        try? await Task.sleep(for: .milliseconds(150))
        XCTAssertEqual(count.value, countAfterStop)
    }
}
