<script module lang="ts">
  export type FeedbackOutcome = "sent" | "local_saved" | "queued" | "unconfigured" | "too_large";
</script>

<script lang="ts">
  import type { Translator } from "../lib/i18n";
  import type { FeedbackRating } from "../lib/types";
  import Icon from "./Icon.svelte";

  interface Props {
    i18n: Translator;
    rating: FeedbackRating;
    transcript: string;
    submitting: boolean;
    canUploadAudio?: boolean;
    outcome?: FeedbackOutcome | null;
    onSubmit: (payload: {
      rating: FeedbackRating;
      correctedText: string;
      consentAccepted: boolean;
    }) => void;
    onOpenPrivacy: () => void;
    onClose: () => void;
  }

  let {
    i18n,
    rating,
    transcript,
    submitting,
    canUploadAudio = true,
    outcome = null,
    onSubmit,
    onOpenPrivacy,
    onClose,
  }: Props = $props();

  let selectedRating = $state<FeedbackRating>("good");
  let correctedText = $state("");
  // Consent MUST always start unchecked by default.
  let consentAccepted = $state(false);

  $effect(() => {
    selectedRating = rating;
    correctedText = transcript;
    consentAccepted = false;
  });

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && !submitting) {
      onClose();
    }
  }

  function handleSubmit(event: Event) {
    event.preventDefault();
    onSubmit({
      rating: selectedRating,
      correctedText,
      consentAccepted: canUploadAudio && consentAccepted,
    });
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class="sheet-backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget && !submitting) onClose();
  }}
>
  <div
    class="sheet-panel"
    role="dialog"
    aria-modal="true"
    aria-labelledby="feedback-sheet-title"
  >
    <div class="sheet-handle" aria-hidden="true"></div>

    {#if submitting}
      <div class="status-view" role="status" aria-live="polite">
        <div class="spinner" aria-hidden="true"></div>
        <h2 id="feedback-sheet-title" class="t-title">
          {i18n.t("feedback.status.sending")}
        </h2>
      </div>
    {:else if outcome}
      <div class="status-view" role="status" aria-live="polite">
        {#if outcome === "sent"}
          <div class="icon-circle success">
            <Icon name="check" size={26} />
          </div>
          <h2 id="feedback-sheet-title" class="t-title">
            {i18n.t("feedback.status.sent_title")}
          </h2>
          <p class="t-body text-secondary">{i18n.t("feedback.status.sent_body")}</p>
        {:else if outcome === "queued"}
          <div class="icon-circle warning">
            <Icon name="cloud-slash" size={26} />
          </div>
          <h2 id="feedback-sheet-title" class="t-title">
            {i18n.t("feedback.status.queued_title")}
          </h2>
          <p class="t-body text-secondary">{i18n.t("feedback.status.queued_body")}</p>
        {:else if outcome === "unconfigured"}
          <div class="icon-circle neutral">
            <Icon name="info" size={26} />
          </div>
          <h2 id="feedback-sheet-title" class="t-title">
            {i18n.t("feedback.status.unconfigured_title")}
          </h2>
          <p class="t-body text-secondary">{i18n.t("feedback.status.unconfigured_body")}</p>
        {:else if outcome === "too_large"}
          <div class="icon-circle danger">
            <Icon name="warning-circle" size={26} />
          </div>
          <h2 id="feedback-sheet-title" class="t-title">
            {i18n.t("errors.feedback_too_large.title")}
          </h2>
          <p class="t-body text-secondary">{i18n.t("errors.feedback_too_large.body")}</p>
        {:else}
          <div class="icon-circle success">
            <Icon name="check" size={26} />
          </div>
          <h2 id="feedback-sheet-title" class="t-title">
            {i18n.t("feedback.status.local_saved_title")}
          </h2>
          <p class="t-body text-secondary">{i18n.t("feedback.status.local_saved_body")}</p>
        {/if}

        <button type="button" class="btn btn-primary btn-full" onclick={onClose}>
          {i18n.t("feedback.done")}
        </button>
      </div>
    {:else}
      <form class="sheet-form" onsubmit={handleSubmit}>
        <div class="sheet-head">
          <h2 id="feedback-sheet-title" class="t-title">
            {selectedRating === "good"
              ? i18n.t("feedback.sheet.title_good")
              : i18n.t("feedback.sheet.title_bad")}
          </h2>
          <button
            type="button"
            class="icon-btn-sm"
            aria-label={i18n.t("a11y.close_sheet")}
            onclick={onClose}
          >
            <Icon name="x" size={19} />
          </button>
        </div>

        <div class="field">
          <label class="field-label" for="feedback-corrected-text">
            {i18n.t("feedback.correct_text.label")}
          </label>
          <textarea
            id="feedback-corrected-text"
            class="text-area"
            rows="3"
            bind:value={correctedText}
            placeholder={i18n.t("feedback.correct_text.placeholder")}
          ></textarea>
        </div>

        {#if canUploadAudio}
          <div class="consent-box">
            <label class="consent-label">
              <input
                type="checkbox"
                class="consent-input"
                bind:checked={consentAccepted}
                aria-label={i18n.t("a11y.consent_checkbox")}
              />
              <span class="consent-copy">
                <span>{i18n.t("feedback.consent.label")}</span>
                <button
                  type="button"
                  class="privacy-link"
                  onclick={(e) => {
                    e.preventDefault();
                    onOpenPrivacy();
                  }}
                >
                  {i18n.t("feedback.consent.privacy_link")}
                </button>
              </span>
            </label>
          </div>
        {/if}

        <p class="t-caption text-secondary local-note">
          {i18n.t("feedback.consent.local_note")}
        </p>

        <div class="btn-row">
          <button type="button" class="btn btn-secondary" onclick={onClose}>
            {i18n.t("feedback.cancel")}
          </button>
          <button type="submit" class="btn btn-primary">
            {canUploadAudio && consentAccepted
              ? i18n.t("feedback.send")
              : i18n.t("feedback.save_local")}
          </button>
        </div>
      </form>
    {/if}
  </div>
</div>

<style>
  .sheet-form {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
  }

  .field {
    display: flex;
    flex-direction: column;
  }

  .field-label {
    display: block;
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
    font-weight: 600;
    color: var(--komz-color-text-secondary);
    margin-bottom: var(--komz-space-2);
  }

  .text-area {
    width: 100%;
    min-height: 92px;
    background: var(--komz-color-surface-variant);
    color: var(--komz-color-text-primary);
    border: 1.5px solid var(--komz-color-control-border);
    border-radius: var(--komz-radius-md);
    padding: 14px 16px;
    font-family: var(--komz-font-sans);
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
    resize: vertical;
  }

  .consent-box {
    background: var(--komz-color-surface-variant);
    border-radius: var(--komz-radius-md);
    padding: var(--komz-space-4);
  }

  .consent-label {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    cursor: pointer;
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
  }

  .consent-input {
    appearance: none;
    -webkit-appearance: none;
    width: 24px;
    height: 24px;
    min-width: 24px;
    margin: 2px 0 0;
    border-radius: 7px;
    border: 2px solid var(--komz-color-control-border);
    background: var(--komz-color-background);
    cursor: pointer;
    display: inline-grid;
    place-content: center;
    flex-shrink: 0;
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      border-color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .consent-input:checked {
    background: var(--komz-color-accent);
    border-color: var(--komz-color-accent);
  }

  .consent-input:checked::after {
    content: "";
    width: 11px;
    height: 6px;
    border-left: 2.2px solid var(--komz-color-text-on-accent);
    border-bottom: 2.2px solid var(--komz-color-text-on-accent);
    transform: rotate(-45deg) translate(1px, -1px);
  }

  .consent-copy {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .privacy-link {
    border: none;
    background: transparent;
    padding: 0;
    color: var(--komz-color-text-primary);
    font-size: var(--komz-text-callout-size);
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .local-note {
    margin: 0;
  }

  .status-view {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--komz-space-4);
    padding: var(--komz-space-3) 0;
  }

  .spinner {
    width: 40px;
    height: 40px;
    border-radius: var(--komz-radius-full);
    border: 3.5px solid var(--komz-color-surface-variant);
    border-top-color: var(--komz-color-accent);
    animation: spin 900ms linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .spinner {
      animation: none;
    }
  }
</style>
