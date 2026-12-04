package com.synapsr.komz.data.model

import android.content.Context
import android.net.Uri
import android.os.StatFs
import android.provider.DocumentsContract
import com.synapsr.komz.asr.ModelPackConfig
import org.apache.commons.compress.archivers.tar.TarArchiveInputStream
import org.apache.commons.compress.compressors.bzip2.BZip2CompressorInputStream
import java.io.BufferedInputStream
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.UUID

data class InstalledModelPack(
    val id: String,
    val directory: File,
    val config: ModelPackConfig,
    val diskSizeBytes: Long,
    val isCustomImported: Boolean = false
)

fun interface DiskSpaceProvider {
    fun availableBytes(path: File): Long
}

class AndroidDiskSpaceProvider : DiskSpaceProvider {
    override fun availableBytes(path: File): Long {
        val target = if (path.exists()) path else (path.parentFile ?: path)
        target.mkdirs()
        return StatFs(target.absolutePath).availableBytes
    }
}

class InsufficientDiskSpaceException(
    val requiredBytes: Long,
    val availableBytes: Long
) : IOException(
    "Insufficient disk space: required=$requiredBytes bytes, available=$availableBytes bytes"
)

class ModelVerificationException(message: String) : IOException(message)

/**
 * Manages installed model packs in `filesDir/models/<packId>` with atomic installation,
 * SHA-256 / size verification, tar.bz2 extraction, disk-space checks, and custom folder import.
 */
class ModelPackManager(
    val modelsRootDir: File,
    private val diskSpaceProvider: DiskSpaceProvider = AndroidDiskSpaceProvider()
) {
    val downloadsDir: File
        get() = File(modelsRootDir, ".downloads").also { it.mkdirs() }

    init {
        modelsRootDir.mkdirs()
    }

    fun getPackDir(packId: String): File {
        val dir = File(modelsRootDir, sanitizePackId(packId))
        requireDirectChildOfModelsRoot(dir)
        return dir
    }

    private fun requireDirectChildOfModelsRoot(candidate: File) {
        val rootCanonical = modelsRootDir.canonicalFile
        val candidateCanonical = candidate.canonicalFile
        if (candidateCanonical.parentFile != rootCanonical ||
            candidateCanonical.name.startsWith(".")
        ) {
            throw SecurityException(
                "Refusing pack path outside models directory: ${candidate.path}"
            )
        }
    }

    fun isPackInstalled(packId: String): Boolean {
        val dir = getPackDir(packId)
        return dir.isDirectory && ModelPackConfig.validateModelDirectory(dir).isEmpty()
    }

    fun listInstalledPacks(knownCatalogIds: Set<String> = emptySet()): List<InstalledModelPack> {
        if (!modelsRootDir.isDirectory) return emptyList()
        return modelsRootDir.listFiles()
            ?.filter { it.isDirectory && !it.name.startsWith(".") }
            ?.filter { ModelPackConfig.validateModelDirectory(it).isEmpty() }
            ?.map { dir ->
                val config = runCatching { ModelPackConfig.loadFromDirectory(dir) }
                    .getOrElse { ModelPackConfig(id = dir.name, name = dir.name) }
                val packId = config.id.ifBlank { dir.name }
                InstalledModelPack(
                    id = packId,
                    directory = dir,
                    config = config.copy(id = packId),
                    diskSizeBytes = directorySizeBytes(dir),
                    isCustomImported = knownCatalogIds.isNotEmpty() && packId !in knownCatalogIds
                )
            }
            ?.sortedBy { it.config.name }
            .orEmpty()
    }

    /**
     * Estimates space needed to safely download + extract + install [pack].
     * Archive packs need ~2.5x downloadSize temporarily (archive + extracted files).
     * Per-file packs need ~1.15x downloadSize + 32 MB safety headroom.
     */
    fun requiredBytesForInstall(pack: ModelPack): Long {
        val baseSize = when {
            pack.downloadSize > 0L -> pack.downloadSize
            !pack.files.isNullOrEmpty() -> pack.files.sumOf { it.size }
            else -> 0L
        }
        val headroom = 32L * 1024L * 1024L
        return if (pack.isArchivePack) {
            (baseSize * 2.5).toLong() + headroom
        } else {
            (baseSize * 1.15).toLong() + headroom
        }
    }

    fun checkDiskSpace(pack: ModelPack) {
        val required = requiredBytesForInstall(pack)
        val available = diskSpaceProvider.availableBytes(modelsRootDir)
        if (available < required) {
            throw InsufficientDiskSpaceException(requiredBytes = required, availableBytes = available)
        }
    }

    fun availableDiskBytes(): Long = diskSpaceProvider.availableBytes(modelsRootDir)

    /**
     * Verifies and extracts a downloaded `tar.bz2` archive atomically into `modelsRootDir/<pack.id>`.
     * Files inside nested subdirectories in the archive are located and placed flat in modelDir
     * under the Komz contract names (`encoder.int8.onnx`, `decoder.int8.onnx`, `joiner.int8.onnx`, `tokens.txt`).
     */
    fun installFromTarBz2Archive(pack: ModelPack, archiveFile: File): InstalledModelPack {
        if (!archiveFile.isFile) {
            throw ModelVerificationException("Archive file not found: ${archiveFile.absolutePath}")
        }
        val archiveSpec = pack.archive
            ?: throw IllegalArgumentException("Pack ${pack.id} has no archive definition")

        verifyFileIntegrity(
            file = archiveFile,
            expectedSha256 = archiveSpec.sha256,
            expectedSize = archiveSpec.size ?: pack.downloadSize.takeIf { it > 0L }
        )

        val stagingDir = createStagingDir(pack.id)
        try {
            extractTarBz2ModelFiles(archiveFile, stagingDir)
            writeCatalogConfigJson(pack, stagingDir)
            return promoteStagingDirAtomically(pack.id, stagingDir)
        } catch (t: Throwable) {
            stagingDir.deleteRecursively()
            throw t
        }
    }

    /**
     * Verifies downloaded per-file pack contents inside [downloadedDir] and atomically promotes
     * them into `modelsRootDir/<pack.id>`.
     */
    fun installFromPerFileDirectory(pack: ModelPack, downloadedDir: File): InstalledModelPack {
        val fileSpecs = pack.files
            ?: throw IllegalArgumentException("Pack ${pack.id} has no per-file definition")

        val stagingDir = createStagingDir(pack.id)
        try {
            for (spec in fileSpecs) {
                val src = File(downloadedDir, spec.name)
                if (!src.isFile) {
                    throw ModelVerificationException("Missing downloaded file: ${spec.name}")
                }
                verifyFileIntegrity(
                    file = src,
                    expectedSha256 = spec.sha256,
                    expectedSize = spec.size.takeIf { it > 0L }
                )
                val destName = mapToContractFileName(spec.name) ?: spec.name
                val dest = File(stagingDir, destName)
                if (!src.renameTo(dest)) {
                    src.copyTo(dest, overwrite = true)
                    src.delete()
                }
            }
            writeCatalogConfigJson(pack, stagingDir)
            return promoteStagingDirAtomically(pack.id, stagingDir)
        } catch (t: Throwable) {
            stagingDir.deleteRecursively()
            throw t
        }
    }

    /**
     * Imports a custom/developer model folder from local filesystem (also testable on JVM).
     */
    fun importFromLocalDirectory(sourceDir: File, customId: String? = null): InstalledModelPack {
        if (!sourceDir.isDirectory) {
            throw IOException("Not a directory: ${sourceDir.absolutePath}")
        }
        val existingConfig = runCatching {
            val cfgFile = File(sourceDir, ModelPackConfig.CONFIG_FILE_NAME)
            if (cfgFile.isFile) ModelPackConfig.loadFromDirectory(sourceDir) else null
        }.getOrNull()

        val resolvedId = sanitizePackId(
            customId ?: existingConfig?.id?.takeIf { it.isNotBlank() } ?: "custom-${sourceDir.name}"
        )
        val stagingDir = createStagingDir(resolvedId)
        try {
            val files = sourceDir.listFiles().orEmpty().filter { it.isFile }
            for (file in files) {
                val mapped = mapToContractFileName(file.name)
                if (mapped != null) {
                    file.copyTo(File(stagingDir, mapped), overwrite = true)
                } else if (file.name == ModelPackConfig.CONFIG_FILE_NAME) {
                    file.copyTo(File(stagingDir, ModelPackConfig.CONFIG_FILE_NAME), overwrite = true)
                }
            }
            val missing = ModelPackConfig.validateModelDirectory(stagingDir)
            if (missing.isNotEmpty()) {
                throw ModelVerificationException(
                    "Imported folder is missing required files: ${missing.joinToString()}"
                )
            }
            val finalConfig = (existingConfig ?: ModelPackConfig(
                id = resolvedId,
                name = sourceDir.name
            )).copy(
                id = resolvedId,
                name = existingConfig?.name?.ifBlank { sourceDir.name } ?: sourceDir.name
            )
            File(stagingDir, ModelPackConfig.CONFIG_FILE_NAME)
                .writeText(ModelPackConfig.serialize(finalConfig), Charsets.UTF_8)
            return promoteStagingDirAtomically(resolvedId, stagingDir, isCustomImported = true)
        } catch (t: Throwable) {
            stagingDir.deleteRecursively()
            throw t
        }
    }

    /**
     * Imports a custom/developer model folder picked by the user via SAF (`OpenDocumentTree`).
     */
    fun importFromDocumentTree(context: Context, treeUri: Uri): InstalledModelPack {
        val resolver = context.contentResolver
        val treeDocId = DocumentsContract.getTreeDocumentId(treeUri)
        val childrenUri = DocumentsContract.buildChildDocumentsUriUsingTree(treeUri, treeDocId)

        val folderName = treeDocId.substringAfterLast('/').substringAfterLast(':').ifBlank { "custom-model" }
        val tempImportDir = createStagingDir("import-$folderName")
        try {
            val projection = arrayOf(
                DocumentsContract.Document.COLUMN_DOCUMENT_ID,
                DocumentsContract.Document.COLUMN_DISPLAY_NAME,
                DocumentsContract.Document.COLUMN_MIME_TYPE
            )
            resolver.query(childrenUri, projection, null, null, null)?.use { cursor ->
                val idIdx = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
                val nameIdx = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
                val mimeIdx = cursor.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
                while (cursor.moveToNext()) {
                    val mime = cursor.getString(mimeIdx)
                    if (mime == DocumentsContract.Document.MIME_TYPE_DIR) continue
                    val displayName = cursor.getString(nameIdx) ?: continue
                    val targetName = mapToContractFileName(displayName)
                        ?: displayName.takeIf { it == ModelPackConfig.CONFIG_FILE_NAME }
                        ?: continue
                    val childDocId = cursor.getString(idIdx)
                    val docUri = DocumentsContract.buildDocumentUriUsingTree(treeUri, childDocId)
                    resolver.openInputStream(docUri)?.use { input ->
                        File(tempImportDir, targetName).outputStream().use { output ->
                            input.copyTo(output, bufferSize = 64 * 1024)
                        }
                    }
                }
            } ?: throw IOException("Unable to read selected folder")

            val existingConfig = runCatching {
                val cfgFile = File(tempImportDir, ModelPackConfig.CONFIG_FILE_NAME)
                if (cfgFile.isFile) ModelPackConfig.loadFromDirectory(tempImportDir) else null
            }.getOrNull()

            val resolvedId = sanitizePackId(
                existingConfig?.id?.takeIf { it.isNotBlank() } ?: "custom-$folderName"
            )
            val missing = ModelPackConfig.validateModelDirectory(tempImportDir)
            if (missing.isNotEmpty()) {
                throw ModelVerificationException(
                    "Selected folder is missing required files: ${missing.joinToString()}"
                )
            }
            val finalConfig = (existingConfig ?: ModelPackConfig(
                id = resolvedId,
                name = folderName
            )).copy(
                id = resolvedId,
                name = existingConfig?.name?.ifBlank { folderName } ?: folderName
            )
            File(tempImportDir, ModelPackConfig.CONFIG_FILE_NAME)
                .writeText(ModelPackConfig.serialize(finalConfig), Charsets.UTF_8)
            return promoteStagingDirAtomically(resolvedId, tempImportDir, isCustomImported = true)
        } catch (t: Throwable) {
            tempImportDir.deleteRecursively()
            throw t
        }
    }

    fun deletePack(packId: String): Boolean {
        val dir = getPackDir(packId)
        val partialDir = File(downloadsDir, sanitizePackId(packId))
        partialDir.deleteRecursively()
        return if (dir.exists()) dir.deleteRecursively() else false
    }

    fun clearPartialDownloads(packId: String) {
        File(downloadsDir, sanitizePackId(packId)).deleteRecursively()
    }

    private fun extractTarBz2ModelFiles(archiveFile: File, stagingDir: File) {
        val extracted = mutableMapOf<String, Boolean>()
        BufferedInputStream(archiveFile.inputStream(), 64 * 1024).use { bis ->
            BZip2CompressorInputStream(bis).use { bzIn ->
                TarArchiveInputStream(bzIn).use { tarIn ->
                    while (true) {
                        val entry = tarIn.nextEntry ?: break
                        if (entry.isDirectory) continue
                        val fileName = File(entry.name).name
                        val contractName = mapToContractFileName(fileName) ?: continue
                        val exactMatch = fileName == contractName
                        // Prefer exact contract filename over fallback matches (e.g. encoder.int8.onnx over encoder.onnx)
                        if (extracted[contractName] == true && !exactMatch) continue

                        val destFile = File(stagingDir, contractName)
                        destFile.outputStream().use { out ->
                            val buf = ByteArray(64 * 1024)
                            while (true) {
                                val read = tarIn.read(buf)
                                if (read <= 0) break
                                out.write(buf, 0, read)
                            }
                        }
                        extracted[contractName] = exactMatch
                    }
                }
            }
        }
    }

    private fun writeCatalogConfigJson(pack: ModelPack, targetDir: File) {
        val config = ModelPackConfig(
            id = pack.id,
            name = pack.name,
            names = pack.names,
            language = pack.language,
            tier = pack.tier,
            version = pack.version,
            featureDim = pack.featureDim,
            sampleRate = pack.sampleRate,
            modelType = pack.modelType
        )
        File(targetDir, ModelPackConfig.CONFIG_FILE_NAME)
            .writeText(ModelPackConfig.serialize(config), Charsets.UTF_8)
    }

    private fun promoteStagingDirAtomically(
        packId: String,
        stagingDir: File,
        isCustomImported: Boolean = false
    ): InstalledModelPack {
        val missing = ModelPackConfig.validateModelDirectory(stagingDir)
        if (missing.isNotEmpty()) {
            throw ModelVerificationException(
                "Installed model pack is missing required files: ${missing.joinToString()}"
            )
        }

        val finalDir = getPackDir(packId)
        requireDirectChildOfModelsRoot(finalDir)
        val backupDir = File(modelsRootDir, ".backup-${sanitizePackId(packId)}-${UUID.randomUUID()}")

        if (finalDir.exists()) {
            if (!finalDir.renameTo(backupDir)) {
                finalDir.deleteRecursively()
            }
        }

        val moved = stagingDir.renameTo(finalDir)
        if (!moved) {
            // Cross-filesystem fallback (rare since both live in modelsRootDir)
            try {
                stagingDir.copyRecursively(finalDir, overwrite = true)
                stagingDir.deleteRecursively()
            } catch (t: Throwable) {
                finalDir.deleteRecursively()
                if (backupDir.exists()) backupDir.renameTo(finalDir)
                throw t
            }
        }
        if (backupDir.exists()) {
            backupDir.deleteRecursively()
        }

        val config = ModelPackConfig.loadFromDirectory(finalDir)
        return InstalledModelPack(
            id = config.id.ifBlank { packId },
            directory = finalDir,
            config = config,
            diskSizeBytes = directorySizeBytes(finalDir),
            isCustomImported = isCustomImported
        )
    }

    private fun createStagingDir(packId: String): File {
        val dir = File(modelsRootDir, ".staging-${sanitizePackId(packId)}-${UUID.randomUUID()}")
        if (!dir.mkdirs()) {
            throw IOException("Failed to create staging directory: ${dir.absolutePath}")
        }
        return dir
    }

    companion object {
        fun sanitizePackId(raw: String): String {
            val cleaned = raw.trim()
                .replace(Regex("[^a-zA-Z0-9._-]"), "_")
                .trimStart('.')
            return when {
                cleaned.isBlank() || cleaned == "." || cleaned == ".." -> "model-pack"
                else -> cleaned
            }
        }

        /**
         * Maps archive/folder file names to the strict Komz ASR contract names.
         * Exact contract names always match; also accepts standard sherpa-onnx transducer names
         * (e.g. `encoder-epoch-99-avg-1.int8.onnx` or `encoder.onnx`) so archives with prefixed
         * names are placed cleanly under contract names.
         */
        fun mapToContractFileName(fileName: String): String? {
            val lower = fileName.lowercase()
            return when {
                lower == "encoder.int8.onnx" -> "encoder.int8.onnx"
                lower == "decoder.int8.onnx" -> "decoder.int8.onnx"
                lower == "joiner.int8.onnx" -> "joiner.int8.onnx"
                lower == "tokens.txt" -> "tokens.txt"
                lower.startsWith("encoder") && lower.endsWith(".onnx") -> "encoder.int8.onnx"
                lower.startsWith("decoder") && lower.endsWith(".onnx") -> "decoder.int8.onnx"
                lower.startsWith("joiner") && lower.endsWith(".onnx") -> "joiner.int8.onnx"
                else -> null
            }
        }

        fun verifyFileIntegrity(
            file: File,
            expectedSha256: String?,
            expectedSize: Long?
        ) {
            if (!expectedSha256.isNullOrBlank()) {
                val actual = computeSha256Hex(file)
                if (!actual.equals(expectedSha256.trim(), ignoreCase = true)) {
                    throw ModelVerificationException(
                        "SHA-256 mismatch for ${file.name}: expected $expectedSha256, got $actual"
                    )
                }
            } else if (expectedSize != null && expectedSize > 0L) {
                val actualSize = file.length()
                if (actualSize != expectedSize) {
                    throw ModelVerificationException(
                        "Size mismatch for ${file.name}: expected $expectedSize bytes, got $actualSize bytes"
                    )
                }
            }
        }

        fun computeSha256Hex(file: File): String {
            val digest = MessageDigest.getInstance("SHA-256")
            file.inputStream().buffered().use { input ->
                val buffer = ByteArray(64 * 1024)
                while (true) {
                    val read = input.read(buffer)
                    if (read <= 0) break
                    digest.update(buffer, 0, read)
                }
            }
            return digest.digest().joinToString("") { "%02x".format(it) }
        }

        fun directorySizeBytes(dir: File): Long =
            dir.walkTopDown().filter { it.isFile }.sumOf { it.length() }
    }
}
