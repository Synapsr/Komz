# Keep sherpa-onnx JNI classes and native methods
-keep class com.k2fsa.sherpa.onnx.** { *; }

# Keep kotlinx.serialization classes
-keepattributes *Annotation*, InnerClasses
-dontnote kotlinx.serialization.AnnotationsKt
-keepclassmembers class kotlinx.serialization.json.** {
    *** Companion;
}
-keepclasseswithmembers class kotlinx.serialization.json.** {
    kotlinx.serialization.KSerializer serializer(...);
}
-keep,includedescriptorclasses class com.synapsr.komz.**$$serializer { *; }
-keepclassmembers class com.synapsr.komz.** {
    *** Companion;
}
-keepclasseswithmembers class com.synapsr.komz.** {
    kotlinx.serialization.KSerializer serializer(...);
}
