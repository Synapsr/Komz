<script lang="ts">
  import { formatDuration, formatPercent } from "../lib/format";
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

  let busy = $derived(isStarting || isFinalizing || isImporting);
  let showResultView = $derived(currentResult !== null && !isRecording && !busy);
  let showRecordingView = $derived(isRecording || isFinalizing);

  let meterBars = $derived.by(() => {
    const base = isRecording ? Math.max(0.12, audioLevel) : 0.1;
    const weights = [0.22, 0.36, 0.58, 0.8, 0.96, 0.72, 1.0, 0.82, 0.94, 0.68, 0.52, 0.34, 0.24, 0.18];
    return weights.map((w, idx) => {
      const value = Math.min(1, Math.max(0.1, base * w));
      const inactive = value < 0.22;
      const peak = value > 0.78 && (idx === 4 || idx === 6 || idx === 8);
      return { value, inactive, peak };
    });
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

<section
  class="transcribe-view"
  class:centered-stage={!showResultView && !showRecordingView && !isImporting}
  aria-label={i18n.t("main.nav.record")}
>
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

    {#if showResultView && currentResult}
      <!-- Result Screen matching design/mockups/result.html -->
      <div class="result-screen">
        <div class="result-head">
          <h1>{i18n.t("result.title")}</h1>
          <p class="result-meta">
            {i18n.t("result.meta", {
              duration: formatDuration(currentResult.durationMs, i18n.lang),
              packName: localizedPackName(activePack, i18n.lang),
            })}
          </p>
        </div>

        <div class="card transcript-surface" aria-live="polite">
          {#if currentResult.transcript}
            {currentResult.transcript}
          {:else}
            <span class="empty-note">{i18n.t("result.empty_speech")}</span>
          {/if}
        </div>

        <div class="result-primary-row">
          <button
            type="button"
            class="btn btn-primary btn-lg"
            disabled={!currentResult.transcript}
            aria-label={i18n.t("a11y.copy_transcript")}
            onclick={() => onCopy(currentResult.transcript)}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            <span>{i18n.t("result.copy")}</span>
          </button>

          <button
            type="button"
            class="btn btn-secondary btn-lg"
            disabled={!currentResult.transcript}
            aria-label={i18n.t("a11y.share_transcript")}
            onclick={() => onExportTxt(currentResult.transcript)}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
              <polyline points="16 6 12 2 8 6" />
              <line x1="12" y1="2" x2="12" y2="15" />
            </svg>
            <span>{i18n.t("result.export_txt")}</span>
          </button>
        </div>

        <button type="button" class="btn btn-secondary btn-lg new-rec-btn" onclick={onNewRecording}>
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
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
          <span>{i18n.t("result.new_recording")}</span>
        </button>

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
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"
                />
              </svg>
              <span>{i18n.t("feedback.thumb_up")}</span>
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
              <svg
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path
                  d="M17 14V2M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"
                />
              </svg>
              <span>{i18n.t("feedback.thumb_down")}</span>
            </button>
          </div>
          {#if feedbackStatusMessage(currentResult)}
            <p class="feedback-status">{feedbackStatusMessage(currentResult)}</p>
          {/if}
        </div>
      </div>
    {:else if showRecordingView}
      <!-- Active Recording Screen matching design/mockups/recording-active.html -->
      <div class="recording-screen">
        <div class="recording-header">
          <span class="badge recording-pill">
            <span class="rec-dot" aria-hidden="true"></span>
            <span>
              {isFinalizing
                ? i18n.t("recording.status.finalizing")
                : i18n.t("recording.status.listening")}
            </span>
          </span>
          <div
            class="timer"
            aria-label={i18n.t("a11y.recording_timer", {
              duration: formatDuration(elapsedMs, i18n.lang),
            })}
          >
            {formatDuration(elapsedMs, i18n.lang)}
          </div>
        </div>

        <div class="card live-transcript-card" aria-live="polite">
          {#if liveText}
            <span>{liveText}</span><span class="live-cursor" aria-hidden="true"></span>
          {:else}
            <span class="empty-note">{i18n.t("recording.live_placeholder")}</span>
          {/if}
        </div>

        <p class="hint-sub center-text">
          {speechDetected
            ? i18n.t("recording.silence_hint")
            : i18n.t("recording.silence_hint")}
        </p>

        <div class="recording-controls">
          <div
            class="level-meter"
            role="meter"
            aria-label={i18n.t("a11y.level_meter")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(audioLevel * 100)}
          >
            {#each meterBars as bar}
              <span
                class="meter-bar"
                class:inactive={bar.inactive}
                class:peak={bar.peak}
                style:height={`${Math.round(bar.value * 44)}px`}
              ></span>
            {/each}
          </div>

          <div class="record-ring-wrap">
            <div
              class="pulse-halo"
              style:transform={`scale(${1 + audioLevel * 0.12})`}
              aria-hidden="true"
            ></div>
            <button
              type="button"
              class="record-btn recording"
              disabled={isFinalizing}
              aria-pressed="true"
              aria-label={isFinalizing
                ? i18n.t("a11y.record_button_processing")
                : i18n.t("a11y.record_button_stop")}
              onclick={onToggleRecord}
            >
              <span class="stop-square" aria-hidden="true"></span>
            </button>
          </div>

          <span class="record-action-label">{i18n.t("recording.stop_button")}</span>
        </div>
      </div>
    {:else if isImporting}
      <!-- Importing Progress Screen -->
      <div class="card import-screen">
        <h2>{i18n.t("import.title")}</h2>
        <p class="status-label">
          {i18n.t("import.file_label", { fileName: importFilename })}
        </p>
        <p class="hint-sub">
          {i18n.t("import.progress", {
            percent: formatPercent(importProgress * 100, i18n.lang),
          })}
        </p>
        <div class="progress-track">
          <div
            class="progress-fill"
            style:width={`${Math.max(4, Math.min(100, importProgress * 100))}%`}
          ></div>
        </div>
        {#if liveText}
          <div class="live-transcript-card">{liveText}</div>
        {/if}
      </div>
    {:else}
      <!-- Idle Screen matching design/mockups/main-idle.html -->
      <div class="idle-stage">
        <div class="record-ring-wrap">
          <button
            type="button"
            class="record-btn"
            disabled={isStarting}
            aria-pressed="false"
            aria-label={i18n.t("a11y.record_button_start")}
            onclick={onToggleRecord}
          >
            <svg
              viewBox="0 0 24 24"
              width="32"
              height="32"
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
          </button>
        </div>

        <span class="record-action-label">
          {isStarting ? i18n.t("common.loading") : i18n.t("main.record_button")}
        </span>

        <div class="idle-copy">
          <p class="idle-hint">{i18n.t("main.idle.hint")}</p>
          <p class="hint-sub">{i18n.t("main.idle.desktop_shortcut")}</p>
        </div>

        <button
          type="button"
          class="btn btn-secondary btn-lg"
          disabled={isStarting}
          aria-label={i18n.t("a11y.import_audio")}
          onclick={onImportAudio}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <polyline points="9 15 12 12 15 15" />
          </svg>
          <span>{i18n.t("main.import_button")}</span>
        </button>

        <div class="drop-hint-box">
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="12" y1="18" x2="12" y2="12" />
            <polyline points="9 15 12 12 15 15" />
          </svg>
          <span>{i18n.t("main.idle.drop_hint")}</span>
        </div>
      </div>
    {/if}
  {/if}
</section>

<style>
  .transcribe-view {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
    max-width: var(--komz-size-max-content-width-desktop);
    width: 100%;
    margin: 0 auto;
    flex: 1;
  }

  .transcribe-view.centered-stage {
    justify-content: center;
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

  /* Idle screen */
  .idle-stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--komz-space-4);
    padding: var(--komz-space-4) var(--komz-space-0);
  }

  .idle-copy {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
  }

  .idle-hint {
    margin: var(--komz-space-0);
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
  }

  .drop-hint-box {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--komz-space-3);
    max-width: 440px;
    width: 100%;
    padding: var(--komz-space-4) var(--komz-space-5);
    border-radius: var(--komz-radius-lg);
    border: 1.5px dashed var(--komz-color-control-border);
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
    text-align: left;
  }

  .drop-hint-box svg {
    flex-shrink: 0;
  }

  /* Recording button & ring */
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
      transform var(--komz-duration-fast) var(--komz-easing-standard);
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

  .record-action-label {
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-title-weight);
    color: var(--komz-color-text-primary);
  }

  /* Active recording screen */
  .recording-screen {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
    flex: 1;
  }

  .recording-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--komz-space-3);
  }

  .recording-pill {
    background: var(--komz-color-recording-subtle);
    color: var(--komz-color-text-on-recording-subtle);
    padding: var(--komz-space-1) var(--komz-space-3);
    gap: var(--komz-space-2);
    font-weight: var(--komz-text-headline-weight);
  }

  .rec-dot {
    width: var(--komz-space-2);
    height: var(--komz-space-2);
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-recording);
  }

  .timer {
    font-family: var(--komz-font-mono);
    font-size: var(--komz-text-title-size);
    line-height: var(--komz-text-title-line-height);
    font-weight: var(--komz-text-title-weight);
    font-variant-numeric: tabular-nums;
  }

  .live-transcript-card {
    min-height: 156px;
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
    -webkit-user-select: text;
  }

  .live-cursor {
    display: inline-block;
    width: 2px;
    height: 1.15em;
    background: var(--komz-color-accent);
    vertical-align: text-bottom;
    margin-left: 2px;
  }

  .center-text {
    text-align: center;
  }

  .recording-controls {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--komz-space-4);
    padding: var(--komz-space-2) var(--komz-space-0);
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

  .meter-bar.inactive {
    background: var(--komz-color-meter-inactive);
  }

  .meter-bar.peak {
    background: var(--komz-color-meter-peak);
  }

  /* Result screen */
  .result-screen {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .result-head {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-1);
  }

  .result-head h1 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-title-size);
    line-height: var(--komz-text-title-line-height);
    font-weight: var(--komz-text-title-weight);
  }

  .result-meta {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-callout-size);
    color: var(--komz-color-text-secondary);
  }

  .transcript-surface {
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
    -webkit-user-select: text;
    min-height: 96px;
  }

  .result-primary-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--komz-space-3);
  }

  .new-rec-btn {
    width: 100%;
    background: var(--komz-color-surface-variant);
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

  /* Import screen */
  .import-screen {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .import-screen h2 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-headline-size);
  }

  .status-label {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-callout-size);
    font-weight: var(--komz-text-callout-weight);
  }

  .hint-sub {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
    color: var(--komz-color-text-secondary);
  }

  .empty-note {
    color: var(--komz-color-text-secondary);
    font-style: italic;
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

  @media (max-width: 520px) {
    .result-primary-row {
      grid-template-columns: 1fr;
    }
  }
</style>
