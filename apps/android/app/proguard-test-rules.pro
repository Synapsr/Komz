# Rules applied only to the androidTest APK when running instrumented tests against the R8-minified release build.
# Production release AABs/APKs are unaffected by this file.
-dontobfuscate
-keep class com.synapsr.komz.KomzReleaseSmokeInstrumentedTest { *; }
-dontwarn com.synapsr.komz.**
-dontwarn okhttp3.mockwebserver.**
-dontwarn androidx.compose.ui.test.**
-dontwarn org.junit.**
-dontwarn org.hamcrest.**
-dontwarn javax.lang.model.**
-dontwarn com.google.errorprone.annotations.**
