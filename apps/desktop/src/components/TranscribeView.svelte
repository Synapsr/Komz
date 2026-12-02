<script lang="ts">
  import type { Dictionary } from "../lib/i18n";
  import { formatDuration } from "../lib/format";
  import type {
    FeedbackRating,
    HistoryItem,
    InstalledPack,
    UiLanguage,
  } from "../lib/types";

  interface Props {
    t: Dictionary;
    lang: UiLanguage;
    activePack: InstalledPack | null;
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
    t,
    activePack,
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

  let busy = $derived(isFinalizing || isImporting);
  let meterBars = $derived.by(() => {
    const base = isRecording ? Math.max(0.08, audioLevel) : 0.08;
    const weights = [0.45, 0.72, 1.0, 0.85, 0.65, 0.95, 0.75, 0.5];
    return weights.map((w) => Math.min(1, Math.max(0.12, base * w)));
  });

  function feedbackStatusMessage(item: HistoryItem): string | null {
    switch (item.feedbackStatus) {
      case "sent":
        return t.feedback.statusSent;
      case "queued":
        return t.feedback.statusQueued;
      case "unconfigured":
        return t.feedback.statusUnconfigured;
      case "local_only":
        return t.feedback.statusLocalOnly;
      case "failed":
        return t.feedback.statusFailed;
      default:
        return null;
    }
  }
</script>

<section class="transcribe-view" aria-label={t.nav.transcribe}>
  {#if !activePack}
    <div class="card empty-model">
      <h2>{t.transcribe.noModelTitle}</h2>
      <p>{t.transcribe.noModelBody}</p>
      <button type="button" class="btn btn-primary" onclick={onOpenSettings}>
        {t.transcribe.openSettings}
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
          aria-label={isRecording ? t.transcribe.recordStop : t.transcribe.recordStart}
          onclick={onToggleRecord}
        >
          {#if isRecording}
            <span class="stop-square" aria-hidden="true"></span>
          {:else}
            <svg viewBox="0 0 24 24" width="38" height="38" fill="none" aria-hidden="true">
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
          <div class="timer" aria-label={t.transcribe.listening}>
            {formatDuration(elapsedMs)}
          </div>
          <div class="level-meter" aria-hidden="true">
            {#each meterBars as height}
              <span class="meter-bar" style:height={`${Math.round(height * 28)}px`}></span>
            {/each}
          </div>
          <p class="status-label">
            {speechDetected ? t.transcribe.speechDetected : t.transcribe.waitingSpeech}
          </p>
        {:else if isFinalizing}
          <p class="status-label">{t.transcribe.finalizing}</p>
        {:else if isImporting}
          <div class="import-box">
            <p class="status-label">
              {t.transcribe.importingFile} <strong>{importFilename}</strong>… ({Math.round(
                importProgress * 100,
              )}%)
            </p>
            <div class="progress-track">
              <div
                class="progress-fill"
                style:width={`${Math.max(4, Math.min(100, importProgress * 100))}%`}
              ></div>
            </div>
          </div>
        {:else}
          <p class="record-cta">{t.transcribe.recordStart}</p>
          <p class="space-hint">{t.transcribe.spaceHint}</p>
        {/if}
      </div>

      <div class="secondary-controls">
        <button
          type="button"
          class="btn btn-secondary"
          disabled={isRecording || busy}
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
          {t.transcribe.importAudio}
        </button>
      </div>
    </div>

    {#if displayedText || currentResult}
      <article class="card transcript-card" aria-labelledby="transcript-heading">
        <div class="transcript-head">
          <div class="transcript-title-group">
            <h2 id="transcript-heading">{t.transcribe.transcriptHeading}</h2>
            {#if currentResult}
              <span class="badge">
                {currentResult.source === "mic"
                  ? t.transcribe.sourceMic
                  : (currentResult.sourceFilename ?? t.transcribe.sourceImport)}
              </span>
              <span class="badge">{formatDuration(currentResult.durationMs)}</span>
            {/if}
          </div>
        </div>

        <div class="transcript-text" aria-live="polite">
          {#if displayedText}
            {displayedText}
          {:else if currentResult}
            <span class="empty-note">{t.transcribe.emptyTranscript}</span>
          {/if}
        </div>

        {#if currentResult && !isRecording && !busy}
          <div class="result-actions">
            <button
              type="button"
              class="btn btn-primary copy-btn"
              disabled={!displayedText}
              onclick={() => onCopy(displayedText)}
            >
              {t.common.copy}
            </button>
            <button
              type="button"
              class="btn btn-secondary"
              disabled={!displayedText}
              onclick={() => onExportTxt(displayedText)}
            >
              {t.transcribe.exportTxt}
            </button>
            <button type="button" class="btn btn-ghost" onclick={onNewRecording}>
              {t.transcribe.newRecording}
            </button>
          </div>

          <div class="feedback-bar">
            <span class="feedback-prompt">{t.feedback.prompt}</span>
            <div class="feedback-buttons">
              <button
                type="button"
                class="btn"
                class:btn-primary={currentResult.rating === "good"}
                class:btn-secondary={currentResult.rating !== "good"}
                disabled={!canSubmitFeedbackAudio && currentResult.feedbackStatus === "none"}
                aria-label={t.feedback.thumbsUpLabel}
                onclick={() => onOpenFeedback("good")}
              >
                👍
              </button>
              <button
                type="button"
                class="btn"
                class:btn-primary={currentResult.rating === "bad"}
                class:btn-secondary={currentResult.rating !== "bad"}
                disabled={!canSubmitFeedbackAudio && currentResult.feedbackStatus === "none"}
                aria-label={t.feedback.thumbsDownLabel}
                onclick={() => onOpenFeedback("bad")}
              >
                👎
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
    gap: 1.25rem;
    max-width: 680px;
    width: 100%;
    margin: 0 auto;
    padding-bottom: 1.5rem;
  }

  .empty-model {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.75rem;
    padding: 2rem 1.25rem;
  }

  .empty-model h2,
  .empty-model p {
    margin: 0;
  }

  .empty-model p {
    color: var(--text-muted);
  }

  .alert-error {
    padding: 0.75rem 0.9rem;
    border-radius: var(--radius-sm);
    background: var(--danger-soft);
    color: var(--danger);
    font-size: 0.9rem;
  }

  .recorder-stage {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.9rem;
    padding: 1.25rem 0 0.4rem;
  }

  .record-ring-wrap {
    position: relative;
    width: 132px;
    height: 132px;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .pulse-halo {
    position: absolute;
    inset: 4px;
    border-radius: 50%;
    background: rgba(180, 35, 24, 0.16);
    transition: transform 80ms ease-out;
    pointer-events: none;
  }

  .record-btn {
    position: relative;
    z-index: 1;
    width: 108px;
    height: 108px;
    border-radius: 50%;
    border: none;
    background: var(--accent);
    color: var(--accent-on);
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 8px 24px rgba(30, 78, 140, 0.28);
    transition: background-color 150ms ease, transform 120ms ease, box-shadow 150ms ease;
  }

  .record-btn:hover:not(:disabled) {
    background: var(--accent-hover);
    transform: scale(1.03);
  }

  .record-btn:active:not(:disabled) {
    transform: scale(0.97);
  }

  .record-btn.recording {
    background: var(--danger);
    box-shadow: 0 8px 24px rgba(180, 35, 24, 0.32);
  }

  .stop-square {
    width: 28px;
    height: 28px;
    border-radius: 6px;
    background: #ffffff;
  }

  .status-area {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.35rem;
    min-height: 62px;
    text-align: center;
    width: 100%;
  }

  .timer {
    font-size: 1.35rem;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.03em;
  }

  .level-meter {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 4px;
    height: 30px;
  }

  .meter-bar {
    width: 5px;
    border-radius: 999px;
    background: var(--accent);
    transition: height 75ms ease-out;
  }

  .record-cta {
    margin: 0;
    font-weight: 600;
    font-size: 1.05rem;
  }

  .space-hint,
  .status-label {
    margin: 0;
    font-size: 0.88rem;
    color: var(--text-muted);
  }

  .import-box {
    width: 100%;
    max-width: 360px;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
  }

  .progress-track {
    height: 8px;
    border-radius: 999px;
    background: var(--surface-alt);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--accent);
    border-radius: 999px;
    transition: width 150ms ease;
  }

  .secondary-controls {
    display: flex;
    justify-content: center;
  }

  .transcript-card {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .transcript-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .transcript-title-group {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }

  .transcript-title-group h2 {
    margin: 0;
    font-size: 1.02rem;
  }

  .transcript-text {
    font-size: 1.08rem;
    line-height: 1.65;
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
    -webkit-user-select: text;
    padding: 0.9rem 1rem;
    border-radius: var(--radius-sm);
    background: var(--bg);
    border: 1px solid var(--border);
    min-height: 84px;
  }

  .empty-note {
    color: var(--text-muted);
    font-style: italic;
  }

  .result-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    align-items: center;
  }

  .copy-btn {
    min-width: 132px;
  }

  .feedback-bar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
    padding-top: 0.8rem;
    border-top: 1px solid var(--border);
  }

  .feedback-prompt {
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--text-muted);
  }

  .feedback-buttons {
    display: flex;
    gap: 0.5rem;
  }

  .feedback-status {
    flex-basis: 100%;
    margin: 0;
    font-size: 0.86rem;
    color: var(--text-muted);
  }
</style>
