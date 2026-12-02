@file:Suppress("UNUSED_PARAMETER")

package androidx.compose.ui.text.font

open class FontFamily {
    companion object {
        val Default: FontFamily = FontFamily()
    }
}

class FontWeight(val weight: Int) {
    companion object {
        val Normal = FontWeight(400)
        val Medium = FontWeight(500)
        val SemiBold = FontWeight(600)
        val Bold = FontWeight(700)
    }
}
