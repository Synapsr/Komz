import Foundation
import KomzCore
import UIKit
import XCTest

private struct SendableExpectationBox: @unchecked Sendable {
    let expectation: XCTestExpectation
}

@MainActor
private class ChainedResponder: UIResponder {
    private let nextTarget: UIResponder?

    init(next: UIResponder?) {
        self.nextTarget = next
        super.init()
    }

    override var next: UIResponder? {
        nextTarget
    }
}

@MainActor
private final class MockApplicationResponder: ChainedResponder {
    var openedURL: URL?
    var receivedOptions: [String: Any]?
    var receivedNonDictionaryOptions: Bool = false
    var callCount: Int = 0
    var completionResultToReturn: Bool = true
    var invokeCompletion: Bool = true
    var invokeCompletionOnBackgroundQueue: Bool = false
    var onBackgroundCompletionFinished: (@Sendable () -> Void)?

    @objc(openURL:options:completionHandler:)
    func openURL(
        _ url: URL,
        options: Any?,
        completionHandler: (@Sendable (Bool) -> Void)?
    ) {
        callCount += 1
        openedURL = url
        if let dictionary = options as? [String: Any] {
            receivedOptions = dictionary
        } else {
            receivedNonDictionaryOptions = true
            XCTFail("UIApplication openURL:options:completionHandler: must receive an NSDictionary, got \(String(describing: options))")
        }

        guard invokeCompletion, let completionHandler else { return }
        let result = completionResultToReturn
        let onFinished = onBackgroundCompletionFinished
        if invokeCompletionOnBackgroundQueue {
            DispatchQueue.global(qos: .userInitiated).async {
                dispatchPrecondition(condition: .notOnQueue(.main))
                completionHandler(result)
                onFinished?()
            }
        } else {
            completionHandler(result)
        }
    }
}

@MainActor
private final class MockSceneResponder: ChainedResponder {
    var openedURL: URL?
    var receivedNilOptions: Bool = false
    var receivedValidSceneOptions: Bool = false
    var receivedDictionaryOptions: Bool = false
    var calledOnMainThread: Bool = false
    var callCount: Int = 0
    var completionResultToReturn: Bool = true
    var invokeCompletion: Bool = true
    var invokeCompletionOnBackgroundQueue: Bool = false
    var onOpen: (() -> Void)?

    @objc(openURL:options:completionHandler:)
    func openURL(
        _ url: URL,
        options: Any?,
        completionHandler: (@Sendable (Bool) -> Void)?
    ) {
        callCount += 1
        openedURL = url
        calledOnMainThread = Thread.isMainThread

        if let nonNilOptions = options {
            if nonNilOptions is UIScene.OpenExternalURLOptions {
                receivedValidSceneOptions = true
            } else {
                if nonNilOptions is NSDictionary || nonNilOptions is [AnyHashable: Any] {
                    receivedDictionaryOptions = true
                }
                XCTFail("UIScene openURL:options:completionHandler: must receive nil or UIScene.OpenExternalURLOptions, got \(type(of: nonNilOptions))")
            }
        } else {
            receivedNilOptions = true
            receivedValidSceneOptions = true
        }

        onOpen?()

        guard invokeCompletion, let completionHandler else { return }
        let result = completionResultToReturn
        if invokeCompletionOnBackgroundQueue {
            DispatchQueue.global(qos: .utility).async {
                dispatchPrecondition(condition: .notOnQueue(.main))
                completionHandler(result)
            }
        } else {
            completionHandler(result)
        }
    }
}

@MainActor
private final class MockExtensionContext: NSObject {
    var openedURL: URL?
    var calledOnMainThread: Bool = false
    var callCount: Int = 0
    var onOpen: (() -> Void)?

    @objc(openURL:completionHandler:)
    func openURL(
        _ url: URL,
        completionHandler: (@Sendable (Bool) -> Void)?
    ) {
        callCount += 1
        openedURL = url
        calledOnMainThread = Thread.isMainThread
        onOpen?()
        completionHandler?(true)
    }
}

final class KomzKeyboardURLOpenerTests: XCTestCase {
    /// Simulates the real iOS keyboard extension responder chain:
    /// `UIInputViewController -> UIView -> UIWindow -> UIWindowScene (UIScene) -> UIApplication`.
    /// Verifies Pass 1 skips the preceding `UIScene` and passes `@{}` only to `UIApplication`.
    @MainActor
    func testOpenURLPrefersUIApplicationOverPrecedingUISceneAndPassesDictionaryOptions() {
        let mockApp = MockApplicationResponder(next: nil)
        mockApp.completionResultToReturn = true
        let mockScene = MockSceneResponder(next: mockApp)
        let window = ChainedResponder(next: mockScene)
        let leaf = ChainedResponder(next: window)
        let mockContext = MockExtensionContext()

        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: leaf,
            extensionContext: mockContext,
            applicationClass: MockApplicationResponder.self,
            sceneClass: MockSceneResponder.self
        )

        XCTAssertTrue(dispatched)
        XCTAssertEqual(mockApp.callCount, 1)
        XCTAssertEqual(mockApp.openedURL, KeyboardBridgeConstants.dictateURL)
        XCTAssertEqual(mockApp.receivedOptions?.isEmpty, true)
        XCTAssertFalse(mockApp.receivedNonDictionaryOptions)
        XCTAssertEqual(mockScene.callCount, 0)
        XCTAssertFalse(mockScene.receivedDictionaryOptions)
        XCTAssertEqual(mockContext.callCount, 0)
    }

    /// Verifies that a `completion(NO)` callback dispatched from a background queue
    /// (`DispatchQueue.global()`) does not trigger any Swift 6 `@MainActor` executor crash,
    /// safely falls back on the main queue to `UIScene` with `options: nil` (never `NSDictionary`),
    /// and then falls back to `extensionContext` on the main thread when `UIScene` also fails.
    @MainActor
    func testOpenURLBackgroundCompletionFailureFallsBackToUISceneWithNilOptionsAndExtensionContext() async {
        let mockApp = MockApplicationResponder(next: nil)
        mockApp.completionResultToReturn = false
        mockApp.invokeCompletionOnBackgroundQueue = true

        let mockScene = MockSceneResponder(next: mockApp)
        mockScene.completionResultToReturn = false
        mockScene.invokeCompletionOnBackgroundQueue = true

        let leaf = ChainedResponder(next: mockScene)
        let mockContext = MockExtensionContext()

        let sceneExp = expectation(description: "UIScene fallback called on main thread")
        mockScene.onOpen = {
            sceneExp.fulfill()
        }

        let contextExp = expectation(description: "extensionContext fallback called on main thread")
        mockContext.onOpen = {
            contextExp.fulfill()
        }

        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: leaf,
            extensionContext: mockContext,
            applicationClass: MockApplicationResponder.self,
            sceneClass: MockSceneResponder.self
        )

        XCTAssertTrue(dispatched)
        await fulfillment(of: [sceneExp, contextExp], timeout: 5.0)

        XCTAssertEqual(mockApp.callCount, 1)
        XCTAssertEqual(mockApp.receivedOptions?.isEmpty, true)
        XCTAssertFalse(mockApp.receivedNonDictionaryOptions)

        XCTAssertEqual(mockScene.callCount, 1)
        XCTAssertEqual(mockScene.openedURL, KeyboardBridgeConstants.dictateURL)
        XCTAssertTrue(mockScene.receivedNilOptions)
        XCTAssertTrue(mockScene.receivedValidSceneOptions)
        XCTAssertFalse(mockScene.receivedDictionaryOptions)
        XCTAssertTrue(mockScene.calledOnMainThread)

        XCTAssertEqual(mockContext.callCount, 1)
        XCTAssertEqual(mockContext.openedURL, KeyboardBridgeConstants.dictateURL)
        XCTAssertTrue(mockContext.calledOnMainThread)
    }

    /// Verifies that a background `completion(YES)` callback executes safely off the main
    /// thread without crashing and does not invoke Pass 2 (`UIScene`) or Pass 3 (`extensionContext`).
    @MainActor
    func testOpenURLBackgroundCompletionSuccessDoesNotTriggerFallbacks() async {
        let mockApp = MockApplicationResponder(next: nil)
        mockApp.completionResultToReturn = true
        mockApp.invokeCompletionOnBackgroundQueue = true

        let mockScene = MockSceneResponder(next: mockApp)
        let leaf = ChainedResponder(next: mockScene)
        let mockContext = MockExtensionContext()

        let bgDone = expectation(description: "background completion finished")
        let bgDoneBox = SendableExpectationBox(expectation: bgDone)
        mockApp.onBackgroundCompletionFinished = {
            bgDoneBox.expectation.fulfill()
        }

        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: leaf,
            extensionContext: mockContext,
            applicationClass: MockApplicationResponder.self,
            sceneClass: MockSceneResponder.self
        )

        XCTAssertTrue(dispatched)
        await fulfillment(of: [bgDone], timeout: 5.0)

        // Drain one main-queue turn to confirm no fallback was scheduled.
        let mainDrain = expectation(description: "main queue drained")
        let mainDrainBox = SendableExpectationBox(expectation: mainDrain)
        DispatchQueue.main.async {
            mainDrainBox.expectation.fulfill()
        }
        await fulfillment(of: [mainDrain], timeout: 2.0)

        XCTAssertEqual(mockApp.callCount, 1)
        XCTAssertEqual(mockScene.callCount, 0)
        XCTAssertEqual(mockContext.callCount, 0)
    }

    @MainActor
    func testOpenURLUsesUISceneWithNilOptionsWhenNoUIApplicationInChain() {
        let mockScene = MockSceneResponder(next: nil)
        mockScene.completionResultToReturn = true
        let leaf = ChainedResponder(next: mockScene)
        let mockContext = MockExtensionContext()

        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.setupURL,
            from: leaf,
            extensionContext: mockContext,
            applicationClass: MockApplicationResponder.self,
            sceneClass: MockSceneResponder.self
        )

        XCTAssertTrue(dispatched)
        XCTAssertEqual(mockScene.callCount, 1)
        XCTAssertEqual(mockScene.openedURL, KeyboardBridgeConstants.setupURL)
        XCTAssertTrue(mockScene.receivedNilOptions)
        XCTAssertTrue(mockScene.receivedValidSceneOptions)
        XCTAssertFalse(mockScene.receivedDictionaryOptions)
        XCTAssertTrue(mockScene.calledOnMainThread)
        XCTAssertEqual(mockContext.callCount, 0)
    }

    @MainActor
    func testOpenURLFallsBackToExtensionContextWhenNoApplicationOrSceneInChain() {
        let root = ChainedResponder(next: nil)
        let leaf = ChainedResponder(next: root)
        let mockContext = MockExtensionContext()

        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: leaf,
            extensionContext: mockContext,
            applicationClass: MockApplicationResponder.self,
            sceneClass: MockSceneResponder.self
        )

        XCTAssertTrue(dispatched)
        XCTAssertEqual(mockContext.callCount, 1)
        XCTAssertEqual(mockContext.openedURL, KeyboardBridgeConstants.dictateURL)
        XCTAssertTrue(mockContext.calledOnMainThread)
    }

    @MainActor
    func testOpenURLReturnsFalseWhenNoHandlerAndNoExtensionContext() {
        let root = ChainedResponder(next: nil)
        let leaf = ChainedResponder(next: root)

        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: leaf,
            extensionContext: nil
        )

        XCTAssertFalse(dispatched)
    }
}
