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

    @Test
    fun androidLocalStringsMatchFrenchAndEnglishKeysAndHaveNoBretonResourceDir() {
        assertFalse(
            "values-br resource directory must not exist",
            File("src/main/res/values-br").exists()
        )
        val frStrings = parseStringResources(File("src/main/res/values/strings.xml"))
        val enStrings = parseStringResources(File("src/main/res/values-en/strings.xml"))

        assertEquals("values-en/strings.xml must contain all keys from values/strings.xml", frStrings.keys, enStrings.keys)

        for ((key, frValue) in frStrings) {
            val enValue = enStrings.getValue(key)
            assertTrue("French value for '$key' must not be blank", frValue.isNotBlank())
            assertTrue("English value for '$key' must not be blank", enValue.isNotBlank())

            val expectedPlaceholders = extractPlaceholders(frValue)
            assertEquals(
                "Placeholders mismatch in values-en for '$key'",
                expectedPlaceholders,
                extractPlaceholders(enValue)
            )
        }
    }

    @Test
    fun generatedDesignStringsExistOnlyForFrAndEnAndDoNotCollideWithLocalOverrides() {
        val designFrFile = File("../../../design/generated/android/res/values/strings.xml")
        val designEnFile = File("../../../design/generated/android/res/values-en/strings.xml")
        val designBrDir = File("../../../design/generated/android/res/values-br")

        assertTrue("Expected generated design values/strings.xml at ${designFrFile.canonicalPath}", designFrFile.isFile)
        assertTrue("Expected generated design values-en/strings.xml at ${designEnFile.canonicalPath}", designEnFile.isFile)
        assertFalse("Generated design values-br directory must not exist", designBrDir.exists())

        val designFrStrings = parseStringResources(designFrFile)
        val designEnStrings = parseStringResources(designEnFile)
        val localFrStrings = parseStringResources(File("src/main/res/values/strings.xml"))

        assertEquals(
            "Generated design values-en/strings.xml must match design values/strings.xml keys",
            designFrStrings.keys,
            designEnStrings.keys
        )
        val collisions = designFrStrings.keys.intersect(localFrStrings.keys)
        assertTrue(
            "Duplicate string keys between design/generated and app/src/main/res: $collisions",
            collisions.isEmpty()
        )
        assertFalse("settings_language_br must be removed", "settings_language_br" in designFrStrings)
    }

    @Test
    fun localesConfigDeclaresOnlyFrenchAndEnglish() {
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
        assertEquals(setOf("fr", "en"), declared)
    }

    @Test
    fun languageResolverSupportsFrenchAndEnglishAndFallsBackLegacyBretonToFrench() {
        assertEquals(listOf("fr", "en"), AppLanguageResolver.SUPPORTED_LANGUAGES)

        assertEquals("fr", AppLanguageResolver.normalizeLanguageTag("br"))
        assertEquals("fr", AppLanguageResolver.normalizeLanguageTag("br-FR"))
        assertEquals("fr", AppLanguageResolver.normalizeLanguageTag("BR"))
        assertEquals("en", AppLanguageResolver.normalizeLanguageTag("en-US"))
        assertEquals("fr", AppLanguageResolver.normalizeLanguageTag("fr-FR"))
        assertEquals("", AppLanguageResolver.normalizeLanguageTag(""))
        assertEquals("fr", AppLanguageResolver.normalizeLanguageTag("de"))

        // Legacy saved "br" preference falls back cleanly to French
        assertEquals("fr", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "br", currentUiLanguage = "fr"))
        assertEquals("fr", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "br", currentUiLanguage = "en"))
        assertEquals("en", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "en", currentUiLanguage = "br"))
        assertEquals("fr", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "fr", currentUiLanguage = "en"))

        // Empty preference follows current UI locale with br* falling back to French
        assertEquals("fr", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "", currentUiLanguage = "br"))
        assertEquals("fr", AppLanguageResolver.resolveSelectedLanguage(savedLanguage = "", currentUiLanguage = "br-FR"))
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
