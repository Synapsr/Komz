package com.synapsr.komz.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.text.format.DateUtils
import com.synapsr.komz.R
import java.text.DecimalFormat
import java.text.DecimalFormatSymbols
import java.util.Locale
import kotlin.math.roundToLong

object UiFormatters {
    fun currentLocale(context: Context): Locale {
        val locales = context.resources.configuration.locales
        return if (!locales.isEmpty && locales[0] != null) locales[0] else Locale.getDefault()
    }

    fun currentLanguage(context: Context): String =
        currentLocale(context).language.ifBlank { Locale.getDefault().language }.ifBlank { "fr" }

    /**
     * Decimal SI file size formatting per Komz design v2 (`design/DIRECTION.md`):
     * - Base 1000 (`o`/`ko`/`Mo`/`Go` in French; `B`/`KB`/`MB`/`GB` in English)
     * - No decimals at `>= 100` (e.g. Light `106,902,947` B -> `107 Mo` / `107 MB`; Pro `670,576,784` B -> `671 Mo` / `671 MB`)
     * - Up to 1 decimal with locale separator below `100` (e.g. `5,3 Go` / `5.3 GB`)
     */
    fun formatBytes(context: Context, bytes: Long): String =
        formatBytesForLocale(bytes, currentLocale(context))

    private fun usesOctetUnits(locale: Locale): Boolean {
        val lang = locale.language.lowercase(Locale.ROOT)
        return lang == "fr" || lang == "br"
    }

    private fun decimalSymbolsFor(locale: Locale): DecimalFormatSymbols =
        if (locale.language.equals("br", ignoreCase = true)) {
            DecimalFormatSymbols.getInstance(Locale.FRANCE)
        } else {
            DecimalFormatSymbols.getInstance(locale)
        }

    fun formatBytesForLocale(bytes: Long, locale: Locale): String {
        val safe = bytes.coerceAtLeast(0L)
        val units = if (usesOctetUnits(locale)) {
            arrayOf("o", "ko", "Mo", "Go", "To")
        } else {
            arrayOf("B", "KB", "MB", "GB", "TB")
        }
        var value = safe.toDouble()
        var unitIndex = 0
        while (value >= 1000.0 && unitIndex < units.lastIndex) {
            value /= 1000.0
            unitIndex++
        }
        val formattedNumber = if (unitIndex == 0 || value >= 100.0) {
            value.roundToLong().toString()
        } else {
            DecimalFormat("0.#", decimalSymbolsFor(locale)).format(value)
        }
        return "$formattedNumber ${units[unitIndex]}"
    }

    /**
     * Approximate rounded-down MB/GB display for subtle secondary voice captions (e.g. `~136 Mo`, `~670 Mo`).
     */
    fun formatApproxBytes(context: Context, bytes: Long): String =
        formatApproxBytesForLocale(bytes, currentLocale(context))

    fun formatApproxBytesForLocale(bytes: Long, locale: Locale): String {
        val safe = bytes.coerceAtLeast(0L)
        val units = if (usesOctetUnits(locale)) {
            arrayOf("o", "ko", "Mo", "Go", "To")
        } else {
            arrayOf("B", "KB", "MB", "GB", "TB")
        }
        var value = safe.toDouble()
        var unitIndex = 0
        while (value >= 1000.0 && unitIndex < units.lastIndex) {
            value /= 1000.0
            unitIndex++
        }
        val formattedNumber = if (unitIndex == 0 || value >= 100.0) {
            kotlin.math.floor(value).toLong().toString()
        } else {
            DecimalFormat("0.#", decimalSymbolsFor(locale)).format(value)
        }
        return "~$formattedNumber ${units[unitIndex]}"
    }

    /**
     * Exact 1-decimal SI size for the discrete technical model info sheet (e.g. `136,5 Mo`, `670,6 Mo`).
     */
    fun formatExactBytes(context: Context, bytes: Long): String =
        formatExactBytesForLocale(bytes, currentLocale(context))

    fun formatExactBytesForLocale(bytes: Long, locale: Locale): String {
        val safe = bytes.coerceAtLeast(0L)
        val units = if (usesOctetUnits(locale)) {
            arrayOf("o", "ko", "Mo", "Go", "To")
        } else {
            arrayOf("B", "KB", "MB", "GB", "TB")
        }
        var value = safe.toDouble()
        var unitIndex = 0
        while (value >= 1000.0 && unitIndex < units.lastIndex) {
            value /= 1000.0
            unitIndex++
        }
        val formattedNumber = if (unitIndex == 0) {
            value.toLong().toString()
        } else {
            DecimalFormat("0.0", decimalSymbolsFor(locale)).format(value)
        }
        return "$formattedNumber ${units[unitIndex]}"
    }

    fun formatDuration(durationMs: Long): String {
        val totalSeconds = (durationMs.coerceAtLeast(0L)) / 1000L
        val hours = totalSeconds / 3600L
        val minutes = (totalSeconds % 3600L) / 60L
        val seconds = totalSeconds % 60L
        return if (hours > 0L) {
            String.format(Locale.US, "%d:%02d:%02d", hours, minutes, seconds)
        } else {
            String.format(Locale.US, "%02d:%02d", minutes, seconds)
        }
    }

    fun formatTodayLabel(languageTag: String): String = when (
        languageTag.trim().lowercase(Locale.ROOT).substringBefore('-').substringBefore('_')
    ) {
        "fr" -> "Aujourd’hui"
        "br" -> "Hiziv"
        else -> "Today"
    }

    fun formatRelativeDay(context: Context, epochMs: Long): String {
        val isToday = DateUtils.isToday(epochMs)
        return if (isToday) {
            formatTodayLabel(currentLanguage(context))
        } else {
            DateUtils.formatDateTime(
                context,
                epochMs,
                DateUtils.FORMAT_SHOW_DATE or DateUtils.FORMAT_ABBREV_MONTH
            )
        }
    }

    fun formatHistoryMeta(context: Context, epochMs: Long, durationMs: Long, source: String): String {
        val day = formatRelativeDay(context, epochMs)
        val time = DateUtils.formatDateTime(context, epochMs, DateUtils.FORMAT_SHOW_TIME)
        val duration = formatDuration(durationMs)
        val base = "$day · $time · $duration"
        return if (source == "import") {
            "$base · ${context.getString(R.string.history_source_import)}"
        } else {
            base
        }
    }

    fun formatTimestamp(context: Context, epochMs: Long): String =
        DateUtils.formatDateTime(
            context,
            epochMs,
            DateUtils.FORMAT_SHOW_DATE or DateUtils.FORMAT_SHOW_TIME or DateUtils.FORMAT_ABBREV_MONTH
        )

    fun copyToClipboard(context: Context, text: String, onCopied: (() -> Unit)? = null) {
        val cm = context.getSystemService(ClipboardManager::class.java) ?: return
        cm.setPrimaryClip(ClipData.newPlainText(context.getString(R.string.main_app_name), text))
        onCopied?.invoke()
    }

    fun shareText(context: Context, text: String) {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            action = Intent.ACTION_SEND
            putExtra(Intent.EXTRA_TEXT, text)
            type = "text/plain"
        }
        val chooser = Intent.createChooser(sendIntent, context.getString(R.string.result_share))
        context.startActivity(chooser)
    }
}
