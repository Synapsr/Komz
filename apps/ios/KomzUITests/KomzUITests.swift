import XCTest

final class KomzUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func testOnboardingFlowAndScreenshots() {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestOnboarding", "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let continueButton = app.buttons["onboarding_continue_button"]
        XCTAssertTrue(continueButton.waitForExistence(timeout: 10))
        attachScreenshot(name: "01-onboarding-welcome", app: app)

        continueButton.tap()

        let skipButton = app.buttons["onboarding_skip_button"]
        XCTAssertTrue(skipButton.waitForExistence(timeout: 10))
        attachScreenshot(name: "02-onboarding-models", app: app)
    }

    @MainActor
    func testTranscribeResultFeedbackConsentHistoryAndSettings() {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestSeedDemo", "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let transcript = app.staticTexts["transcript_result_text"]
        XCTAssertTrue(transcript.waitForExistence(timeout: 10))
        attachScreenshot(name: "03-transcribe-result", app: app)

        // Open feedback sheet via thumbs-down button
        let thumbsDown = app.buttons["feedback_thumbs_down_button"]
        XCTAssertTrue(thumbsDown.waitForExistence(timeout: 5))
        thumbsDown.tap()

        let consentToggle = app.switches["feedback_consent_toggle"]
        XCTAssertTrue(consentToggle.waitForExistence(timeout: 5))
        // Strict privacy rule: consent MUST be unchecked by default
        XCTAssertEqual(consentToggle.value as? String, "0", "Feedback consent toggle must be unchecked by default")
        attachScreenshot(name: "04-feedback-sheet", app: app)

        // Submit without consent -> saves locally only and dismisses sheet
        let submitButton = app.buttons["feedback_submit_button"]
        XCTAssertTrue(submitButton.waitForExistence(timeout: 5))
        submitButton.tap()
        XCTAssertTrue(transcript.waitForExistence(timeout: 5))

        // History tab
        let tabBar = app.tabBars.firstMatch
        XCTAssertTrue(tabBar.waitForExistence(timeout: 5))
        tabBar.buttons.element(boundBy: 1).tap()
        attachScreenshot(name: "05-history", app: app)

        // Settings tab
        tabBar.buttons.element(boundBy: 2).tap()
        attachScreenshot(name: "06-settings", app: app)

        let modelManagerLink = app.buttons["settings_model_manager_link"]
        if modelManagerLink.waitForExistence(timeout: 5) {
            modelManagerLink.tap()
            sleep(1)
            attachScreenshot(name: "07-model-manager", app: app)
        }
    }

    @MainActor
    private func attachScreenshot(name: String, app: XCUIApplication) {
        let screenshot = app.screenshot()
        let attachment = XCTAttachment(screenshot: screenshot)
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
