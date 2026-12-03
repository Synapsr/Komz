# Rules applied only to the androidTest APK when running instrumented tests against the R8-minified release build.
# Production release AABs/APKs are unaffected by this file.
# Note: Do NOT add -dontobfuscate here — R8 needs minification enabled on releaseAndroidTest so
# -applymapping remaps references (e.g. kotlin.LazyKt) to match app-release.apk's obfuscated names.
-keepattributes *Annotation*, Signature, InnerClasses, EnclosingMethod
-keep class com.synapsr.komz.KomzReleaseSmokeInstrumentedTest { *; }
-keep class androidx.test.** { *; }
-keep class org.junit.** { *; }
-keep class junit.** { *; }
-dontwarn com.synapsr.komz.**
-dontwarn okhttp3.mockwebserver.**
-dontwarn androidx.compose.ui.test.**
-dontwarn org.junit.**
-dontwarn org.hamcrest.**
-dontwarn javax.lang.model.**
-dontwarn com.google.errorprone.annotations.**
