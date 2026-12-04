import java.net.URI
import java.security.MessageDigest

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
    alias(libs.plugins.ksp)
}

val sherpaOnnxVersion = "2.0.3"
val sherpaOnnxAarUrl =
    "https://github.com/k2-fsa/sherpa-onnx/releases/download/v$sherpaOnnxVersion/sherpa-onnx-$sherpaOnnxVersion.aar"
val sherpaOnnxAarSha256 = "4c766e2e74c9d33d595338c21fe3b305c73ba45d47e96a235675c33142a2ec50"
val sherpaOnnxAarFile = layout.projectDirectory.file("libs/sherpa-onnx-$sherpaOnnxVersion.aar").asFile

fun sha256Hex(file: File): String {
    val digest = MessageDigest.getInstance("SHA-256")
    file.inputStream().use { input ->
        val buffer = ByteArray(64 * 1024)
        while (true) {
            val read = input.read(buffer)
            if (read <= 0) break
            digest.update(buffer, 0, read)
        }
    }
    return digest.digest().joinToString("") { "%02x".format(it) }
}

fun ensureSherpaOnnxAar(targetFile: File, url: String, expectedSha256: String) {
    if (targetFile.exists() && sha256Hex(targetFile) == expectedSha256) {
        return
    }
    targetFile.parentFile.mkdirs()
    val tmpFile = File(targetFile.parentFile, "${targetFile.name}.download")
    logger.lifecycle("Downloading sherpa-onnx AAR v$sherpaOnnxVersion from $url ...")
    URI(url).toURL().openStream().use { input ->
        tmpFile.outputStream().use { output ->
            input.copyTo(output, bufferSize = 64 * 1024)
        }
    }
    val actualSha256 = sha256Hex(tmpFile)
    if (actualSha256 != expectedSha256) {
        tmpFile.delete()
        throw GradleException(
            "SHA-256 mismatch for sherpa-onnx AAR: expected $expectedSha256, got $actualSha256"
        )
    }
    if (targetFile.exists()) {
        targetFile.delete()
    }
    if (!tmpFile.renameTo(targetFile)) {
        tmpFile.copyTo(targetFile, overwrite = true)
        tmpFile.delete()
    }
    logger.lifecycle("Verified sherpa-onnx AAR v$sherpaOnnxVersion at ${targetFile.absolutePath}")
}

// Ensure the AAR exists before dependency resolution so `./gradlew assembleDebug` works out of the box.
ensureSherpaOnnxAar(sherpaOnnxAarFile, sherpaOnnxAarUrl, sherpaOnnxAarSha256)

tasks.register("downloadSherpaOnnxAar") {
    group = "setup"
    description = "Downloads and verifies sherpa-onnx-$sherpaOnnxVersion.aar into app/libs/."
    outputs.file(sherpaOnnxAarFile)
    doLast {
        ensureSherpaOnnxAar(sherpaOnnxAarFile, sherpaOnnxAarUrl, sherpaOnnxAarSha256)
    }
}

val defaultKomzFeedbackUrl = "https://feedback.komz.synapsr.io"
val defaultKomzCatalogUrl = "https://komz.synapsr.io/catalog.json"

val komzFeedbackUrl = (
    project.findProperty("KOMZ_FEEDBACK_URL")?.toString()
        ?: System.getenv("KOMZ_FEEDBACK_URL")
        ?: ""
).trim().ifEmpty { defaultKomzFeedbackUrl }

val komzCatalogUrl = (
    project.findProperty("KOMZ_CATALOG_URL")?.toString()
        ?: System.getenv("KOMZ_CATALOG_URL")
        ?: ""
).trim().ifEmpty { defaultKomzCatalogUrl }

val komzVersionCode = System.getenv("KOMZ_VERSION_CODE")
    ?.trim()
    ?.takeIf { it.isNotEmpty() }
    ?.let { raw ->
        raw.toIntOrNull()?.takeIf { it > 0 }
            ?: throw GradleException("KOMZ_VERSION_CODE must be a positive integer, got '$raw'")
    } ?: 1

val komzUploadStoreFile = System.getenv("KOMZ_UPLOAD_STORE_FILE")?.trim().orEmpty()
val komzUploadStorePassword = System.getenv("KOMZ_UPLOAD_STORE_PASSWORD").orEmpty()
val komzUploadKeyAlias = System.getenv("KOMZ_UPLOAD_KEY_ALIAS")?.trim().orEmpty()
val komzUploadKeyPassword = System.getenv("KOMZ_UPLOAD_KEY_PASSWORD").orEmpty()
val hasReleaseSigning = komzUploadStoreFile.isNotEmpty() &&
    komzUploadStorePassword.isNotEmpty() &&
    komzUploadKeyAlias.isNotEmpty() &&
    komzUploadKeyPassword.isNotEmpty()

val komzTestBuildType = (project.findProperty("komzTestBuildType") as? String)
    ?.trim()
    ?.takeIf { it.isNotEmpty() }
    ?: "debug"

fun escapeBuildConfigString(value: String): String =
    "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\""

android {
    namespace = "com.synapsr.komz"
    compileSdk = 36
    testBuildType = komzTestBuildType

    defaultConfig {
        applicationId = "io.synapsr.komz"
        minSdk = 26
        targetSdk = 36
        versionCode = komzVersionCode
        versionName = "0.1.0"

        testInstrumentationRunner = if (komzTestBuildType == "release") {
            "com.synapsr.komz.KomzReleaseSmokeRunner"
        } else {
            "androidx.test.runner.AndroidJUnitRunner"
        }
        testProguardFile("proguard-test-rules.pro")

        ndk {
            abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64")
        }

        buildConfigField("String", "FEEDBACK_URL", escapeBuildConfigString(komzFeedbackUrl))
        buildConfigField("String", "CATALOG_URL", escapeBuildConfigString(komzCatalogUrl))
    }

    signingConfigs {
        if (hasReleaseSigning) {
            create("release") {
                storeFile = file(komzUploadStoreFile)
                storePassword = komzUploadStorePassword
                keyAlias = komzUploadKeyAlias
                keyPassword = komzUploadKeyPassword
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (hasReleaseSigning) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    sourceSets {
        getByName("main") {
            kotlin.srcDir(rootProject.file("../../design/generated/android"))
            kotlin.srcDir(rootProject.file("../../design/sky/android"))
            res.srcDir(rootProject.file("../../design/generated/android/res"))
        }
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }

    lint {
        abortOnError = true
        checkReleaseBuilds = false
        warningsAsErrors = false
        // Language resources intentionally default to French (values) + English (values-en).
        disable += setOf("MissingTranslation", "ExtraTranslation")
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
        jniLibs {
            useLegacyPackaging = true
        }
    }
}

dependencies {
    implementation(files(sherpaOnnxAarFile))

    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.appcompat)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.androidx.lifecycle.runtime.compose)
    implementation(libs.androidx.lifecycle.viewmodel.compose)
    implementation(libs.androidx.activity.compose)

    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.compose.ui)
    implementation(libs.androidx.compose.ui.graphics)
    implementation(libs.androidx.compose.ui.tooling.preview)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.compose.material.icons.extended)
    implementation(libs.androidx.navigation.compose)

    implementation(libs.androidx.room.runtime)
    implementation(libs.androidx.room.ktx)
    ksp(libs.androidx.room.compiler)

    implementation(libs.androidx.work.runtime.ktx)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.okhttp)
    implementation(libs.commons.compress)

    testImplementation(libs.junit)
    testImplementation(libs.kotlinx.coroutines.test)
    testImplementation(libs.okhttp.mockwebserver)

    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
    androidTestImplementation(libs.androidx.test.runner)
    androidTestImplementation(libs.androidx.test.rules)
    androidTestImplementation(libs.androidx.work.testing)
    androidTestImplementation(libs.okhttp.mockwebserver)
    androidTestImplementation(platform(libs.androidx.compose.bom))
    androidTestImplementation(libs.androidx.compose.ui.test.junit4)

    debugImplementation(libs.androidx.compose.ui.tooling)
    debugImplementation(libs.androidx.compose.ui.test.manifest)
}
