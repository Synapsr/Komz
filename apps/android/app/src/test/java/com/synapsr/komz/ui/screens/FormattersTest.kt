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
}
