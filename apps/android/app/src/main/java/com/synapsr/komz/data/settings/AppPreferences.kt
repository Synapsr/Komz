package com.synapsr.komz.data.settings

import android.content.Context
import android.content.SharedPreferences
import com.synapsr.komz.BuildConfig
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.UUID

data class SettingsSnapshot(
    val activeModelPackId: String?,
    val onboardingCompleted: Boolean,
    val feedbackServerUrlOverride: String,
    val effectiveFeedbackServerUrl: String,
    val remoteCatalogUrlOverride: String,
    val effectiveRemoteCatalogUrl: String,
    val feedbackConsentGranted: Boolean = false,
    val telemetryEnabled: Boolean = true,
    val clientId: String = "",
    val appLanguage: String, // "" = system, "fr", "en"
    val appearanceMode: String, // "system", "light", "dark"
    val keyboardBannerDismissed: Boolean = false,
    val keyboardTried: Boolean = false
)

object AppLanguageResolver {
    const val LANG_FR = "fr"
    const val LANG_EN = "en"

    val SUPPORTED_LANGUAGES: List<String> = listOf(LANG_FR, LANG_EN)

    /**
     * Normalizes a BCP-47 language tag (e.g. `br-FR`, `en-US`, `fr`) into one of Komz's
     * supported UI language codes (`fr`, `en`), or empty string when system default is requested.
     * Legacy `"br"` / `"br-*"` preferences fall back cleanly to `"fr"`.
     */
    fun normalizeLanguageTag(rawTag: String): String {
        val base = rawTag.trim().lowercase().substringBefore('-').substringBefore('_')
        return when (base) {
            "" -> ""
            LANG_EN -> LANG_EN
            LANG_FR -> LANG_FR
            "br" -> LANG_FR
            else -> LANG_FR
        }
    }

    /**
     * Resolves which segment (`fr`, `en`) should be highlighted in Settings -> Language.
     */
    fun resolveSelectedLanguage(savedLanguage: String, currentUiLanguage: String): String {
        val normalizedSaved = normalizeLanguageTag(savedLanguage)
        if (normalizedSaved.isNotEmpty()) return normalizedSaved
        return when (currentUiLanguage.trim().lowercase().substringBefore('-').substringBefore('_')) {
            LANG_EN -> LANG_EN
            else -> LANG_FR
        }
    }
}

interface FeedbackConfigProvider {
    val clientId: String
    val effectiveFeedbackServerUrl: String
}

interface TelemetryConfigProvider {
    val telemetryEnabled: Boolean
    val effectiveFeedbackServerUrl: String
}

class AppPreferences(
    context: Context,
    private val defaultFeedbackUrl: String = BuildConfig.FEEDBACK_URL,
    private val defaultCatalogUrl: String = BuildConfig.CATALOG_URL
) : FeedbackConfigProvider, TelemetryConfigProvider {
    private val prefs: SharedPreferences =
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    private val _state = MutableStateFlow(readSnapshot())
    val state: StateFlow<SettingsSnapshot> = _state.asStateFlow()

    override val clientId: String
        get() {
            val existing = prefs.getString(KEY_CLIENT_ID, null)
            if (!existing.isNullOrBlank()) return existing
            val created = UUID.randomUUID().toString()
            prefs.edit().putString(KEY_CLIENT_ID, created).apply()
            return created
        }

    var activeModelPackId: String?
        get() = prefs.getString(KEY_ACTIVE_MODEL_PACK_ID, null)
        set(value) {
            prefs.edit().putString(KEY_ACTIVE_MODEL_PACK_ID, value).apply()
            refresh()
        }

    var onboardingCompleted: Boolean
        get() = prefs.getBoolean(KEY_ONBOARDING_COMPLETED, false)
        set(value) {
            prefs.edit().putBoolean(KEY_ONBOARDING_COMPLETED, value).apply()
            refresh()
        }

    var feedbackServerUrlOverride: String
        get() = prefs.getString(KEY_FEEDBACK_URL_OVERRIDE, "")?.trim().orEmpty()
        set(value) {
            prefs.edit().putString(KEY_FEEDBACK_URL_OVERRIDE, value.trim()).apply()
            refresh()
        }

    override val effectiveFeedbackServerUrl: String
        get() = feedbackServerUrlOverride.ifBlank { defaultFeedbackUrl.trim() }.trimEnd('/')

    var remoteCatalogUrlOverride: String
        get() = prefs.getString(KEY_CATALOG_URL_OVERRIDE, "")?.trim().orEmpty()
        set(value) {
            prefs.edit().putString(KEY_CATALOG_URL_OVERRIDE, value.trim()).apply()
            refresh()
        }

    val effectiveRemoteCatalogUrl: String
        get() = remoteCatalogUrlOverride.ifBlank { defaultCatalogUrl.trim() }

    var feedbackConsentGranted: Boolean
        get() = prefs.getBoolean(KEY_FEEDBACK_CONSENT_GRANTED, false)
        set(value) {
            val editor = prefs.edit().putBoolean(KEY_FEEDBACK_CONSENT_GRANTED, value)
            if (value) {
                if (prefs.getString(KEY_FEEDBACK_CONSENT_ACCEPTED_AT, null).isNullOrBlank()) {
                    editor.putString(
                        KEY_FEEDBACK_CONSENT_ACCEPTED_AT,
                        java.time.Instant.now().toString()
                    )
                }
            } else {
                editor.remove(KEY_FEEDBACK_CONSENT_ACCEPTED_AT)
            }
            editor.apply()
            refresh()
        }

    val feedbackConsentAcceptedAt: String?
        get() = prefs.getString(KEY_FEEDBACK_CONSENT_ACCEPTED_AT, null)?.takeIf { it.isNotBlank() }

    override val telemetryEnabled: Boolean
        get() = prefs.getBoolean(KEY_TELEMETRY_ENABLED, true)

    fun setTelemetryEnabled(enabled: Boolean) {
        prefs.edit().putBoolean(KEY_TELEMETRY_ENABLED, enabled).apply()
        refresh()
    }

    var appLanguage: String
        get() {
            val raw = prefs.getString(KEY_APP_LANGUAGE, "")?.trim().orEmpty()
            return AppLanguageResolver.normalizeLanguageTag(raw)
        }
        set(value) {
            val normalized = AppLanguageResolver.normalizeLanguageTag(value)
            prefs.edit().putString(KEY_APP_LANGUAGE, normalized).apply()
            refresh()
        }

    var appearanceMode: String
        get() = prefs.getString(KEY_APPEARANCE_MODE, APPEARANCE_SYSTEM)?.trim().orEmpty()
            .ifBlank { APPEARANCE_SYSTEM }
        set(value) {
            prefs.edit().putString(KEY_APPEARANCE_MODE, value.trim()).apply()
            refresh()
        }

    var keyboardBannerDismissed: Boolean
        get() = prefs.getBoolean(KEY_KEYBOARD_BANNER_DISMISSED, false)
        set(value) {
            prefs.edit().putBoolean(KEY_KEYBOARD_BANNER_DISMISSED, value).apply()
            refresh()
        }

    var keyboardTried: Boolean
        get() = prefs.getBoolean(KEY_KEYBOARD_TRIED, false)
        set(value) {
            prefs.edit().putBoolean(KEY_KEYBOARD_TRIED, value).apply()
            refresh()
        }

    private fun refresh() {
        _state.value = readSnapshot()
    }

    private fun readSnapshot(): SettingsSnapshot {
        val fbOverride = feedbackServerUrlOverride
        val catOverride = remoteCatalogUrlOverride
        return SettingsSnapshot(
            activeModelPackId = activeModelPackId,
            onboardingCompleted = onboardingCompleted,
            feedbackServerUrlOverride = fbOverride,
            effectiveFeedbackServerUrl = fbOverride.ifBlank { defaultFeedbackUrl.trim() }.trimEnd('/'),
            remoteCatalogUrlOverride = catOverride,
            effectiveRemoteCatalogUrl = catOverride.ifBlank { defaultCatalogUrl.trim() },
            feedbackConsentGranted = feedbackConsentGranted,
            telemetryEnabled = telemetryEnabled,
            clientId = clientId,
            appLanguage = appLanguage,
            appearanceMode = appearanceMode,
            keyboardBannerDismissed = keyboardBannerDismissed,
            keyboardTried = keyboardTried
        )
    }

    companion object {
        const val APPEARANCE_SYSTEM = "system"
        const val APPEARANCE_LIGHT = "light"
        const val APPEARANCE_DARK = "dark"

        private const val PREFS_NAME = "komz_preferences"
        private const val KEY_CLIENT_ID = "client_id"
        private const val KEY_ACTIVE_MODEL_PACK_ID = "active_model_pack_id"
        private const val KEY_ONBOARDING_COMPLETED = "onboarding_completed"
        private const val KEY_FEEDBACK_URL_OVERRIDE = "feedback_url_override"
        private const val KEY_CATALOG_URL_OVERRIDE = "catalog_url_override"
        private const val KEY_FEEDBACK_CONSENT_GRANTED = "feedback_consent_granted"
        private const val KEY_FEEDBACK_CONSENT_ACCEPTED_AT = "feedback_consent_accepted_at"
        private const val KEY_TELEMETRY_ENABLED = "telemetry_enabled"
        private const val KEY_APP_LANGUAGE = "app_language"
        private const val KEY_APPEARANCE_MODE = "appearance_mode"
        private const val KEY_KEYBOARD_BANNER_DISMISSED = "keyboard_banner_dismissed"
        private const val KEY_KEYBOARD_TRIED = "keyboard_tried"
    }
}
