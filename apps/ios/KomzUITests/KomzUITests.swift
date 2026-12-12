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
        runResultAndTabsCapture(themeFlag: "-UITestLight", suffix: "light", verifyFeedbackFlow: true)
        runResultAndTabsCapture(themeFlag: "-UITestDark", suffix: "dark", verifyFeedbackFlow: false)
    }

    @MainActor
    func testBretonLocaleSettingsAndVoiceManager() {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestSeedDemo", "-UITestBR", "-UITestLight"]
        app.launch()

        let tabSettings = app.buttons["tab_settings"]
        XCTAssertTrue(tabSettings.waitForExistence(timeout: 10))
        XCTAssertEqual(tabSettings.label, "Arventennoù")
        tabSettings.tap()

        let modelManagerLink = app.buttons["settings_model_manager_link"]
        XCTAssertTrue(modelManagerLink.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "settings-br-light", app: app)

        modelManagerLink.tap()
        let modelManagerTitle = app.staticTexts["model_manager_title"]
        XCTAssertTrue(modelManagerTitle.waitForExistence(timeout: 5))
        XCTAssertEqual(modelManagerTitle.label, "Mouezh vrezhonek")
        sleep(1)
        attachScreenshot(name: "settings-packs-manager-br-light", app: app)

        app.terminate()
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
            primaryCTA.label.contains("Komz Mini"),
            "Onboarding primary CTA should propose 'Komz Mini', got '\(primaryCTA.label)'"
        )
        XCTAssertTrue(
            primaryCTA.label.contains("~177 Mo"),
            "Onboarding primary CTA must disclose download size (~177 Mo), got '\(primaryCTA.label)'"
        )

        let sizeHint = app.staticTexts["onboarding_download_size_hint"]
        XCTAssertTrue(sizeHint.waitForExistence(timeout: 5), "Onboarding download size hint must be visible")
        XCTAssertTrue(
            sizeHint.label.contains("~177 Mo"),
            "Onboarding size hint must disclose '~177 Mo', got '\(sizeHint.label)'"
        )

        let laterButton = app.buttons["onboarding_later_button"]
        XCTAssertTrue(laterButton.waitForExistence(timeout: 5), "Onboarding hero must expose a 'Plus tard' skip button")
        XCTAssertTrue(laterButton.isHittable)

        sleep(1)
        attachScreenshot(name: "onboarding-choose-pack-\(suffix)", app: app)

        // App Review 4.2.3(ii): tapping install shows a native confirmation prompt with size and Cancel
        primaryCTA.tap()
        let confirmAlert = app.alerts.firstMatch
        XCTAssertTrue(confirmAlert.waitForExistence(timeout: 5), "Tapping install must show a download confirmation alert")
        XCTAssertTrue(
            confirmAlert.buttons["Télécharger (~177 Mo)"].exists,
            "Download confirmation alert must disclose size on Download button"
        )
        let cancelAlertButton = confirmAlert.buttons["Annuler"]
        XCTAssertTrue(cancelAlertButton.exists, "Download confirmation alert must offer a Cancel button")
        cancelAlertButton.tap()
        XCTAssertTrue(primaryCTA.waitForExistence(timeout: 5), "Cancelling confirmation must not start download")

        let otherModelButton = app.buttons["onboarding_other_model_button"]
        XCTAssertTrue(otherModelButton.waitForExistence(timeout: 5))
        otherModelButton.tap()

        let sheetInstallButton = app.buttons["other_model_install_button"]
        XCTAssertTrue(sheetInstallButton.waitForExistence(timeout: 5))
        XCTAssertTrue(
            sheetInstallButton.label.contains("~177 Mo"),
            "Other model sheet install CTA must disclose size, got '\(sheetInstallButton.label)'"
        )
        XCTAssertFalse(app.buttons["import_model_folder_button"].exists, "Custom model folder import must not be shown")
        XCTAssertEqual(app.textFields.count, 0, "Model selector must not expose any catalog URL text field")
        sleep(1)
        attachScreenshot(name: "onboarding-other-model-\(suffix)", app: app)

        // Verify discreet info sheet (ⓘ) opens and closes cleanly
        let infoButton = app.buttons["model_info_button_komz-mini-v4"]
        XCTAssertTrue(infoButton.waitForExistence(timeout: 5))
        infoButton.tap()
        let infoCloseButton = app.buttons["model_info_close_button"]
        XCTAssertTrue(infoCloseButton.waitForExistence(timeout: 5))
        infoCloseButton.tap()
        XCTAssertTrue(sheetInstallButton.waitForExistence(timeout: 5))

        // Close sheet and verify "Plus tard" enters the app with a size-disclosed download prompt
        let closeOtherModelButton = app.buttons["other_model_close_button"]
        XCTAssertTrue(closeOtherModelButton.waitForExistence(timeout: 5))
        closeOtherModelButton.tap()
        XCTAssertTrue(laterButton.waitForExistence(timeout: 5))
        laterButton.tap()

        let tabSettings = app.buttons["tab_settings"]
        XCTAssertTrue(tabSettings.waitForExistence(timeout: 5), "Tapping 'Plus tard' must enter the main app")
        let recordInstallButton = app.buttons["record_install_model_button"]
        XCTAssertTrue(recordInstallButton.waitForExistence(timeout: 5), "Record tab without model must show download card")
        recordInstallButton.tap()
        XCTAssertTrue(confirmAlert.waitForExistence(timeout: 5), "Record tab download CTA must show confirmation alert")
        XCTAssertTrue(confirmAlert.buttons["Télécharger (~177 Mo)"].exists)
        confirmAlert.buttons["Annuler"].tap()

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
    private func runResultAndTabsCapture(themeFlag: String, suffix: String, verifyFeedbackFlow: Bool) {
        let app = XCUIApplication()
        app.launchArguments = ["-UITestSeedDemo", "-UITestFR", themeFlag, "-AppleLanguages", "(fr)", "-AppleLocale", "fr_FR"]
        app.launch()

        let transcript = app.staticTexts["transcript_result_text"]
        XCTAssertTrue(transcript.waitForExistence(timeout: 10))
        sleep(1)
        attachScreenshot(name: "result-\(suffix)", app: app)

        // History tab
        let tabHistory = app.buttons["tab_history"]
        XCTAssertTrue(tabHistory.waitForExistence(timeout: 5))
        tabHistory.tap()

        let deleteAll = app.buttons["history_delete_all_button"]
        XCTAssertTrue(deleteAll.waitForExistence(timeout: 5))
        sleep(1)
        attachScreenshot(name: "history-list-\(suffix)", app: app)

        // Settings tab (clean, no technical URL fields)
        let tabSettings = app.buttons["tab_settings"]
        XCTAssertTrue(tabSettings.waitForExistence(timeout: 5))
        tabSettings.tap()

        let modelManagerLink = app.buttons["settings_model_manager_link"]
        XCTAssertTrue(modelManagerLink.waitForExistence(timeout: 5))
        XCTAssertEqual(app.textFields.count, 0, "Settings must not expose technical server or catalog URL fields")
        sleep(1)
        attachScreenshot(name: "settings-packs-\(suffix)", app: app)

        // Breton voice manager (clean, no custom folder import or catalog URL)
        modelManagerLink.tap()
        let modelManagerTitle = app.staticTexts["model_manager_title"]
        XCTAssertTrue(modelManagerTitle.waitForExistence(timeout: 5))
        XCTAssertFalse(app.buttons["import_model_folder_button"].exists, "Custom model folder import must be removed from UI")
        XCTAssertEqual(app.textFields.count, 0, "Voice manager must not expose any catalog URL field")
        sleep(1)
        attachScreenshot(name: "settings-packs-manager-\(suffix)", app: app)

        // Return to Result tab and exercise one-time consent + 1-tap feedback + optional correction
        let tabRecord = app.buttons["tab_record"]
        XCTAssertTrue(tabRecord.waitForExistence(timeout: 5))
        tabRecord.tap()
        XCTAssertTrue(transcript.waitForExistence(timeout: 5))

        let thumbsDown = app.buttons["feedback_thumbs_down_button"]
        XCTAssertTrue(thumbsDown.waitForExistence(timeout: 5))
        thumbsDown.tap()

        // First tap shows the one-time consent card
        let acceptButton = app.buttons["feedback_consent_accept_button"]
        let declineButton = app.buttons["feedback_consent_decline_button"]
        XCTAssertTrue(acceptButton.waitForExistence(timeout: 5))
        XCTAssertTrue(declineButton.waitForExistence(timeout: 5))
        XCTAssertLessThan(
            acceptButton.frame.maxY,
            declineButton.frame.minY,
            "Consent sheet actions must be stacked vertically on iPhone (accept above decline)"
        )
        sleep(1)
        attachScreenshot(name: "feedback-consent-\(suffix)", app: app)

        if verifyFeedbackFlow {
            // 1. Declining consent sends nothing and does not open the correction prompt
            declineButton.tap()
            XCTAssertTrue(transcript.waitForExistence(timeout: 5))
            XCTAssertFalse(app.buttons["feedback_correct_text_button"].exists)

            // 2. Tapping 👎 again prompts consent once more; accepting sends immediately & shows optional correction prompt
            thumbsDown.tap()
            XCTAssertTrue(acceptButton.waitForExistence(timeout: 5))
            acceptButton.tap()

            let correctButton = app.buttons["feedback_correct_text_button"]
            let dismissCorrectionButton = app.buttons["feedback_dismiss_correction_button"]
            XCTAssertTrue(correctButton.waitForExistence(timeout: 5))
            XCTAssertTrue(dismissCorrectionButton.waitForExistence(timeout: 5))

            // 3. Tapping "Corriger le texte" opens the pre-filled correction editor
            correctButton.tap()
            let correctionSubmit = app.buttons["feedback_correction_submit_button"]
            let correctionCancel = app.buttons["feedback_correction_cancel_button"]
            XCTAssertTrue(correctionSubmit.waitForExistence(timeout: 5))
            XCTAssertTrue(correctionCancel.waitForExistence(timeout: 5))
            correctionCancel.tap()

            // 4. Subsequent tap on 👍 sends immediately in 1 tap with NO consent popup
            let thumbsUp = app.buttons["feedback_thumbs_up_button"]
            XCTAssertTrue(thumbsUp.waitForExistence(timeout: 5))
            thumbsUp.tap()
            XCTAssertFalse(
                acceptButton.waitForExistence(timeout: 1),
                "Consent sheet must never reappear after user has accepted once"
            )
        } else {
            declineButton.tap()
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
