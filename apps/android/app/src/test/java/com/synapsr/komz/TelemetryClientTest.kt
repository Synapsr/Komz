package com.synapsr.komz

import com.synapsr.komz.data.settings.AppPreferences
import com.synapsr.komz.data.settings.SettingsSnapshot
import com.synapsr.komz.data.settings.TelemetryConfigProvider
import com.synapsr.komz.data.telemetry.ModelDownloadTelemetryPayload
import com.synapsr.komz.data.telemetry.TelemetryClient
import com.synapsr.komz.data.telemetry.TranscriptionTelemetryPayload
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.boolean
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.long
import okhttp3.OkHttpClient
import okhttp3.mockwebserver.MockResponse
import okhttp3.mockwebserver.MockWebServer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.util.concurrent.TimeUnit

class TelemetryClientTest {

    private lateinit var server: MockWebServer
    private lateinit var configProvider: FakeTelemetryConfigProvider

    @Before
    fun setUp() {
        server = MockWebServer()
        server.start()
        configProvider = FakeTelemetryConfigProvider(
            telemetryEnabled = true,
            effectiveFeedbackServerUrl = server.url("/").toString().trimEnd('/')
        )
    }

    @After
    fun tearDown() {
        server.shutdown()
    }

    @Test
    fun modelDownloadSerializationMatchesExactContractAndContainsNoPii() {
        val raw = TelemetryClient.serializeModelDownload(
            ModelDownloadTelemetryPayload(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                appVersion = "0.1.0",
                success = true,
                durationMs = 4200L
            )
        )

        val obj = Json.parseToJsonElement(raw).jsonObject
        assertEquals(
            setOf("event", "modelId", "modelVersion", "platform", "appVersion", "success", "durationMs"),
            obj.keys
        )
        assertEquals("model_download", obj.getValue("event").jsonPrimitive.content)
        assertEquals("komz-mini-v4", obj.getValue("modelId").jsonPrimitive.content)
        assertEquals("4.0", obj.getValue("modelVersion").jsonPrimitive.content)
        assertEquals("android", obj.getValue("platform").jsonPrimitive.content)
        assertEquals("0.1.0", obj.getValue("appVersion").jsonPrimitive.content)
        assertEquals(true, obj.getValue("success").jsonPrimitive.boolean)
        assertEquals(4200L, obj.getValue("durationMs").jsonPrimitive.long)

        assertContainsNoPersonalDataFields(raw)

        val failedWithoutVersion = TelemetryClient.serializeModelDownload(
            ModelDownloadTelemetryPayload(
                modelId = "komz-pro-v4",
                modelVersion = null,
                appVersion = "0.1.0",
                success = false,
                durationMs = 1500L
            )
        )
        val failedObj = Json.parseToJsonElement(failedWithoutVersion).jsonObject
        assertEquals(
            setOf("event", "modelId", "platform", "appVersion", "success", "durationMs"),
            failedObj.keys
        )
        assertEquals(false, failedObj.getValue("success").jsonPrimitive.boolean)
    }

    @Test
    fun transcriptionSerializationMatchesExactContractAndContainsNoPii() {
        val raw = TelemetryClient.serializeTranscription(
            TranscriptionTelemetryPayload(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                appVersion = "0.1.0",
                source = TelemetryClient.SOURCE_MIC,
                audioDurationMs = 12450L,
                inferenceDurationMs = 310L
            )
        )

        val obj = Json.parseToJsonElement(raw).jsonObject
        assertEquals(
            setOf(
                "event",
                "modelId",
                "modelVersion",
                "platform",
                "appVersion",
                "source",
                "audioDurationMs",
                "inferenceDurationMs"
            ),
            obj.keys
        )
        assertEquals("transcription", obj.getValue("event").jsonPrimitive.content)
        assertEquals("komz-mini-v4", obj.getValue("modelId").jsonPrimitive.content)
        assertEquals("4.0", obj.getValue("modelVersion").jsonPrimitive.content)
        assertEquals("android", obj.getValue("platform").jsonPrimitive.content)
        assertEquals("0.1.0", obj.getValue("appVersion").jsonPrimitive.content)
        assertEquals("mic", obj.getValue("source").jsonPrimitive.content)
        assertEquals(12450L, obj.getValue("audioDurationMs").jsonPrimitive.long)
        assertEquals(310L, obj.getValue("inferenceDurationMs").jsonPrimitive.long)

        assertContainsNoPersonalDataFields(raw)
    }

    @Test
    fun sendModelDownloadAndTranscriptionPostExactJsonToTelemetryEndpoint() = runTest {
        val client = TelemetryClient(
            httpClient = OkHttpClient(),
            configProvider = configProvider,
            appVersion = "0.1.0"
        )

        server.enqueue(MockResponse().setResponseCode(202).setBody("""{"ok":true}"""))
        server.enqueue(MockResponse().setResponseCode(200).setBody("""{"ok":true}"""))

        assertTrue(
            client.sendModelDownload(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                success = true,
                durationMs = 4200L
            )
        )
        assertTrue(
            client.sendTranscription(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                source = TelemetryClient.SOURCE_IMPORT,
                audioDurationMs = 12450L,
                inferenceDurationMs = 310L
            )
        )

        val downloadReq = server.takeRequest(5, TimeUnit.SECONDS)
        assertNotNull(downloadReq)
        assertEquals("POST", downloadReq!!.method)
        assertEquals("/v1/telemetry", downloadReq.path)
        assertTrue(downloadReq.getHeader("Content-Type").orEmpty().startsWith("application/json"))
        val downloadBody = downloadReq.body.readUtf8()
        assertContainsNoPersonalDataFields(downloadBody)
        val downloadObj = Json.parseToJsonElement(downloadBody).jsonObject
        assertEquals("model_download", downloadObj.getValue("event").jsonPrimitive.content)
        assertEquals("komz-mini-v4", downloadObj.getValue("modelId").jsonPrimitive.content)
        assertEquals("4.0", downloadObj.getValue("modelVersion").jsonPrimitive.content)
        assertEquals("android", downloadObj.getValue("platform").jsonPrimitive.content)
        assertEquals("0.1.0", downloadObj.getValue("appVersion").jsonPrimitive.content)
        assertEquals(true, downloadObj.getValue("success").jsonPrimitive.boolean)
        assertEquals(4200L, downloadObj.getValue("durationMs").jsonPrimitive.long)

        val transcriptionReq = server.takeRequest(5, TimeUnit.SECONDS)
        assertNotNull(transcriptionReq)
        assertEquals("POST", transcriptionReq!!.method)
        assertEquals("/v1/telemetry", transcriptionReq.path)
        assertTrue(transcriptionReq.getHeader("Content-Type").orEmpty().startsWith("application/json"))
        val transcriptionBody = transcriptionReq.body.readUtf8()
        assertContainsNoPersonalDataFields(transcriptionBody)
        val transcriptionObj = Json.parseToJsonElement(transcriptionBody).jsonObject
        assertEquals("transcription", transcriptionObj.getValue("event").jsonPrimitive.content)
        assertEquals("import", transcriptionObj.getValue("source").jsonPrimitive.content)
        assertEquals(12450L, transcriptionObj.getValue("audioDurationMs").jsonPrimitive.long)
        assertEquals(310L, transcriptionObj.getValue("inferenceDurationMs").jsonPrimitive.long)
    }

    @Test
    fun optOutPreventsAnyNetworkRequestImmediately() = runTest {
        configProvider.telemetryEnabled = false
        val client = TelemetryClient(
            httpClient = OkHttpClient(),
            configProvider = configProvider,
            appVersion = "0.1.0"
        )

        assertFalse(
            client.sendModelDownload(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                success = true,
                durationMs = 4200L
            )
        )
        assertFalse(
            client.sendTranscription(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                source = TelemetryClient.SOURCE_MIC,
                audioDurationMs = 5000L,
                inferenceDurationMs = 120L
            )
        )
        client.trackModelDownload("komz-mini-v4", "4.0", true, 1000L)
        client.trackTranscription("komz-mini-v4", "4.0", TelemetryClient.SOURCE_MIC, 1000L, 100L)
        assertEquals(0, server.requestCount)

        // Toggling back on resumes sending, and toggling off stops immediately again
        configProvider.telemetryEnabled = true
        server.enqueue(MockResponse().setResponseCode(200))
        assertTrue(
            client.sendTranscription(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                source = TelemetryClient.SOURCE_MIC,
                audioDurationMs = 3000L,
                inferenceDurationMs = 95L
            )
        )
        assertEquals(1, server.requestCount)

        configProvider.telemetryEnabled = false
        assertFalse(
            client.sendModelDownload(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                success = false,
                durationMs = 900L
            )
        )
        assertEquals(1, server.requestCount)
    }

    @Test
    fun http500AndNetworkErrorsAreIgnoredSilentlyWithoutThrowing() = runTest {
        val client = TelemetryClient(
            httpClient = OkHttpClient(),
            configProvider = configProvider,
            appVersion = "0.1.0"
        )

        server.enqueue(MockResponse().setResponseCode(500).setBody("internal error"))
        assertFalse(
            client.sendModelDownload(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                success = true,
                durationMs = 2000L
            )
        )

        server.enqueue(MockResponse().setResponseCode(503))
        assertFalse(
            client.sendTranscription(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                source = TelemetryClient.SOURCE_MIC,
                audioDurationMs = 8000L,
                inferenceDurationMs = 200L
            )
        )

        // Closed local port -> IOException handled silently
        val closedServer = MockWebServer()
        closedServer.start()
        val deadUrl = closedServer.url("/").toString().trimEnd('/')
        closedServer.shutdown()
        configProvider.effectiveFeedbackServerUrl = deadUrl

        assertFalse(
            client.sendModelDownload(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                success = false,
                durationMs = 500L
            )
        )
        assertFalse(
            client.sendTranscription(
                modelId = "komz-mini-v4",
                modelVersion = "4.0",
                source = TelemetryClient.SOURCE_IMPORT,
                audioDurationMs = 1500L,
                inferenceDurationMs = 80L
            )
        )

        // Blank or malformed URL -> ignored silently
        configProvider.effectiveFeedbackServerUrl = ""
        assertFalse(client.sendModelDownload("komz-mini-v4", "4.0", true, 100L))
        configProvider.effectiveFeedbackServerUrl = "not a valid url"
        assertFalse(client.sendTranscription("komz-mini-v4", "4.0", TelemetryClient.SOURCE_MIC, 100L, 10L))
    }

    @Test
    fun fireAndForgetTrackHelpersPostAsynchronouslyAndClampNegativeDurations() {
        val client = TelemetryClient(
            httpClient = OkHttpClient(),
            configProvider = configProvider,
            appVersion = "0.1.0"
        )

        server.enqueue(MockResponse().setResponseCode(200))
        server.enqueue(MockResponse().setResponseCode(200))

        client.trackModelDownload(
            modelId = "komz-mini-v4",
            modelVersion = "4.0",
            success = false,
            durationMs = -42L
        )
        client.trackTranscription(
            modelId = "komz-mini-v4",
            modelVersion = "4.0",
            source = TelemetryClient.SOURCE_MIC,
            audioDurationMs = -10L,
            inferenceDurationMs = -5L
        )

        val bodies = listOfNotNull(
            server.takeRequest(5, TimeUnit.SECONDS)?.body?.readUtf8(),
            server.takeRequest(5, TimeUnit.SECONDS)?.body?.readUtf8()
        )
        assertEquals(2, bodies.size)

        val byEvent = bodies.associateBy { raw ->
            Json.parseToJsonElement(raw).jsonObject.getValue("event").jsonPrimitive.content
        }
        val downloadObj = Json.parseToJsonElement(byEvent.getValue("model_download")).jsonObject
        assertEquals(0L, downloadObj.getValue("durationMs").jsonPrimitive.long)
        assertEquals(false, downloadObj.getValue("success").jsonPrimitive.boolean)

        val transcriptionObj = Json.parseToJsonElement(byEvent.getValue("transcription")).jsonObject
        assertEquals(0L, transcriptionObj.getValue("audioDurationMs").jsonPrimitive.long)
        assertEquals(0L, transcriptionObj.getValue("inferenceDurationMs").jsonPrimitive.long)
    }

    @Test
    fun settingsSnapshotEnablesTelemetryByDefault() {
        val snapshot = SettingsSnapshot(
            activeModelPackId = null,
            onboardingCompleted = false,
            feedbackServerUrlOverride = "",
            effectiveFeedbackServerUrl = BuildConfig.FEEDBACK_URL,
            remoteCatalogUrlOverride = "",
            effectiveRemoteCatalogUrl = BuildConfig.CATALOG_URL,
            appLanguage = "",
            appearanceMode = AppPreferences.APPEARANCE_SYSTEM
        )
        assertTrue(snapshot.telemetryEnabled)
    }

    @Test
    fun invalidSourceOrBlankModelIdIsDroppedWithoutNetworkCall() = runTest {
        val client = TelemetryClient(
            httpClient = OkHttpClient(),
            configProvider = configProvider,
            appVersion = "0.1.0"
        )

        assertFalse(client.sendModelDownload("   ", "4.0", true, 100L))
        assertFalse(client.sendTranscription("komz-mini-v4", "4.0", "unknown", 1000L, 100L))
        assertFalse(client.sendTranscription("", "4.0", TelemetryClient.SOURCE_MIC, 1000L, 100L))
        assertEquals(0, server.requestCount)
    }

    private fun assertContainsNoPersonalDataFields(rawJson: String) {
        val lower = rawJson.lowercase()
        assertFalse("Telemetry payload must never contain clientId: $rawJson", lower.contains("clientid"))
        assertFalse("Telemetry payload must never contain androidId: $rawJson", lower.contains("androidid"))
        assertFalse("Telemetry payload must never contain deviceId: $rawJson", lower.contains("deviceid"))
        assertFalse("Telemetry payload must never contain transcript: $rawJson", lower.contains("transcript"))
        assertFalse("Telemetry payload must never contain text: $rawJson", lower.contains("\"text\""))
        assertFalse("Telemetry payload must never contain raw audio: $rawJson", lower.contains("\"audio\""))
        assertFalse("Telemetry payload must never contain locale: $rawJson", lower.contains("\"locale\""))
    }

    private class FakeTelemetryConfigProvider(
        override var telemetryEnabled: Boolean,
        override var effectiveFeedbackServerUrl: String
    ) : TelemetryConfigProvider
}
