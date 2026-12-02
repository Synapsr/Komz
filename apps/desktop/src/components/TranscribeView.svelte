<script lang="ts">
  import { formatDuration } from "../lib/format";
  import { localizedPackName, type Translator } from "../lib/i18n";
  import type {
    FeedbackRating,
    HistoryItem,
    InstalledPack,
  } from "../lib/types";

  interface Props {
    i18n: Translator;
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
    onCopy: (text: string) => void;
    onExportTxt: (text: string) => void;
    onNewRecording: () => void;
    onOpenFeedback: (rating: FeedbackRating) => void;
    onOpenSettings: () => void;
  }

  let {
    i18n,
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
    onCopy,
    onExportTxt,
    onNewRecording,
    onOpenFeedback,
    onOpenSettings,
  }: Props = $props();

  let displayedText = $derived(
    isRecording || isFinalizing || isImporting
      ? liveText
      : (currentResult?.transcript ?? liveText),
  );

  let busy = $derived(isStarting || isFinalizing || isImporting);
  let meterBars = $derived.by(() => {
    const base = isRecording ? Math.max(0.08, audioLevel) : 0.08;
    const weights = [0.38, 0.55, 0.78, 0.92, 1.0, 0.85, 0.95, 0.88, 0.72, 0.82, 0.58, 0.4];
    return weights.map((w) => Math.min(1, Math.max(0.12, base * w)));
  });

  function feedbackStatusMessage(item: HistoryItem): string | null {
    switch (item.feedbackStatus) {
      case "sent":
        return i18n.t("feedback.status.sent_body");
      case "queued":
        return i18n.t("feedback.status.queued_body");
      case "unconfigured":
        return i18n.t("feedback.status.unconfigured_body");
      case "local_only":
        return i18n.t("feedback.status.local_saved_body");
      case "failed":
        return i18n.t("errors.feedback_too_large.title");
      default:
        return null;
    }
  }
</script>

<section class="transcribe-view" aria-label={i18n.t("main.nav.record")}>
  {#if !activePack}
    <div class="card empty-model">
      <h2>{i18n.t("settings.no_model.title")}</h2>
      <p>{i18n.t("settings.no_model.body")}</p>
      <button type="button" class="btn btn-primary btn-lg" onclick={onOpenSettings}>
        {i18n.t("settings.no_model.cta")}
      </button>
    </div>
  {:else}
    {#if errorMessage}
      <div class="alert-error" role="alert">{errorMessage}</div>
    {/if}

    <div class="recorder-stage">
      <div class="record-ring-wrap">
        {#if isRecording}
          <div
            class="pulse-halo"
            style:transform={`scale(${1 + audioLevel * 0.28})`}
            aria-hidden="true"
          ></div>
        {/if}

        <button
          type="button"
          class="record-btn"
          class:recording={isRecording}
          disabled={busy}
          aria-pressed={isRecording}
          aria-label={isFinalizing
            ? i18n.t("a11y.record_button_processing")
            : isRecording
              ? i18n.t("a11y.record_button_stop")
              : i18n.t("a11y.record_button_start")}
          onclick={onToggleRecord}
        >
          {#if isRecording}
            <span class="stop-square" aria-hidden="true"></span>
          {:else}
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" aria-hidden="true">
              <path
                d="M12 15a3.5 3.5 0 0 0 3.5-3.5V6.5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15Z"
                fill="currentColor"
              />
              <path
                d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5M9 20.5h6"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
              />
            </svg>
          {/if}
        </button>
      </div>

      <div class="status-area" aria-live="polite">
        {#if isRecording}
          <div
            class="timer"
            aria-label={i18n.t("a11y.recording_timer", { duration: formatDuration(elapsedMs) })}
          >
            {formatDuration(elapsedMs)}
          </div>
          <div
            class="level-meter"
            role="meter"
            aria-label={i18n.t("a11y.level_meter")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(audioLevel * 100)}
          >
            {#each meterBars as height}
              <span
                class="meter-bar"
                class:peak={audioLevel > 0.85}
                style:height={`${Math.round(height * 40)}px`}
              ></span>
            {/each}
          </div>
          <p class="status-label">
            {speechDetected
              ? i18n.t("recording.status.transcribing")
              : i18n.t("recording.status.listening")}
          </p>
          <p class="hint-sub">{i18n.t("recording.silence_hint")}</p>
        {:else if isStarting}
          <p class="status-label">{i18n.t("common.loading")}</p>
        {:else if isFinalizing}
          <p class="status-label">{i18n.t("recording.status.finalizing")}</p>
        {:else if isImporting}
          <div class="import-box">
            <p class="status-label">
              {i18n.t("import.file_label", { fileName: importFilename })}
            </p>
            <p class="hint-sub">
              {i18n.t("import.progress", { percent: Math.round(importProgress * 100) })}
            </p>
            <div class="progress-track">
              <div
                class="progress-fill"
                style:width={`${Math.max(4, Math.min(100, importProgress * 100))}%`}
              ></div>
            </div>
          </div>
        {:else}
          <p class="record-cta">{i18n.t("main.idle.hint")}</p>
          <p class="hint-sub">{i18n.t("main.idle.desktop_shortcut")}</p>
          <p class="hint-sub">{i18n.t("main.idle.drop_hint")}</p>
        {/if}
      </div>

      <div class="secondary-controls">
        <button
          type="button"
          class="btn btn-secondary"
          disabled={isRecording || busy}
          aria-label={i18n.t("a11y.import_audio")}
          onclick={onImportAudio}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
            <path
              d="M12 16V4m0 0-4 4m4-4 4 4M4 16.5v2A1.5 1.5 0 0 0 5.5 20h13a1.5 1.5 0 0 0 1.5-1.5v-2"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          {i18n.t("main.import_button")}
        </button>
      </div>
    </div>

    {#if displayedText || currentResult || isRecording}
      <article class="card transcript-card" aria-labelledby="transcript-heading">
        <div class="transcript-head">
          <div class="transcript-title-group">
            <h2 id="transcript-heading">{i18n.t("result.title")}</h2>
            {#if currentResult}
              <span class="badge">
                {currentResult.source === "mic"
                  ? i18n.t("history.source.mic")
                  : (currentResult.sourceFilename ?? i18n.t("history.source.import"))}
              </span>
              <span class="badge">
                {i18n.t("result.meta", {
                  duration: formatDuration(currentResult.durationMs),
                  packName: localizedPackName(activePack, i18n.lang),
                })}
              </span>
            {/if}
          </div>
        </div>

        <div class="transcript-text" aria-live="polite">
          {#if displayedText}
            {displayedText}
          {:else if isRecording}
            <span class="empty-note">{i18n.t("recording.live_placeholder")}</span>
          {:else if currentResult}
            <span class="empty-note">{i18n.t("result.empty_speech")}</span>
          {/if}
        </div>

        {#if currentResult && !isRecording && !busy}
          <div class="result-actions">
            <button
              type="button"
              class="btn btn-primary btn-lg copy-btn"
              disabled={!displayedText}
              aria-label={i18n.t("a11y.copy_transcript")}
              onclick={() => onCopy(displayedText)}
            >
              {i18n.t("result.copy")}
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              disabled={!displayedText}
              aria-label={i18n.t("a11y.share_transcript")}
              onclick={() => onExportTxt(displayedText)}
            >
              {i18n.t("result.export_txt")}
            </button>
            <button type="button" class="btn btn-ghost" onclick={onNewRecording}>
              {i18n.t("result.new_recording")}
            </button>
          </div>

          <div class="feedback-bar">
            <span class="feedback-prompt">{i18n.t("feedback.prompt")}</span>
            <div class="feedback-buttons">
              <button
                type="button"
                class="btn btn-lg"
                class:btn-primary={currentResult.rating === "good"}
                class:btn-secondary={currentResult.rating !== "good"}
                disabled={!canSubmitFeedbackAudio && currentResult.feedbackStatus === "none"}
                aria-label={i18n.t("a11y.feedback_good")}
                onclick={() => onOpenFeedback("good")}
              >
                👍 {i18n.t("feedback.thumb_up")}
              </button>
              <button
                type="button"
                class="btn btn-lg"
                class:btn-primary={currentResult.rating === "bad"}
                class:btn-secondary={currentResult.rating !== "bad"}
                disabled={!canSubmitFeedbackAudio && currentResult.feedbackStatus === "none"}
                aria-label={i18n.t("a11y.feedback_bad")}
                onclick={() => onOpenFeedback("bad")}
              >
                👎 {i18n.t("feedback.thumb_down")}
              </button>
            </div>
            {#if feedbackStatusMessage(currentResult)}
              <p class="feedback-status">{feedbackStatusMessage(currentResult)}</p>
            {/if}
          </div>
        {/if}
      </article>
    {/if}
  {/if}
</section>

<style>
  .transcribe-view {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
    max-width: var(--komz-size-max-content-width-desktop);
    width: 100%;
    margin: 0 auto;
    padding-bottom: var(--komz-space-6);
  }

  .empty-model {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--komz-space-3);
    padding: var(--komz-space-8) var(--komz-space-5);
  }

  .empty-model h2,
  .empty-model p {
    margin: var(--komz-space-0);
  }

  .empty-model p {
    color: var(--komz-color-text-secondary);
  }

  .alert-error {
    padding: var(--komz-space-3) var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-danger-subtle);
    color: var(--komz-color-text-on-danger-subtle);
    font-size: var(--komz-text-callout-size);
  }

  .recorder-stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--komz-space-4);
    padding: var(--komz-space-5) var(--komz-space-0) var(--komz-space-2);
  }

  .record-ring-wrap {
    position: relative;
    width: var(--komz-size-record-button-ring);
    height: var(--komz-size-record-button-ring);
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .pulse-halo {
    position: absolute;
    inset: var(--komz-space-0);
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-recording-subtle);
    border: 2px solid var(--komz-color-recording);
    animation: komz-pulse var(--komz-duration-pulse) var(--komz-easing-standard) infinite;
    transition: transform var(--komz-duration-fast) var(--komz-easing-decelerate);
    pointer-events: none;
  }

  @keyframes komz-pulse {
    0%,
    100% {
      opacity: 0.72;
    }
    50% {
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .pulse-halo {
      animation: none;
    }
  }

  .record-btn {
    position: relative;
    z-index: 1;
    width: var(--komz-size-record-button);
    height: var(--komz-size-record-button);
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
      transform var(--komz-duration-fast) var(--komz-easing-standard),
      box-shadow var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .record-btn:hover:not(:disabled) {
    background: var(--komz-color-accent-hover);
    transform: scale(1.03);
  }

  .record-btn:active:not(:disabled) {
    transform: scale(0.97);
  }

  .record-btn.recording {
    background: var(--komz-color-recording);
    color: var(--komz-color-text-on-recording);
  }

  .record-btn.recording:hover:not(:disabled) {
    background: var(--komz-color-recording-hover);
  }

  .stop-square {
    width: var(--komz-size-record-button-stop);
    height: var(--komz-size-record-button-stop);
    border-radius: var(--komz-radius-sm);
    background: var(--komz-color-text-on-recording);
  }

  .status-area {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--komz-space-2);
    min-height: var(--komz-space-16);
    text-align: center;
    width: 100%;
  }

  .timer {
    font-family: var(--komz-font-mono);
    font-size: var(--komz-text-title-size);
    line-height: var(--komz-text-title-line-height);
    font-weight: var(--komz-text-title-weight);
    font-variant-numeric: tabular-nums;
  }

  .level-meter {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--komz-size-level-meter-bar-gap);
    height: var(--komz-size-level-meter-height);
  }

  .meter-bar {
    width: var(--komz-size-level-meter-bar-width);
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-meter-active);
    transition: height var(--komz-duration-fast) var(--komz-easing-decelerate);
  }

  .meter-bar.peak {
    background: var(--komz-color-meter-peak);
  }

  .record-cta {
    margin: var(--komz-space-0);
    font-weight: var(--komz-text-headline-weight);
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
  }

  .status-label {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-callout-size);
    font-weight: var(--komz-text-callout-weight);
    color: var(--komz-color-text-primary);
  }

  .hint-sub {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
    color: var(--komz-color-text-secondary);
  }

  .import-box {
    width: 100%;
    max-width: 380px;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
  }

  .progress-track {
    height: var(--komz-size-progress-bar-height);
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-surface-variant);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--komz-color-accent);
    border-radius: var(--komz-radius-full);
    transition: width var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .secondary-controls {
    display: flex;
    justify-content: center;
  }

  .transcript-card {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .transcript-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .transcript-title-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .transcript-title-group h2 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-headline-weight);
  }

  .transcript-text {
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
    -webkit-user-select: text;
    padding: var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-background);
    border: 1px solid var(--komz-color-border);
    min-height: 88px;
  }

  .empty-note {
    color: var(--komz-color-text-secondary);
    font-style: italic;
  }

  .result-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--komz-space-3);
    align-items: center;
  }

  .copy-btn {
    min-width: 140px;
  }

  .feedback-bar {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
    padding-top: var(--komz-space-4);
    border-top: 1px solid var(--komz-color-border);
  }

  .feedback-prompt {
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-headline-weight);
    color: var(--komz-color-text-primary);
  }

  .feedback-buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--komz-space-3);
  }

  .feedback-status {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-text-secondary);
  }
</style>
