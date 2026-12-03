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

        let primaryCTA = app.buttons["onboarding_primary_cta_button"]
        XCTAssertTrue(primaryCTA.waitForExistence(timeout: 10))
        XCTAssertTrue(primaryCTA.isHittable, "Sticky onboarding primary CTA must be immediately visible without scrolling")
        XCTAssertTrue(
            primaryCTA.label.contains("107 Mo"),
            "Onboarding download CTA should display rounded SI size '107 Mo', got '\(primaryCTA.label)'"
        )
        let skipButton = app.buttons["onboarding_skip_button"]
        XCTAssertTrue(skipButton.waitForExistence(timeout: 5))
        // Verify localized French full pack name appears on onboarding model screen
        XCTAssertTrue(app.staticTexts["Léger — modèle français temporaire"].waitForExistence(timeout: 5))
        attachScreenshot(name: "02-onboarding-models", app: app)
    }

    @MainActor
    func testTranscribeResultFeedbackConsentHistoryAndSettings() {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestSeedDemo", "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let transcript = app.staticTexts["transcript_result_text"]
        XCTAssertTrue(transcript.waitForExistence(timeout: 10))

        // Verify the round record button is completely above the tab bar (never clipped)
        let recordButton = app.buttons["main_record_button"]
        let tabBar = app.tabBars.firstMatch
        XCTAssertTrue(recordButton.waitForExistence(timeout: 5))
        XCTAssertTrue(tabBar.waitForExistence(timeout: 5))
        XCTAssertLessThanOrEqual(
            recordButton.frame.maxY,
            tabBar.frame.minY,
            "Record button (\(recordButton.frame)) must not be clipped by the tab bar (\(tabBar.frame))"
        )

        // Verify consistent active pack banner (no "Aucun pack" warning when active pack is installed)
        let banner = app.buttons["active_model_banner"]
        XCTAssertTrue(banner.waitForExistence(timeout: 5))
        XCTAssertTrue(
            banner.label.contains("Léger") || app.staticTexts["Pack actif : Léger"].exists,
            "Active pack banner should show localized pack name 'Léger'"
        )

        attachScreenshot(name: "03-transcribe-result", app: app)

        // Open feedback sheet via thumbs-down button
        let thumbsDown = app.buttons["feedback_thumbs_down_button"]
        XCTAssertTrue(thumbsDown.waitForExistence(timeout: 5))
        thumbsDown.tap()

        let consentToggle = app.switches["feedback_consent_toggle"]
        XCTAssertTrue(consentToggle.waitForExistence(timeout: 5))
        // Strict privacy rule: consent MUST be unchecked by default
        XCTAssertEqual(consentToggle.value as? String, "0", "Feedback consent toggle must be unchecked by default")
        // Verify stacked action pair on iPhone: primary submit button is above cancel button
        let submitButton = app.buttons["feedback_submit_button"]
        let cancelButton = app.buttons["feedback_cancel_button"]
        XCTAssertTrue(submitButton.waitForExistence(timeout: 5))
        XCTAssertTrue(cancelButton.waitForExistence(timeout: 5))
        XCTAssertLessThan(
            submitButton.frame.maxY,
            cancelButton.frame.minY,
            "Feedback sheet actions must be stacked vertically on iPhone (primary above cancel)"
        )
        attachScreenshot(name: "04-feedback-sheet", app: app)

        // Submit without consent -> saves locally only and dismisses sheet
        submitButton.tap()
        XCTAssertTrue(transcript.waitForExistence(timeout: 5))

        // History tab — wait for transition and list content to settle cleanly
        tabBar.buttons.element(boundBy: 1).tap()
        let deleteAll = app.buttons["history_delete_all_button"]
        XCTAssertTrue(deleteAll.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "05-history", app: app)

        // Settings tab
        tabBar.buttons.element(boundBy: 2).tap()
        let modelManagerLink = app.buttons["settings_model_manager_link"]
        XCTAssertTrue(modelManagerLink.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "06-settings", app: app)

        modelManagerLink.tap()
        sleep(1)
        attachScreenshot(name: "07-model-manager", app: app)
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
