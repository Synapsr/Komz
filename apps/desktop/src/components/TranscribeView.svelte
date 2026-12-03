<script lang="ts">
  import { formatDuration, formatPercent, formatRelativeDay } from "../lib/format";
  import type { Translator } from "../lib/i18n";
  import type { FeedbackRating, HistoryItem, InstalledPack } from "../lib/types";
  import Icon from "./Icon.svelte";
  import KomzSky from "./KomzSky.svelte";

  interface Props {
    i18n: Translator;
    skyTheme: "light" | "dark" | "auto";
    activePack: InstalledPack | null;
    isStarting: boolean;
    isRecording: boolean;
    isFinalizing: boolean;
    isImporting: boolean;
    importFilename: string;
    importProgress: number;
    audioLevel: number;
    elapsedMs: number;
    speechDetected: boolean;
    liveText: string;
    currentResult: HistoryItem | null;
    canSubmitFeedbackAudio: boolean;
    errorMessage: string | null;
    onToggleRecord: () => void;
    onImportAudio: () => void;
    onCancelImport?: () => void;
    onCopy: (text: string) => void;
    onExportTxt: (text: string) => void;
    onNewRecording: () => void;
    onOpenFeedback: (rating: FeedbackRating) => void;
    onOpenSettings: () => void;
    onClearError?: () => void;
  }

  let {
    i18n,
    skyTheme,
    activePack,
    isStarting,
    isRecording,
    isFinalizing,
    isImporting,
    importFilename,
    importProgress,
    audioLevel,
    elapsedMs,
    speechDetected,
    liveText,
    currentResult,
    canSubmitFeedbackAudio,
    errorMessage,
    onToggleRecord,
    onImportAudio,
    onCancelImport,
    onCopy,
    onExportTxt,
    onNewRecording,
    onOpenFeedback,
    onOpenSettings,
    onClearError,
  }: Props = $props();

  let busy = $derived(isStarting || isFinalizing || isImporting);
  let showResultView = $derived(
    currentResult !== null && !isRecording && !isFinalizing && !isImporting && !isStarting,
  );

  // Split "Espace ou déposez un fichier audio" / "Space or drop an audio file" so the keycap renders cleanly
  let shortcutParts = $derived.by(() => {
    const raw = i18n.t("main.idle.desktop_shortcut");
    const spaceIdx = raw.indexOf(" ");
    if (spaceIdx <= 0) return { keycap: raw, rest: "" };
    return { keycap: raw.slice(0, spaceIdx), rest: raw.slice(spaceIdx + 1) };
  });

  // 19-bar symmetric sea-glass waveform matching Komz v2 recording mockup
  const WAVE_PROFILE = [
    0.18, 0.22, 0.36, 0.62, 0.48, 0.74, 0.88, 0.66, 0.96, 0.72, 0.92, 0.64, 0.82, 0.56, 0.68,
    0.42, 0.32, 0.22, 0.18,
  ];
  let waveBars = $derived(
    WAVE_PROFILE.map((shape, i) => {
      const isEdge = i < 2 || i >= WAVE_PROFILE.length - 2;
      const pulse = Math.max(0.14, Math.min(1, audioLevel * 1.15 + (speechDetected ? 0.14 : 0)));
      const heightPx = isEdge
        ? Math.max(6, Math.round(shape * 42))
        : Math.max(8, Math.round(shape * (0.35 + pulse * 0.65) * 44));
      return {
        heightPx,
        live: !isEdge && (audioLevel > 0.04 || speechDetected),
      };
    }),
  );

  let errorKind = $derived.by(() => {
    if (!errorMessage) return null;
    const lower = errorMessage.toLowerCase();
    if (lower.includes("mic") || lower.includes("permission") || lower.includes("input device")) {
      return "mic_denied" as const;
    }
    if (lower.includes("unsupported") || lower.includes("decode") || lower.includes("format")) {
      return "unsupported_file" as const;
    }
    if (lower.includes("model") || lower.includes("pack")) {
      return "model_load_failed" as const;
    }
    return "generic" as const;
  });
</script>

<section
  class="transcribe-view"
  class:is-centered={!activePack || errorKind !== null || (!showResultView && !isRecording && !isFinalizing)}
  aria-label={i18n.t("main.nav.record")}
>
  {#if !activePack}
    <div class="center-card">
      <div class="icon-circle neutral">
        <Icon name="warning-circle" size={26} />
      </div>
      <div class="stack-sm">
        <h1 class="t-title">{i18n.t("settings.no_model.title")}</h1>
        <p class="t-body text-secondary">{i18n.t("settings.no_model.body")}</p>
      </div>
      <div class="center-actions">
        <button type="button" class="btn btn-primary" onclick={onOpenSettings}>
          {i18n.t("settings.no_model.cta")}
        </button>
      </div>
    </div>
  {:else if errorKind !== null && !isRecording && !isFinalizing && !isImporting}
    <div class="center-card" role="alert">
      <div class="icon-circle danger">
        <Icon
          name={errorKind === "mic_denied"
            ? "microphone-slash"
            : errorKind === "unsupported_file"
              ? "file-x"
              : "warning-circle"}
          size={26}
        />
      </div>
      <div class="stack-sm">
        <h1 class="t-title">
          {#if errorKind === "mic_denied"}
            {i18n.t("errors.mic_denied.title")}
          {:else if errorKind === "unsupported_file"}
            {i18n.t("errors.unsupported_file.title")}
          {:else if errorKind === "model_load_failed"}
            {i18n.t("errors.model_load_failed.title")}
          {:else}
            {i18n.t("errors.model_load_failed.title")}
          {/if}
        </h1>
        <p class="t-body text-secondary">
          {#if errorKind === "mic_denied"}
            {i18n.t("errors.mic_denied.body")}
          {:else if errorKind === "unsupported_file"}
            {i18n.t("errors.unsupported_file.body")}
          {:else if errorKind === "model_load_failed"}
            {i18n.t("errors.model_load_failed.body")}
          {:else}
            {errorMessage}
          {/if}
        </p>
      </div>
      <div class="btn-row">
        <button type="button" class="btn btn-secondary" onclick={() => onClearError?.()}>
          {i18n.t("errors.dismiss")}
        </button>
        {#if errorKind === "unsupported_file"}
          <button
            type="button"
            class="btn btn-primary"
            onclick={() => {
              onClearError?.();
              onImportAudio();
            }}
          >
            {i18n.t("errors.unsupported_file.action")}
          </button>
        {:else if errorKind === "mic_denied" || errorKind === "model_load_failed"}
          <button
            type="button"
            class="btn btn-primary"
            onclick={() => {
              onClearError?.();
              onOpenSettings();
            }}
          >
            {errorKind === "mic_denied"
              ? i18n.t("errors.mic_denied.action")
              : i18n.t("errors.model_load_failed.action")}
          </button>
        {/if}
      </div>
    </div>
  {:else if isRecording || isFinalizing}
    <!-- Active Recording Screen (v2: live dot + tabular timer, borderless editorial text, 19-bar sea-glass waveform, Komz Sky halo + Stop orb) -->
    <div class="recording-screen">
      <div class="rec-header">
        <span class="live-dot" aria-hidden="true"></span>
        <div
          class="timer-display"
          aria-label={i18n.t("a11y.recording_timer", {
            duration: formatDuration(elapsedMs, i18n.lang),
          })}
        >
          {formatDuration(elapsedMs, i18n.lang)}
        </div>
      </div>

      <div class="live-transcript-area" aria-live="polite">
        {#if liveText}
          <p class="t-transcript">
            {liveText}<span class="live-cursor" aria-hidden="true"></span>
          </p>
        {:else}
          <p class="t-transcript text-secondary">
            {isFinalizing
              ? i18n.t("recording.status.finalizing")
              : i18n.t("recording.live_placeholder")}
          </p>
        {/if}
      </div>

      <div class="rec-controls">
        <div
          class="waveform"
          role="meter"
          aria-label={i18n.t("a11y.level_meter")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(audioLevel * 100)}
        >
          {#each waveBars as bar}
            <span
              class="wave-bar"
              class:live={bar.live}
              style:height={`${bar.heightPx}px`}
            ></span>
          {/each}
        </div>

        <div class="sea-halo">
          <div
            class="sea-halo-layer"
            style:transform={`scale(${1 + Math.min(0.14, audioLevel * 0.14)})`}
            aria-hidden="true"
          >
            <KomzSky theme={skyTheme} variant="halo" intensity={audioLevel} />
          </div>
          <button
            type="button"
            class="record-btn stop-btn"
            disabled={isFinalizing}
            aria-pressed="true"
            aria-label={isFinalizing
              ? i18n.t("a11y.record_button_processing")
              : i18n.t("a11y.record_button_stop")}
            onclick={onToggleRecord}
          >
            {#if isFinalizing}
              <span class="stop-spinner" aria-hidden="true"></span>
            {:else}
              <span class="stop-square" aria-hidden="true"></span>
            {/if}
          </button>
        </div>
      </div>
    </div>
  {:else if isImporting}
    <!-- Importing Progress Screen -->
    <div class="center-card import-screen">
      <div class="icon-circle sea">
        <Icon name="file-arrow-up" size={26} />
      </div>
      <div class="stack-sm">
        <p class="t-caption text-secondary">
          {i18n.t("import.file_label", { fileName: importFilename })}
        </p>
        <h1 class="t-title">
          {i18n.t("import.progress", {
            percent: formatPercent(importProgress * 100, i18n.lang),
          })}
        </h1>
      </div>
      <div class="progress-track">
        <div
          class="progress-fill"
          style:width={`${Math.max(4, Math.min(100, importProgress * 100))}%`}
        ></div>
      </div>
      {#if liveText}
        <p class="t-body text-secondary import-preview">{liveText}</p>
      {/if}
      {#if onCancelImport}
        <div class="center-actions">
          <button type="button" class="btn btn-secondary" onclick={onCancelImport}>
            {i18n.t("import.cancel")}
          </button>
        </div>
      {/if}
    </div>
  {:else if showResultView && currentResult}
    <!-- Result Screen (v2: borderless editorial text is the page, Copier pill + Share icon, inline Bonne transcription ? strip) -->
    <div class="result-screen">
      <div class="result-topbar">
        <span class="t-callout text-secondary">
          {formatRelativeDay(currentResult.createdAt, i18n.lang)} · {formatDuration(
            currentResult.durationMs,
            i18n.lang,
          )}
        </span>
        <button type="button" class="btn btn-quiet-ink new-btn" onclick={onNewRecording}>
          <Icon name="plus" size={18} />
          <span>{i18n.t("result.new_short")}</span>
        </button>
      </div>

      <div class="result-body" aria-live="polite">
        {#if currentResult.transcript}
          <p class="t-transcript">{currentResult.transcript}</p>
        {:else}
          <p class="t-transcript text-secondary">{i18n.t("result.empty_speech")}</p>
        {/if}
      </div>

      <div class="result-footer">
        <div class="result-actions">
          <button
            type="button"
            class="btn btn-primary copy-pill"
            disabled={!currentResult.transcript}
            aria-label={i18n.t("a11y.copy_transcript")}
            onclick={() => onCopy(currentResult.transcript)}
          >
            <Icon name="copy" size={19} />
            <span>{i18n.t("result.copy")}</span>
          </button>
          <button
            type="button"
            class="icon-btn"
            disabled={!currentResult.transcript}
            title={i18n.t("result.export_txt")}
            aria-label={i18n.t("a11y.share_transcript")}
            onclick={() => onExportTxt(currentResult.transcript)}
          >
            <Icon name="export" size={20} />
          </button>
        </div>

        {#if currentResult.transcript}
          <div class="feedback-inline">
            <span class="t-callout text-secondary">{i18n.t("feedback.prompt")}</span>
            <div class="feedback-buttons">
              <button
                type="button"
                class="icon-btn-sm"
                class:rated={currentResult.rating === "good"}
                disabled={!canSubmitFeedbackAudio && currentResult.feedbackStatus === "none"}
                aria-label={i18n.t("a11y.feedback_good")}
                onclick={() => onOpenFeedback("good")}
              >
                <Icon name="thumbs-up" size={20} />
              </button>
              <button
                type="button"
                class="icon-btn-sm"
                class:rated={currentResult.rating === "bad"}
                disabled={!canSubmitFeedbackAudio && currentResult.feedbackStatus === "none"}
                aria-label={i18n.t("a11y.feedback_bad")}
                onclick={() => onOpenFeedback("bad")}
              >
                <Icon name="thumbs-down" size={20} />
              </button>
            </div>
          </div>
        {/if}
      </div>
    </div>
  {:else}
    <!-- Main Idle Screen (v2: 104px monochrome Record button in subtle 144px ring + Appuyez pour parler + desktop Espace hint + Importer un fichier) -->
    <div class="idle-stage">
      <div class="record-ring-idle">
        <button
          type="button"
          class="record-btn record-btn-idle"
          disabled={busy}
          aria-pressed="false"
          aria-label={isStarting
            ? i18n.t("a11y.record_button_processing")
            : i18n.t("a11y.record_button_start")}
          onclick={onToggleRecord}
        >
          <Icon name="microphone-fill" size={34} />
        </button>
      </div>

      <div class="idle-copy">
        <p class="t-callout text-secondary">{i18n.t("main.idle.hint")}</p>
        <div class="desktop-shortcut">
          <span class="kbd">{shortcutParts.keycap}</span>
          {#if shortcutParts.rest}
            <span class="t-caption text-secondary">{shortcutParts.rest}</span>
          {/if}
        </div>
      </div>

      <button
        type="button"
        class="btn btn-secondary import-pill"
        disabled={busy}
        aria-label={i18n.t("a11y.import_audio")}
        onclick={onImportAudio}
      >
        <Icon name="file-arrow-up" size={19} />
        <span>{i18n.t("main.import_button")}</span>
      </button>
    </div>
  {/if}
</section>

<style>
  .transcribe-view {
    flex: 1;
    min-height: 0;
    width: 100%;
    max-width: var(--komz-size-max-content-width-desktop);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
  }

  .transcribe-view.is-centered {
    justify-content: center;
  }

  /* Idle stage */
  .idle-stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 28px;
    text-align: center;
    margin: auto 0;
  }

  .record-ring-idle {
    width: 144px;
    height: 144px;
    border-radius: var(--komz-radius-full);
    display: flex;
    align-items: center;
    justify-content: center;
    background: radial-gradient(
      circle,
      color-mix(in srgb, var(--komz-color-text-primary) 6%, transparent) 0%,
      transparent 72%
    );
    border: 1px solid color-mix(in srgb, var(--komz-color-text-primary) 8%, transparent);
  }

  .record-btn-idle {
    width: var(--komz-size-record-button-idle);
    height: var(--komz-size-record-button-idle);
    border-radius: var(--komz-radius-full);
    border: none;
    background: var(--komz-color-accent);
    color: var(--komz-color-text-on-accent);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: var(--komz-shadow-md);
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      transform var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .record-btn-idle:hover:not(:disabled) {
    background: var(--komz-color-accent-hover);
  }

  .record-btn-idle:active:not(:disabled) {
    transform: scale(0.97);
  }

  .idle-copy {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
  }

  .desktop-shortcut {
    display: none;
  }

  @media (min-width: 720px) {
    .desktop-shortcut {
      display: flex;
      align-items: center;
      gap: 6px;
    }
  }

  .import-pill {
    margin-top: 6px;
  }

  /* Recording screen */
  .recording-screen {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .rec-header {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    padding: 6px 0 20px;
  }

  @media (min-width: 720px) {
    .rec-header {
      justify-content: flex-start;
      padding: 0 0 28px;
    }
  }

  .live-dot {
    width: 9px;
    height: 9px;
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-recording-dot);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--komz-color-recording-dot) 18%, transparent);
    flex-shrink: 0;
  }

  .timer-display {
    font-size: 28px;
    line-height: 32px;
    font-weight: 560;
    letter-spacing: -0.03em;
    font-variant-numeric: tabular-nums;
  }

  .live-transcript-area {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }

  .live-cursor {
    display: inline-block;
    width: 2.5px;
    height: 1.05em;
    border-radius: 2px;
    background: var(--komz-color-signature);
    vertical-align: -0.14em;
    margin-left: 4px;
    animation: cursor-blink 1100ms step-end infinite;
  }

  @keyframes cursor-blink {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.25;
    }
  }

  .rec-controls {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    padding: 16px 0 4px;
  }

  .waveform {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--komz-size-level-meter-bar-gap);
    height: var(--komz-size-level-meter-height);
  }

  .wave-bar {
    width: var(--komz-size-level-meter-bar-width);
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-meter-inactive);
    transition: height 90ms linear;
  }

  .wave-bar.live {
    background: linear-gradient(
      180deg,
      var(--komz-brand-300) 0%,
      var(--komz-brand-600) 100%
    );
  }

  :global([data-theme="dark"]) .wave-bar.live {
    background: linear-gradient(
      180deg,
      var(--komz-brand-200) 0%,
      var(--komz-brand-500) 100%
    );
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .wave-bar.live {
      background: linear-gradient(
        180deg,
        var(--komz-brand-200) 0%,
        var(--komz-brand-500) 100%
      );
    }
  }

  .sea-halo {
    position: relative;
    width: var(--komz-size-record-button-ring);
    height: var(--komz-size-record-button-ring);
    border-radius: var(--komz-radius-full);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .sea-halo-layer {
    position: absolute;
    inset: 0;
    border-radius: var(--komz-radius-full);
    overflow: hidden;
    pointer-events: none;
    transition: transform var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .stop-btn {
    position: relative;
    z-index: 2;
    width: var(--komz-size-record-button);
    height: var(--komz-size-record-button);
    border-radius: var(--komz-radius-full);
    border: none;
    background: var(--komz-color-signature);
    color: var(--komz-color-text-on-signature);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 14px 36px -8px color-mix(in srgb, var(--komz-color-signature) 42%, transparent);
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      transform var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .stop-btn:hover:not(:disabled) {
    background: var(--komz-color-recording-hover);
  }

  .stop-btn:active:not(:disabled) {
    transform: scale(0.97);
  }

  .stop-square {
    width: var(--komz-size-record-button-stop);
    height: var(--komz-size-record-button-stop);
    border-radius: 7px;
    background: currentColor;
  }

  .stop-spinner {
    width: 28px;
    height: 28px;
    border-radius: var(--komz-radius-full);
    border: 3px solid color-mix(in srgb, currentColor 30%, transparent);
    border-top-color: currentColor;
    animation: spin 800ms linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  /* Result screen */
  .result-screen {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .result-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
    margin-bottom: var(--komz-space-6);
  }

  .new-btn {
    padding-right: 0;
  }

  .result-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding-bottom: var(--komz-space-6);
  }

  .result-footer {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
  }

  .result-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .copy-pill {
    flex: 1;
  }

  @media (min-width: 720px) {
    .copy-pill {
      flex: 0 0 auto;
      min-width: 168px;
    }
  }

  .feedback-inline {
    margin-top: 18px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
    padding: 8px 10px 8px 18px;
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-surface-variant);
  }

  .feedback-buttons {
    display: flex;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .feedback-buttons .rated {
    background: var(--komz-color-accent);
    color: var(--komz-color-text-on-accent);
  }

  /* Centered cards (no-model, errors, importing) */
  .center-card {
    width: 100%;
    max-width: 460px;
    margin: auto;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
    text-align: center;
  }

  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .center-actions {
    display: flex;
    justify-content: center;
  }

  .import-preview {
    text-align: left;
    max-height: 160px;
    overflow-y: auto;
  }

  @media (prefers-reduced-motion: reduce) {
    .live-cursor,
    .stop-spinner {
      animation: none;
    }

    .wave-bar,
    .sea-halo-layer,
    .record-btn-idle,
    .stop-btn {
      transition: none;
    }

    .record-btn-idle:active:not(:disabled),
    .stop-btn:active:not(:disabled) {
      transform: none;
    }
  }
</style>
