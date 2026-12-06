package com.synapsr.komz.keyboard

import android.view.inputmethod.EditorInfo

/**
 * Pure, JVM-testable helper for inserting transcribed voice text cleanly into an [android.view.inputmethod.InputConnection]
 * and resolving the appropriate Enter/Action key behavior from [EditorInfo.imeOptions].
 */
object SmartTextInsertion {

    private val NO_LEADING_SPACE_AFTER = setOf(
        '(', '[', '{', '«', '"', '\'', '’', '/', '-', '—', '–', '\u00A0'
    )

    private val NO_LEADING_SPACE_BEFORE = setOf(
        '.', ',', '!', '?', ';', ':', ')', ']', '}', '»', '%'
    )

    /**
     * Formats [transcribedText] for `InputConnection.commitText(...)`:
     * - Strips only outer whitespace (never alters case, punctuation, diacritics, or inner apostrophes).
     * - Prepends a single space `" "` when [textBeforeCursor] ends with a non-whitespace character
     *   (and not an opening delimiter or punctuation that attaches directly to the next word).
     * - Returns `""` if [transcribedText] is blank.
     */
    fun formatForCommit(textBeforeCursor: CharSequence?, transcribedText: String): String {
        val cleaned = transcribedText.trim()
        if (cleaned.isEmpty()) return ""
        if (textBeforeCursor.isNullOrEmpty()) return cleaned

        val lastChar = textBeforeCursor[textBeforeCursor.length - 1]
        if (lastChar.isWhitespace() || lastChar in NO_LEADING_SPACE_AFTER) {
            return cleaned
        }

        val firstNewChar = cleaned[0]
        if (firstNewChar in NO_LEADING_SPACE_BEFORE) {
            return cleaned
        }

        return " $cleaned"
    }

    enum class EnterActionKind {
        NEWLINE,
        SEND,
        SEARCH,
        GO,
        NEXT,
        DONE
    }

    /**
     * Resolves how the keyboard's Enter/Action key should look and behave for the given [imeOptions].
     */
    fun resolveEnterAction(imeOptions: Int): EnterActionKind {
        if ((imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0) {
            return EnterActionKind.NEWLINE
        }
        return when (imeOptions and EditorInfo.IME_MASK_ACTION) {
            EditorInfo.IME_ACTION_SEND -> EnterActionKind.SEND
            EditorInfo.IME_ACTION_SEARCH -> EnterActionKind.SEARCH
            EditorInfo.IME_ACTION_GO -> EnterActionKind.GO
            EditorInfo.IME_ACTION_NEXT -> EnterActionKind.NEXT
            EditorInfo.IME_ACTION_DONE -> EnterActionKind.DONE
            else -> EnterActionKind.NEWLINE
        }
    }

    /**
     * Returns the explicit [EditorInfo] action ID to pass to `InputConnection.performEditorAction`,
     * or `null` when the key should insert a newline / send `KEYCODE_ENTER`.
     */
    fun resolvePerformActionId(imeOptions: Int): Int? {
        if ((imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION) != 0) {
            return null
        }
        val action = imeOptions and EditorInfo.IME_MASK_ACTION
        return when (action) {
            EditorInfo.IME_ACTION_SEND,
            EditorInfo.IME_ACTION_SEARCH,
            EditorInfo.IME_ACTION_GO,
            EditorInfo.IME_ACTION_NEXT,
            EditorInfo.IME_ACTION_DONE -> action
            else -> null
        }
    }
}
