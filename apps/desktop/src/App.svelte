<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import type { UnlistenFn } from "@tauri-apps/api/event";
  import FeedbackSheet from "./components/FeedbackSheet.svelte";
  import HistoryView from "./components/HistoryView.svelte";
  import Onboarding from "./components/Onboarding.svelte";
  import PrivacyModal from "./components/PrivacyModal.svelte";
  import SettingsView from "./components/SettingsView.svelte";
  import TranscribeView from "./components/TranscribeView.svelte";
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
  import { getLocaleCode, getTranslations } from "./lib/i18n";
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
  let mediaQuery: MediaQueryList | null = null;

  let t = $derived(getTranslations(settings.uiLanguage));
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
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const effective = mode === "system" ? (prefersDark ? "dark" : "light") : mode;
    document.documentElement.dataset.theme = effective;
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
    mediaQuery = window.matchMedia("(prefers-color-scheme: dark)");
    const onSchemeChange = () => applyTheme(settings.theme);
    mediaQuery.addEventListener("change", onSchemeChange);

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
      // Non-Tauri browser preview fallback
      availableDiskBytes = 128 * 1024 * 1024 * 1024;
    }

    loading = false;
  });

  onDestroy(() => {
    for (const u of unlisteners) u();
    if (toastTimer) clearTimeout(toastTimer);
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.code !== "Space") return;
    if (showOnboarding || tab !== "transcribe" || feedbackSheetRating || showPrivacyModal) {
      return;
    }
    const target = event.target as HTMLElement | null;
    if (target) {
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
        return;
      }
      // If a non-record button is focused, let native Space activate that button.
      if (tag === "BUTTON" && !target.classList.contains("record-btn")) {
        return;
      }
    }
    if (!activePack || isFinalizing || isImporting) return;
    event.preventDefault();
    void handleToggleRecord();
  }

  async function handleToggleRecord() {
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
      }
    }
  }

  async function handlePickAudioFile() {
    errorMessage = null;
    if (!isTauriRuntime()) return;
    const selected = await pickAudioFileDialog(t.common.audioFilesFilter);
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
      showToast(t.common.copied);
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
      showToast(t.transcribe.exportedToast);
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
        showToast(t.feedback.statusLocalOnly);
      } else if (res.historyItem.feedbackStatus === "sent") {
        showToast(t.feedback.statusSent);
      } else if (res.serverUnconfigured) {
        showToast(t.feedback.statusUnconfigured);
      } else if (res.historyItem.feedbackStatus === "queued") {
        showToast(t.feedback.statusQueued);
      } else {
        showToast(t.feedback.statusFailed);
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
        showToast(t.onboarding.cancelledMsg);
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
      showToast(t.settings.savedToast);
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
      showToast(t.settings.savedToast);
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
    showToast(t.settings.savedToast);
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
    showToast(t.settings.savedToast);
  }

  async function handleRetryFeedbackQueue() {
    if (!isTauriRuntime()) return;
    const report = await retryFeedbackQueue();
    pendingFeedbackCount = report.remaining;
    history = await getHistory();
    if (report.sent.length > 0) {
      showToast(t.feedback.statusSent);
    } else if (report.unconfigured) {
      showToast(t.feedback.statusUnconfigured);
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

<div class="app-shell">
  <header class="topbar">
    <div class="brand">
      <svg viewBox="0 0 32 32" width="28" height="28" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill="var(--accent)" />
        <rect x="7" y="13" width="2.8" height="6" rx="1.4" fill="white" />
        <rect x="11.2" y="9.5" width="2.8" height="13" rx="1.4" fill="white" />
        <rect x="15.4" y="6" width="2.8" height="20" rx="1.4" fill="white" />
        <rect x="19.6" y="9.5" width="2.8" height="13" rx="1.4" fill="white" />
        <rect x="23.8" y="13" width="2.8" height="6" rx="1.4" fill="white" />
      </svg>
      <div class="brand-text">
        <span class="brand-name">{t.appName}</span>
        {#if activePack && !showOnboarding}
          <span class="active-model-pill" title={activePack.name}>{activePack.name}</span>
        {/if}
      </div>
    </div>

    {#if !showOnboarding}
      <nav class="nav-tabs" aria-label="Navigation">
        <button
          type="button"
          class="nav-btn"
          class:active={tab === "transcribe"}
          aria-current={tab === "transcribe" ? "page" : undefined}
          onclick={() => (tab = "transcribe")}
        >
          {t.nav.transcribe}
        </button>
        <button
          type="button"
          class="nav-btn"
          class:active={tab === "history"}
          aria-current={tab === "history" ? "page" : undefined}
          onclick={() => (tab = "history")}
        >
          {t.nav.history}
          {#if history.length > 0}
            <span class="count-pill">{history.length}</span>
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
          {t.nav.settings}
        </button>
      </nav>
    {/if}
  </header>

  <main class="main-content">
    {#if loading}
      <div class="loading-center" role="status">{t.common.loading}</div>
    {:else if showOnboarding}
      <Onboarding
        {t}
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
        {t}
        lang={settings.uiLanguage}
        {activePack}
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
        {t}
        lang={settings.uiLanguage}
        {history}
        onCopy={handleCopy}
        onExportTxt={handleExportTxt}
        onDeleteItem={handleDeleteHistoryItem}
        onClearAll={handleClearHistory}
      />
    {:else}
      <SettingsView
        {t}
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
        <strong>{t.transcribe.dropOverlayTitle}</strong>
        <span>{t.transcribe.dropOverlaySub}</span>
      </div>
    </div>
  {/if}

  {#if feedbackSheetRating && currentResult}
    <FeedbackSheet
      {t}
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
      {t}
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

  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0.65rem 1rem;
    padding: 0.7rem 1rem;
    background: var(--surface);
    border-bottom: 1px solid var(--border);
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
  }

  .brand-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .brand-name {
    font-weight: 700;
    font-size: 1.05rem;
    line-height: 1.15;
  }

  .active-model-pill {
    font-size: 0.76rem;
    color: var(--text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 210px;
  }

  .nav-tabs {
    display: flex;
    align-items: center;
    gap: 0.25rem;
  }

  .nav-btn {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 40px;
    padding: 0.4rem 0.75rem;
    border-radius: var(--radius-sm);
    border: none;
    background: transparent;
    color: var(--text-muted);
    font-weight: 600;
    font-size: 0.9rem;
  }

  .nav-btn:hover {
    background: var(--surface-alt);
    color: var(--text);
  }

  .nav-btn.active {
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .count-pill {
    font-size: 0.74rem;
    padding: 0.05rem 0.45rem;
    border-radius: 999px;
    background: var(--surface-alt);
    color: var(--text-muted);
  }

  .main-content {
    flex: 1;
    padding: 1.1rem 1rem 2rem;
    display: flex;
    flex-direction: column;
  }

  .loading-center {
    margin: auto;
    color: var(--text-muted);
    font-weight: 600;
  }

  .drop-overlay {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(30, 78, 140, 0.2);
    backdrop-filter: blur(3px);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.5rem;
    pointer-events: none;
  }

  .drop-card {
    background: var(--surface);
    border: 2px dashed var(--accent);
    border-radius: var(--radius-lg);
    padding: 2rem 2.5rem;
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    box-shadow: var(--shadow-md);
  }

  .drop-card strong {
    font-size: 1.15rem;
    color: var(--accent-text);
  }

  .drop-card span {
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .toast {
    position: fixed;
    bottom: 1.25rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 70;
    background: var(--text);
    color: var(--surface);
    padding: 0.65rem 1.15rem;
    border-radius: 999px;
    font-size: 0.9rem;
    font-weight: 600;
    box-shadow: var(--shadow-md);
    max-width: calc(100vw - 2rem);
    text-align: center;
  }
</style>
