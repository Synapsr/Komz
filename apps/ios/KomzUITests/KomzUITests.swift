import XCTest

final class KomzUITests: XCTestCase {
    override func setUpWithError() throws {
        continueAfterFailure = false
    }

    @MainActor
    func testOnboardingAndOtherModelLightAndDark() {
        runOnboardingCapture(themeFlag: "-UITestLight", suffix: "light")
        runOnboardingCapture(themeFlag: "-UITestDark", suffix: "dark")
    }

    @MainActor
    func testMainIdleAndRecordingLightAndDark() {
        runMainIdleCapture(themeFlag: "-UITestLight", suffix: "light")
        runMainIdleCapture(themeFlag: "-UITestDark", suffix: "dark")
        runRecordingCapture(themeFlag: "-UITestLight", suffix: "light")
        runRecordingCapture(themeFlag: "-UITestDark", suffix: "dark")
    }

    @MainActor
    func testResultFeedbackHistoryAndSettingsLightAndDark() {
        runResultAndTabsCapture(themeFlag: "-UITestLight", suffix: "light", verifySubmitLocal: true)
        runResultAndTabsCapture(themeFlag: "-UITestDark", suffix: "dark", verifySubmitLocal: false)
    }

    @MainActor
    private func runOnboardingCapture(themeFlag: String, suffix: String) {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestOnboarding", "-UITestFR", themeFlag, "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let primaryCTA = app.buttons["onboarding_primary_cta_button"]
        XCTAssertTrue(primaryCTA.waitForExistence(timeout: 10))
        XCTAssertTrue(primaryCTA.isHittable, "Sticky onboarding primary CTA must be immediately visible without scrolling")
        XCTAssertTrue(
            primaryCTA.label.contains("107 Mo"),
            "Onboarding download CTA should display rounded SI size '107 Mo', got '\(primaryCTA.label)'"
        )
        sleep(1)
        attachScreenshot(name: "onboarding-choose-pack-\(suffix)", app: app)

        let otherModelButton = app.buttons["onboarding_other_model_button"]
        XCTAssertTrue(otherModelButton.waitForExistence(timeout: 5))
        otherModelButton.tap()

        let sheetInstallButton = app.buttons["other_model_install_button"]
        XCTAssertTrue(sheetInstallButton.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "onboarding-other-model-\(suffix)", app: app)

        app.terminate()
    }

    @MainActor
    private func runMainIdleCapture(themeFlag: String, suffix: String) {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestMainIdle", "-UITestFR", themeFlag, "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let recordButton = app.buttons["main_record_button"]
        let tabRecord = app.buttons["tab_record"]
        XCTAssertTrue(recordButton.waitForExistence(timeout: 10))
        XCTAssertTrue(tabRecord.waitForExistence(timeout: 5))
        XCTAssertLessThanOrEqual(
            recordButton.frame.maxY,
            tabRecord.frame.minY,
            "Idle record button (\(recordButton.frame)) must not be clipped by bottom tab bar (\(tabRecord.frame))"
        )
        sleep(1)
        attachScreenshot(name: "main-idle-\(suffix)", app: app)

        app.terminate()
    }

    @MainActor
    private func runRecordingCapture(themeFlag: String, suffix: String) {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestRecording", "-UITestFR", themeFlag, "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let timerLabel = app.staticTexts["recording_timer_label"]
        let liveTranscript = app.staticTexts["live_transcript_text"]
        let recordButton = app.buttons["main_record_button"]
        let tabRecord = app.buttons["tab_record"]
        XCTAssertTrue(timerLabel.waitForExistence(timeout: 10))
        XCTAssertTrue(liveTranscript.waitForExistence(timeout: 5))
        XCTAssertTrue(recordButton.waitForExistence(timeout: 5))
        XCTAssertTrue(tabRecord.waitForExistence(timeout: 5))
        XCTAssertLessThanOrEqual(
            recordButton.frame.maxY,
            tabRecord.frame.minY,
            "Recording stop orb (\(recordButton.frame)) must not be clipped by bottom tab bar (\(tabRecord.frame))"
        )
        sleep(1)
        attachScreenshot(name: "recording-active-\(suffix)", app: app)

        app.terminate()
    }

    @MainActor
    private func runResultAndTabsCapture(themeFlag: String, suffix: String, verifySubmitLocal: Bool) {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestSeedDemo", "-UITestFR", themeFlag, "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let transcript = app.staticTexts["transcript_result_text"]
        XCTAssertTrue(transcript.waitForExistence(timeout: 10))
        sleep(1)
        attachScreenshot(name: "result-\(suffix)", app: app)

        // History tab (captured before local feedback submission so seeded pending badge stays visible)
        let tabHistory = app.buttons["tab_history"]
        XCTAssertTrue(tabHistory.waitForExistence(timeout: 5))
        tabHistory.tap()

        let deleteAll = app.buttons["history_delete_all_button"]
        XCTAssertTrue(deleteAll.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "history-list-\(suffix)", app: app)

        // Settings tab
        let tabSettings = app.buttons["tab_settings"]
        XCTAssertTrue(tabSettings.waitForExistence(timeout: 5))
        tabSettings.tap()

        let modelManagerLink = app.buttons["settings_model_manager_link"]
        XCTAssertTrue(modelManagerLink.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "settings-packs-\(suffix)", app: app)

        // Voice packs manager
        modelManagerLink.tap()
        let modelManagerTitle = app.staticTexts["model_manager_title"]
        XCTAssertTrue(modelManagerTitle.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "settings-packs-manager-\(suffix)", app: app)

        // Return to Result tab and open Feedback sheet
        let tabRecord = app.buttons["tab_record"]
        XCTAssertTrue(tabRecord.waitForExistence(timeout: 5))
        tabRecord.tap()
        XCTAssertTrue(transcript.waitForExistence(timeout: 5))

        let thumbsDown = app.buttons["feedback_thumbs_down_button"]
        XCTAssertTrue(thumbsDown.waitForExistence(timeout: 5))
        thumbsDown.tap()

        let consentToggle = app.buttons["feedback_consent_toggle"]
        XCTAssertTrue(consentToggle.waitForExistence(timeout: 5))
        // Strict privacy rule: consent MUST be unchecked by default
        XCTAssertEqual(consentToggle.value as? String, "0", "Feedback consent checkbox must be unchecked by default")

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
        sleep(1)
        attachScreenshot(name: "feedback-unchecked-\(suffix)", app: app)

        if verifySubmitLocal {
            submitButton.tap()
            XCTAssertTrue(transcript.waitForExistence(timeout: 5))
        }

        app.terminate()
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
