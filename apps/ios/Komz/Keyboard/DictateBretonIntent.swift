import AppIntents
import Foundation
import KomzCore

@MainActor
public final class PendingDictationIntentStore {
    public static let shared = PendingDictationIntentStore()

    private var pendingDictation = false
    private var handler: (@MainActor () -> Void)?

    private init() {}

    public func register(handler: @escaping @MainActor () -> Void) {
        self.handler = handler
        if pendingDictation {
            pendingDictation = false
            handler()
        }
    }

    public func triggerDictation() {
        if let handler {
            handler()
        } else {
            pendingDictation = true
        }
    }
}

/// App Intent allowing users to trigger offline Breton dictation with Komz
/// from the iPhone Action Button, Siri, Shortcuts, or Control Center.
public struct DictateBretonIntent: AppIntent {
    public static let title: LocalizedStringResource = "Dicter en breton"
    public static let description: IntentDescription? = IntentDescription(
        "Active la session vocale Komz et lance la dictée bretonne hors ligne."
    )
    public static let openAppWhenRun: Bool = true

    public init() {}

    @MainActor
    public func perform() async throws -> some IntentResult {
        PendingDictationIntentStore.shared.triggerDictation()
        return .result()
    }
}

public struct KomzAppShortcutsProvider: AppShortcutsProvider {
    public static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: DictateBretonIntent(),
            phrases: [
                "Dicter en breton avec \(.applicationName)",
                "Dictée bretonne avec \(.applicationName)",
                "Dictate in Breton with \(.applicationName)",
                "Komz e brezhoneg gant \(.applicationName)"
            ],
            shortTitle: "Dicter en breton",
            systemImageName: "mic.fill"
        )
    }
}
