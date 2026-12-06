<script lang="ts">
  import { onDestroy, onMount } from "svelte";
  import type { UnlistenFn } from "@tauri-apps/api/event";
  import brandIconUrl from "@design-icon/tauri/128x128@2x.png";
  import FeedbackConsentModal from "./components/FeedbackConsentModal.svelte";
  import HistoryView from "./components/HistoryView.svelte";
  import Icon from "./components/Icon.svelte";
  import Onboarding from "./components/Onboarding.svelte";
  import PrivacyModal from "./components/PrivacyModal.svelte";
  import SettingsView from "./components/SettingsView.svelte";
  import TranscribeView from "./components/TranscribeView.svelte";
  import {
    cancelDownload,
    checkDiskSpace,
    clearHistory,
    deleteHistoryItem,
    deletePack,
    downloadPack,
    exportTranscriptFile,
    getAppState,
    getHistory,
    importAudioFile,
    isTauriRuntime,
    listInputDevices,
    onAudioLevel,
    onDownloadProgress,
    onFeedbackQueueUpdated,
    onImportProgress,
    onLiveTranscript,
    onTranscriptSegment,
    onWindowFileDrop,
    pickAudioFileDialog,
    pickSaveTextDialog,
    refreshCatalog,
    retryFeedbackQueue,
    setActivePack,
    startRecording,
    stopRecording,
    submitFeedback,
    updateSettings,
  } from "./lib/api";
  import { createTranslator, detectInitialLanguage, getLocaleCode } from "./lib/i18n";
  import {
    applyLiveTranscriptEvent,
    EMPTY_LIVE_TRANSCRIPT,
    type LiveTranscriptState,
  } from "./lib/liveTranscript";
  import {
    DEFAULT_FEEDBACK_URL,
    FALLBACK_CATALOG,
    findAvailableVoiceUpdate,
  } from "./lib/models";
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

  const initialDetectedLanguage: UiLanguage =
    typeof navigator !== "undefined"
      ? detectInitialLanguage(navigator.languages?.length ? navigator.languages : navigator.language)
      : "fr";

  let loading = $state(true);
  let tab = $state<Tab>("transcribe");
  let settings = $state<AppSettings>({
    activePackId: null,
    uiLanguage: initialDetectedLanguage,
    uiLanguageExplicit: false,
    theme: "system",
    inputDevice: null,
    feedbackUrl: DEFAULT_FEEDBACK_URL,
    catalogUrl: "",
    onboardingCompleted: false,
    feedbackConsentAccepted: false,
    feedbackConsentAcceptedAt: null,
    telemetryEnabled: true,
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
  let liveTranscript = $state<LiveTranscriptState>({ ...EMPTY_LIVE_TRANSCRIPT });
  let importLiveText = $state("");
  let currentResult = $state<HistoryItem | null>(null);
  let latestAudioHistoryId = $state<string | null>(null);
  let isDragOver = $state(false);

  // Downloads, OTA updates & feedback state
  let downloadingPackId = $state<string | null>(null);
  let downloadProgress = $state<DownloadProgress | null>(null);
  let switchingPackId = $state<string | null>(null);
  let dismissedUpdatePackId = $state<string | null>(null);
  let pendingConsentAction = $state<{ item: HistoryItem; rating: FeedbackRating } | null>(null);
  let submittingFeedback = $state(false);
  let badFollowupItemId = $state<string | null>(null);
  let correctionSentItemId = $state<string | null>(null);
  let showPrivacyModal = $state(false);

  let errorMessage = $state<string | null>(null);
  let toastMessage = $state<string | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | null = null;

  const unlisteners: UnlistenFn[] = [];

  let i18n = $derived(createTranslator(settings.uiLanguage));
  let skyTheme = $derived<"light" | "dark" | "auto">(
    settings.theme === "system" ? "auto" : settings.theme,
  );
  let activePack = $derived(
    installedPacks.find((p) => p.id === settings.activePackId) ??
      installedPacks[0] ??
      null,
  );
  let availableUpdate = $derived(findAvailableVoiceUpdate(catalog, installedPacks, activePack));
  let visibleBannerUpdate = $derived(
    availableUpdate && dismissedUpdatePackId !== availableUpdate.targetPack.id
      ? availableUpdate
      : null,
  );
  let showOnboarding = $derived(!settings.onboardingCompleted);

  function showToast(msg: string) {
    toastMessage = msg;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastMessage = null;
    }, 2500);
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

  async function silentRefreshCatalog() {
    if (!isTauriRuntime()) return;
    try {
      catalog = await refreshCatalog();
    } catch {
      // Offline or unreachable catalog: keep cached/embedded catalog silently.
    }
  }

  onMount(async () => {
    if (isTauriRuntime()) {
      try {
        await refreshState();
        // On first launch (before the user explicitly picked a language or completed onboarding),
        // align the UI language with the system locale (br* -> br, fr* -> fr, else en).
        if (!settings.uiLanguageExplicit && !settings.onboardingCompleted) {
          const detected = detectInitialLanguage(
            typeof navigator !== "undefined"
              ? navigator.languages?.length
                ? navigator.languages
                : navigator.language
              : null,
          );
          if (detected !== settings.uiLanguage) {
            settings = await updateSettings({ uiLanguage: detected });
          }
        }
        unlisteners.push(
          await onAudioLevel((ev) => {
            if (isRecording || isStarting) {
              audioLevel = ev.level;
              elapsedMs = ev.elapsedMs;
              speechDetected = ev.speechDetected;
            }
          }),
          await onLiveTranscript((ev) => {
            if (isRecording || isFinalizing || isStarting) {
              liveTranscript = applyLiveTranscriptEvent(liveTranscript, ev);
            }
          }),
          await onTranscriptSegment((ev) => {
            if (isImporting) {
              importLiveText = ev.fullText;
            }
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
    // Silently check remote OTA catalog after startup without blocking UI.
    void silentRefreshCatalog();
  });

  onDestroy(() => {
    for (const u of unlisteners) u();
    if (toastTimer) clearTimeout(toastTimer);
  });

  function handleWindowKeydown(event: KeyboardEvent) {
    if (event.code !== "Space" || event.repeat) return;
    if (showOnboarding || tab !== "transcribe" || pendingConsentAction || showPrivacyModal) {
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
        liveTranscript = { committedText: item.transcript, provisionalText: "" };
        latestAudioHistoryId = item.id;
        badFollowupItemId = null;
        correctionSentItemId = null;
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
      badFollowupItemId = null;
      correctionSentItemId = null;
      liveTranscript = { ...EMPTY_LIVE_TRANSCRIPT };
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
    importLiveText = "";
    currentResult = null;
    badFollowupItemId = null;
    correctionSentItemId = null;
    try {
      const item = await importAudioFile(filePath);
      currentResult = item;
      importLiveText = item.transcript;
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
    badFollowupItemId = null;
    correctionSentItemId = null;
    liveTranscript = { ...EMPTY_LIVE_TRANSCRIPT };
    importLiveText = "";
    errorMessage = null;
  }

  async function sendFeedbackNow(
    item: HistoryItem,
    rating: FeedbackRating,
    correctedText: string | null,
  ) {
    if (!settings.feedbackConsentAccepted) return;
    submittingFeedback = true;
    errorMessage = null;
    try {
      const res = await submitFeedback({
        historyId: item.id,
        rating,
        correctedText,
        consentAccepted: true,
        locale: getLocaleCode(settings.uiLanguage),
      });
      if (currentResult?.id === res.historyItem.id) {
        currentResult = res.historyItem;
      }
      pendingFeedbackCount = res.pendingCount;
      history = history.map((h) => (h.id === res.historyItem.id ? res.historyItem : h));

      if (correctedText !== null) {
        badFollowupItemId = null;
        correctionSentItemId = item.id;
        showToast(i18n.t("feedback.correction_sent"));
      } else if (rating === "good") {
        badFollowupItemId = null;
        correctionSentItemId = null;
        showToast(i18n.t("feedback.thanks"));
      } else {
        // Negative feedback is already sent; show non-blocking optional correction prompt.
        badFollowupItemId = item.id;
        correctionSentItemId = null;
      }
    } catch (err) {
      errorMessage = String(err);
    } finally {
      submittingFeedback = false;
    }
  }

  function handleRateFeedback(item: HistoryItem, rating: FeedbackRating) {
    if (submittingFeedback) return;
    if (!settings.feedbackConsentAccepted) {
      pendingConsentAction = { item, rating };
      return;
    }
    void sendFeedbackNow(item, rating, null);
  }

  async function handleAcceptConsentAndSend() {
    const action = pendingConsentAction;
    if (!action) return;
    submittingFeedback = true;
    try {
      if (isTauriRuntime()) {
        settings = await updateSettings({ feedbackConsentAccepted: true });
      } else {
        settings = {
          ...settings,
          feedbackConsentAccepted: true,
          feedbackConsentAcceptedAt: new Date().toISOString(),
        };
      }
      pendingConsentAction = null;
    } catch (err) {
      submittingFeedback = false;
      errorMessage = String(err);
      return;
    }
    await sendFeedbackNow(action.item, action.rating, null);
  }

  function handleDeclineConsent() {
    pendingConsentAction = null;
  }

  function handleSubmitCorrection(item: HistoryItem, correctedText: string) {
    if (!settings.feedbackConsentAccepted || submittingFeedback) return;
    void sendFeedbackNow(item, "bad", correctedText);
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
      dismissedUpdatePackId = null;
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

  async function handleRefreshDiskSpace(): Promise<number> {
    if (!isTauriRuntime()) return availableDiskBytes;
    const fresh = await checkDiskSpace();
    availableDiskBytes = fresh;
    return fresh;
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
    dismissedUpdatePackId = null;
    if (findAvailableVoiceUpdate(catalog, installedPacks, activePack)) {
      showToast(i18n.t("models.update_available_badge"));
    } else {
      showToast(i18n.t("models.up_to_date_toast"));
    }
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

  async function handleToggleFeedbackConsent(accepted: boolean) {
    if (isTauriRuntime()) {
      settings = await updateSettings({ feedbackConsentAccepted: accepted });
    } else {
      settings = {
        ...settings,
        feedbackConsentAccepted: accepted,
        feedbackConsentAcceptedAt: accepted ? new Date().toISOString() : null,
      };
    }
    showToast(i18n.t("settings.saved_toast"));
  }

  async function handleToggleTelemetry(enabled: boolean) {
    if (isTauriRuntime()) {
      settings = await updateSettings({ telemetryEnabled: enabled });
    } else {
      settings = {
        ...settings,
        telemetryEnabled: enabled,
      };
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
      badFollowupItemId = null;
      correctionSentItemId = null;
      liveTranscript = { ...EMPTY_LIVE_TRANSCRIPT };
      importLiveText = "";
    }
  }

  async function handleClearHistory() {
    if (isTauriRuntime()) {
      await clearHistory();
    }
    history = [];
    currentResult = null;
    badFollowupItemId = null;
    correctionSentItemId = null;
    liveTranscript = { ...EMPTY_LIVE_TRANSCRIPT };
    importLiveText = "";
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="app-shell" class:with-nav={!showOnboarding} class:onboarding-mode={showOnboarding}>
  {#if !showOnboarding}
    <aside class="desktop-sidebar" aria-label="Navigation">
      <div class="brand-lockup">
        <img class="brand-icon" src={brandIconUrl} alt="" width="26" height="26" />
        <span class="brand-name">{i18n.t("main.app_name")}</span>
      </div>

      <nav class="nav-tabs sidebar-nav" aria-label="Navigation">
        <button
          type="button"
          class="sidebar-item"
          class:active={tab === "transcribe"}
          aria-current={tab === "transcribe" ? "page" : undefined}
          onclick={() => (tab = "transcribe")}
        >
          <Icon name={tab === "transcribe" ? "microphone-fill" : "microphone"} size={22} />
          <span>{i18n.t("main.nav.record")}</span>
        </button>
        <button
          type="button"
          class="sidebar-item"
          class:active={tab === "history"}
          aria-current={tab === "history" ? "page" : undefined}
          onclick={() => (tab = "history")}
        >
          <Icon
            name={tab === "history" ? "clock-counter-clockwise-fill" : "clock-counter-clockwise"}
            size={22}
          />
          <span>{i18n.t("main.nav.history")}</span>
        </button>
        <button
          type="button"
          class="sidebar-item"
          class:active={tab === "settings"}
          aria-current={tab === "settings" ? "page" : undefined}
          onclick={() => {
            tab = "settings";
            void handleRefreshDevices();
          }}
        >
          <Icon name={tab === "settings" ? "gear-six-fill" : "gear-six"} size={22} />
          <span>{i18n.t("main.nav.settings")}</span>
        </button>
      </nav>
    </aside>
  {/if}

  <div class="shell-body">
    {#if !showOnboarding}
      <header class="mobile-topbar">
        <div class="brand-lockup">
          <img class="brand-icon" src={brandIconUrl} alt="" width="26" height="26" />
          <span class="brand-name">{i18n.t("main.app_name")}</span>
        </div>
      </header>
    {/if}

    <main class="main-content">
      {#if loading}
        <div class="loading-center" role="status">{i18n.t("common.loading")}</div>
      {:else if showOnboarding}
        <Onboarding
          {i18n}
          {skyTheme}
          {catalog}
          {installedPacks}
          {availableDiskBytes}
          {downloadProgress}
          {downloadingPackId}
          {errorMessage}
          onDownload={handleDownloadPack}
          onCancelDownload={handleCancelDownload}
          onContinue={handleContinueOnboarding}
          onRefreshDiskSpace={handleRefreshDiskSpace}
          onClearError={() => (errorMessage = null)}
        />
      {:else if tab === "transcribe"}
        <TranscribeView
          {i18n}
          {skyTheme}
          {activePack}
          availableUpdate={visibleBannerUpdate}
          {downloadingPackId}
          {downloadProgress}
          {isStarting}
          {isRecording}
          {isFinalizing}
          {isImporting}
          {importFilename}
          {importProgress}
          {audioLevel}
          {elapsedMs}
          {speechDetected}
          committedText={liveTranscript.committedText}
          provisionalText={liveTranscript.provisionalText}
          {importLiveText}
          {currentResult}
          canSubmitFeedbackAudio={currentResult !== null && latestAudioHistoryId === currentResult.id}
          {submittingFeedback}
          showBadFollowup={currentResult !== null && badFollowupItemId === currentResult.id}
          correctionSent={currentResult !== null && correctionSentItemId === currentResult.id}
          {errorMessage}
          onToggleRecord={handleToggleRecord}
          onImportAudio={handlePickAudioFile}
          onCopy={handleCopy}
          onExportTxt={handleExportTxt}
          onNewRecording={handleNewRecording}
          onRateFeedback={(rating) => {
            if (currentResult) handleRateFeedback(currentResult, rating);
          }}
          onSubmitCorrection={(text) => {
            if (currentResult) handleSubmitCorrection(currentResult, text);
          }}
          onDismissFollowup={() => (badFollowupItemId = null)}
          onUpdateVoice={handleDownloadPack}
          onDismissUpdate={() => {
            if (availableUpdate) dismissedUpdatePackId = availableUpdate.targetPack.id;
          }}
          onOpenSettings={() => (tab = "settings")}
          onClearError={() => (errorMessage = null)}
        />
      {:else if tab === "history"}
        <HistoryView
          {i18n}
          {history}
          {latestAudioHistoryId}
          {submittingFeedback}
          {badFollowupItemId}
          {correctionSentItemId}
          onCopy={handleCopy}
          onExportTxt={handleExportTxt}
          onDeleteItem={handleDeleteHistoryItem}
          onClearAll={handleClearHistory}
          onGoRecord={() => (tab = "transcribe")}
          onRateFeedback={handleRateFeedback}
          onSubmitCorrection={handleSubmitCorrection}
          onDismissFollowup={() => (badFollowupItemId = null)}
        />
      {:else}
        <SettingsView
          {i18n}
          {settings}
          {catalog}
          {installedPacks}
          {availableUpdate}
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
          onRefreshCatalog={handleRefreshCatalog}
          onRefreshDevices={handleRefreshDevices}
          onChangeLanguage={handleChangeLanguage}
          onChangeTheme={handleChangeTheme}
          onChangeInputDevice={handleChangeInputDevice}
          onToggleFeedbackConsent={handleToggleFeedbackConsent}
          onToggleTelemetry={handleToggleTelemetry}
          onCopyClientId={handleCopy}
          onRetryFeedbackQueue={handleRetryFeedbackQueue}
        />
      {/if}
    </main>

    {#if !showOnboarding}
      <nav class="mobile-tabbar" aria-label="Navigation">
        <button
          type="button"
          class="tab-item"
          class:active={tab === "transcribe"}
          aria-current={tab === "transcribe" ? "page" : undefined}
          onclick={() => (tab = "transcribe")}
        >
          <Icon name={tab === "transcribe" ? "microphone-fill" : "microphone"} size={22} />
          <span>{i18n.t("main.nav.record")}</span>
        </button>
        <button
          type="button"
          class="tab-item"
          class:active={tab === "history"}
          aria-current={tab === "history" ? "page" : undefined}
          onclick={() => (tab = "history")}
        >
          <Icon
            name={tab === "history" ? "clock-counter-clockwise-fill" : "clock-counter-clockwise"}
            size={22}
          />
          <span>{i18n.t("main.nav.history")}</span>
        </button>
        <button
          type="button"
          class="tab-item"
          class:active={tab === "settings"}
          aria-current={tab === "settings" ? "page" : undefined}
          onclick={() => {
            tab = "settings";
            void handleRefreshDevices();
          }}
        >
          <Icon name={tab === "settings" ? "gear-six-fill" : "gear-six"} size={22} />
          <span>{i18n.t("main.nav.settings")}</span>
        </button>
      </nav>
    {/if}
  </div>

  {#if isDragOver}
    <div class="drop-overlay" aria-live="polite">
      <div class="drop-card">
        <div class="icon-circle sea">
          <Icon name="file-arrow-up" size={26} />
        </div>
        <strong class="t-headline">{i18n.t("import.drop_overlay")}</strong>
        <span class="t-caption text-secondary">{i18n.t("import.supported_formats")}</span>
      </div>
    </div>
  {/if}

  {#if pendingConsentAction}
    <FeedbackConsentModal
      {i18n}
      busy={submittingFeedback}
      onAccept={handleAcceptConsentAndSend}
      onDecline={handleDeclineConsent}
      onOpenPrivacy={() => (showPrivacyModal = true)}
    />
  {/if}

  {#if showPrivacyModal}
    <PrivacyModal {i18n} onClose={() => (showPrivacyModal = false)} />
  {/if}

  {#if toastMessage}
    <div class="toast" role="status" aria-live="polite">
      {toastMessage}
    </div>
  {/if}
</div>

<style>
  .app-shell {
    display: flex;
    flex-direction: column;
    height: 100vh;
    min-height: 100vh;
    background: var(--komz-color-background);
    position: relative;
  }

  .desktop-sidebar {
    display: none;
  }

  .mobile-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 24px 8px;
    background: var(--komz-color-background);
    flex-shrink: 0;
  }

  .brand-lockup {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    padding: 0 6px;
  }

  .brand-icon {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    display: block;
    flex-shrink: 0;
  }

  .brand-name {
    font-size: 22px;
    line-height: 26px;
    font-weight: 640;
    letter-spacing: -0.035em;
    color: var(--komz-color-text-primary);
  }

  .shell-body {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .main-content {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 16px 24px 24px;
    display: flex;
    flex-direction: column;
  }

  .app-shell.onboarding-mode .main-content {
    padding: 0;
    overflow: hidden;
  }

  .mobile-tabbar {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    background: var(--komz-color-background);
    border-top: 1px solid var(--komz-color-border);
    padding: 8px 16px 14px;
    flex-shrink: 0;
  }

  .tab-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-width: 0;
    min-height: var(--komz-size-min-touch-target);
    padding: 4px 6px;
    border: none;
    background: transparent;
    color: var(--komz-color-text-secondary);
    font-size: 12px;
    line-height: 16px;
    font-weight: 500;
    white-space: nowrap;
  }

  .tab-item.active {
    color: var(--komz-color-text-primary);
    font-weight: 600;
  }

  @media (min-width: 720px) {
    .app-shell.with-nav {
      flex-direction: row;
    }

    .mobile-topbar,
    .mobile-tabbar {
      display: none;
    }

    .desktop-sidebar {
      display: flex;
      flex-direction: column;
      width: 212px;
      flex-shrink: 0;
      background: var(--komz-color-surface);
      padding: 28px 16px 24px;
      gap: 28px;
    }

    .sidebar-nav {
      display: flex;
      flex-direction: column;
      gap: 4px;
      flex: 1;
    }

    .sidebar-item {
      display: flex;
      align-items: center;
      gap: 12px;
      min-height: 44px;
      padding: 0 14px;
      border: none;
      border-radius: var(--komz-radius-sm);
      background: transparent;
      color: var(--komz-color-text-secondary);
      font-size: var(--komz-text-callout-size);
      line-height: var(--komz-text-callout-line-height);
      font-weight: 500;
      text-align: left;
      white-space: nowrap;
      transition:
        background-color var(--komz-duration-fast) var(--komz-easing-standard),
        color var(--komz-duration-fast) var(--komz-easing-standard);
    }

    .sidebar-item:hover {
      background: var(--komz-color-surface-variant);
      color: var(--komz-color-text-primary);
    }

    .sidebar-item.active {
      background: var(--komz-color-surface-variant);
      color: var(--komz-color-text-primary);
      font-weight: 600;
    }

    .main-content {
      padding: 36px 48px 36px;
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
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--komz-space-6);
    pointer-events: none;
  }

  .drop-card {
    background: var(--komz-color-surface);
    border-radius: var(--komz-radius-lg);
    padding: var(--komz-space-8) var(--komz-space-10);
    text-align: center;
    display: flex;
    flex-direction: column;
    gap: 10px;
    box-shadow: var(--komz-shadow-lg);
  }

  .toast {
    position: fixed;
    bottom: var(--komz-space-6);
    left: 50%;
    transform: translateX(-50%);
    z-index: 70;
    background: var(--komz-color-accent);
    color: var(--komz-color-text-on-accent);
    padding: 10px 20px;
    border-radius: var(--komz-radius-full);
    font-size: var(--komz-text-callout-size);
    font-weight: 600;
    box-shadow: var(--komz-shadow-md);
    max-width: calc(100vw - var(--komz-space-8));
    text-align: center;
  }
</style>
