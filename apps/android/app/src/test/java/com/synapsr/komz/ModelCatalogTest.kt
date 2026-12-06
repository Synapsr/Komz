package com.synapsr.komz

import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalog
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelPack
import kotlinx.coroutines.test.runTest
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class ModelCatalogTest {

    @Test
    fun buildConfigCatalogUrlDefaultsToKomzProductionCatalog() {
        assertEquals(ModelCatalogRepository.DEFAULT_CATALOG_URL, BuildConfig.CATALOG_URL)
        assertEquals("https://komz.bzh/catalog.json", BuildConfig.CATALOG_URL)
        assertEquals("https://komz.bzh/models", ModelCatalogRepository.MODELS_PAGE_URL)
    }

    @Test
    fun embeddedCatalogMatchesRepositoryCatalogJsonExactly() {
        val repoCatalogFile = File("../../../models/catalog.json")
        assertTrue(
            "Expected models/catalog.json at ${repoCatalogFile.canonicalPath}",
            repoCatalogFile.isFile
        )
        val repoCatalog = ModelCatalogRepository.parseCatalog(repoCatalogFile.readText(Charsets.UTF_8))
        val embedded = ModelCatalogRepository.embeddedCatalog()
        assertEquals(repoCatalog, embedded)
    }

    @Test
    fun embeddedCatalogMatchesBretonV4Spec() {
        val catalog = ModelCatalogRepository.embeddedCatalog()
        assertEquals(1, catalog.version)
        assertNotNull(catalog.vad)
        assertEquals("silero_vad.onnx", catalog.vad!!.name)
        assertEquals(643_854L, catalog.vad!!.size)
        assertEquals(2, catalog.packs.size)

        val mini = catalog.packs.first { it.id == ModelCatalogRepository.LIGHT_PACK_ID }
        assertEquals("komz-mini-v4", mini.id)
        assertEquals("br", mini.language)
        assertEquals("mini", mini.tier)
        assertEquals("4.0", mini.version)
        assertEquals("v4", mini.generationLabel)
        assertEquals(80, mini.featureDim)
        assertEquals(16_000, mini.sampleRate)
        assertEquals("nemo_transducer", mini.modelType)
        assertEquals(177_807_530L, mini.downloadSize)
        assertTrue(mini.isRecommendedForMobile)
        assertTrue(mini.isMiniTier)
        assertTrue(mini.isPerFilePack)
        assertEquals("https://huggingface.co/Synapsr/komz-mini-v4", mini.huggingfaceUrl)
        assertEquals(4, mini.files!!.size)
        assertTrue(mini.files!!.all { !it.sha256.isNullOrBlank() && it.sha256!!.length == 64 })
        assertEquals("Komz Mini v4 — Breton (Recommandé)", mini.localizedName("fr"))
        assertEquals("Komz Mini v4 — Breton (Recommended)", mini.localizedName("en"))
        assertEquals("Komz Mini v4 — Brezhoneg (Erbedet)", mini.localizedName("br"))

        val pro = catalog.packs.first { it.id == ModelCatalogRepository.PRO_PACK_ID }
        assertEquals("komz-pro-v4", pro.id)
        assertEquals("br", pro.language)
        assertEquals("pro", pro.tier)
        assertEquals("4.0", pro.version)
        assertEquals("v4", pro.generationLabel)
        assertEquals(128, pro.featureDim)
        assertEquals(16_000, pro.sampleRate)
        assertEquals("nemo_transducer", pro.modelType)
        assertEquals(922_657_650L, pro.downloadSize)
        assertFalse(pro.isRecommendedForMobile)
        assertTrue(pro.isProTier)
        assertTrue(pro.isPerFilePack)
        assertEquals("https://huggingface.co/Synapsr/komz-pro-v4", pro.huggingfaceUrl)
        assertEquals(4, pro.files!!.size)
        assertTrue(pro.files!!.all { !it.sha256.isNullOrBlank() && it.sha256!!.length == 64 })
        assertEquals(
            setOf("encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"),
            pro.files!!.map { it.name }.toSet()
        )
        assertEquals("Komz Pro v4 — Breton (Parakeet-TDT)", pro.localizedName("fr"))
        assertEquals("Komz Pro v4 — Breton (Parakeet-TDT)", pro.localizedName("en"))
        assertEquals("Komz Pro v4 — Brezhoneg (Parakeet-TDT)", pro.localizedName("br"))
    }

    @Test
    fun loadCatalogUsesPrimaryThenSilentFallbackThenEmbedded() = runTest {
        val server = MockWebServer()
        server.start()
        try {
            val primaryJson = """
                {
                  "version": 1,
                  "packs": [
                    {
                      "id": "komz-mini-v5",
                      "name": "Komz Mini v5 — Breton",
                      "language": "br",
                      "tier": "mini",
                      "version": "5.0",
                      "featureDim": 80,
                      "downloadSize": 180000000,
                      "recommendedFor": ["mobile"],
                      "files": [
                        { "name": "encoder.int8.onnx", "size": 100, "url": "https://example.org/e" }
                      ]
                    }
                  ]
                }
            """.trimIndent()
            val fallbackJson = """
                {
                  "version": 1,
                  "packs": [
                    {
                      "id": "komz-mini-v4",
                      "name": "Komz Mini v4 — Fallback",
                      "language": "br",
                      "tier": "mini",
                      "version": "4.1",
                      "featureDim": 80,
                      "downloadSize": 177807530,
                      "recommendedFor": ["mobile"],
                      "files": [
                        { "name": "encoder.int8.onnx", "size": 100, "url": "https://example.org/e" }
                      ]
                    }
                  ]
                }
            """.trimIndent()

            val client = OkHttpClient()

            // 1. Primary succeeds
            server.enqueue(MockResponse().setResponseCode(200).setBody(primaryJson))
            val (remoteCatalog, fromRemote) = ModelCatalogRepository.loadCatalog(
                remoteUrl = server.url("/catalog.json").toString(),
                httpClient = client,
                fallbackUrl = server.url("/fallback.json").toString()
            )
            assertTrue(fromRemote)
            assertEquals("komz-mini-v5", remoteCatalog.packs.first().id)

            // 2. Primary returns 500 -> silently falls back to GitHub mirror URL
            server.enqueue(MockResponse().setResponseCode(500))
            server.enqueue(MockResponse().setResponseCode(200).setBody(fallbackJson))
            val (mirrorCatalog, fromMirror) = ModelCatalogRepository.loadCatalog(
                remoteUrl = server.url("/catalog.json").toString(),
                httpClient = client,
                fallbackUrl = server.url("/fallback.json").toString()
            )
            assertTrue(fromMirror)
            assertEquals("4.1", mirrorCatalog.packs.first().version)

            // 3. Both primary and fallback fail -> silently falls back to embedded v4 catalog
            server.enqueue(MockResponse().setResponseCode(503))
            server.enqueue(MockResponse().setResponseCode(503))
            val (embeddedCatalog, fromRemoteOnError) = ModelCatalogRepository.loadCatalog(
                remoteUrl = server.url("/catalog.json").toString(),
                httpClient = client,
                fallbackUrl = server.url("/fallback.json").toString()
            )
            assertFalse(fromRemoteOnError)
            assertEquals(2, embeddedCatalog.packs.size)
            assertEquals(ModelCatalogRepository.LIGHT_PACK_ID, embeddedCatalog.packs.first().id)
        } finally {
            server.shutdown()
        }
    }

    @Test
    fun otaUpdateDetectionAndLegacyMigrationWorkAsExpected() {
        val embedded = ModelCatalogRepository.embeddedCatalog()
        val dummyDir = File(".")

        val legacyInstalled = InstalledModelPack(
            id = "legacy-pack-v1",
            directory = dummyDir,
            config = ModelPackConfig(id = "legacy-pack-v1", name = "Legacy Pack", language = "br"),
            diskSizeBytes = 107_000_000L
        )
        val miniV3Installed = InstalledModelPack(
            id = "komz-mini-v3",
            directory = dummyDir,
            config = ModelPackConfig(
                id = "komz-mini-v3",
                name = "Komz Mini v3",
                language = "br",
                tier = "mini",
                version = "3.0"
            ),
            diskSizeBytes = 136_487_451L
        )
        val miniV4Installed = InstalledModelPack(
            id = "komz-mini-v4",
            directory = dummyDir,
            config = ModelPackConfig(
                id = "komz-mini-v4",
                name = "Komz Mini v4",
                language = "br",
                tier = "mini",
                version = "4.0"
            ),
            diskSizeBytes = 177_807_530L
        )
        val proV3Installed = InstalledModelPack(
            id = "komz-pro-v3",
            directory = dummyDir,
            config = ModelPackConfig(
                id = "komz-pro-v3",
                name = "Komz Pro v3",
                language = "br",
                tier = "pro",
                version = "3.0",
                featureDim = 128
            ),
            diskSizeBytes = 670_576_822L
        )
        val proV4Installed = InstalledModelPack(
            id = "komz-pro-v4",
            directory = dummyDir,
            config = ModelPackConfig(
                id = "komz-pro-v4",
                name = "Komz Pro v4",
                language = "br",
                tier = "pro",
                version = "4.0",
                featureDim = 128
            ),
            diskSizeBytes = 922_657_650L
        )

        // Legacy pack alone -> stays usable offline, offers 1-tap update to komz-mini-v4
        val legacyUpdate = ModelCatalogRepository.findAvailableUpdate(
            catalog = embedded,
            installedPacks = listOf(legacyInstalled),
            activePack = legacyInstalled
        )
        assertEquals("komz-mini-v4", legacyUpdate?.id)

        // Existing komz-mini-v3 user -> OTA catalog with komz-mini-v4 offers 1-tap upgrade to v4
        val v3ToV4Update = ModelCatalogRepository.findAvailableUpdate(
            catalog = embedded,
            installedPacks = listOf(miniV3Installed),
            activePack = miniV3Installed
        )
        assertEquals("komz-mini-v4", v3ToV4Update?.id)

        // Existing komz-pro-v3 user -> OTA catalog with komz-pro-v4 offers 1-tap upgrade to pro v4
        val proV3ToV4Update = ModelCatalogRepository.findAvailableUpdate(
            catalog = embedded,
            installedPacks = listOf(proV3Installed),
            activePack = proV3Installed
        )
        assertEquals("komz-pro-v4", proV3ToV4Update?.id)

        // Gentle migration: when both legacy and komz-mini-v4 are installed, prefer komz-mini-v4
        val preferred = ModelCatalogRepository.resolvePreferredActivePack(
            installedPacks = listOf(legacyInstalled, miniV4Installed),
            savedActiveId = legacyInstalled.id,
            catalog = embedded
        )
        assertEquals("komz-mini-v4", preferred?.id)

        // Up to date on komz-mini-v4 and komz-pro-v4 -> no update
        assertNull(
            ModelCatalogRepository.findAvailableUpdate(
                catalog = embedded,
                installedPacks = listOf(miniV4Installed),
                activePack = miniV4Installed
            )
        )
        assertNull(
            ModelCatalogRepository.findAvailableUpdate(
                catalog = embedded,
                installedPacks = listOf(proV4Installed),
                activePack = proV4Installed
            )
        )

        // Future OTA v5 catalog -> detects komz-mini-v5 and komz-pro-v5 automatically
        val v5Catalog = ModelCatalog(
            version = 1,
            packs = listOf(
                ModelPack(
                    id = "komz-mini-v5",
                    name = "Komz Mini v5",
                    language = "br",
                    tier = "mini",
                    version = "5.0",
                    featureDim = 80,
                    recommendedFor = listOf("mobile", "desktop")
                ),
                ModelPack(
                    id = "komz-pro-v5",
                    name = "Komz Pro v5",
                    language = "br",
                    tier = "pro",
                    version = "5.0",
                    featureDim = 128,
                    recommendedFor = listOf("desktop")
                )
            )
        )
        val otaUpdate = ModelCatalogRepository.findAvailableUpdate(
            catalog = v5Catalog,
            installedPacks = listOf(miniV4Installed),
            activePack = miniV4Installed
        )
        assertEquals("komz-mini-v5", otaUpdate?.id)
        val proOtaUpdate = ModelCatalogRepository.findAvailableUpdate(
            catalog = v5Catalog,
            installedPacks = listOf(proV4Installed),
            activePack = proV4Installed
        )
        assertEquals("komz-pro-v5", proOtaUpdate?.id)
        assertTrue(ModelCatalogRepository.isNewerVersion("5.0", "4.0"))
        assertTrue(ModelCatalogRepository.isNewerVersion("4.0", "3.0"))
        assertTrue(ModelCatalogRepository.isNewerVersion("4.1", "4.0"))
        assertFalse(ModelCatalogRepository.isNewerVersion("4.0", "4.0"))
    }
}
