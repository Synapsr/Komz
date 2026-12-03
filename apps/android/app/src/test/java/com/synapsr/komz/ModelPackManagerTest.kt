package com.synapsr.komz

import com.synapsr.komz.asr.ModelPackConfig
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
        val archiveFile = File(tempFolder.root, "nested-light.tar.bz2")
        createTestTarBz2(
            archiveFile,
            mapOf(
                "./sherpa-onnx-nemo-fast-conformer/encoder.int8.onnx" to "ENCODER_BYTES".toByteArray(),
                "./sherpa-onnx-nemo-fast-conformer/decoder.int8.onnx" to "DECODER_BYTES".toByteArray(),
                "./sherpa-onnx-nemo-fast-conformer/joiner.int8.onnx" to "JOINER_BYTES".toByteArray(),
                "./sherpa-onnx-nemo-fast-conformer/tokens.txt" to "<blk> 0\nbonjour 1\n".toByteArray(),
                "./sherpa-onnx-nemo-fast-conformer/test_wavs/fr.wav" to "IGNORED".toByteArray()
            )
        )

        val sha256 = ModelPackManager.computeSha256Hex(archiveFile)
        val pack = ModelPack(
            id = "fr-fastconformer-115m-int8",
            name = "Light — temporary French model",
            language = "fr",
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
        assertFalse(File(installed.directory, "fr.wav").exists())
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
    fun installPerFilePackVerifiesSizeAndCreatesConfigWithFeatureDim128() {
        val modelsRoot = tempFolder.newFolder("models_per_file")
        val dlDir = tempFolder.newFolder("dl_pro")
        val filesContent = mapOf(
            "encoder.int8.onnx" to ByteArray(256) { 1 },
            "decoder.int8.onnx" to ByteArray(64) { 2 },
            "joiner.int8.onnx" to ByteArray(32) { 3 },
            "tokens.txt" to "<blk> 0\nc'h 1\n".toByteArray()
        )
        filesContent.forEach { (name, bytes) -> File(dlDir, name).writeBytes(bytes) }

        val pack = ModelPack(
            id = "fr-parakeet-tdt-0.6b-v3-int8",
            name = "Pro — temporary French model",
            language = "fr",
            featureDim = 128,
            downloadSize = filesContent.values.sumOf { it.size.toLong() },
            files = filesContent.map { (name, bytes) ->
                PackFile(name = name, size = bytes.size.toLong(), url = "https://example.org/$name")
            }
        )

        val manager = ModelPackManager(modelsRoot) { 10L * 1024L * 1024L * 1024L }
        val installed = manager.installFromPerFileDirectory(pack, dlDir)

        assertEquals(128, installed.config.featureDim)
        assertTrue(manager.isPackInstalled(pack.id))

        val loadedCfg = ModelPackConfig.loadFromDirectory(installed.directory)
        assertEquals(128, loadedCfg.featureDim)
        assertEquals("fr-parakeet-tdt-0.6b-v3-int8", loadedCfg.id)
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
