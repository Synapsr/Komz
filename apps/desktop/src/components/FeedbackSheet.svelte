<script lang="ts">
  import type { Translator } from "../lib/i18n";
  import type { FeedbackRating } from "../lib/types";

  interface Props {
    i18n: Translator;
    rating: FeedbackRating;
    transcript: string;
    submitting: boolean;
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
      consentAccepted,
    });
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class="backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget && !submitting) onClose();
  }}
>
  <div
    class="sheet card"
    role="dialog"
    aria-modal="true"
    aria-labelledby="feedback-sheet-title"
  >
    <form class="sheet-form" onsubmit={handleSubmit}>
      <div class="sheet-head">
        <div>
          <h2 id="feedback-sheet-title">
            {selectedRating === "good"
              ? i18n.t("feedback.sheet.title_good")
              : i18n.t("feedback.sheet.title_bad")}
          </h2>
          <p class="sheet-sub">{i18n.t("feedback.sheet.subtitle")}</p>
        </div>
        <button
          type="button"
          class="btn btn-ghost"
          disabled={submitting}
          onclick={onClose}
          aria-label={i18n.t("a11y.close_sheet")}
        >
          ✕
        </button>
      </div>

      <div class="rating-toggle" role="group" aria-label={i18n.t("feedback.prompt")}>
        <button
          type="button"
          class="btn"
          class:btn-primary={selectedRating === "good"}
          class:btn-secondary={selectedRating !== "good"}
          aria-pressed={selectedRating === "good"}
          aria-label={i18n.t("a11y.feedback_good")}
          onclick={() => (selectedRating = "good")}
        >
          👍 {i18n.t("feedback.thumb_up")}
        </button>
        <button
          type="button"
          class="btn"
          class:btn-primary={selectedRating === "bad"}
          class:btn-secondary={selectedRating !== "bad"}
          aria-pressed={selectedRating === "bad"}
          aria-label={i18n.t("a11y.feedback_bad")}
          onclick={() => (selectedRating = "bad")}
        >
          👎 {i18n.t("feedback.thumb_down")}
        </button>
      </div>

      <div class="field">
        <label for="corrected-text">{i18n.t("feedback.correct_text.label")}</label>
        <textarea
          id="corrected-text"
          rows="4"
          placeholder={i18n.t("feedback.correct_text.placeholder")}
          bind:value={correctedText}
          disabled={submitting}
        ></textarea>
      </div>

      <div class="consent-box" class:consent-checked={consentAccepted}>
        <label class="consent-label">
          <input
            type="checkbox"
            aria-label={i18n.t("a11y.consent_checkbox")}
            bind:checked={consentAccepted}
            disabled={submitting}
          />
          <span>{i18n.t("feedback.consent.label")}</span>
        </label>
        <button type="button" class="privacy-link" onclick={onOpenPrivacy}>
          {i18n.t("feedback.consent.privacy_link")}
        </button>
        {#if !consentAccepted}
          <p class="local-note">{i18n.t("feedback.consent.local_note")}</p>
        {/if}
      </div>

      <div class="sheet-foot">
        <button
          type="button"
          class="btn btn-secondary btn-lg"
          disabled={submitting}
          onclick={onClose}
        >
          {i18n.t("feedback.cancel")}
        </button>
        <button type="submit" class="btn btn-primary btn-lg" disabled={submitting}>
          {#if submitting}
            {i18n.t("feedback.status.sending")}
          {:else if consentAccepted}
            {i18n.t("feedback.send")}
          {:else}
            {i18n.t("feedback.save_local")}
          {/if}
        </button>
      </div>
    </form>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: var(--komz-space-0);
    background: var(--komz-color-scrim);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: var(--komz-space-4);
    z-index: 50;
  }

  .sheet {
    width: 100%;
    max-width: var(--komz-size-sheet-max-width);
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: var(--komz-shadow-lg);
  }

  .sheet-form {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .sheet-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: var(--komz-space-2);
  }

  .sheet-head h2 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-headline-weight);
  }

  .sheet-sub {
    margin: var(--komz-space-1) var(--komz-space-0) var(--komz-space-0);
    font-size: var(--komz-text-callout-size);
    color: var(--komz-color-text-secondary);
  }

  .rating-toggle {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--komz-space-3);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
  }

  .field label {
    font-weight: var(--komz-text-headline-weight);
    font-size: var(--komz-text-callout-size);
  }

  .field textarea {
    width: 100%;
    padding: var(--komz-space-3) var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    border: 1.5px solid var(--komz-color-control-border);
    background: var(--komz-color-background);
    resize: vertical;
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
  }

  .consent-box {
    padding: var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-surface-variant);
    border: 1.5px solid var(--komz-color-control-border);
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      border-color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .consent-box.consent-checked {
    background: var(--komz-color-accent-subtle);
    border-color: var(--komz-color-accent);
  }

  .consent-label {
    display: flex;
    align-items: flex-start;
    gap: var(--komz-space-3);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
    cursor: pointer;
  }

  .consent-label input[type="checkbox"] {
    width: var(--komz-size-icon-md);
    height: var(--komz-size-icon-md);
    margin-top: var(--komz-space-0);
    flex-shrink: 0;
    accent-color: var(--komz-color-accent);
  }

  .privacy-link {
    align-self: flex-start;
    background: none;
    border: none;
    padding: var(--komz-space-1) var(--komz-space-0);
    color: var(--komz-color-accent);
    text-decoration: underline;
    font-size: var(--komz-text-callout-size);
    font-weight: var(--komz-text-headline-weight);
  }

  .local-note {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
    color: var(--komz-color-text-secondary);
  }

  .sheet-foot {
    display: flex;
    justify-content: flex-end;
    gap: var(--komz-space-3);
    padding-top: var(--komz-space-3);
    border-top: 1px solid var(--komz-color-border);
  }

  /* On narrow viewports (< 720px), stack action pairs full-width with primary on top */
  @media (max-width: 719px) {
    .sheet-foot {
      flex-direction: column-reverse;
    }

    .sheet-foot > .btn {
      width: 100%;
    }
  }
</style>
