package com.synapsr.komz.ui.screens

import org.junit.Assert.assertEquals
import org.junit.Test
import java.util.Locale

class FormattersTest {

    @Test
    fun formatsDecimalSiSizesInFrenchAndEnglish() {
        assertEquals("107 Mo", UiFormatters.formatBytesForLocale(106_902_947L, Locale.FRANCE))
        assertEquals("107 MB", UiFormatters.formatBytesForLocale(106_902_947L, Locale.US))

        assertEquals("671 Mo", UiFormatters.formatBytesForLocale(670_576_784L, Locale.FRANCE))
        assertEquals("671 MB", UiFormatters.formatBytesForLocale(670_576_784L, Locale.US))

        assertEquals("5,3 Go", UiFormatters.formatBytesForLocale(5_300_000_000L, Locale.FRANCE))
        assertEquals("5.3 GB", UiFormatters.formatBytesForLocale(5_300_000_000L, Locale.US))

        assertEquals("64 Mo", UiFormatters.formatBytesForLocale(64_000_000L, Locale.FRANCE))
        assertEquals("64 MB", UiFormatters.formatBytesForLocale(64_000_000L, Locale.US))
    }

    @Test
    fun formatsApproxAndExactVoiceSizesInFrenchAndEnglish() {
        assertEquals("~136 Mo", UiFormatters.formatApproxBytesForLocale(136_487_451L, Locale.FRANCE))
        assertEquals("~136 MB", UiFormatters.formatApproxBytesForLocale(136_487_451L, Locale.US))
        assertEquals("~670 Mo", UiFormatters.formatApproxBytesForLocale(670_576_822L, Locale.FRANCE))
        assertEquals("~670 MB", UiFormatters.formatApproxBytesForLocale(670_576_822L, Locale.US))

        assertEquals("136,5 Mo", UiFormatters.formatExactBytesForLocale(136_487_451L, Locale.FRANCE))
        assertEquals("136.5 MB", UiFormatters.formatExactBytesForLocale(136_487_451L, Locale.US))
        assertEquals("670,6 Mo", UiFormatters.formatExactBytesForLocale(670_576_822L, Locale.FRANCE))
        assertEquals("670.6 MB", UiFormatters.formatExactBytesForLocale(670_576_822L, Locale.US))

        val breton = Locale.forLanguageTag("br")
        assertEquals("136 Mo", UiFormatters.formatBytesForLocale(136_487_451L, breton))
        assertEquals("~136 Mo", UiFormatters.formatApproxBytesForLocale(136_487_451L, breton))
        assertEquals("~670 Mo", UiFormatters.formatApproxBytesForLocale(670_576_822L, breton))
        assertEquals("136,5 Mo", UiFormatters.formatExactBytesForLocale(136_487_451L, breton))
        assertEquals("670,6 Mo", UiFormatters.formatExactBytesForLocale(670_576_822L, breton))
        assertEquals("5,3 Go", UiFormatters.formatBytesForLocale(5_300_000_000L, breton))
    }

    @Test
    fun formatsTodayLabelInFrenchBretonAndEnglish() {
        assertEquals("Aujourd’hui", UiFormatters.formatTodayLabel("fr"))
        assertEquals("Aujourd’hui", UiFormatters.formatTodayLabel("fr-FR"))
        assertEquals("Hiziv", UiFormatters.formatTodayLabel("br"))
        assertEquals("Hiziv", UiFormatters.formatTodayLabel("br-FR"))
        assertEquals("Today", UiFormatters.formatTodayLabel("en"))
        assertEquals("Today", UiFormatters.formatTodayLabel("en-US"))
    }
}
