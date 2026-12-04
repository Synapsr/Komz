package com.synapsr.komz

import com.synapsr.komz.data.settings.AppLanguageResolver
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.w3c.dom.Element
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory

class LocalizationAndLanguageTest {

    private val placeholderRegex = Regex("""%\d+\$[sd]""")
    private val unescapedAsciiApostropheRegex = Regex("""(?<!\\)'""")

    @Test
    fun androidLocalBretonStringsMatchFrenchAndEnglishKeysAndPlaceholders() {
        val frStrings = parseStringResources(File("src/main/res/values/strings.xml"))
        val enStrings = parseStringResources(File("src/main/res/values-en/strings.xml"))
        val brStrings = parseStringResources(File("src/main/res/values-br/strings.xml"))

        assertEquals("values-br/strings.xml must contain all keys from values/strings.xml", frStrings.keys, brStrings.keys)
        assertEquals("values-en/strings.xml must contain all keys from values/strings.xml", frStrings.keys, enStrings.keys)

        for ((key, frValue) in frStrings) {
            val brValue = brStrings.getValue(key)
            val enValue = enStrings.getValue(key)

            assertTrue("Breton value for '$key' must not be blank", brValue.isNotBlank())
            assertFalse(
                "Unescaped ASCII apostrophe found in values-br '$key': $brValue",
                unescapedAsciiApostropheRegex.containsMatchIn(brValue)
            )

            val expectedPlaceholders = extractPlaceholders(frValue)
            assertEquals(
                "Placeholders mismatch in values-br for '$key'",
                expectedPlaceholders,
                extractPlaceholders(brValue)
            )
            assertEquals(
                "Placeholders mismatch in values-en for '$key'",
                expectedPlaceholders,
                extractPlaceholders(enValue)
            )
        }
    }

    @Test
    fun generatedDesignBretonStringsExistAndDoNotCollideWithLocalOverrides() {
        val designFrFile = File("../../../design/generated/android/res/values/strings.xml")
        val designBrFile = File("../../../design/generated/android/res/values-br/strings.xml")
        assertTrue("Expected generated design values-br/strings.xml at ${designBrFile.canonicalPath}", designBrFile.isFile)

        val designFrStrings = parseStringResources(designFrFile)
        val designBrStrings = parseStringResources(designBrFile)
        val localBrStrings = parseStringResources(File("src/main/res/values-br/strings.xml"))

        assertEquals(
            "Generated design values-br/strings.xml must match design values/strings.xml keys",
            designFrStrings.keys,
            designBrStrings.keys
        )
        val collisions = designBrStrings.keys.intersect(localBrStrings.keys)
        assertTrue(
            "Duplicate string keys between design/generated and app/src/main/res: $collisions",
            collisions.isEmpty()
        )
        assertEquals("Brezhoneg", designBrStrings["settings_language_br"])
    }

    @Test
    fun localesConfigDeclaresFrenchBretonAndEnglish() {
        val localesFile = File("src/main/res/xml/locales_config.xml")
        assertTrue(localesFile.isFile)
        val doc = DocumentBuilderFactory.newInstance().apply {
            isNamespaceAware = true
        }.newDocumentBuilder().parse(localesFile)
        val nodes = doc.getElementsByTagName("locale")
        val declared = mutableSetOf<String>()
        for (i in 0 until nodes.length) {
            val el = nodes.item(i) as Element
            val name = el.getAttributeNS("http://schemas.android.com/apk/res/android", "name")
                .ifBlank { el.getAttribute("android:name") }
            if (name.isNotBlank()) declared.add(name)
        }
        assertEquals(setOf("fr", "br", "en"), declared)
    }

    @Test
    fun languageResolverHandlesFrenchBretonAndEnglishSelection() {
        assertEquals(listOf("fr", "br", "en"), AppLanguageResolver.SUPPORTED_LANGUAGES)

        assertEquals("br", AppLanguageResolver.normalizeLanguageTag("br"))
        assertEquals("br", AppLanguageResolver.normalizeLanguageTag("br-FR"))
        assertEquals("br", AppLanguageResolver.normalizeLanguageTag("BR"))
        assertEquals("en", AppLanguageResolver.normalizeLanguageTag("en-US"))
        assertEquals("fr", AppLanguageResolver.normalizeLanguageTag("fr-FR"))
        assertEquals("", AppLanguageResolver.normalizeLanguageTag(""))
        assertEquals("fr", AppLanguageResolver.normalizeLanguageTag("de"))

        // Explicit user preference always wins over device locale (even when OS lacks Breton)
        assertEquals("br", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "br", currentUiLanguage = "fr"))
        assertEquals("br", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "br", currentUiLanguage = "en"))
        assertEquals("en", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "en", currentUiLanguage = "br"))
        assertEquals("fr", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "fr", currentUiLanguage = "en"))

        // Empty preference follows current UI locale with French fallback
        assertEquals("br", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "", currentUiLanguage = "br"))
        assertEquals("br", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "", currentUiLanguage = "br-FR"))
        assertEquals("en", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "", currentUiLanguage = "en-GB"))
        assertEquals("fr", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "", currentUiLanguage = "es"))
    }

    private fun parseStringResources(file: File): Map<String, String> {
        assertTrue("Expected resource file at ${file.canonicalPath}", file.isFile)
        val doc = DocumentBuilderFactory.newInstance().newDocumentBuilder().parse(file)
        val nodes = doc.getElementsByTagName("string")
        val result = LinkedHashMap<String, String>()
        for (i in 0 until nodes.length) {
            val el = nodes.item(i) as Element
            val name = el.getAttribute("name")
            assertTrue("String resource must have non-blank name", name.isNotBlank())
            assertFalse("Duplicate string name '$name' in ${file.path}", name in result)
            result[name] = el.textContent
        }
        return result
    }

    private fun extractPlaceholders(raw: String): List<String> =
        placeholderRegex.findAll(raw).map { it.value }.sorted().toList()
}
