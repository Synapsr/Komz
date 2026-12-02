@file:Suppress("UNUSED_PARAMETER")

package androidx.compose.ui.text

import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.TextUnit

class TextStyle(
    val fontFamily: FontFamily? = null,
    val fontWeight: FontWeight? = null,
    val fontSize: TextUnit = TextUnit(0f),
    val lineHeight: TextUnit = TextUnit(0f),
    val letterSpacing: TextUnit = TextUnit(0f),
)
