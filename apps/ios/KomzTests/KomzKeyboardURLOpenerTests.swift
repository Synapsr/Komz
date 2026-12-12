import Foundation
import KomzCore
import os
import UIKit
import XCTest

@MainActor
private final class MockURLOpeningResponder: UIResponder {
    var openedURL: URL?
    var receivedOptions: [String: Any]?
    var callCount: Int = 0
    var completionResultToReturn: Bool = true
    var invokeCompletion: Bool = true

    @objc(openURL:options:completionHandler:)
    func openURL(
        _ url: URL,
        options: [String: Any],
        completionHandler: ((Bool) -> Void)?
    ) {
        callCount += 1
        openedURL = url
        receivedOptions = options
        if invokeCompletion {
            completionHandler?(completionResultToReturn)
        }
    }
}

@MainActor
private final class ChainedResponder: UIResponder {
    private let nextTarget: UIResponder?

    init(next: UIResponder?) {
        self.nextTarget = next
        super.init()
    }

    override var next: UIResponder? {
        nextTarget
    }
}

final class KomzKeyboardURLOpenerTests: XCTestCase {
    @MainActor
    func testOpenURLWalksResponderChainAndInvokesCompletion() {
        let mockApp = MockURLOpeningResponder()
        mockApp.completionResultToReturn = true
        let middle = ChainedResponder(next: mockApp)
        let leaf = ChainedResponder(next: middle)

        let completionResult = OSAllocatedUnfairLock<Bool?>(initialState: nil)
        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: leaf
        ) { success in
            completionResult.withLock { $0 = success }
        }

        XCTAssertTrue(dispatched)
        XCTAssertEqual(mockApp.callCount, 1)
        XCTAssertEqual(mockApp.openedURL, KeyboardBridgeConstants.dictateURL)
        XCTAssertEqual(mockApp.receivedOptions?.isEmpty, true)
        XCTAssertEqual(completionResult.withLock { $0 }, true)
    }

    @MainActor
    func testOpenURLPropagatesCompletionFailureForFallbackHandling() {
        let mockApp = MockURLOpeningResponder()
        mockApp.completionResultToReturn = false
        let leaf = ChainedResponder(next: mockApp)

        let completionResult = OSAllocatedUnfairLock<Bool?>(initialState: nil)
        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.setupURL,
            from: leaf
        ) { success in
            completionResult.withLock { $0 = success }
        }

        XCTAssertTrue(dispatched)
        XCTAssertEqual(mockApp.callCount, 1)
        XCTAssertEqual(mockApp.openedURL, KeyboardBridgeConstants.setupURL)
        XCTAssertEqual(completionResult.withLock { $0 }, false)
    }

    @MainActor
    func testOpenURLAcceptsNilCompletionBlock() {
        let mockApp = MockURLOpeningResponder()
        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: mockApp,
            completion: nil
        )

        XCTAssertTrue(dispatched)
        XCTAssertEqual(mockApp.callCount, 1)
        XCTAssertEqual(mockApp.openedURL, KeyboardBridgeConstants.dictateURL)
    }

    @MainActor
    func testOpenURLReturnsFalseWhenNoResponderHandlesSelector() {
        let root = ChainedResponder(next: nil)
        let leaf = ChainedResponder(next: root)

        let completionCalled = OSAllocatedUnfairLock<Bool>(initialState: false)
        let dispatched = KomzKeyboardURLOpener.openURL(
            KeyboardBridgeConstants.dictateURL,
            from: leaf
        ) { _ in
            completionCalled.withLock { $0 = true }
        }

        XCTAssertFalse(dispatched)
        XCTAssertFalse(completionCalled.withLock { $0 })
    }
}
