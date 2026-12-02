// Minimal Compose / Material 3 API stubs used ONLY by CI to type-check
// design/generated/android/KomzTheme.kt with kotlinc without Gradle.

@file:Suppress("UNUSED_PARAMETER")

package androidx.compose.runtime

@Target(AnnotationTarget.FUNCTION, AnnotationTarget.TYPE, AnnotationTarget.PROPERTY_GETTER)
annotation class Composable

@Target(AnnotationTarget.CLASS)
annotation class Immutable

@Target(AnnotationTarget.FUNCTION, AnnotationTarget.PROPERTY_GETTER)
annotation class ReadOnlyComposable

class ProvidableCompositionLocal<T>(val defaultFactory: () -> T) {
    val current: T get() = defaultFactory()
    infix fun provides(value: T): ProvidedValue<T> = ProvidedValue(this, value)
}

class ProvidedValue<T>(val local: ProvidableCompositionLocal<T>, val value: T)

fun <T> staticCompositionLocalOf(defaultFactory: () -> T): ProvidableCompositionLocal<T> =
    ProvidableCompositionLocal(defaultFactory)

@Composable
fun CompositionLocalProvider(vararg values: ProvidedValue<*>, content: @Composable () -> Unit) {
    content()
}
