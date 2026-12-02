@file:Suppress("UNUSED_PARAMETER")

package androidx.compose.ui.graphics

@JvmInline
value class Color(val value: Long) {
    constructor(color: Int) : this(color.toLong())
}
