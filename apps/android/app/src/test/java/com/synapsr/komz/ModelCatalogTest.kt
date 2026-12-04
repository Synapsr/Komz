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
        assertEquals("https://komz.synapsr.io/catalog.json", BuildConfig.CATALOG_URL)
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
    fun embeddedCatalogMatchesBretonV3Spec() {
        val catalog = ModelCatalogRepository.embeddedCatalog()
        assertEquals(1, catalog.version)
        assertNotNull(catalog.vad)
        assertEquals("silero_vad.onnx", catalog.vad!!.name)
        assertEquals(643_854L, catalog.vad!!.size)
        assertEquals(2, catalog.packs.size)

        val mini = catalog.packs.first { it.id == ModelCatalogRepository.LIGHT_PACK_ID }
        assertEquals("komz-mini-v3", mini.id)
        assertEquals("br", mini.language)
        assertEquals("mini", mini.tier)
        assertEquals("3.0", mini.version)
        assertEquals("v3", mini.generationLabel)
        assertEquals(80, mini.featureDim)
        assertEquals(16_000, mini.sampleRate)
        assertEquals("nemo_transducer", mini.modelType)
        assertEquals(136_487_451L, mini.downloadSize)
        assertTrue(mini.isRecommendedForMobile)
        assertTrue(mini.isMiniTier)
        assertTrue(mini.isPerFilePack)
        assertEquals("https://huggingface.co/Synapsr/komz-mini-v3", mini.huggingfaceUrl)
        assertEquals(4, mini.files!!.size)
        assertTrue(mini.files!!.all { !it.sha256.isNullOrBlank() && it.sha256!!.length == 64 })
        assertEquals("Komz Mini v3 — Breton (Recommandé)", mini.localizedName("fr"))
        assertEquals("Komz Mini v3 — Breton (Recommended)", mini.localizedName("en"))
        assertEquals("Komz Mini v3 — Brezhoneg (Erbedet)", mini.localizedName("br"))

        val pro = catalog.packs.first { it.id == ModelCatalogRepository.PRO_PACK_ID }
        assertEquals("komz-pro-v3", pro.id)
        assertEquals("br", pro.language)
        assertEquals("pro", pro.tier)
        assertEquals("3.0", pro.version)
        assertEquals("v3", pro.generationLabel)
        assertEquals(128, pro.featureDim)
        assertEquals(16_000, pro.sampleRate)
        assertEquals("nemo_transducer", pro.modelType)
        assertEquals(670_576_822L, pro.downloadSize)
        assertFalse(pro.isRecommendedForMobile)
        assertTrue(pro.isProTier)
        assertTrue(pro.isPerFilePack)
        assertEquals("https://huggingface.co/Synapsr/komz-pro-v3", pro.huggingfaceUrl)
        assertEquals(4, pro.files!!.size)
        assertTrue(pro.files!!.all { !it.sha256.isNullOrBlank() && it.sha256!!.length == 64 })
        assertEquals(
            setOf("encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"),
            pro.files!!.map { it.name }.toSet()
        )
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
                      "id": "komz-mini-v4",
                      "name": "Komz Mini v4 — Breton",
                      "language": "br",
                      "tier": "mini",
                      "version": "4.0",
                      "featureDim": 80,
                      "downloadSize": 140000000,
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
                      "id": "komz-mini-v3",
                      "name": "Komz Mini v3 — Fallback",
                      "language": "br",
                      "tier": "mini",
                      "version": "3.1",
                      "featureDim": 80,
                      "downloadSize": 136487451,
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
            assertEquals("komz-mini-v4", remoteCatalog.packs.first().id)

            // 2. Primary returns 500 -> silently falls back to GitHub mirror URL
            server.enqueue(MockResponse().setResponseCode(500))
            server.enqueue(MockResponse().setResponseCode(200).setBody(fallbackJson))
            val (mirrorCatalog, fromMirror) = ModelCatalogRepository.loadCatalog(
                remoteUrl = server.url("/catalog.json").toString(),
                httpClient = client,
                fallbackUrl = server.url("/fallback.json").toString()
            )
            assertTrue(fromMirror)
            assertEquals("3.1", mirrorCatalog.packs.first().version)

            // 3. Both primary and fallback fail -> silently falls back to embedded v3 catalog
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
            id = "fr-fastconformer-115m-int8",
            directory = dummyDir,
            config = ModelPackConfig(id = "fr-fastconformer-115m-int8", name = "Old French", language = "fr"),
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

        // Legacy pack alone -> stays usable offline, offers 1-tap update to komz-mini-v3
        val legacyUpdate = ModelCatalogRepository.findAvailableUpdate(
            catalog = embedded,
            installedPacks = listOf(legacyInstalled),
            activePack = legacyInstalled
        )
        assertEquals("komz-mini-v3", legacyUpdate?.id)

        // Gentle migration: when both legacy and komz-mini-v3 are installed, prefer komz-mini-v3
        val preferred = ModelCatalogRepository.resolvePreferredActivePack(
            installedPacks = listOf(legacyInstalled, miniV3Installed),
            savedActiveId = legacyInstalled.id,
            catalog = embedded
        )
        assertEquals("komz-mini-v3", preferred?.id)

        // Up to date on komz-mini-v3 -> no update
        assertNull(
            ModelCatalogRepository.findAvailableUpdate(
                catalog = embedded,
                installedPacks = listOf(miniV3Installed),
                activePack = miniV3Installed
            )
        )

        // Future OTA v4 catalog -> detects komz-mini-v4 automatically
        val v4Catalog = ModelCatalog(
            version = 1,
            packs = listOf(
                ModelPack(
                    id = "komz-mini-v4",
                    name = "Komz Mini v4",
                    language = "br",
                    tier = "mini",
                    version = "4.0",
                    featureDim = 80,
                    recommendedFor = listOf("mobile", "desktop")
                )
            )
        )
        val otaUpdate = ModelCatalogRepository.findAvailableUpdate(
            catalog = v4Catalog,
            installedPacks = listOf(miniV3Installed),
            activePack = miniV3Installed
        )
        assertEquals("komz-mini-v4", otaUpdate?.id)
        assertTrue(ModelCatalogRepository.isNewerVersion("4.0", "3.0"))
        assertTrue(ModelCatalogRepository.isNewerVersion("3.1", "3.0"))
        assertFalse(ModelCatalogRepository.isNewerVersion("3.0", "3.0"))
    }
}
