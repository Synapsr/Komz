package com.synapsr.komz.keyboard

import android.Manifest
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import androidx.core.content.ContextCompat
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow

/**
 * Guided setup step for the Komz voice keyboard.
 */
enum class KeyboardSetupStep {
    INSTALL_VOICE,
    GRANT_MIC,
    ENABLE_KEYBOARD,
    TRY_KEYBOARD,
    READY
}

/**
 * Snapshot of the 4-step Komz voice keyboard readiness checklist.
 */
data class KeyboardSetupStatus(
    val hasInstalledVoice: Boolean = false,
    val hasMicPermission: Boolean = false,
    val isKeyboardEnabled: Boolean = false,
    val isKeyboardSelected: Boolean = false,
    val hasTriedKeyboard: Boolean = false
) {
    val isVoiceDone: Boolean get() = hasInstalledVoice
    val isMicDone: Boolean get() = hasMicPermission
    val isEnabledDone: Boolean get() = isKeyboardEnabled
    val isTryDone: Boolean get() = isKeyboardEnabled && (isKeyboardSelected || hasTriedKeyboard)

    val totalSteps: Int get() = 4

    val completedSteps: Int
        get() = listOf(isVoiceDone, isMicDone, isEnabledDone, isTryDone).count { it }

    val remainingSteps: Int
        get() = (totalSteps - completedSteps).coerceAtLeast(0)

    /** True once all 4 steps are completed (voice + mic + IME enabled + tried/selected). */
    val isReady: Boolean
        get() = isVoiceDone && isMicDone && isEnabledDone && isTryDone

    /** True when the keyboard is enabled and ready to dictate in other apps. */
    val isCoreSetupDone: Boolean
        get() = isVoiceDone && isMicDone && isEnabledDone

    /** Always points to the first missing step in user order. */
    val nextStep: KeyboardSetupStep
        get() = when {
            !isVoiceDone -> KeyboardSetupStep.INSTALL_VOICE
            !isMicDone -> KeyboardSetupStep.GRANT_MIC
            !isEnabledDone -> KeyboardSetupStep.ENABLE_KEYBOARD
            !isTryDone -> KeyboardSetupStep.TRY_KEYBOARD
            else -> KeyboardSetupStep.READY
        }
}

/**
 * Lightweight in-process signal emitted whenever [KomzInputMethodService] commits a voice
 * transcription, allowing [com.synapsr.komz.ui.screens.KeyboardSetupScreen] to mark step 4
 * complete immediately in real time.
 */
object KomzImeEvents {
    private val _lastDictatedEpochMs = MutableStateFlow(0L)
    val lastDictatedEpochMs: StateFlow<Long> = _lastDictatedEpochMs.asStateFlow()

    fun notifyDictationCommitted(timestampMs: Long = System.currentTimeMillis()) {
        _lastDictatedEpochMs.value = timestampMs
    }
}

/**
 * Reads the live Android system state for the Komz voice keyboard and provides pure,
 * JVM-testable helpers for IME component matching and checklist progression.
 */
object KeyboardStatusChecker {

    const val IME_SERVICE_CLASS_NAME = "com.synapsr.komz.keyboard.KomzInputMethodService"

    /**
     * Reads live system status for the 4-step Komz voice keyboard setup checklist.
     */
    fun check(
        context: Context,
        hasInstalledVoice: Boolean,
        hasTriedKeyboard: Boolean
    ): KeyboardSetupStatus {
        val hasMic = ContextCompat.checkSelfPermission(
            context,
            Manifest.permission.RECORD_AUDIO
        ) == PackageManager.PERMISSION_GRANTED

        val imm = context.getSystemService(InputMethodManager::class.java)
        val enabledIds = runCatching {
            imm?.enabledInputMethodList?.map { it.id }.orEmpty()
        }.getOrDefault(emptyList())

        val enabledFromSettings = runCatching {
            Settings.Secure.getString(
                context.contentResolver,
                Settings.Secure.ENABLED_INPUT_METHODS
            )?.split(':')?.filter { it.isNotBlank() }.orEmpty()
        }.getOrDefault(emptyList())

        val allEnabledIds = (enabledIds + enabledFromSettings).distinct()
        val isEnabled = isKomzImeEnabled(
            enabledImeIds = allEnabledIds,
            packageName = context.packageName,
            serviceClassName = IME_SERVICE_CLASS_NAME
        )

        val defaultImeId = runCatching {
            Settings.Secure.getString(
                context.contentResolver,
                Settings.Secure.DEFAULT_INPUT_METHOD
            )
        }.getOrNull()

        val isSelected = isKomzImeSelected(
            defaultInputMethodId = defaultImeId,
            packageName = context.packageName,
            serviceClassName = IME_SERVICE_CLASS_NAME
        )

        return KeyboardSetupStatus(
            hasInstalledVoice = hasInstalledVoice,
            hasMicPermission = hasMic,
            isKeyboardEnabled = isEnabled,
            isKeyboardSelected = isSelected,
            hasTriedKeyboard = hasTriedKeyboard
        )
    }

    /**
     * Opens the Android system "On-screen keyboards / Manage keyboards" settings screen.
     */
    fun openInputMethodSettings(context: Context): Boolean {
        val intent = Intent(Settings.ACTION_INPUT_METHOD_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        return runCatching {
            context.startActivity(intent)
            true
        }.getOrDefault(false)
    }

    /**
     * Opens the native Android input method picker dialog so the user can select Komz.
     */
    fun showInputMethodPicker(context: Context): Boolean {
        val imm = context.getSystemService(InputMethodManager::class.java) ?: return false
        return runCatching {
            imm.showInputMethodPicker()
            true
        }.getOrDefault(false)
    }

    /**
     * Formats a concise, human-friendly active model label for the keyboard top bar
     * (e.g., `"Komz Mini v4"` or `"Komz Pro v4"`).
     */
    fun formatActiveModelBadge(pack: InstalledModelPack?): String {
        if (pack == null) return ""
        val tier = ModelCatalogRepository.inferTier(pack.config.tier, pack.id)
        val generation = extractGenerationLabel(pack.config.version, pack.id)
        return when (tier) {
            "mini" -> "Komz Mini $generation".trim()
            "pro" -> "Komz Pro $generation".trim()
            else -> pack.config.name.substringBefore("—").trim().ifBlank { pack.id }
        }
    }

    internal fun extractGenerationLabel(version: String?, id: String): String {
        val rawVersion = version?.trim()?.removePrefix("v")?.removePrefix("V")
        if (!rawVersion.isNullOrBlank()) {
            val parts = rawVersion.split('.')
            val major = parts.getOrNull(0)
            val minor = parts.getOrNull(1)
            if (!major.isNullOrBlank()) {
                return if (minor == null || minor == "0") "v$major" else "v$rawVersion"
            }
        }
        val match = Regex("-v(\\d+(?:\\.\\d+)?)").find(id)
        return match?.let { "v${it.groupValues[1]}" } ?: ""
    }

    /**
     * Pure JVM-testable check matching Komz's IME component ID in Android's enabled IME list.
     * Supports both full class names (`io.synapsr.komz/com.synapsr.komz.keyboard.KomzInputMethodService`)
     * and shorthand names (`io.synapsr.komz/.keyboard.KomzInputMethodService`).
     */
    fun isKomzImeEnabled(
        enabledImeIds: Collection<String>,
        packageName: String,
        serviceClassName: String = IME_SERVICE_CLASS_NAME
    ): Boolean = enabledImeIds.any { imeId ->
        matchesImeId(imeId, packageName, serviceClassName)
    }

    /**
     * Pure JVM-testable check matching Komz's IME component ID against `DEFAULT_INPUT_METHOD`.
     */
    fun isKomzImeSelected(
        defaultInputMethodId: String?,
        packageName: String,
        serviceClassName: String = IME_SERVICE_CLASS_NAME
    ): Boolean {
        if (defaultInputMethodId.isNullOrBlank()) return false
        return matchesImeId(defaultInputMethodId, packageName, serviceClassName)
    }

    internal fun matchesImeId(
        imeId: String,
        packageName: String,
        serviceClassName: String = IME_SERVICE_CLASS_NAME
    ): Boolean {
        val trimmed = imeId.trim()
        if (trimmed.isEmpty()) return false
        val slashIdx = trimmed.indexOf('/')
        if (slashIdx <= 0 || slashIdx == trimmed.lastIndex) return false
        val pkg = trimmed.substring(0, slashIdx)
        val cls = trimmed.substring(slashIdx + 1)
        if (pkg != packageName) return false

        val normalizedCls = when {
            cls.startsWith(".") -> "$pkg$cls"
            else -> cls
        }
        if (normalizedCls == serviceClassName) return true

        // Also match when applicationId differs from namespace (io.synapsr.komz vs com.synapsr.komz)
        val simpleName = serviceClassName.substringAfterLast('.')
        return cls == serviceClassName || cls.endsWith(".$simpleName")
    }

    fun expectedComponentName(context: Context): ComponentName =
        ComponentName(context.packageName, IME_SERVICE_CLASS_NAME)
}
