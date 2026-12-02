<script lang="ts">
  import type { Dictionary } from "../lib/i18n";
  import type { FeedbackRating } from "../lib/types";

  interface Props {
    t: Dictionary;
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
    t,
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
      <h2 id="feedback-sheet-title">
        {selectedRating === "good" ? t.feedback.sheetTitleGood : t.feedback.sheetTitleBad}
      </h2>
      <button
        type="button"
        class="btn btn-ghost"
        disabled={submitting}
        onclick={onClose}
        aria-label={t.common.close}
      >
        ✕
      </button>
    </div>

    <div class="rating-toggle" role="group" aria-label={t.feedback.prompt}>
      <button
        type="button"
        class="btn"
        class:btn-primary={selectedRating === "good"}
        class:btn-secondary={selectedRating !== "good"}
        aria-pressed={selectedRating === "good"}
        onclick={() => (selectedRating = "good")}
      >
        👍 {t.feedback.thumbsUpLabel}
      </button>
      <button
        type="button"
        class="btn"
        class:btn-primary={selectedRating === "bad"}
        class:btn-secondary={selectedRating !== "bad"}
        aria-pressed={selectedRating === "bad"}
        onclick={() => (selectedRating = "bad")}
      >
        👎 {t.feedback.thumbsDownLabel}
      </button>
    </div>

    <div class="field">
      <label for="corrected-text">{t.feedback.correctTextLabel}</label>
      <textarea
        id="corrected-text"
        rows="4"
        bind:value={correctedText}
        disabled={submitting}
      ></textarea>
      <span class="hint">{t.feedback.correctTextHint}</span>
    </div>

    <div class="consent-box">
      <label class="consent-label">
        <input
          type="checkbox"
          bind:checked={consentAccepted}
          disabled={submitting}
        />
        <span>{t.feedback.consentLabel}</span>
      </label>
      <button
        type="button"
        class="privacy-link"
        onclick={onOpenPrivacy}
      >
        {t.feedback.privacyLink}
      </button>
      {#if !consentAccepted}
        <p class="local-note">{t.feedback.localOnlyNote}</p>
      {/if}
    </div>

    <div class="sheet-foot">
      <button type="button" class="btn btn-secondary" disabled={submitting} onclick={onClose}>
        {t.common.cancel}
      </button>
      <button type="submit" class="btn btn-primary" disabled={submitting}>
        {#if submitting}
          {t.common.loading}
        {:else if consentAccepted}
          {t.feedback.sendBtn}
        {:else}
          {t.feedback.saveLocalBtn}
        {/if}
      </button>
    </div>
    </form>
  </div>
</div>

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.55);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1rem;
    z-index: 50;
  }

  .sheet {
    width: 100%;
    max-width: 520px;
    max-height: 90vh;
    overflow-y: auto;
    box-shadow: var(--shadow-md);
  }

  .sheet-form {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .sheet-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .sheet-head h2 {
    margin: 0;
    font-size: 1.18rem;
  }

  .rating-toggle {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.6rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .field label {
    font-weight: 600;
    font-size: 0.92rem;
  }

  .field textarea {
    width: 100%;
    padding: 0.7rem 0.85rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg);
    resize: vertical;
    line-height: 1.5;
  }

  .hint {
    font-size: 0.84rem;
    color: var(--text-muted);
  }

  .consent-box {
    padding: 0.9rem;
    border-radius: var(--radius-sm);
    background: var(--surface-alt);
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .consent-label {
    display: flex;
    align-items: flex-start;
    gap: 0.65rem;
    font-size: 0.9rem;
    line-height: 1.45;
    cursor: pointer;
  }

  .consent-label input[type="checkbox"] {
    width: 20px;
    height: 20px;
    margin-top: 0.15rem;
    flex-shrink: 0;
    accent-color: var(--accent);
  }

  .privacy-link {
    align-self: flex-start;
    background: none;
    border: none;
    padding: 0.15rem 0;
    color: var(--accent-text);
    text-decoration: underline;
    font-size: 0.86rem;
    font-weight: 600;
  }

  .local-note {
    margin: 0;
    font-size: 0.84rem;
    color: var(--text-muted);
  }

  .sheet-foot {
    display: flex;
    justify-content: flex-end;
    gap: 0.65rem;
    padding-top: 0.4rem;
    border-top: 1px solid var(--border);
  }
</style>
