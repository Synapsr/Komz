package com.synapsr.komz

import android.view.inputmethod.EditorInfo
import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.keyboard.KeyboardSetupStatus
import com.synapsr.komz.keyboard.KeyboardSetupStep
import com.synapsr.komz.keyboard.KeyboardStatusChecker
import com.synapsr.komz.keyboard.SmartTextInsertion
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

class KeyboardStatusAndSetupTest {

    private val placeholderRegex = Regex("""%\d+\$[sd]""")
    private val unescapedAsciiApostropheRegex = Regex("""(?<!\\)'""")

    @Test
    fun checklistProgressionAndNextStepFollowUserOrder() {
        val step0 = KeyboardSetupStatus()
        assertEquals(0, step0.completedSteps)
        assertEquals(4, step0.remainingSteps)
        assertFalse(step0.isReady)
        assertFalse(step0.isCoreSetupDone)
        assertEquals(KeyboardSetupStep.INSTALL_VOICE, step0.nextStep)

        val step1 = step0.copy(hasInstalledVoice = true)
        assertEquals(1, step1.completedSteps)
        assertEquals(3, step1.remainingSteps)
        assertFalse(step1.isReady)
        assertEquals(KeyboardSetupStep.GRANT_MIC, step1.nextStep)

        val step2 = step1.copy(hasMicPermission = true)
        assertEquals(2, step2.completedSteps)
        assertEquals(2, step2.remainingSteps)
        assertFalse(step2.isReady)
        assertEquals(KeyboardSetupStep.ENABLE_KEYBOARD, step2.nextStep)

        val step3 = step2.copy(isKeyboardEnabled = true)
        assertEquals(3, step3.completedSteps)
        assertEquals(1, step3.remainingSteps)
        assertTrue(step3.isCoreSetupDone)
        assertFalse(step3.isReady)
        assertEquals(KeyboardSetupStep.TRY_KEYBOARD, step3.nextStep)

        // Trying the keyboard completes step 4 even if the user later switched back to Gboard
        val step4Tried = step3.copy(hasTriedKeyboard = true)
        assertEquals(4, step4Tried.completedSteps)
        assertEquals(0, step4Tried.remainingSteps)
        assertTrue(step4Tried.isReady)
        assertEquals(KeyboardSetupStep.READY, step4Tried.nextStep)

        // Selecting Komz as active IME also completes step 4 immediately
        val step4Selected = step3.copy(isKeyboardSelected = true)
        assertEquals(4, step4Selected.completedSteps)
        assertTrue(step4Selected.isReady)
        assertEquals(KeyboardSetupStep.READY, step4Selected.nextStep)
    }

    @Test
    fun checklistHandlesOutOfOrderCompletionAndRequiresImeEnabledForStep4() {
        // User enabled IME in Android settings before granting mic permission
        val missingMic = KeyboardSetupStatus(
            hasInstalledVoice = true,
            hasMicPermission = false,
            isKeyboardEnabled = true,
            isKeyboardSelected = true
        )
        assertEquals(3, missingMic.completedSteps)
        assertEquals(1, missingMic.remainingSteps)
        assertFalse(missingMic.isReady)
        assertEquals(KeyboardSetupStep.GRANT_MIC, missingMic.nextStep)

        // If user disables the IME again in Android settings, step 4 is no longer done
        val disabledAgain = KeyboardSetupStatus(
            hasInstalledVoice = true,
            hasMicPermission = true,
            isKeyboardEnabled = false,
            isKeyboardSelected = false,
            hasTriedKeyboard = true
        )
        assertFalse(disabledAgain.isTryDone)
        assertEquals(2, disabledAgain.completedSteps)
        assertEquals(KeyboardSetupStep.ENABLE_KEYBOARD, disabledAgain.nextStep)
    }

    @Test
    fun imeComponentIdMatchingSupportsFullAndShorthandFormats() {
        val pkg = "io.synapsr.komz"
        val gboard = "com.google.android.inputmethod.latin/com.android.inputmethod.latin.LatinIME"
        val komzFull = "io.synapsr.komz/com.synapsr.komz.keyboard.KomzInputMethodService"
        val komzShort = "io.synapsr.komz/.keyboard.KomzInputMethodService"
        val otherPkgSameService = "com.example.other/com.synapsr.komz.keyboard.KomzInputMethodService"

        assertFalse(KeyboardStatusChecker.isKomzImeEnabled(listOf(gboard), pkg))
        assertFalse(KeyboardStatusChecker.isKomzImeEnabled(listOf(otherPkgSameService), pkg))
        assertTrue(KeyboardStatusChecker.isKomzImeEnabled(listOf(gboard, komzFull), pkg))
        assertTrue(KeyboardStatusChecker.isKomzImeEnabled(listOf(komzShort), pkg))

        assertFalse(KeyboardStatusChecker.isKomzImeSelected(null, pkg))
        assertFalse(KeyboardStatusChecker.isKomzImeSelected("", pkg))
        assertFalse(KeyboardStatusChecker.isKomzImeSelected(gboard, pkg))
        assertTrue(KeyboardStatusChecker.isKomzImeSelected(komzFull, pkg))
        assertTrue(KeyboardStatusChecker.isKomzImeSelected(komzShort, pkg))
    }

    @Test
    fun activeModelBadgeFormatsMiniAndProVersionsCleanly() {
        val mini = InstalledModelPack(
            id = "komz-mini-v4",
            directory = File("."),
            config = ModelPackConfig(
                id = "komz-mini-v4",
                name = "Komz Mini v4 — Breton (Recommended)",
                tier = "mini",
                version = "4.0"
            ),
            diskSizeBytes = 177_000_000L
        )
        val pro = InstalledModelPack(
            id = "komz-pro-v4",
            directory = File("."),
            config = ModelPackConfig(
                id = "komz-pro-v4",
                name = "Komz Pro v4 — Breton (Parakeet-TDT)",
                tier = "pro",
                version = "4.0"
            ),
            diskSizeBytes = 922_000_000L
        )
        assertEquals("Komz Mini v4", KeyboardStatusChecker.formatActiveModelBadge(mini))
        assertEquals("Komz Pro v4", KeyboardStatusChecker.formatActiveModelBadge(pro))
        assertEquals("", KeyboardStatusChecker.formatActiveModelBadge(null))
    }

    @Test
    fun smartTextInsertionHandlesLeadingSpacingAndPreservesBretonText() {
        // Empty or null cursor -> no leading space
        assertEquals("Demat deoc'h", SmartTextInsertion.formatForCommit(null, "Demat deoc'h"))
        assertEquals("Demat deoc'h", SmartTextInsertion.formatForCommit("", "  Demat deoc'h  "))

        // Trailing whitespace or newline -> no duplicate space
        assertEquals("mat eo", SmartTextInsertion.formatForCommit("Demat ", "mat eo"))
        assertEquals("mat eo", SmartTextInsertion.formatForCommit("Demat\n", "mat eo"))
        assertEquals("mat eo", SmartTextInsertion.formatForCommit("Demat\t", "mat eo"))

        // Preceding word or punctuation -> inserts single space
        assertEquals(" brezhoneg", SmartTextInsertion.formatForCommit("Komz", "brezhoneg"))
        assertEquals(" Mont a ra ?", SmartTextInsertion.formatForCommit("Demat.", "Mont a ra ?"))
        assertEquals(" c'hwi a zo mat", SmartTextInsertion.formatForCommit("Kenavo,", "c'hwi a zo mat"))

        // Opening delimiters / hyphen / apostrophe -> attaches directly without extra space
        assertEquals("Brest", SmartTextInsertion.formatForCommit("(", "Brest"))
        assertEquals("Brest", SmartTextInsertion.formatForCommit("«", "Brest"))
        assertEquals("Brest", SmartTextInsertion.formatForCommit("d’", "Brest"))
        assertEquals("Breizh", SmartTextInsertion.formatForCommit("Gouel-", "Breizh"))

        // Leading closing punctuation -> attaches directly
        assertEquals(", trugarez", SmartTextInsertion.formatForCommit("Demat", ", trugarez"))
        assertEquals("!", SmartTextInsertion.formatForCommit("Kenavo", "!"))

        // Blank transcript -> empty string
        assertEquals("", SmartTextInsertion.formatForCommit("Hello", "   "))
    }

    @Test
    fun enterActionResolvesImeOptionsCorrectly() {
        assertEquals(
            SmartTextInsertion.EnterActionKind.SEND,
            SmartTextInsertion.resolveEnterAction(EditorInfo.IME_ACTION_SEND)
        )
        assertEquals(
            EditorInfo.IME_ACTION_SEND,
            SmartTextInsertion.resolvePerformActionId(EditorInfo.IME_ACTION_SEND)
        )
        assertEquals(
            SmartTextInsertion.EnterActionKind.SEARCH,
            SmartTextInsertion.resolveEnterAction(EditorInfo.IME_ACTION_SEARCH)
        )
        assertEquals(
            SmartTextInsertion.EnterActionKind.GO,
            SmartTextInsertion.resolveEnterAction(EditorInfo.IME_ACTION_GO)
        )
        assertEquals(
            SmartTextInsertion.EnterActionKind.NEXT,
            SmartTextInsertion.resolveEnterAction(EditorInfo.IME_ACTION_NEXT)
        )
        assertEquals(
            SmartTextInsertion.EnterActionKind.DONE,
            SmartTextInsertion.resolveEnterAction(EditorInfo.IME_ACTION_DONE)
        )
        assertEquals(
            SmartTextInsertion.EnterActionKind.NEWLINE,
            SmartTextInsertion.resolveEnterAction(EditorInfo.IME_ACTION_NONE)
        )
        assertNull(SmartTextInsertion.resolvePerformActionId(EditorInfo.IME_ACTION_NONE))

        // Multiline text fields with IME_FLAG_NO_ENTER_ACTION always produce newline
        val multilineWithSend = EditorInfo.IME_ACTION_SEND or EditorInfo.IME_FLAG_NO_ENTER_ACTION
        assertEquals(
            SmartTextInsertion.EnterActionKind.NEWLINE,
            SmartTextInsertion.resolveEnterAction(multilineWithSend)
        )
        assertNull(SmartTextInsertion.resolvePerformActionId(multilineWithSend))
    }

    @Test
    fun keyboardAndSetupResourcesAreCompleteAndConsistentAcrossFrBrEn() {
        val frFile = File("src/main/res/values/strings.xml")
        val brFile = File("src/main/res/values-br/strings.xml")
        val enFile = File("src/main/res/values-en/strings.xml")

        val frStrings = parseStrings(frFile)
        val brStrings = parseStrings(brFile)
        val enStrings = parseStrings(enFile)

        val requiredKeyboardKeys = listOf(
            "ime_name",
            "ime_subtype_br",
            "ime_subtype_fr",
            "recognition_service_name",
            "ime_status_ready",
            "ime_status_listening",
            "ime_status_transcribing",
            "ime_configure_in_komz",
            "ime_key_switch_keyboard",
            "ime_key_space",
            "ime_key_backspace",
            "ime_action_send",
            "ime_action_search",
            "ime_action_go",
            "ime_action_enter",
            "keyboard_promo_title",
            "keyboard_promo_subtitle",
            "keyboard_promo_cta",
            "settings_keyboard_section_title",
            "settings_keyboard_status_ready",
            "keyboard_setup_title",
            "keyboard_setup_ready_title",
            "keyboard_setup_ready_tip",
            "keyboard_step_voice_title",
            "keyboard_step_mic_title",
            "keyboard_step_enable_title",
            "keyboard_step_try_title",
            "keyboard_android_warning_reassurance",
            "keyboard_try_title",
            "keyboard_try_placeholder"
        )

        for (key in requiredKeyboardKeys) {
            val fr = frStrings[key]
            val br = brStrings[key]
            val en = enStrings[key]
            assertTrue("Missing FR string '$key'", !fr.isNullOrBlank())
            assertTrue("Missing BR string '$key'", !br.isNullOrBlank())
            assertTrue("Missing EN string '$key'", !en.isNullOrBlank())
            assertFalse(
                "Unescaped ASCII apostrophe in BR string '$key': $br",
                unescapedAsciiApostropheRegex.containsMatchIn(br!!)
            )
            assertEquals(
                "Placeholder mismatch in BR for '$key'",
                extractPlaceholders(fr!!),
                extractPlaceholders(br)
            )
            assertEquals(
                "Placeholder mismatch in EN for '$key'",
                extractPlaceholders(fr),
                extractPlaceholders(en!!)
            )
        }

        // Verify plurals consistency across FR, BR, EN
        val frPlurals = parsePlurals(frFile)
        val brPlurals = parsePlurals(brFile)
        val enPlurals = parsePlurals(enFile)
        assertTrue("settings_keyboard_status_to_enable" in frPlurals)
        assertEquals(frPlurals.keys, brPlurals.keys)
        assertEquals(frPlurals.keys, enPlurals.keys)
    }

    @Test
    fun manifestAndXmlMetadataDeclareImeAndRecognitionService() {
        val manifest = File("src/main/AndroidManifest.xml").readText(Charsets.UTF_8)
        assertTrue(manifest.contains("KomzInputMethodService"))
        assertTrue(manifest.contains("android.permission.BIND_INPUT_METHOD"))
        assertTrue(manifest.contains("@xml/komz_ime_method"))
        assertTrue(manifest.contains("KomzRecognitionService"))
        assertTrue(manifest.contains("android.speech.RecognitionService"))
        assertTrue(manifest.contains("@xml/komz_recognition_service"))

        val imeXml = File("src/main/res/xml/komz_ime_method.xml").readText(Charsets.UTF_8)
        assertTrue(imeXml.contains("android:settingsActivity=\"com.synapsr.komz.MainActivity\""))
        assertTrue(imeXml.contains("android:imeSubtypeLocale=\"br\""))
        assertTrue(imeXml.contains("android:imeSubtypeLocale=\"fr\""))

        val recXml = File("src/main/res/xml/komz_recognition_service.xml").readText(Charsets.UTF_8)
        assertTrue(recXml.contains("android:settingsActivity=\"com.synapsr.komz.MainActivity\""))
    }

    private fun parseStrings(file: File): Map<String, String> {
        val doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(file)
        val nodes = doc.getElementsByTagName("string")
        val map = LinkedHashMap<String, String>()
        for (i in 0 until nodes.length) {
            val el = nodes.item(i) as Element
            map[el.getAttribute("name")] = el.textContent
        }
        return map
    }

    private fun parsePlurals(file: File): Map<String, List<String>> {
        val doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(file)
        val nodes = doc.getElementsByTagName("plurals")
        val map = LinkedHashMap<String, List<String>>()
        for (i in 0 until nodes.length) {
            val el = nodes.item(i) as Element
            val items = el.getElementsByTagName("item")
            val values = mutableListOf<String>()
            for (j in 0 until items.length) {
                values.add(items.item(j).textContent)
            }
            map[el.getAttribute("name")] = values
        }
        return map
    }

    private fun extractPlaceholders(raw: String): List<String> =
        placeholderRegex.findAll(raw).map { it.value }.sorted().toList()
}
