package com.synapsr.komz

import com.synapsr.komz.asr.ModelPackConfig
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class ModelPackConfigTest {

    @get:Rule
    val tempFolder = TemporaryFolder()

    @Test
    fun missingConfigJsonUsesContractDefaults() {
        val dir = tempFolder.newFolder("my-breton-pack")
        val config = ModelPackConfig.loadFromDirectory(dir)
        assertEquals("my-breton-pack", config.id)
        assertEquals(80, config.featureDim)
        assertEquals(16_000, config.sampleRate)
        assertEquals("nemo_transducer", config.modelType)
    }

    @Test
    fun partialConfigJsonFillsMissingDefaults() {
        val parsed = ModelPackConfig.parse("""{"id": "parakeet", "featureDim": 128}""")
        assertEquals("parakeet", parsed.id)
        assertEquals(128, parsed.featureDim)
        assertEquals(16_000, parsed.sampleRate)
        assertEquals("nemo_transducer", parsed.modelType)
    }

    @Test
    fun fullConfigJsonRoundTrip() {
        val original = ModelPackConfig(
            id = "komz-pro-v4",
            name = "Komz Pro v4 — Breton (Parakeet-TDT)",
            language = "br",
            tier = "pro",
            version = "4.0",
            featureDim = 128,
            sampleRate = 16_000,
            modelType = "nemo_transducer",
            numThreads = 4
        )
        val serialized = ModelPackConfig.serialize(original)
        val parsed = ModelPackConfig.parse(serialized)
        assertEquals(original, parsed)
    }

    @Test
    fun validateModelDirectoryDetectsMissingAndEmptyFiles() {
        val dir = tempFolder.newFolder("incomplete")
        File(dir, "encoder.int8.onnx").writeBytes(byteArrayOf(1, 2, 3))
        File(dir, "decoder.int8.onnx").writeBytes(byteArrayOf()) // empty -> invalid

        val missing = ModelPackConfig.validateModelDirectory(dir)
        assertEquals(
            setOf("decoder.int8.onnx", "joiner.int8.onnx", "tokens.txt"),
            missing.toSet()
        )

        File(dir, "decoder.int8.onnx").writeBytes(byteArrayOf(1))
        File(dir, "joiner.int8.onnx").writeBytes(byteArrayOf(1))
        File(dir, "tokens.txt").writeText("<blk> 0\n")
        assertTrue(ModelPackConfig.validateModelDirectory(dir).isEmpty())
    }
}
