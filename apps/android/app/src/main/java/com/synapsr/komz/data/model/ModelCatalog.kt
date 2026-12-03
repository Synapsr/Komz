package com.synapsr.komz.data.model

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.IOException
import java.util.Locale

@Serializable
data class ModelCatalog(
    val version: Int = 1,
    val vad: VadAsset? = null,
    val packs: List<ModelPack> = emptyList()
)

@Serializable
data class VadAsset(
    val name: String,
    val url: String,
    val size: Long = 0L,
    val sha256: String? = null
)

@Serializable
data class ModelPack(
    val id: String,
    val name: String,
    val names: Map<String, String>? = null,
    val language: String = "fr",
    val version: String? = null,
    val featureDim: Int = 80,
    val sampleRate: Int = 16_000,
    val modelType: String = "nemo_transducer",
    val downloadSize: Long = 0L,
    val recommendedFor: List<String> = emptyList(),
    val archive: PackArchive? = null,
    val files: List<PackFile>? = null
) {
    val isRecommendedForMobile: Boolean
        get() = recommendedFor.any { it.equals("mobile", ignoreCase = true) }

    val isArchivePack: Boolean
        get() = archive != null

    val isPerFilePack: Boolean
        get() = !files.isNullOrEmpty()

    /**
     * Returns the pack name in the requested UI language (`names[uiLanguage] ?? name`).
     */
    fun localizedName(languageTag: String = Locale.getDefault().language): String {
        if (names.isNullOrEmpty()) return name
        val normalized = languageTag.lowercase(Locale.ROOT)
        val baseLang = normalized.substringBefore('-').substringBefore('_')
        return names[normalized]?.takeIf { it.isNotBlank() }
            ?: names[baseLang]?.takeIf { it.isNotBlank() }
            ?: names["en"]?.takeIf { it.isNotBlank() }
            ?: name
    }
}

@Serializable
data class PackArchive(
    val format: String,
    val url: String,
    val size: Long? = null,
    val sha256: String? = null
)

@Serializable
data class PackFile(
    val name: String,
    val size: Long = 0L,
    val url: String,
    val sha256: String? = null
)

object ModelCatalogRepository {
    const val LIGHT_PACK_ID = "fr-fastconformer-115m-int8"
    const val PRO_PACK_ID = "fr-parakeet-tdt-0.6b-v3-int8"

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    /**
     * Embedded default catalog matching the Komz shared specification.
     * Works completely standalone with zero server dependency.
     */
    val DEFAULT_CATALOG_JSON: String = """
        {
          "version": 1,
          "vad": {
            "name": "silero_vad.onnx",
            "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
            "size": 643854
          },
          "packs": [
            {
              "id": "fr-fastconformer-115m-int8",
              "name": "Light — temporary French model",
              "names": {
                "fr": "Léger — modèle français temporaire",
                "en": "Light — temporary French model"
              },
              "language": "fr",
              "featureDim": 80,
              "downloadSize": 106902947,
              "recommendedFor": ["mobile"],
              "archive": {
                "format": "tar.bz2",
                "url": "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/sherpa-onnx-nemo-fast-conformer-transducer-en-de-es-fr-14288-int8.tar.bz2"
              }
            },
            {
              "id": "fr-parakeet-tdt-0.6b-v3-int8",
              "name": "Pro — temporary French model",
              "names": {
                "fr": "Pro — modèle français temporaire",
                "en": "Pro — temporary French model"
              },
              "language": "fr",
              "featureDim": 128,
              "downloadSize": 670576784,
              "recommendedFor": ["desktop"],
              "files": [
                {
                  "name": "encoder.int8.onnx",
                  "size": 652282294,
                  "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/encoder.int8.onnx"
                },
                {
                  "name": "decoder.int8.onnx",
                  "size": 11845274,
                  "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/decoder.int8.onnx"
                },
                {
                  "name": "joiner.int8.onnx",
                  "size": 6355277,
                  "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/joiner.int8.onnx"
                },
                {
                  "name": "tokens.txt",
                  "size": 93939,
                  "url": "https://huggingface.co/csukuangfj/sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8/resolve/main/tokens.txt"
                }
              ]
            }
          ]
        }
    """.trimIndent()

    fun parseCatalog(rawJson: String): ModelCatalog {
        val catalog = json.decodeFromString<ModelCatalog>(rawJson)
        require(catalog.packs.isNotEmpty()) { "Catalog must contain at least one model pack" }
        return catalog
    }

    fun embeddedCatalog(): ModelCatalog = parseCatalog(DEFAULT_CATALOG_JSON)

    /**
     * Fetches a remote catalog JSON when [remoteUrl] is non-blank, falling back to the embedded
     * catalog if [remoteUrl] is blank or unreachable.
     */
    suspend fun loadCatalog(
        remoteUrl: String?,
        httpClient: OkHttpClient
    ): Pair<ModelCatalog, Boolean> = withContext(Dispatchers.IO) {
        val trimmed = remoteUrl?.trim().orEmpty()
        if (trimmed.isEmpty()) {
            return@withContext embeddedCatalog() to false
        }
        try {
            val request = Request.Builder().url(trimmed).get().build()
            httpClient.newCall(request).execute().use { response ->
                if (!response.isSuccessful) {
                    throw IOException("HTTP ${response.code}")
                }
                val body = response.body?.string() ?: throw IOException("Empty catalog response")
                parseCatalog(body) to true
            }
        } catch (_: Exception) {
            embeddedCatalog() to false
        }
    }
}
