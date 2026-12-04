<script lang="ts">
  import type { Translator } from "../lib/i18n";
  import type { FeedbackRating, HistoryItem } from "../lib/types";
  import Icon from "./Icon.svelte";

  interface Props {
    i18n: Translator;
    item: HistoryItem;
    canSubmitAudio: boolean;
    submitting: boolean;
    showBadFollowup: boolean;
    correctionSent: boolean;
    onRate: (rating: FeedbackRating) => void;
    onSubmitCorrection: (correctedText: string) => void;
    onDismissFollowup: () => void;
  }

  let {
    i18n,
    item,
    canSubmitAudio,
    submitting,
    showBadFollowup,
    correctionSent,
    onRate,
    onSubmitCorrection,
    onDismissFollowup,
  }: Props = $props();

  let editingCorrection = $state(false);
  let draftText = $state("");

  // Reset inline editor whenever the displayed item changes or follow-up closes.
  $effect(() => {
    const _id = item.id;
    const _open = showBadFollowup;
    void _id;
    if (!_open) {
      editingCorrection = false;
    }
  });

  function openEditor() {
    draftText = item.correctedText ?? item.transcript;
    editingCorrection = true;
  }

  function handleSendCorrection(event: Event) {
    event.preventDefault();
    const trimmed = draftText.trim();
    if (!trimmed || submitting) return;
    onSubmitCorrection(draftText);
    editingCorrection = false;
  }
</script>

{#if item.transcript && (canSubmitAudio || item.rating !== null)}
  <div class="feedback-wrap">
    <div class="feedback-inline">
      {#if correctionSent}
        <span class="t-callout feedback-thanks" role="status" aria-live="polite">
          <Icon name="check" size={16} />
          <span>{i18n.t("feedback.correction_sent")}</span>
        </span>
      {:else if item.rating !== null && !showBadFollowup}
        <span class="t-callout feedback-thanks" role="status" aria-live="polite">
          <Icon name="check" size={16} />
          <span>{i18n.t("feedback.thanks")}</span>
        </span>
      {:else}
        <span class="t-callout text-secondary">{i18n.t("feedback.prompt")}</span>
      {/if}

      <div class="feedback-buttons">
        <button
          type="button"
          class="icon-btn-sm"
          class:rated={item.rating === "good"}
          disabled={submitting || !canSubmitAudio}
          aria-pressed={item.rating === "good"}
          aria-label={i18n.t("a11y.feedback_good")}
          onclick={() => onRate("good")}
        >
          <Icon name="thumbs-up" size={20} />
        </button>
        <button
          type="button"
          class="icon-btn-sm"
          class:rated={item.rating === "bad"}
          disabled={submitting || !canSubmitAudio}
          aria-pressed={item.rating === "bad"}
          aria-label={i18n.t("a11y.feedback_bad")}
          onclick={() => onRate("bad")}
        >
          <Icon name="thumbs-down" size={20} />
        </button>
      </div>
    </div>

    {#if showBadFollowup && item.rating === "bad" && !correctionSent && canSubmitAudio}
      <div class="bad-followup surface-block" role="region" aria-live="polite">
        {#if !editingCorrection}
          <p class="t-callout text-secondary">{i18n.t("feedback.bad_followup")}</p>
          <div class="followup-actions">
            <button
              type="button"
              class="btn btn-surface btn-sm"
              disabled={submitting}
              onclick={openEditor}
            >
              {i18n.t("feedback.fix_text_cta")}
            </button>
            <button
              type="button"
              class="btn btn-quiet btn-compact"
              disabled={submitting}
              onclick={onDismissFollowup}
            >
              {i18n.t("feedback.no_thanks")}
            </button>
          </div>
        {:else}
          <form class="correction-form" onsubmit={handleSendCorrection}>
            <label class="t-caption text-secondary strong" for="inline-correction-input">
              {i18n.t("feedback.correct_text.label")}
            </label>
            <textarea
              id="inline-correction-input"
              class="correction-textarea"
              rows="3"
              bind:value={draftText}
              placeholder={i18n.t("feedback.correct_text.placeholder")}
            ></textarea>
            <div class="followup-actions">
              <button
                type="submit"
                class="btn btn-primary btn-sm"
                disabled={submitting || !draftText.trim()}
              >
                {i18n.t("feedback.send_correction")}
              </button>
              <button
                type="button"
                class="btn btn-quiet btn-compact"
                disabled={submitting}
                onclick={() => (editingCorrection = false)}
              >
                {i18n.t("feedback.cancel")}
              </button>
            </div>
          </form>
        {/if}
      </div>
    {/if}
  </div>
{/if}

<style>
  .feedback-wrap {
    margin-top: 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .feedback-inline {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px var(--komz-space-3);
    padding: 8px 10px 8px 18px;
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-surface-variant);
  }

  .feedback-thanks {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--komz-color-text-primary);
    font-weight: 500;
  }

  .feedback-buttons {
    display: flex;
    align-items: center;
    gap: var(--komz-space-2);
    flex-shrink: 0;
    margin-left: auto;
  }

  .feedback-buttons .rated {
    background: var(--komz-color-accent);
    color: var(--komz-color-text-on-accent);
  }

  .bad-followup {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px;
  }

  .followup-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
  }

  .correction-form {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .strong {
    font-weight: 600;
  }

  .correction-textarea {
    width: 100%;
    min-height: 84px;
    background: var(--komz-color-background);
    color: var(--komz-color-text-primary);
    border: 1.5px solid var(--komz-color-control-border);
    border-radius: var(--komz-radius-sm);
    padding: 12px 14px;
    font-family: var(--komz-font-sans);
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
    resize: vertical;
  }

  .btn-compact {
    min-height: 36px;
    padding: 0 10px;
  }
</style>
