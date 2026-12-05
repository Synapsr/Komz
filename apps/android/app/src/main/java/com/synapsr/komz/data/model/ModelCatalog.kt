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
    val language: String = "br",
    val tier: String? = null,
    val version: String? = null,
    val featureDim: Int = 80,
    val sampleRate: Int = 16_000,
    val modelType: String = "nemo_transducer",
    val downloadSize: Long = 0L,
    val recommendedFor: List<String> = emptyList(),
    val huggingfaceUrl: String? = null,
    val archive: PackArchive? = null,
    val files: List<PackFile>? = null
) {
    val isRecommendedForMobile: Boolean
        get() = recommendedFor.any { it.equals("mobile", ignoreCase = true) }

    val isArchivePack: Boolean
        get() = archive != null

    val isPerFilePack: Boolean
        get() = !files.isNullOrEmpty()

    val isMiniTier: Boolean
        get() = tier.equals("mini", ignoreCase = true) || id.contains("mini", ignoreCase = true)

    val isProTier: Boolean
        get() = tier.equals("pro", ignoreCase = true) || id.contains("pro", ignoreCase = true)

    val effectiveInfoUrl: String
        get() = huggingfaceUrl?.takeIf { it.isNotBlank() } ?: ModelCatalogRepository.MODELS_PAGE_URL

    /**
     * Human-friendly generation label for the discrete info sheet (e.g. "v3" or "v3.1").
     */
    val generationLabel: String
        get() {
            val rawVersion = version?.trim()?.removePrefix("v")?.removePrefix("V")
            if (!rawVersion.isNullOrBlank()) {
                val parts = rawVersion.split('.')
                val major = parts.getOrNull(0)
                val minor = parts.getOrNull(1)
                return if (minor == null || minor == "0") "v$major" else "v$rawVersion"
            }
            val match = Regex("-v(\\d+(?:\\.\\d+)?)").find(id)
            return match?.let { "v${it.groupValues[1]}" } ?: "v3"
        }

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
    const val DEFAULT_CATALOG_URL = "https://komz.synapsr.io/catalog.json"
    const val FALLBACK_CATALOG_URL =
        "https://raw.githubusercontent.com/Synapsr/Komz/main/models/catalog.json"
    const val MODELS_PAGE_URL = "https://komz.synapsr.io/models"

    const val LIGHT_PACK_ID = "komz-mini-v4"
    const val PRO_PACK_ID = "komz-pro-v3"

    /**
     * Returns true if [packId] is absent from [catalog] (e.g. an unknown or retired legacy pack).
     */
    fun isLegacyPackId(packId: String, catalog: ModelCatalog = embeddedCatalog()): Boolean =
        catalog.packs.none { it.id == packId }

    private val json = Json {
        ignoreUnknownKeys = true
        isLenient = true
    }

    /**
     * Embedded default catalog matching `models/catalog.json` (Breton Komz Mini v4 & Pro v3).
     * Works completely standalone with zero server dependency when offline.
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
              "id": "komz-mini-v4",
              "name": "Komz Mini v4 — Breton (Recommended)",
              "names": {
                "fr": "Komz Mini v4 — Breton (Recommandé)",
                "en": "Komz Mini v4 — Breton (Recommended)",
                "br": "Komz Mini v4 — Brezhoneg (Erbedet)"
              },
              "language": "br",
              "tier": "mini",
              "version": "4.0",
              "featureDim": 80,
              "downloadSize": 177807530,
              "recommendedFor": [
                "mobile",
                "desktop"
              ],
              "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-mini-v4",
              "files": [
                {
                  "name": "encoder.int8.onnx",
                  "size": 172433701,
                  "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/encoder.int8.onnx",
                  "sha256": "2a34dc9b52ffc2c370986296c44d5b80831c17f8ca53c933070c8a0a4cf12a2a"
                },
                {
                  "name": "decoder.int8.onnx",
                  "size": 3955864,
                  "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/decoder.int8.onnx",
                  "sha256": "2f20ecafab2f3b3c127f4cf8fefcf350c9ae07c4d9beb50e77f24734a28a49ff"
                },
                {
                  "name": "joiner.int8.onnx",
                  "size": 1408182,
                  "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/joiner.int8.onnx",
                  "sha256": "4887baf483ddc2d58c063db2476f37697c30be20720ebeb78dd66fb5bcef8e15"
                },
                {
                  "name": "tokens.txt",
                  "size": 9783,
                  "url": "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/tokens.txt",
                  "sha256": "0af0c111721518680ba2318aab533544958b99f5b951e58dcfd85230a51149ad"
                }
              ]
            },
            {
              "id": "komz-pro-v3",
              "name": "Komz Pro v3 — Breton (Parakeet-TDT)",
              "names": {
                "fr": "Komz Pro v3 — Breton (Parakeet-TDT)",
                "en": "Komz Pro v3 — Breton (Parakeet-TDT)",
                "br": "Komz Pro v3 — Brezhoneg (Parakeet-TDT)"
              },
              "language": "br",
              "tier": "pro",
              "version": "3.0",
              "featureDim": 128,
              "downloadSize": 670576822,
              "recommendedFor": [
                "desktop"
              ],
              "huggingfaceUrl": "https://huggingface.co/Synapsr/komz-pro-v3",
              "files": [
                {
                  "name": "encoder.int8.onnx",
                  "size": 652282332,
                  "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/encoder.int8.onnx",
                  "sha256": "9d1d4f8489a5a0833f44ac836139ed807cc17b7c91fd817ec0fcf16078781fba"
                },
                {
                  "name": "decoder.int8.onnx",
                  "size": 11845274,
                  "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/decoder.int8.onnx",
                  "sha256": "1f2b4634ff79c5f03a77a53061500bbe2f2e6ba2f96e594bd12c52736210476f"
                },
                {
                  "name": "joiner.int8.onnx",
                  "size": 6355277,
                  "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/joiner.int8.onnx",
                  "sha256": "5fddd2c048474dfd30ce39ea5743d0f682249815bc00f01b3f20b4a08b8b4814"
                },
                {
                  "name": "tokens.txt",
                  "size": 93939,
                  "url": "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/tokens.txt",
                  "sha256": "d58544679ea4bc6ac563d1f545eb7d474bd6cfa467f0a6e2c1dc1c7d37e3c35d"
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
     * Fetches the remote catalog from [remoteUrl], silently falling back to [fallbackUrl]
     * (raw GitHub mirror) and finally to the embedded Breton v3 catalog when offline.
     */
    suspend fun loadCatalog(
        remoteUrl: String?,
        httpClient: OkHttpClient,
        fallbackUrl: String? = FALLBACK_CATALOG_URL
    ): Pair<ModelCatalog, Boolean> = withContext(Dispatchers.IO) {
        val candidates = buildList {
            remoteUrl?.trim()?.takeIf { it.isNotEmpty() }?.let { add(it) }
            fallbackUrl?.trim()?.takeIf { it.isNotEmpty() && it !in this }?.let { add(it) }
        }
        for (url in candidates) {
            val parsed = runCatching {
                val request = Request.Builder().url(url).get().build()
                httpClient.newCall(request).execute().use { response ->
                    if (!response.isSuccessful) {
                        throw IOException("HTTP ${response.code}")
                    }
                    val body = response.body?.string() ?: throw IOException("Empty catalog response")
                    parseCatalog(body)
                }
            }.getOrNull()
            if (parsed != null) {
                return@withContext parsed to true
            }
        }
        embeddedCatalog() to false
    }

    /**
     * Resolves which installed pack should be active, gently preferring a pack present in the
     * active [catalog] over an unknown or retired legacy pack when both are installed.
     */
    fun resolvePreferredActivePack(
        installedPacks: List<InstalledModelPack>,
        savedActiveId: String?,
        catalog: ModelCatalog
    ): InstalledModelPack? {
        if (installedPacks.isEmpty()) return null
        val catalogIds = catalog.packs.map { it.id }.toSet()
        val savedPack = savedActiveId?.let { id -> installedPacks.firstOrNull { it.id == id } }
        if (savedPack != null && savedPack.id in catalogIds) {
            return savedPack
        }
        val catalogInstalled = installedPacks.filter { it.id in catalogIds }
        if (catalogInstalled.isNotEmpty()) {
            val recommendedIds = catalog.packs
                .filter { it.isRecommendedForMobile }
                .map { it.id }
                .toSet()
            return catalogInstalled.firstOrNull { it.id == LIGHT_PACK_ID }
                ?: catalogInstalled.firstOrNull { it.id in recommendedIds }
                ?: catalogInstalled.first()
        }
        return savedPack ?: installedPacks.first()
    }

    /**
     * Detects whether the current [catalog] offers a newer model update for [activePack]
     * (either a future version like v4 for the same tier, a newer version of the same pack id,
     * or a gentle upgrade from an unknown legacy pack absent from the active OTA catalog).
     */
    fun findAvailableUpdate(
        catalog: ModelCatalog,
        installedPacks: List<InstalledModelPack>,
        activePack: InstalledModelPack?
    ): ModelPack? {
        if (activePack == null || catalog.packs.isEmpty()) return null
        val installedIds = installedPacks.map { it.id }.toSet()

        val sameIdPack = catalog.packs.firstOrNull { it.id == activePack.id }
        if (sameIdPack != null) {
            return sameIdPack.takeIf { isNewerVersion(it.version, activePack.config.version) }
        }

        val activeTier = inferTier(activePack.config.tier, activePack.id)
        if (activeTier != null) {
            val newerTierPack = catalog.packs.firstOrNull { candidate ->
                val candidateTier = inferTier(candidate.tier, candidate.id)
                candidateTier == activeTier &&
                    candidate.id != activePack.id &&
                    candidate.id !in installedIds &&
                    (activePack.config.version.isNullOrBlank() ||
                        isNewerVersion(candidate.version, activePack.config.version) ||
                        extractMajorFromId(candidate.id) > extractMajorFromId(activePack.id))
            }
            if (newerTierPack != null) {
                return newerTierPack
            }
            return null
        }

        // Unknown / retired legacy pack absent from the current OTA catalog.
        val preferPro = activePack.config.featureDim >= 128
        val target = if (preferPro) {
            catalog.packs.firstOrNull { it.isProTier }
        } else {
            catalog.packs.firstOrNull { it.isRecommendedForMobile }
                ?: catalog.packs.firstOrNull { it.isMiniTier }
        } ?: catalog.packs.firstOrNull()
        return target?.takeIf { it.id !in installedIds }
    }

    fun hasUpdateForPack(catalogPack: ModelPack, installedPack: InstalledModelPack?): Boolean {
        if (installedPack == null) return false
        return isNewerVersion(catalogPack.version, installedPack.config.version)
    }

    fun isNewerVersion(candidate: String?, current: String?): Boolean {
        val candParts = parseVersionParts(candidate) ?: return false
        val currParts = parseVersionParts(current) ?: return true
        val maxLen = maxOf(candParts.size, currParts.size)
        for (i in 0 until maxLen) {
            val c = candParts.getOrElse(i) { 0 }
            val cur = currParts.getOrElse(i) { 0 }
            if (c != cur) return c > cur
        }
        return false
    }

    internal fun inferTier(tier: String?, id: String): String? = when {
        tier.equals("mini", ignoreCase = true) -> "mini"
        tier.equals("pro", ignoreCase = true) -> "pro"
        id.contains("mini", ignoreCase = true) -> "mini"
        id.contains("pro", ignoreCase = true) -> "pro"
        else -> null
    }

    private fun extractMajorFromId(id: String): Int =
        Regex("-v(\\d+)").find(id)?.groupValues?.getOrNull(1)?.toIntOrNull() ?: 0

    private fun parseVersionParts(raw: String?): List<Int>? {
        val cleaned = raw?.trim()?.removePrefix("v")?.removePrefix("V") ?: return null
        if (cleaned.isEmpty()) return null
        val parts = cleaned.split('.').map { it.toIntOrNull() ?: return null }
        return parts.takeIf { it.isNotEmpty() }
    }
}
