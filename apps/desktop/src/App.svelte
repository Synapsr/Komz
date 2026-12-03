<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import type { UnlistenFn } from "@tauri-apps/api/event";
  import FeedbackSheet from "./components/FeedbackSheet.svelte";
  import HistoryView from "./components/HistoryView.svelte";
  import Onboarding from "./components/Onboarding.svelte";
  import PrivacyModal from "./components/PrivacyModal.svelte";
  import SettingsView from "./components/SettingsView.svelte";
  import TranscribeView from "./components/TranscribeView.svelte";
  import { formatNumber } from "./lib/format";
  import {
    cancelDownload,
    checkDiskSpace,
    checkFeedbackHealth,
    clearHistory,
    deleteHistoryItem,
    deletePack,
    downloadPack,
    exportTranscriptFile,
    getAppState,
    getHistory,
    importAudioFile,
    importModelFolder,
    isTauriRuntime,
    listInputDevices,
    onAudioLevel,
    onDownloadProgress,
    onFeedbackQueueUpdated,
    onImportProgress,
    onTranscriptSegment,
    onWindowFileDrop,
    pickAudioFileDialog,
    pickModelFolderDialog,
    pickSaveTextDialog,
    refreshCatalog,
    retryFeedbackQueue,
    setActivePack,
    startRecording,
    stopRecording,
    submitFeedback,
    updateSettings,
  } from "./lib/api";
  import { createTranslator, getLocaleCode, localizedPackName } from "./lib/i18n";
  import type {
    AppBootstrapState,
    AppSettings,
    AudioDeviceInfo,
    Catalog,
    DownloadProgress,
    FeedbackRating,
    HistoryItem,
    InstalledPack,
    ThemeMode,
    UiLanguage,
  } from "./lib/types";

  type Tab = "transcribe" | "history" | "settings";

  const FALLBACK_CATALOG: Catalog = {
    version: 1,
    vad: {
      name: "silero_vad.onnx",
      url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
      size: 643854,
    },
    packs: [
      {
        id: "fr-fastconformer-115m-int8",
        name: "Light — temporary French model",
        names: {
          fr: "Léger — modèle français temporaire",
          en: "Light — temporary French model",
        },
        language: "fr",
        featureDim: 80,
        sampleRate: 16000,
        modelType: "nemo_transducer",
        downloadSize: 106902947,
        recommendedFor: ["mobile"],
      },
      {
        id: "fr-parakeet-tdt-0.6b-v3-int8",
        name: "Pro — temporary French model",
        names: {
          fr: "Pro — modèle français temporaire",
          en: "Pro — temporary French model",
        },
        language: "fr",
        featureDim: 128,
        sampleRate: 16000,
        modelType: "nemo_transducer",
        downloadSize: 670576784,
        recommendedFor: ["desktop"],
      },
    ],
  };

  let loading = $state(true);
  let tab = $state<Tab>("transcribe");
  let settings = $state<AppSettings>({
    activePackId: null,
    uiLanguage: "fr",
    theme: "system",
    inputDevice: null,
    feedbackUrl: "",
    catalogUrl: "",
    onboardingCompleted: false,
    clientId: "",
  });
  let catalog = $state<Catalog>(FALLBACK_CATALOG);
  let installedPacks = $state<InstalledPack[]>([]);
  let history = $state<HistoryItem[]>([]);
  let devices = $state<AudioDeviceInfo[]>([]);
  let pendingFeedbackCount = $state(0);
  let availableDiskBytes = $state(0);
  let appVersion = $state("0.1.0");

  // Recording / import state
  let isStarting = $state(false);
  let isRecording = $state(false);
  let isFinalizing = $state(false);
  let isImporting = $state(false);
  let importFilename = $state("");
  let importProgress = $state(0);
  let audioLevel = $state(0);
  let elapsedMs = $state(0);
  let speechDetected = $state(false);
  let liveText = $state("");
  let currentResult = $state<HistoryItem | null>(null);
  let latestAudioHistoryId = $state<string | null>(null);
  let isDragOver = $state(false);

  // Downloads & modals
  let downloadingPackId = $state<string | null>(null);
  let downloadProgress = $state<DownloadProgress | null>(null);
  let switchingPackId = $state<string | null>(null);
  let feedbackSheetRating = $state<FeedbackRating | null>(null);
  let submittingFeedback = $state(false);
  let showPrivacyModal = $state(false);

  let errorMessage = $state<string | null>(null);
  let toastMessage = $state<string | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const unlisteners: UnlistenFn[] = [];

  let i18n = $derived(createTranslator(settings.uiLanguage));
  let activePack = $derived(
    installedPacks.find((p) => p.id === settings.activePackId) ??
      installedPacks[0] ??
      null,
  );
  let showOnboarding = $derived(!settings.onboardingCompleted && installedPacks.length === 0);

  function showToast(msg: string) {
    toastMessage = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage = null;
    }, 3200);
  }

  function applyTheme(mode: ThemeMode) {
    // In design/generated/web/tokens.css, omitting data-theme lets prefers-color-scheme drive light/dark.
    if (mode === "system") {
      delete document.documentElement.dataset.theme;
    } else {
      document.documentElement.dataset.theme = mode;
    }
  }

  $effect(() => {
    applyTheme(settings.theme);
    document.documentElement.lang = settings.uiLanguage;
  });

  function applyBootstrap(data: AppBootstrapState) {
    settings = data.settings;
    catalog = data.catalog;
    installedPacks = data.installedPacks;
    history = data.history;
    pendingFeedbackCount = data.pendingFeedbackCount;
    availableDiskBytes = data.availableDiskBytes;
    appVersion = data.appVersion;
    isRecording = data.isRecording;
  }

  async function refreshState() {
    if (!isTauriRuntime()) return;
    const data = await getAppState();
    applyBootstrap(data);
    devices = await listInputDevices();
  }

  onMount(async () => {
    if (isTauriRuntime()) {
      try {
        await refreshState();
        unlisteners.push(
          await onAudioLevel((ev) => {
            audioLevel = ev.level;
            elapsedMs = ev.elapsedMs;
            speechDetected = ev.speechDetected;
          }),
          await onTranscriptSegment((ev) => {
            liveText = ev.fullText;
          }),
          await onImportProgress((ev) => {
            importProgress = ev.progress;
            importFilename = ev.filename;
          }),
          await onDownloadProgress((ev) => {
            downloadProgress = ev;
          }),
          await onFeedbackQueueUpdated(async (ev) => {
            pendingFeedbackCount = ev.pendingCount;
            try {
              history = await getHistory();
              if (currentResult) {
                const updated = history.find((h) => h.id === currentResult?.id);
                if (updated) currentResult = updated;
              }
            } catch {
              // ignore refresh error
            }
          }),
          await onWindowFileDrop({
            onHover: (hovering) => {
              if (!showOnboarding && !isRecording && !isImporting) {
                isDragOver = hovering;
              }
            },
            onDrop: (paths) => {
              if (!showOnboarding && !isRecording && !isImporting && paths[0]) {
                tab = "transcribe";
                void handleImportFilePath(paths[0]);
              }
            },
          }),
        );
      } catch (err) {
        errorMessage = String(err);
      }
    } else {
      availableDiskBytes = 128 * 1024 * 1024 * 1024;
    }

    loading = false;
  });

  onDestroy(() => {
    for (const u of unlisteners) u();
    if (toastTimer) clearTimeout(toastTimer);
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.code !== "Space" || event.repeat) return;
    if (showOnboarding || tab !== "transcribe" || feedbackSheetRating || showPrivacyModal) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
        return;
      }
      if (tag === "BUTTON" && !target.classList.contains("record-btn")) {
        return;
      }
    }
    if (!activePack || isStarting || isFinalizing || isImporting) return;
    event.preventDefault();
    void handleToggleRecord();
  }

  async function handleToggleRecord() {
    if (isStarting || isFinalizing || isImporting) return;
    errorMessage = null;
    if (isRecording) {
      isRecording = false;
      isFinalizing = true;
      audioLevel = 0;
      try {
        const item = await stopRecording();
        currentResult = item;
        liveText = item.transcript;
        latestAudioHistoryId = item.id;
        history = [item, ...history.filter((h) => h.id !== item.id)];
      } catch (err) {
        errorMessage = String(err);
      } finally {
        isFinalizing = false;
        elapsedMs = 0;
        speechDetected = false;
      }
    } else {
      isStarting = true;
      currentResult = null;
      liveText = "";
      elapsedMs = 0;
      audioLevel = 0;
      speechDetected = false;
      try {
        await startRecording();
        isRecording = true;
      } catch (err) {
        errorMessage = String(err);
      } finally {
        isStarting = false;
      }
    }
  }

  async function handlePickAudioFile() {
    errorMessage = null;
    if (!isTauriRuntime()) return;
    const selected = await pickAudioFileDialog(i18n.t("common.audio_files_filter"));
    if (selected) {
      await handleImportFilePath(selected);
    }
  }

  async function handleImportFilePath(filePath: string) {
    errorMessage = null;
    if (!activePack) return;
    isImporting = true;
    importProgress = 0;
    importFilename = filePath.split(/[/\\]/).pop() ?? filePath;
    liveText = "";
    currentResult = null;
    try {
      const item = await importAudioFile(filePath);
      currentResult = item;
      liveText = item.transcript;
      latestAudioHistoryId = item.id;
      history = [item, ...history.filter((h) => h.id !== item.id)];
    } catch (err) {
      errorMessage = String(err);
    } finally {
      isImporting = false;
      importProgress = 0;
    }
  }

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(i18n.t("result.copied_toast"));
    } catch {
      errorMessage = "Clipboard write failed";
    }
  }

  async function handleExportTxt(text: string) {
    if (!isTauriRuntime()) return;
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
    const target = await pickSaveTextDialog(`komz-${stamp}.txt`);
    if (!target) return;
    try {
      await exportTranscriptFile(target, text);
      showToast(i18n.t("result.exported_toast"));
    } catch (err) {
      errorMessage = String(err);
    }
  }

  function handleNewRecording() {
    currentResult = null;
    liveText = "";
    errorMessage = null;
  }

  async function handleSubmitFeedback(payload: {
    rating: FeedbackRating;
    correctedText: string;
    consentAccepted: boolean;
  }) {
    if (!currentResult) return;
    submittingFeedback = true;
    errorMessage = null;
    try {
      const res = await submitFeedback({
        historyId: currentResult.id,
        rating: payload.rating,
        correctedText: payload.correctedText,
        consentAccepted: payload.consentAccepted,
        locale: getLocaleCode(settings.uiLanguage),
      });
      currentResult = res.historyItem;
      pendingFeedbackCount = res.pendingCount;
      history = history.map((h) => (h.id === res.historyItem.id ? res.historyItem : h));
      feedbackSheetRating = null;

      if (!payload.consentAccepted) {
        showToast(i18n.t("feedback.status.local_saved_title"));
      } else if (res.historyItem.feedbackStatus === "sent") {
        showToast(i18n.t("feedback.status.sent_title"));
      } else if (res.serverUnconfigured) {
        showToast(i18n.t("feedback.status.unconfigured_title"));
      } else if (res.historyItem.feedbackStatus === "queued") {
        showToast(i18n.t("feedback.status.queued_title"));
      } else {
        showToast(i18n.t("errors.feedback_too_large.title"));
      }
    } catch (err) {
      errorMessage = String(err);
    } finally {
      submittingFeedback = false;
    }
  }

  async function handleDownloadPack(packId: string) {
    errorMessage = null;
    downloadingPackId = packId;
    downloadProgress = {
      packId,
      phase: "downloading",
      downloadedBytes: 0,
      totalBytes: catalog.packs.find((p) => p.id === packId)?.downloadSize ?? 0,
      currentFile: "",
      percent: 0,
    };
    try {
      await downloadPack(packId);
      await refreshState();
      availableDiskBytes = await checkDiskSpace();
    } catch (err) {
      const msg = String(err);
      if (msg.toLowerCase().includes("cancel")) {
        showToast(i18n.t("onboarding.downloading.cancelled"));
      } else {
        errorMessage = msg;
      }
    } finally {
      downloadingPackId = null;
      downloadProgress = null;
    }
  }

  async function handleCancelDownload(packId: string) {
    if (!isTauriRuntime()) return;
    await cancelDownload(packId);
  }

  async function handleDeletePack(packId: string) {
    errorMessage = null;
    try {
      installedPacks = await deletePack(packId);
      await refreshState();
    } catch (err) {
      errorMessage = String(err);
    }
  }

  async function handleSetActivePack(packId: string) {
    errorMessage = null;
    switchingPackId = packId;
    try {
      settings = await setActivePack(packId);
      showToast(i18n.t("settings.saved_toast"));
    } catch (err) {
      errorMessage = String(err);
    } finally {
      switchingPackId = null;
    }
  }

  async function handleImportModelFolder() {
    errorMessage = null;
    if (!isTauriRuntime()) return;
    const dir = await pickModelFolderDialog();
    if (!dir) return;
    try {
      await importModelFolder(dir);
      await refreshState();
      showToast(i18n.t("settings.saved_toast"));
    } catch (err) {
      errorMessage = String(err);
    }
  }

  async function handleContinueOnboarding() {
    if (isTauriRuntime()) {
      settings = await updateSettings({ onboardingCompleted: true });
    } else {
      settings = { ...settings, onboardingCompleted: true };
    }
  }

  async function handleRefreshCatalog() {
    if (!isTauriRuntime()) return;
    catalog = await refreshCatalog();
    showToast(i18n.t("settings.saved_toast"));
  }

  async function handleRefreshDevices() {
    if (!isTauriRuntime()) return;
    devices = await listInputDevices();
  }

  async function handleChangeLanguage(uiLanguage: UiLanguage) {
    if (isTauriRuntime()) {
      settings = await updateSettings({ uiLanguage });
    } else {
      settings = { ...settings, uiLanguage };
    }
  }

  async function handleChangeTheme(theme: ThemeMode) {
    if (isTauriRuntime()) {
      settings = await updateSettings({ theme });
    } else {
      settings = { ...settings, theme };
    }
  }

  async function handleChangeInputDevice(inputDevice: string | null) {
    if (isTauriRuntime()) {
      settings = await updateSettings({ inputDevice });
    } else {
      settings = { ...settings, inputDevice };
    }
  }

  async function handleSaveAdvanced(feedbackUrl: string, catalogUrl: string) {
    if (isTauriRuntime()) {
      settings = await updateSettings({ feedbackUrl, catalogUrl });
      catalog = await refreshCatalog();
    } else {
      settings = { ...settings, feedbackUrl, catalogUrl };
    }
    showToast(i18n.t("settings.saved_toast"));
  }

  async function handleRetryFeedbackQueue() {
    if (!isTauriRuntime()) return;
    const report = await retryFeedbackQueue();
    pendingFeedbackCount = report.remaining;
    history = await getHistory();
    if (report.sent.length > 0) {
      showToast(i18n.t("feedback.status.sent_title"));
    } else if (report.unconfigured) {
      showToast(i18n.t("feedback.status.unconfigured_title"));
    }
  }

  async function handleDeleteHistoryItem(id: string) {
    if (isTauriRuntime()) {
      history = await deleteHistoryItem(id);
    } else {
      history = history.filter((h) => h.id !== id);
    }
    if (currentResult?.id === id) {
      currentResult = null;
      liveText = "";
    }
  }

  async function handleClearHistory() {
    if (isTauriRuntime()) {
      await clearHistory();
    }
    history = [];
    currentResult = null;
    liveText = "";
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="app-shell" class:has-sidebar={!showOnboarding} class:onboarding-shell={showOnboarding}>
  {#if !showOnboarding}
    <aside class="sidebar-or-topbar">
      <div class="brand">
        <svg viewBox="0 0 32 32" width="32" height="32" fill="none" aria-hidden="true">
          <rect width="32" height="32" rx="8" fill="var(--komz-color-accent)" />
          <rect
            x="7"
            y="13"
            width="2.8"
            height="6"
            rx="1.4"
            fill="var(--komz-color-text-on-accent)"
          />
          <rect
            x="11.2"
            y="9.5"
            width="2.8"
            height="13"
            rx="1.4"
            fill="var(--komz-color-text-on-accent)"
          />
          <rect
            x="15.4"
            y="6"
            width="2.8"
            height="20"
            rx="1.4"
            fill="var(--komz-color-text-on-accent)"
          />
          <rect
            x="19.6"
            y="9.5"
            width="2.8"
            height="13"
            rx="1.4"
            fill="var(--komz-color-text-on-accent)"
          />
          <rect
            x="23.8"
            y="13"
            width="2.8"
            height="6"
            rx="1.4"
            fill="var(--komz-color-text-on-accent)"
          />
        </svg>
        <div class="brand-text">
          <span class="brand-name">{i18n.t("main.app_name")}</span>
          <span class="badge badge-success offline-inline">
            <svg
              viewBox="0 0 24 24"
              width="14"
              height="14"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
            </svg>
            {i18n.t("main.offline_badge")}
          </span>
        </div>
      </div>

      <nav class="nav-tabs" aria-label="Navigation">
        <button
          type="button"
          class="nav-btn"
          class:active={tab === "transcribe"}
          aria-current={tab === "transcribe" ? "page" : undefined}
          onclick={() => (tab = "transcribe")}
        >
          <span class="nav-label">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="9" y="2" width="6" height="12" rx="3" />
              <path d="M5 10a7 7 0 0 0 14 0" />
              <line x1="12" y1="17" x2="12" y2="21" />
              <line x1="8" y1="21" x2="16" y2="21" />
            </svg>
            <span>{i18n.t("main.nav.record")}</span>
          </span>
        </button>
        <button
          type="button"
          class="nav-btn"
          class:active={tab === "history"}
          aria-current={tab === "history" ? "page" : undefined}
          onclick={() => (tab = "history")}
        >
          <span class="nav-label">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <polyline points="12 7 12 12 15.5 14" />
            </svg>
            <span>{i18n.t("main.nav.history")}</span>
          </span>
          {#if history.length > 0}
            <span class="count-pill">{formatNumber(history.length, i18n.lang)}</span>
          {/if}
        </button>
        <button
          type="button"
          class="nav-btn"
          class:active={tab === "settings"}
          aria-current={tab === "settings" ? "page" : undefined}
          onclick={() => {
            tab = "settings";
            void handleRefreshDevices();
          }}
        >
          <span class="nav-label">
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="3" />
              <path
                d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"
              />
            </svg>
            <span>{i18n.t("main.nav.settings")}</span>
          </span>
        </button>
      </nav>

      <div class="sidebar-footer">
        <span class="badge badge-success offline-pill">
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          </svg>
          <span>{i18n.t("main.offline_badge")}</span>
        </span>
        {#if activePack}
          {@const activeLabel = localizedPackName(activePack, i18n.lang)}
          <span class="active-model-pill" title={activeLabel}>
            {i18n.t("main.active_pack", { packName: activeLabel })}
          </span>
        {/if}
      </div>
    </aside>
  {/if}

  <main class="main-content">
    {#if loading}
      <div class="loading-center" role="status">{i18n.t("common.loading")}</div>
    {:else if showOnboarding}
      <Onboarding
        {i18n}
        {catalog}
        {installedPacks}
        {availableDiskBytes}
        {downloadProgress}
        {downloadingPackId}
        {errorMessage}
        onDownload={handleDownloadPack}
        onCancelDownload={handleCancelDownload}
        onImportFolder={handleImportModelFolder}
        onContinue={handleContinueOnboarding}
      />
    {:else if tab === "transcribe"}
      <TranscribeView
        {i18n}
        {activePack}
        {isStarting}
        {isRecording}
        {isFinalizing}
        {isImporting}
        {importFilename}
        {importProgress}
        {audioLevel}
        {elapsedMs}
        {speechDetected}
        {liveText}
        {currentResult}
        canSubmitFeedbackAudio={currentResult !== null && latestAudioHistoryId === currentResult.id}
        {errorMessage}
        onToggleRecord={handleToggleRecord}
        onImportAudio={handlePickAudioFile}
        onCopy={handleCopy}
        onExportTxt={handleExportTxt}
        onNewRecording={handleNewRecording}
        onOpenFeedback={(rating) => (feedbackSheetRating = rating)}
        onOpenSettings={() => (tab = "settings")}
      />
    {:else if tab === "history"}
      <HistoryView
        {i18n}
        {history}
        onCopy={handleCopy}
        onExportTxt={handleExportTxt}
        onDeleteItem={handleDeleteHistoryItem}
        onClearAll={handleClearHistory}
        onGoRecord={() => (tab = "transcribe")}
      />
    {:else}
      <SettingsView
        {i18n}
        {settings}
        {catalog}
        {installedPacks}
        {devices}
        {pendingFeedbackCount}
        {availableDiskBytes}
        {appVersion}
        {downloadProgress}
        {downloadingPackId}
        {switchingPackId}
        onDownloadPack={handleDownloadPack}
        onCancelDownload={handleCancelDownload}
        onDeletePack={handleDeletePack}
        onSetActivePack={handleSetActivePack}
        onImportModelFolder={handleImportModelFolder}
        onRefreshCatalog={handleRefreshCatalog}
        onRefreshDevices={handleRefreshDevices}
        onChangeLanguage={handleChangeLanguage}
        onChangeTheme={handleChangeTheme}
        onChangeInputDevice={handleChangeInputDevice}
        onSaveAdvanced={handleSaveAdvanced}
        onTestFeedbackUrl={checkFeedbackHealth}
        onRetryFeedbackQueue={handleRetryFeedbackQueue}
        onOpenPrivacy={() => (showPrivacyModal = true)}
      />
    {/if}
  </main>

  {#if isDragOver}
    <div class="drop-overlay" aria-live="polite">
      <div class="drop-card">
        <strong>{i18n.t("import.drop_overlay")}</strong>
        <span>{i18n.t("import.supported_formats")}</span>
      </div>
    </div>
  {/if}

  {#if feedbackSheetRating && currentResult}
    <FeedbackSheet
      {i18n}
      rating={feedbackSheetRating}
      transcript={currentResult.transcript}
      submitting={submittingFeedback}
      onSubmit={handleSubmitFeedback}
      onOpenPrivacy={() => (showPrivacyModal = true)}
      onClose={() => (feedbackSheetRating = null)}
    />
  {/if}

  {#if showPrivacyModal}
    <PrivacyModal
      {i18n}
      {appVersion}
      onClose={() => (showPrivacyModal = false)}
    />
  {/if}

  {#if toastMessage}
    <div class="toast" role="status" aria-live="polite">
      {toastMessage}
    </div>
  {/if}
</div>

<style>
  .app-shell {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
  }

  .app-shell.onboarding-shell {
    height: 100vh;
    overflow: hidden;
  }

  .app-shell.onboarding-shell .main-content {
    min-height: 0;
    padding: var(--komz-space-0);
    overflow: hidden;
  }

  .sidebar-or-topbar {
    position: sticky;
    top: var(--komz-space-0);
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-2) var(--komz-space-4);
    padding: var(--komz-space-3) var(--komz-space-4);
    background: var(--komz-color-surface);
    border-bottom: 1px solid var(--komz-color-border);
  }

  .brand {
    display: flex;
    align-items: center;
    gap: var(--komz-space-3);
    min-width: 0;
  }

  .brand-text {
    display: flex;
    align-items: center;
    gap: var(--komz-space-2);
    min-width: 0;
  }

  .brand-name {
    font-weight: var(--komz-text-title-weight);
    font-size: var(--komz-text-title-size);
    line-height: 1.2;
  }

  .nav-label {
    display: inline-flex;
    align-items: center;
    gap: var(--komz-space-3);
  }

  .sidebar-footer {
    display: none;
  }

  .offline-pill {
    width: 100%;
    justify-content: flex-start;
    padding: var(--komz-space-2) var(--komz-space-3);
    gap: var(--komz-space-2);
  }

  .active-model-pill {
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-text-secondary);
    line-height: var(--komz-text-caption-line-height);
    word-break: break-word;
  }

  .nav-tabs {
    display: flex;
    align-items: center;
    gap: var(--komz-space-1);
  }

  .nav-btn {
    display: inline-flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-2);
    min-height: var(--komz-size-min-touch-target);
    padding: var(--komz-space-2) var(--komz-space-3);
    border-radius: var(--komz-radius-md);
    border: none;
    background: transparent;
    color: var(--komz-color-text-secondary);
    font-weight: var(--komz-text-headline-weight);
    font-size: var(--komz-text-callout-size);
  }

  .nav-btn:hover {
    background: var(--komz-color-surface-variant);
    color: var(--komz-color-text-primary);
  }

  .nav-btn.active {
    background: var(--komz-color-accent-subtle);
    color: var(--komz-color-text-on-accent-subtle);
  }

  .count-pill {
    font-size: var(--komz-text-caption-size);
    padding: var(--komz-space-0) var(--komz-space-2);
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-surface-variant);
    color: var(--komz-color-text-secondary);
  }

  .main-content {
    flex: 1;
    min-width: 0;
    padding: var(--komz-space-5) var(--komz-space-4) var(--komz-space-8);
    display: flex;
    flex-direction: column;
  }

  @media (min-width: 720px) {
    .app-shell.has-sidebar {
      flex-direction: row;
    }

    .app-shell.has-sidebar .sidebar-or-topbar {
      width: 224px;
      flex-shrink: 0;
      height: 100vh;
      flex-direction: column;
      flex-wrap: nowrap;
      align-items: stretch;
      justify-content: flex-start;
      gap: var(--komz-space-5);
      padding: var(--komz-space-5) var(--komz-space-4);
      border-bottom: none;
      border-right: 1px solid var(--komz-color-border);
    }

    .app-shell.has-sidebar .offline-inline {
      display: none;
    }

    .app-shell.has-sidebar .nav-tabs {
      flex-direction: column;
      align-items: stretch;
      gap: var(--komz-space-1);
    }

    .app-shell.has-sidebar .nav-btn {
      width: 100%;
    }

    .app-shell.has-sidebar .sidebar-footer {
      margin-top: auto;
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: var(--komz-space-2);
      padding-top: var(--komz-space-4);
      border-top: 1px solid var(--komz-color-border);
    }

    .app-shell.has-sidebar .main-content {
      padding: var(--komz-space-8) var(--komz-space-8) var(--komz-space-10);
    }
  }

  .loading-center {
    margin: auto;
    color: var(--komz-color-text-secondary);
    font-weight: var(--komz-text-headline-weight);
  }

  .drop-overlay {
    position: fixed;
    inset: var(--komz-space-0);
    z-index: 40;
    background: var(--komz-color-scrim);
    backdrop-filter: blur(3px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--komz-space-6);
    pointer-events: none;
  }

  .drop-card {
    background: var(--komz-color-surface);
    border: 2px dashed var(--komz-color-accent);
    border-radius: var(--komz-radius-xl);
    padding: var(--komz-space-8) var(--komz-space-10);
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
    box-shadow: var(--komz-shadow-lg);
  }

  .drop-card strong {
    font-size: var(--komz-text-headline-size);
    color: var(--komz-color-accent);
  }

  .drop-card span {
    font-size: var(--komz-text-callout-size);
    color: var(--komz-color-text-secondary);
  }

  .toast {
    position: fixed;
    bottom: var(--komz-space-5);
    left: 50%;
    transform: translateX(-50%);
    z-index: 70;
    background: var(--komz-color-text-primary);
    color: var(--komz-color-surface);
    padding: var(--komz-space-3) var(--komz-space-5);
    border-radius: var(--komz-radius-full);
    font-size: var(--komz-text-callout-size);
    font-weight: var(--komz-text-headline-weight);
    box-shadow: var(--komz-shadow-lg);
    max-width: calc(100vw - var(--komz-space-8));
    text-align: center;
  }
</style>
