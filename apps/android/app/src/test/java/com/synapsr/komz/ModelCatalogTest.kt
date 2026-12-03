package com.synapsr.komz

import com.synapsr.komz.data.model.ModelCatalogRepository
import kotlinx.coroutines.test.runTest
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ModelCatalogTest {

    @Test
    fun embeddedCatalogMatchesSharedSpec() {
        val catalog = ModelCatalogRepository.embeddedCatalog()
        assertEquals(1, catalog.version)
        assertNotNull(catalog.vad)
        assertEquals("silero_vad.onnx", catalog.vad!!.name)
        assertEquals(643_854L, catalog.vad!!.size)
        assertEquals(2, catalog.packs.size)

        val light = catalog.packs.first { it.id == ModelCatalogRepository.LIGHT_PACK_ID }
        assertEquals(80, light.featureDim)
        assertEquals(106_902_947L, light.downloadSize)
        assertTrue(light.isRecommendedForMobile)
        assertTrue(light.isArchivePack)
        assertEquals("tar.bz2", light.archive!!.format)
        assertEquals("Léger — modèle français temporaire", light.localizedName("fr"))
        assertEquals("Léger — modèle français temporaire", light.localizedName("fr-FR"))
        assertEquals("Light — temporary French model", light.localizedName("en"))
        assertEquals("Light — temporary French model", light.localizedName("de"))

        val pro = catalog.packs.first { it.id == ModelCatalogRepository.PRO_PACK_ID }
        assertEquals(128, pro.featureDim)
        assertEquals(670_576_784L, pro.downloadSize)
        assertFalse(pro.isRecommendedForMobile)
        assertTrue(pro.isPerFilePack)
        assertEquals(4, pro.files!!.size)
        assertEquals("Pro — modèle français temporaire", pro.localizedName("fr"))
        assertEquals("Pro — temporary French model", pro.localizedName("en"))
        assertEquals(
            setOf("encoder.int8.onnx", "decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"),
            pro.files!!.map { it.name }.toSet()
        )
    }

    @Test
    fun loadCatalogUsesRemoteWhenAvailableAndFallsBackOnError() = runTest {
        val server = MockWebServer()
        server.start()
        try {
            val customJson = """
                {
                  "version": 1,
                  "packs": [
                    {
                      "id": "br-test-v1",
                      "name": "Breton Test Model",
                      "language": "br",
                      "featureDim": 128,
                      "downloadSize": 12345,
                      "recommendedFor": ["mobile"],
                      "files": [
                        { "name": "encoder.int8.onnx", "size": 100, "url": "https://example.org/e" }
                      ]
                    }
                  ]
                }
            """.trimIndent()

            server.enqueue(MockResponse().setResponseCode(200).setBody(customJson))
            val client = OkHttpClient()
            val (remoteCatalog, fromRemote) = ModelCatalogRepository.loadCatalog(
                remoteUrl = server.url("/catalog.json").toString(),
                httpClient = client
            )
            assertTrue(fromRemote)
            assertEquals(1, remoteCatalog.packs.size)
            assertEquals("br-test-v1", remoteCatalog.packs.first().id)
            assertEquals("br", remoteCatalog.packs.first().language)

            // On HTTP 500, gracefully falls back to embedded catalog
            server.enqueue(MockResponse().setResponseCode(500))
            val (fallbackCatalog, fromRemoteOnError) = ModelCatalogRepository.loadCatalog(
                remoteUrl = server.url("/catalog.json").toString(),
                httpClient = client
            )
            assertFalse(fromRemoteOnError)
            assertEquals(2, fallbackCatalog.packs.size)
        } finally {
            server.shutdown()
        }
    }
}
