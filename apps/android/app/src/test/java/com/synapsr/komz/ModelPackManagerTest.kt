package com.synapsr.komz

import com.synapsr.komz.asr.ModelPackConfig
import com.synapsr.komz.data.model.DownloadChunkYieldException
import com.synapsr.komz.data.model.InsufficientDiskSpaceException
import com.synapsr.komz.data.model.ModelPack
import com.synapsr.komz.data.model.ModelPackManager
import com.synapsr.komz.data.model.ModelVerificationException
import com.synapsr.komz.data.model.PackArchive
import com.synapsr.komz.data.model.PackFile
import com.synapsr.komz.data.model.ResumableFileDownloader
import kotlinx.coroutines.test.runTest
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import okio.Buffer
import org.apache.commons.compress.archivers.tar.TarArchiveEntry
import org.apache.commons.compress.archivers.tar.TarArchiveOutputStream
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorOutputStream
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class ModelPackManagerTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun installFromTarBz2ArchiveFlattensSubfolderAndWritesConfigJson() {
        val modelsRoot = tempFolder.newFolder("models")
        val archiveFile = File(tempFolder.root, "nested-mini.tar.bz2")
        createTestTarBz2(
            archiveFile,
            mapOf(
                "./komz-mini-archive/encoder.int8.onnx" to "ENCODER_BYTES".toByteArray(),
                "./komz-mini-archive/decoder.int8.onnx" to "DECODER_BYTES".toByteArray(),
                "./komz-mini-archive/joiner.int8.onnx" to "JOINER_BYTES".toByteArray(),
                "./komz-mini-archive/tokens.txt" to "<blk> 0\ndemat 1\n".toByteArray(),
                "./komz-mini-archive/test_wavs/sample.wav" to "IGNORED".toByteArray()
            )
        )

        val sha256 = ModelPackManager.computeSha256Hex(archiveFile)
        val pack = ModelPack(
            id = "komz-mini-v4",
            name = "Komz Mini v4 — Breton (Recommended)",
            language = "br",
            tier = "mini",
            version = "4.0",
            featureDim = 80,
            downloadSize = archiveFile.length(),
            archive = PackArchive(format = "tar.bz2", url = "https://example.org/m.tar.bz2", sha256 = sha256)
        )

        val manager = ModelPackManager(modelsRoot) { 10L * 1024L * 1024L * 1024L }
        val installed = manager.installFromTarBz2Archive(pack, archiveFile)

        assertTrue(manager.isPackInstalled(pack.id))
        assertEquals(pack.id, installed.id)
        assertEquals(80, installed.config.featureDim)
        assertEquals(16_000, installed.config.sampleRate)
        assertEquals("nemo_transducer", installed.config.modelType)
        assertTrue(File(installed.directory, "encoder.int8.onnx").isFile)
        assertTrue(File(installed.directory, "decoder.int8.onnx").isFile)
        assertTrue(File(installed.directory, "joiner.int8.onnx").isFile)
        assertTrue(File(installed.directory, "tokens.txt").isFile)
        assertTrue(File(installed.directory, "config.json").isFile)
        assertFalse(File(installed.directory, "sample.wav").exists())
    }

    @Test
    fun verifySha256MismatchRejectsInstallAtomically() {
        val modelsRoot = tempFolder.newFolder("models_bad_sha")
        val archiveFile = File(tempFolder.root, "bad.tar.bz2")
        createTestTarBz2(
            archiveFile,
            mapOf("m/encoder.int8.onnx" to byteArrayOf(1))
        )

        val pack = ModelPack(
            id = "bad-pack",
            name = "Bad",
            downloadSize = archiveFile.length(),
            archive = PackArchive(
                format = "tar.bz2",
                url = "https://example.org/bad.tar.bz2",
                sha256 = "0000000000000000000000000000000000000000000000000000000000000000"
            )
        )

        val manager = ModelPackManager(modelsRoot) { 10L * 1024L * 1024L * 1024L }
        try {
            manager.installFromTarBz2Archive(pack, archiveFile)
            fail("Expected ModelVerificationException")
        } catch (_: ModelVerificationException) {
            // Expected
        }
        assertFalse(manager.isPackInstalled("bad-pack"))
    }

    @Test
    fun installPerFilePackVerifiesSha256AndCreatesConfigForMiniAndProV3() {
        val modelsRoot = tempFolder.newFolder("models_per_file")
        val manager = ModelPackManager(modelsRoot) { 10L * 1024L * 1024L * 1024L }

        // 1. Komz Mini v4 (featureDim = 80) with SHA-256 verification
        val dlMiniDir = tempFolder.newFolder("dl_mini")
        val miniFiles = mapOf(
            "encoder.int8.onnx" to ByteArray(128) { 4 },
            "decoder.int8.onnx" to ByteArray(32) { 5 },
            "joiner.int8.onnx" to ByteArray(16) { 6 },
            "tokens.txt" to "<blk> 0\ndemat 1\n".toByteArray()
        )
        miniFiles.forEach { (name, bytes) -> File(dlMiniDir, name).writeBytes(bytes) }
        val miniPack = ModelPack(
            id = "komz-mini-v4",
            name = "Komz Mini v4 — Breton (Recommended)",
            language = "br",
            tier = "mini",
            version = "4.0",
            featureDim = 80,
            downloadSize = miniFiles.values.sumOf { it.size.toLong() },
            files = miniFiles.map { (name, bytes) ->
                val f = File(dlMiniDir, name)
                PackFile(
                    name = name,
                    size = bytes.size.toLong(),
                    url = "https://huggingface.co/Synapsr/komz-mini-v4/resolve/main/$name",
                    sha256 = ModelPackManager.computeSha256Hex(f)
                )
            }
        )
        val installedMini = manager.installFromPerFileDirectory(miniPack, dlMiniDir)
        assertEquals("komz-mini-v4", installedMini.id)
        assertEquals(80, installedMini.config.featureDim)
        assertEquals(16_000, installedMini.config.sampleRate)
        assertEquals("nemo_transducer", installedMini.config.modelType)
        assertEquals("mini", installedMini.config.tier)
        assertEquals("4.0", installedMini.config.version)
        assertTrue(manager.isPackInstalled("komz-mini-v4"))

        // 2. Komz Pro v3 (featureDim = 128) with SHA-256 verification
        val dlProDir = tempFolder.newFolder("dl_pro")
        val proFiles = mapOf(
            "encoder.int8.onnx" to ByteArray(256) { 1 },
            "decoder.int8.onnx" to ByteArray(64) { 2 },
            "joiner.int8.onnx" to ByteArray(32) { 3 },
            "tokens.txt" to "<blk> 0\nc'h 1\n".toByteArray()
        )
        proFiles.forEach { (name, bytes) -> File(dlProDir, name).writeBytes(bytes) }
        val proPack = ModelPack(
            id = "komz-pro-v3",
            name = "Komz Pro v3 — Breton (Parakeet-TDT)",
            language = "br",
            tier = "pro",
            version = "3.0",
            featureDim = 128,
            downloadSize = proFiles.values.sumOf { it.size.toLong() },
            files = proFiles.map { (name, bytes) ->
                val f = File(dlProDir, name)
                PackFile(
                    name = name,
                    size = bytes.size.toLong(),
                    url = "https://huggingface.co/Synapsr/komz-pro-v3/resolve/main/$name",
                    sha256 = ModelPackManager.computeSha256Hex(f)
                )
            }
        )
        val installedPro = manager.installFromPerFileDirectory(proPack, dlProDir)
        assertEquals(128, installedPro.config.featureDim)
        assertEquals("pro", installedPro.config.tier)
        assertEquals("3.0", installedPro.config.version)
        assertTrue(manager.isPackInstalled("komz-pro-v3"))

        val loadedCfg = ModelPackConfig.loadFromDirectory(installedPro.directory)
        assertEquals(128, loadedCfg.featureDim)
        assertEquals("komz-pro-v3", loadedCfg.id)
        assertEquals("pro", loadedCfg.tier)

        // 3. Per-file SHA-256 mismatch rejects installation atomically
        val dlCorruptDir = tempFolder.newFolder("dl_corrupt")
        File(dlCorruptDir, "encoder.int8.onnx").writeBytes(byteArrayOf(9, 9, 9))
        val corruptPack = ModelPack(
            id = "komz-corrupt-v3",
            name = "Corrupt",
            files = listOf(
                PackFile(
                    name = "encoder.int8.onnx",
                    size = 3L,
                    url = "https://example.org/encoder.int8.onnx",
                    sha256 = "0000000000000000000000000000000000000000000000000000000000000000"
                )
            )
        )
        try {
            manager.installFromPerFileDirectory(corruptPack, dlCorruptDir)
            fail("Expected ModelVerificationException on per-file SHA-256 mismatch")
        } catch (_: ModelVerificationException) {
            // Expected
        }
        assertFalse(manager.isPackInstalled("komz-corrupt-v3"))
    }

    @Test
    fun diskSpaceCheckThrowsWhenAvailableSpaceTooSmall() {
        val modelsRoot = tempFolder.newFolder("models_low_disk")
        val pack = ModelPack(
            id = "big",
            name = "Big",
            downloadSize = 100_000_000L,
            archive = PackArchive(format = "tar.bz2", url = "https://example.org/a.tar.bz2")
        )
        val manager = ModelPackManager(modelsRoot) { 50_000_000L }
        try {
            manager.checkDiskSpace(pack)
            fail("Expected InsufficientDiskSpaceException")
        } catch (_: InsufficientDiskSpaceException) {
            // Expected
        }
    }

    @Test
    fun importFromLocalDirectoryInstallsCustomModel() {
        val modelsRoot = tempFolder.newFolder("models_custom")
        val sourceDir = tempFolder.newFolder("breton_dev_v1")
        File(sourceDir, "encoder.int8.onnx").writeBytes(byteArrayOf(10, 20))
        File(sourceDir, "decoder.int8.onnx").writeBytes(byteArrayOf(30, 40))
        File(sourceDir, "joiner.int8.onnx").writeBytes(byteArrayOf(50, 60))
        File(sourceDir, "tokens.txt").writeText("<blk> 0\nñ 1\n")
        File(sourceDir, "config.json").writeText(
            """{"id":"br-dev-1","name":"Breton Dev","language":"br","featureDim":128}"""
        )

        val manager = ModelPackManager(modelsRoot) { 10L * 1024L * 1024L * 1024L }
        val installed = manager.importFromLocalDirectory(sourceDir)
        assertEquals("br-dev-1", installed.id)
        assertEquals("br", installed.config.language)
        assertEquals(128, installed.config.featureDim)
        assertTrue(manager.isPackInstalled("br-dev-1"))
    }

    @Test
    fun sanitizePackIdAndPathContainmentRejectDotDirectoryTraversal() {
        val modelsRoot = tempFolder.newFolder("models_safe")
        val siblingCanary = File(modelsRoot.parentFile, "canary_must_survive.txt").apply {
            writeText("keep-me")
        }
        val manager = ModelPackManager(modelsRoot) { 10L * 1024L * 1024L * 1024L }

        assertEquals("model-pack", ModelPackManager.sanitizePackId(".."))
        assertEquals("model-pack", ModelPackManager.sanitizePackId("."))
        assertEquals("model-pack", ModelPackManager.sanitizePackId("..."))

        for (malicious in listOf("..", ".", "../escape", ".hidden")) {
            val resolved = manager.getPackDir(malicious).canonicalFile
            assertEquals(modelsRoot.canonicalFile, resolved.parentFile)
            assertFalse(resolved.name.startsWith("."))
        }

        val badSource = tempFolder.newFolder("dot_source")
        File(badSource, "encoder.int8.onnx").writeBytes(byteArrayOf(1))
        File(badSource, "decoder.int8.onnx").writeBytes(byteArrayOf(2))
        File(badSource, "joiner.int8.onnx").writeBytes(byteArrayOf(3))
        File(badSource, "tokens.txt").writeText("<blk> 0\n")
        File(badSource, "config.json").writeText("""{"id":"..","name":"Traversal"}""")

        val installed = manager.importFromLocalDirectory(badSource)
        assertEquals(modelsRoot.canonicalFile, installed.directory.canonicalFile.parentFile)
        assertTrue(siblingCanary.isFile)
    }

    @Test
    fun resumableFileDownloaderSendsRangeHeaderAndAppendsOn206() = runTest {
        val server = MockWebServer()
        server.start()
        try {
            val fullPayload = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ".toByteArray()
            val target = File(tempFolder.root, "partial.bin")
            target.writeBytes(fullPayload.copyOfRange(0, 10))

            server.enqueue(
                MockResponse()
                    .setResponseCode(206)
                    .setBody(Buffer().write(fullPayload.copyOfRange(10, fullPayload.size)))
            )

            val total = ResumableFileDownloader.downloadFileResumable(
                httpClient = OkHttpClient(),
                url = server.url("/model.bin").toString(),
                targetFile = target
            ) { _, _ -> }

            val req = server.takeRequest()
            assertEquals("bytes=10-", req.getHeader("Range"))
            assertEquals(fullPayload.size.toLong(), total)
            assertEquals(String(fullPayload), target.readText())
        } finally {
            server.shutdown()
        }
    }

    @Test
    fun resumableFileDownloaderYieldsOnChunkBudgetAndResumesCleanly() = runTest {
        val server = MockWebServer()
        server.start()
        try {
            val fullPayload = ByteArray(150_000) { idx -> (idx % 251).toByte() }
            val target = File(tempFolder.root, "chunked.bin")

            // Chunk 1: full stream returned, downloader yields after reading first buffer (~64 KB)
            server.enqueue(
                MockResponse()
                    .setResponseCode(200)
                    .setBody(Buffer().write(fullPayload))
            )

            var reads = 0
            try {
                ResumableFileDownloader.downloadFileResumable(
                    httpClient = OkHttpClient(),
                    url = server.url("/large.bin").toString(),
                    targetFile = target,
                    shouldYieldChunk = { reads++ >= 1 }
                ) { _, _ -> }
                fail("Expected DownloadChunkYieldException")
            } catch (_: DownloadChunkYieldException) {
                // Expected chunk yield before WorkManager execution limit
            }

            val partialLen = target.length().toInt()
            assertTrue("Expected partial bytes flushed to disk before yielding", partialLen in 1 until fullPayload.size)

            // Chunk 2: WorkManager retry resumes seamlessly from Range: bytes=<partialLen>-
            server.enqueue(
                MockResponse()
                    .setResponseCode(206)
                    .setBody(Buffer().write(fullPayload.copyOfRange(partialLen, fullPayload.size)))
            )

            val finalTotal = ResumableFileDownloader.downloadFileResumable(
                httpClient = OkHttpClient(),
                url = server.url("/large.bin").toString(),
                targetFile = target
            ) { _, _ -> }

            server.takeRequest() // first request
            val resumeReq = server.takeRequest()
            assertEquals("bytes=$partialLen-", resumeReq.getHeader("Range"))
            assertEquals(fullPayload.size.toLong(), finalTotal)
            assertTrue(fullPayload.contentEquals(target.readBytes()))
        } finally {
            server.shutdown()
        }
    }

    private fun createTestTarBz2(outputFile: File, entries: Map<String, ByteArray>) {
        outputFile.outputStream().use { fos ->
            BZip2CompressorOutputStream(fos).use { bzos ->
                TarArchiveOutputStream(bzos).use { tar ->
                    tar.setLongFileMode(TarArchiveOutputStream.LONGFILE_POSIX)
                    for ((path, content) in entries) {
                        val entry = TarArchiveEntry(path)
                        entry.size = content.size.toLong()
                        tar.putArchiveEntry(entry)
                        tar.write(content)
                        tar.closeArchiveEntry()
                    }
                    tar.finish()
                }
            }
        }
    }
}
