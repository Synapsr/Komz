package com.synapsr.komz

import android.app.Application
import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import com.synapsr.komz.asr.SherpaOfflineRecognizerEngine
import com.synapsr.komz.asr.SherpaSileroVad
import com.synapsr.komz.asr.SpeechRecognizerEngine
import com.synapsr.komz.asr.VoiceActivityDetector
import com.synapsr.komz.audio.AudioFileDecoder
import com.synapsr.komz.audio.AudioRecorder
import com.synapsr.komz.data.feedback.FeedbackApiClient
import com.synapsr.komz.data.feedback.FeedbackRepository
import com.synapsr.komz.data.history.HistoryRepository
import com.synapsr.komz.data.history.KomzDatabase
import com.synapsr.komz.data.model.InstalledModelPack
import com.synapsr.komz.data.model.ModelCatalogRepository
import com.synapsr.komz.data.model.ModelPackManager
import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.data.telemetry.TelemetryClient
import okhttp3.OkHttpClient
import java.io.File
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

class AppContainer(context: Context) {
    private val appContext = context.applicationContext

    val httpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(20, TimeUnit.SECONDS)
        .readTimeout(60, TimeUnit.SECONDS)
        .writeTimeout(60, TimeUnit.SECONDS)
        .followRedirects(true)
        .followSslRedirects(true)
        .build()

    val preferences: AppPreferences = AppPreferences(appContext)
    val database: KomzDatabase = KomzDatabase.create(appContext)

    val modelPackManager: ModelPackManager = ModelPackManager(
        modelsRootDir = File(appContext.filesDir, "models")
    )

    val historyRepository: HistoryRepository = HistoryRepository(
        transcriptionDao = database.transcriptionDao(),
        feedbackQueueDao = database.feedbackQueueDao(),
        audioDir = File(appContext.filesDir, "recordings")
    )

    val feedbackApiClient: FeedbackApiClient = FeedbackApiClient(httpClient)

    val telemetryClient: TelemetryClient = TelemetryClient(
        httpClient = httpClient,
        configProvider = preferences
    )

    val feedbackRepository: FeedbackRepository = FeedbackRepository(
        context = appContext,
        feedbackQueueDao = database.feedbackQueueDao(),
        historyRepository = historyRepository,
        preferences = preferences,
        apiClient = feedbackApiClient,
        feedbackAudioDir = File(appContext.filesDir, "feedback_audio")
    )

    val recognizerEngine: SpeechRecognizerEngine = SherpaOfflineRecognizerEngine()
    val audioRecorder: AudioRecorder = AudioRecorder()
    val audioFileDecoder: AudioFileDecoder = AudioFileDecoder(appContext)

    private val activeAsrUsers = AtomicInteger(0)

    fun beginAsrSession() {
        activeAsrUsers.incrementAndGet()
    }

    fun endAsrSession() {
        activeAsrUsers.updateAndGet { current -> (current - 1).coerceAtLeast(0) }
    }

    suspend fun unloadRecognizerIfIdle() {
        if (activeAsrUsers.get() <= 0) {
            recognizerEngine.unload()
        }
    }

    fun resolveActiveModelPack(): InstalledModelPack? {
        val catalog = ModelCatalogRepository.embeddedCatalog()
        val catalogIds = catalog.packs.map { it.id }.toSet()
        val installed = modelPackManager.listInstalledPacks(catalogIds)
        val savedActiveId = preferences.activeModelPackId
        // Honor the user's currently selected installed pack directly so remote/OTA catalog
        // packs selected in the app are never silently downgraded to an embedded catalog pack.
        val explicitlySelected = savedActiveId?.let { id -> installed.firstOrNull { it.id == id } }
        if (explicitlySelected != null) {
            return explicitlySelected
        }
        return ModelCatalogRepository.resolvePreferredActivePack(
            installedPacks = installed,
            savedActiveId = savedActiveId,
            catalog = catalog
        )
    }

    fun createVad(): VoiceActivityDetector = SherpaSileroVad(assetManager = appContext.assets)

    fun createLiveVad(): VoiceActivityDetector = SherpaSileroVad(
        assetManager = appContext.assets,
        threshold = SherpaSileroVad.DEFAULT_THRESHOLD,
        minSilenceDuration = SherpaSileroVad.LIVE_MIN_SILENCE_S,
        minSpeechDuration = SherpaSileroVad.DEFAULT_MIN_SPEECH_S,
        maxSpeechDuration = SherpaSileroVad.LIVE_MAX_SPEECH_S
    )

    fun isOnMeteredNetwork(): Boolean {
        val cm = appContext.getSystemService(ConnectivityManager::class.java) ?: return false
        val active = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(active) ?: return false
        return !caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_NOT_METERED)
    }
}

class KomzApplication : Application() {
    lateinit var container: AppContainer
        private set

    override fun onCreate() {
        super.onCreate()
        container = AppContainer(this)
    }
}
