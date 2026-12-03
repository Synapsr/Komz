package com.synapsr.komz;

import android.app.Activity;
import android.app.Instrumentation;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;

import com.k2fsa.sherpa.onnx.FeatureConfig;
import com.k2fsa.sherpa.onnx.OfflineModelConfig;
import com.k2fsa.sherpa.onnx.OfflineRecognizer;
import com.k2fsa.sherpa.onnx.OfflineRecognizerConfig;
import com.k2fsa.sherpa.onnx.OfflineStream;
import com.k2fsa.sherpa.onnx.OfflineTransducerModelConfig;
import com.k2fsa.sherpa.onnx.SileroVadModelConfig;
import com.k2fsa.sherpa.onnx.SpeechSegment;
import com.k2fsa.sherpa.onnx.Vad;
import com.k2fsa.sherpa.onnx.VadModelConfig;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * Zero-dependency pure-Java {@link Instrumentation} smoke runner for the R8-minified,
 * resource-shrunk release APK ({@code io.synapsr.komz}).
 *
 * <p>Avoids {@code AndroidJUnitRunner}/{@code kotlin-stdlib} cross-APK symbol coupling when R8
 * aggressively strips/inlines stdlib helpers in {@code app-release.apk}, while directly testing:
 * <ol>
 *   <li>Installed package id ({@code io.synapsr.komz}), version metadata, non-debuggable release
 *       flag ({@link ApplicationInfo#FLAG_DEBUGGABLE}), bundled {@code silero_vad.onnx} asset,
 *       and kept {@code kotlinx.serialization} {@link ModelPackConfig} serializer.</li>
 *   <li>Real {@code sherpa-onnx} v2.0.3 JNI ({@link Vad} + {@link OfflineRecognizer}) transcribing
 *       {@code fr-french.wav} with the staged Light model pack ({@code fr-fastconformer-115m-int8})
 *       inside the R8-minified release process.</li>
 * </ol>
 */
public final class KomzReleaseSmokeRunner extends Instrumentation {

    private static final String TAG = "KomzReleaseSmoke";
    private static final String EXPECTED_APP_ID = "io.synapsr.komz";
    private static final String EXPECTED_VERSION_NAME = "0.1.0";
    private static final String LIGHT_PACK_ID = "fr-fastconformer-115m-int8";
    private static final int VAD_WINDOW_SIZE = 512;
    private static final String[] REQUIRED_MODEL_FILES = {
        "encoder.int8.onnx",
        "decoder.int8.onnx",
        "joiner.int8.onnx",
        "tokens.txt"
    };

    private Bundle arguments = Bundle.EMPTY;

    @Override
    public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        this.arguments = arguments != null ? arguments : Bundle.EMPTY;
        start();
    }

    @Override
    public void onStart() {
        super.onStart();
        Bundle results = new Bundle();
        try {
            emitProgress("Starting KomzReleaseSmokeRunner");
            verifyMetadataAssetsAndSerializer();
            String transcript = verifyRealSherpaOnnxTranscription();
            String summary = "\nKomzReleaseSmokeRunner:..\n"
                + "Transcript: " + transcript + "\n\n"
                + "OK (2 tests)\n";
            results.putString(Instrumentation.REPORT_KEY_STREAMRESULT, summary);
            results.putString("transcript", transcript);
            finish(Activity.RESULT_OK, results);
        } catch (Throwable t) {
            Log.e(TAG, "Release smoke test failed", t);
            StringWriter sw = new StringWriter();
            t.printStackTrace(new PrintWriter(sw));
            results.putString(
                Instrumentation.REPORT_KEY_STREAMRESULT,
                "\nFAILURES!!!\n" + sw + "\n"
            );
            results.putString("stack", sw.toString());
            finish(Activity.RESULT_CANCELED, results);
        }
    }

    private void emitProgress(String message) {
        Log.i(TAG, message);
        Bundle status = new Bundle();
        status.putString("progress", message);
        sendStatus(1, status);
    }

    private void verifyMetadataAssetsAndSerializer() throws Exception {
        Context targetContext = getTargetContext();
        boolean expectRelease = "true".equalsIgnoreCase(
            arguments.getString("komz_expect_release", "false")
        );

        String pkg = targetContext.getPackageName();
        assertTrue("Expected package " + EXPECTED_APP_ID + ", got " + pkg, EXPECTED_APP_ID.equals(pkg));

        PackageInfo pkgInfo = targetContext.getPackageManager().getPackageInfo(pkg, 0);
        String versionName = pkgInfo.versionName;
        long versionCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
            ? pkgInfo.getLongVersionCode()
            : pkgInfo.versionCode;
        boolean debuggable = (targetContext.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;

        emitProgress(
            "Metadata: pkg=" + pkg + ", version=" + versionName + " (" + versionCode
                + "), debuggable=" + debuggable
        );
        assertTrue(
            "Expected versionName " + EXPECTED_VERSION_NAME + ", got " + versionName,
            EXPECTED_VERSION_NAME.equals(versionName)
        );
        assertTrue("Expected versionCode >= 1, got " + versionCode, versionCode >= 1);
        if (expectRelease) {
            assertTrue("Expected non-debuggable release APK", !debuggable);
        }

        byte[] vadBytes;
        try (InputStream is = targetContext.getAssets().open("silero_vad.onnx")) {
            vadBytes = readAllBytes(is);
        }
        assertTrue("Bundled silero_vad.onnx must be > 100 KB, got " + vadBytes.length, vadBytes.length > 100_000);

        Class<?> serializerClass = Class.forName(
            "com.synapsr.komz.asr.ModelPackConfig$$serializer",
            true,
            targetContext.getClassLoader()
        );
        Object serializer = serializerClass.getField("INSTANCE").get(null);
        assertTrue("ModelPackConfig$$serializer.INSTANCE was null", serializer != null);
        String serializerName = serializer.getClass().getName();
        assertTrue(
            "Expected ModelPackConfig generated serializer, got " + serializerName,
            serializerName.contains("ModelPackConfig")
        );
        emitProgress(
            "Metadata, silero_vad.onnx (" + vadBytes.length + " bytes), and serializer ("
                + serializerName + ") verified"
        );
    }

    private String verifyRealSherpaOnnxTranscription() throws Exception {
        Context targetContext = getTargetContext();
        Context testContext = getContext();
        boolean requireAsr = "true".equalsIgnoreCase(
            arguments.getString("komz_require_asr_test", "false")
        );

        List<File> candidates = new ArrayList<>();
        candidates.add(new File(targetContext.getFilesDir(), "models/" + LIGHT_PACK_ID));
        File extFiles = targetContext.getExternalFilesDir(null);
        if (extFiles != null) {
            candidates.add(new File(extFiles, "models/" + LIGHT_PACK_ID));
        }
        candidates.add(new File("/data/local/tmp/komz-test-model/" + LIGHT_PACK_ID));

        File modelDir = null;
        for (File dir : candidates) {
            if (isValidModelDir(dir)) {
                modelDir = dir;
                break;
            }
        }
        if (modelDir == null) {
            StringBuilder diag = new StringBuilder();
            for (File dir : candidates) {
                String[] entries = dir.list();
                diag.append(dir.getAbsolutePath())
                    .append("(exists=").append(dir.exists())
                    .append(",dir=").append(dir.isDirectory())
                    .append(",read=").append(dir.canRead())
                    .append(",entries=").append(entries == null ? "null" : Arrays.toString(entries))
                    .append("); ");
            }
            if (requireAsr) {
                throw new AssertionError("Light model pack not found: " + diag);
            }
            emitProgress("Skipping ASR check (model pack not staged)");
            return "(skipped)";
        }
        emitProgress("Model pack found at " + modelDir.getAbsolutePath());

        int featureDim = 80;
        int sampleRate = 16_000;
        String modelType = "nemo_transducer";
        File configFile = new File(modelDir, "config.json");
        if (configFile.isFile()) {
            JSONObject cfg = new JSONObject(readTextFile(configFile));
            int fd = cfg.optInt("featureDim", 80);
            int sr = cfg.optInt("sampleRate", 16_000);
            String mt = cfg.optString("modelType", "nemo_transducer");
            if (fd > 0) featureDim = fd;
            if (sr > 0) sampleRate = sr;
            if (mt != null && !mt.trim().isEmpty()) modelType = mt.trim();
        }

        float[] samples;
        try (InputStream wavIn = testContext.getAssets().open("fr-french.wav")) {
            samples = readPcm16MonoWav(wavIn);
        }
        assertTrue("Test WAV must contain audio samples", samples.length > 0);
        emitProgress(
            "Loaded " + samples.length + " samples from fr-french.wav; starting Silero VAD + sherpa-onnx "
                + "(modelType=" + modelType + ", featureDim=" + featureDim + ", sampleRate=" + sampleRate + ")"
        );

        SileroVadModelConfig sileroCfg = new SileroVadModelConfig();
        sileroCfg.setModel("silero_vad.onnx");
        sileroCfg.setThreshold(0.5f);
        sileroCfg.setMinSilenceDuration(0.5f);
        sileroCfg.setMinSpeechDuration(0.25f);
        sileroCfg.setWindowSize(VAD_WINDOW_SIZE);
        sileroCfg.setMaxSpeechDuration(20.0f);

        VadModelConfig vadCfg = new VadModelConfig();
        vadCfg.setSileroVadModelConfig(sileroCfg);
        vadCfg.setSampleRate(sampleRate);
        vadCfg.setNumThreads(1);
        vadCfg.setProvider("cpu");
        vadCfg.setDebug(false);

        Vad vad = new Vad(targetContext.getAssets(), vadCfg);
        emitProgress("Silero VAD started; loading OfflineRecognizer");

        FeatureConfig featCfg = new FeatureConfig();
        featCfg.setSampleRate(sampleRate);
        featCfg.setFeatureDim(featureDim);

        OfflineTransducerModelConfig transducerCfg = new OfflineTransducerModelConfig();
        transducerCfg.setEncoder(new File(modelDir, "encoder.int8.onnx").getAbsolutePath());
        transducerCfg.setDecoder(new File(modelDir, "decoder.int8.onnx").getAbsolutePath());
        transducerCfg.setJoiner(new File(modelDir, "joiner.int8.onnx").getAbsolutePath());

        OfflineModelConfig modelCfg = new OfflineModelConfig();
        modelCfg.setTransducer(transducerCfg);
        modelCfg.setTokens(new File(modelDir, "tokens.txt").getAbsolutePath());
        modelCfg.setModelType(modelType);
        modelCfg.setNumThreads(2);
        modelCfg.setProvider("cpu");
        modelCfg.setDebug(false);

        OfflineRecognizerConfig recCfg = new OfflineRecognizerConfig();
        recCfg.setFeatConfig(featCfg);
        recCfg.setModelConfig(modelCfg);
        recCfg.setDecodingMethod("greedy_search");

        OfflineRecognizer recognizer = new OfflineRecognizer(null, recCfg);
        emitProgress("OfflineRecognizer loaded; feeding audio to VAD");

        try {
            List<String> segments = new ArrayList<>();
            int offset = 0;
            while (offset + VAD_WINDOW_SIZE <= samples.length) {
                vad.acceptWaveform(Arrays.copyOfRange(samples, offset, offset + VAD_WINDOW_SIZE));
                drainVadSegments(vad, recognizer, sampleRate, segments);
                offset += VAD_WINDOW_SIZE;
            }
            if (offset < samples.length) {
                float[] tail = new float[VAD_WINDOW_SIZE];
                System.arraycopy(samples, offset, tail, 0, samples.length - offset);
                vad.acceptWaveform(tail);
            }
            vad.flush();
            drainVadSegments(vad, recognizer, sampleRate, segments);

            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < segments.size(); i++) {
                if (i > 0) sb.append(' ');
                sb.append(segments.get(i));
            }
            String finalTranscript = sb.toString().trim();
            emitProgress(
                "Decoded " + segments.size() + " segment(s); recognizer result: '" + finalTranscript + "'"
            );
            assertTrue("Expected at least one VAD speech segment", !segments.isEmpty());
            assertTrue(
                "Expected non-empty French transcript from release build, got: '" + finalTranscript + "'",
                !finalTranscript.isEmpty()
            );
            return finalTranscript;
        } finally {
            vad.release();
            recognizer.release();
        }
    }

    private static void drainVadSegments(
        Vad vad,
        OfflineRecognizer recognizer,
        int sampleRate,
        List<String> outSegments
    ) {
        while (!vad.empty()) {
            SpeechSegment seg = vad.front();
            vad.pop();
            float[] segSamples = seg.getSamples();
            if (segSamples != null && segSamples.length > 0) {
                OfflineStream stream = recognizer.createStream();
                try {
                    stream.acceptWaveform(segSamples, sampleRate);
                    recognizer.decode(stream);
                    String text = recognizer.getResult(stream).getText();
                    if (text != null) {
                        String trimmed = text.trim();
                        if (!trimmed.isEmpty()) {
                            outSegments.add(trimmed);
                        }
                    }
                } finally {
                    stream.release();
                }
            }
        }
    }

    private static boolean isValidModelDir(File dir) {
        if (dir == null || !dir.isDirectory()) return false;
        for (String name : REQUIRED_MODEL_FILES) {
            File f = new File(dir, name);
            if (!f.isFile() || f.length() <= 0L) return false;
        }
        return true;
    }

    private static byte[] readAllBytes(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16_384];
        int n;
        while ((n = in.read(buf)) >= 0) {
            out.write(buf, 0, n);
        }
        return out.toByteArray();
    }

    private static String readTextFile(File file) throws IOException {
        try (InputStream in = new FileInputStream(file)) {
            return new String(readAllBytes(in), StandardCharsets.UTF_8);
        }
    }

    private static float[] readPcm16MonoWav(InputStream input) throws IOException {
        byte[] bytes = readAllBytes(input);
        assertTrue("WAV file too short: " + bytes.length, bytes.length >= 44);
        int pos = 12;
        int channels = 1;
        int bitsPerSample = 16;
        int dataOffset = -1;
        int dataSize = 0;
        while (pos + 8 <= bytes.length) {
            String id = new String(bytes, pos, 4, StandardCharsets.US_ASCII);
            int chunkSize = ByteBuffer.wrap(bytes, pos + 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt();
            pos += 8;
            if ("fmt ".equals(id)) {
                ByteBuffer bb = ByteBuffer.wrap(bytes, pos, 16).slice().order(ByteOrder.LITTLE_ENDIAN);
                channels = bb.getShort(2) & 0xFFFF;
                bitsPerSample = bb.getShort(14) & 0xFFFF;
            } else if ("data".equals(id)) {
                dataOffset = pos;
                dataSize = Math.min(chunkSize, bytes.length - pos);
                break;
            }
            pos += chunkSize + (chunkSize & 1);
        }
        assertTrue("WAV missing data chunk", dataOffset >= 0 && dataSize > 0);
        assertTrue("Expected 16-bit PCM WAV, got " + bitsPerSample, bitsPerSample == 16);
        int bytesPerFrame = channels * 2;
        int frames = dataSize / bytesPerFrame;
        ByteBuffer bb = ByteBuffer.wrap(bytes, dataOffset, frames * bytesPerFrame).slice().order(ByteOrder.LITTLE_ENDIAN);
        float[] out = new float[frames];
        for (int i = 0; i < frames; i++) {
            float sum = 0f;
            for (int c = 0; c < channels; c++) {
                float s = bb.getShort() / 32768.0f;
                if (s < -1.0f) s = -1.0f;
                if (s > 1.0f) s = 1.0f;
                sum += s;
            }
            out[i] = sum / channels;
        }
        return out;
    }

    private static void assertTrue(String message, boolean condition) {
        if (!condition) {
            throw new AssertionError(message);
        }
    }
}
