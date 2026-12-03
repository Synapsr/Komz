<script lang="ts">
  import { formatDuration, formatRelativeDateTime } from "../lib/format";
  import type { Translator } from "../lib/i18n";
  import type { FeedbackRating, HistoryItem } from "../lib/types";
  import Icon from "./Icon.svelte";

  interface Props {
    i18n: Translator;
    history: HistoryItem[];
    onCopy: (text: string) => void;
    onExportTxt: (text: string) => void;
    onDeleteItem: (id: string) => void;
    onClearAll: () => void;
    onGoRecord: () => void;
    onOpenFeedback?: (item: HistoryItem, rating: FeedbackRating) => void;
  }

  let {
    i18n,
    history,
    onCopy,
    onExportTxt,
    onDeleteItem,
    onClearAll,
    onGoRecord,
    onOpenFeedback,
  }: Props = $props();

  let selectedId = $state<string | null>(null);
  let pendingDeleteId = $state<string | null>(null);
  let confirmingClearAll = $state(false);

  let selectedItem = $derived(history.find((i) => i.id === selectedId) ?? null);

  function pendingBadge(item: HistoryItem): { label: string; cls: string } | null {
    switch (item.feedbackStatus) {
      case "queued":
      case "unconfigured":
        return { label: i18n.t("history.pending_feedback"), cls: "pill pill-warning" };
      case "failed":
        return { label: i18n.t("history.status.failed"), cls: "pill pill-danger" };
      default:
        return null;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (pendingDeleteId) pendingDeleteId = null;
      else if (confirmingClearAll) confirmingClearAll = false;
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<section class="history-view" class:is-empty={history.length === 0 && !selectedItem} aria-labelledby="history-heading">
  {#if selectedItem}
    <!-- History Detail Screen (matches Result layout + Delete icon) -->
    <div class="detail-view">
      <div class="detail-topbar">
        <button
          type="button"
          class="btn btn-quiet-ink back-btn"
          aria-label={i18n.t("a11y.back")}
          onclick={() => (selectedId = null)}
        >
          <Icon name="arrow-left" size={19} />
          <span>{i18n.t("history.title")}</span>
        </button>
        <span class="t-caption text-secondary">
          {formatRelativeDateTime(selectedItem.createdAt, i18n.lang)} · {formatDuration(
            selectedItem.durationMs,
            i18n.lang,
          )}
        </span>
      </div>

      <div class="detail-body">
        <p class="t-transcript">
          {selectedItem.transcript || i18n.t("result.empty_speech")}
        </p>

        {#if selectedItem.correctedText && selectedItem.correctedText !== selectedItem.transcript}
          <div class="surface-block corrected-block">
            <span class="t-caption text-secondary">{i18n.t("history.corrected_label")}</span>
            <p class="t-body">{selectedItem.correctedText}</p>
          </div>
        {/if}
      </div>

      <div class="detail-footer">
        <div class="detail-actions">
          <button
            type="button"
            class="btn btn-primary copy-pill"
            disabled={!selectedItem.transcript}
            aria-label={i18n.t("a11y.copy_transcript")}
            onclick={() => onCopy(selectedItem.transcript)}
          >
            <Icon name="copy" size={19} />
            <span>{i18n.t("history.action.copy")}</span>
          </button>
          <button
            type="button"
            class="icon-btn"
            disabled={!selectedItem.transcript}
            title={i18n.t("result.export_txt")}
            aria-label={i18n.t("a11y.share_transcript")}
            onclick={() => onExportTxt(selectedItem.transcript)}
          >
            <Icon name="export" size={20} />
          </button>
          <button
            type="button"
            class="icon-btn"
            aria-label={i18n.t("a11y.delete_item")}
            onclick={() => (pendingDeleteId = selectedItem.id)}
          >
            <Icon name="trash" size={20} />
          </button>
        </div>

        {#if selectedItem.transcript && onOpenFeedback}
          <div class="feedback-inline">
            <span class="t-callout text-secondary">{i18n.t("feedback.prompt")}</span>
            <div class="feedback-buttons">
              <button
                type="button"
                class="icon-btn-sm"
                class:rated={selectedItem.rating === "good"}
                aria-label={i18n.t("a11y.feedback_good")}
                onclick={() => onOpenFeedback(selectedItem, "good")}
              >
                <Icon name="thumbs-up" size={20} />
              </button>
              <button
                type="button"
                class="icon-btn-sm"
                class:rated={selectedItem.rating === "bad"}
                aria-label={i18n.t("a11y.feedback_bad")}
                onclick={() => onOpenFeedback(selectedItem, "bad")}
              >
                <Icon name="thumbs-down" size={20} />
              </button>
            </div>
          </div>
        {/if}
      </div>
    </div>
  {:else if history.length === 0}
    <!-- Empty History Screen -->
    <div class="center-card">
      <div class="icon-circle neutral">
        <Icon name="clock-counter-clockwise" size={26} />
      </div>
      <div class="stack-sm">
        <h1 id="history-heading" class="t-title">{i18n.t("history.empty.title")}</h1>
        <p class="t-body text-secondary">{i18n.t("history.empty.body")}</p>
      </div>
      <div class="center-actions">
        <button type="button" class="btn btn-primary" onclick={onGoRecord}>
          <Icon name="microphone-fill" size={18} />
          <span>{i18n.t("history.empty.cta")}</span>
        </button>
      </div>
    </div>
  {:else}
    <!-- History List Screen -->
    <div class="list-head">
      <div class="stack-xs">
        <h1 id="history-heading" class="t-title">{i18n.t("history.title")}</h1>
        <p class="t-caption text-secondary">{i18n.tp("history.count", history.length)}</p>
      </div>
      <button
        type="button"
        class="btn btn-quiet clear-btn"
        onclick={() => (confirmingClearAll = true)}
      >
        {i18n.t("history.delete_all")}
      </button>
    </div>

    <div class="plain-list">
      {#each history as item (item.id)}
        {@const badge = pendingBadge(item)}
        <article class="history-row">
          <button
            type="button"
            class="history-main"
            onclick={() => (selectedId = item.id)}
          >
            <div class="history-meta">
              <span class="t-caption text-secondary">
                {formatRelativeDateTime(item.createdAt, i18n.lang)} · {formatDuration(
                  item.durationMs,
                  i18n.lang,
                )}{#if item.source === "import"}{" · "}{i18n.t("history.source.import")}{/if}
              </span>
              {#if badge}
                <span class={badge.cls}>{badge.label}</span>
              {/if}
            </div>
            <p class="t-body history-excerpt">
              {item.transcript || i18n.t("result.empty_speech")}
            </p>
          </button>

          <button
            type="button"
            class="icon-btn-sm"
            disabled={!item.transcript}
            aria-label={i18n.t("a11y.copy_transcript")}
            onclick={() => onCopy(item.transcript)}
          >
            <Icon name="copy" size={19} />
          </button>
        </article>
      {/each}
    </div>
  {/if}

  {#if pendingDeleteId}
    <div
      class="sheet-backdrop"
      role="presentation"
      onclick={(e) => {
        if (e.target === e.currentTarget) pendingDeleteId = null;
      }}
    >
      <div
        class="sheet-panel confirm-sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-one-title"
      >
        <div class="sheet-handle" aria-hidden="true"></div>
        <h2 id="delete-one-title" class="t-title">
          {i18n.t("history.delete_one.confirm_title")}
        </h2>
        <p class="t-body text-secondary">{i18n.t("history.delete_one.confirm_body")}</p>
        <div class="btn-row">
          <button
            type="button"
            class="btn btn-secondary"
            onclick={() => (pendingDeleteId = null)}
          >
            {i18n.t("history.delete_all.cancel")}
          </button>
          <button
            type="button"
            class="btn btn-danger"
            onclick={() => {
              const id = pendingDeleteId;
              pendingDeleteId = null;
              selectedId = null;
              if (id) onDeleteItem(id);
            }}
          >
            {i18n.t("history.action.delete")}
          </button>
        </div>
      </div>
    </div>
  {/if}

  {#if confirmingClearAll}
    <div
      class="sheet-backdrop"
      role="presentation"
      onclick={(e) => {
        if (e.target === e.currentTarget) confirmingClearAll = false;
      }}
    >
      <div
        class="sheet-panel confirm-sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-all-title"
      >
        <div class="sheet-handle" aria-hidden="true"></div>
        <h2 id="delete-all-title" class="t-title">
          {i18n.t("history.delete_all.confirm_title")}
        </h2>
        <p class="t-body text-secondary">{i18n.t("history.delete_all.confirm_body")}</p>
        <div class="btn-row">
          <button
            type="button"
            class="btn btn-secondary"
            onclick={() => (confirmingClearAll = false)}
          >
            {i18n.t("history.delete_all.cancel")}
          </button>
          <button
            type="button"
            class="btn btn-danger"
            onclick={() => {
              confirmingClearAll = false;
              selectedId = null;
              onClearAll();
            }}
          >
            {i18n.t("history.delete_all.confirm_cta")}
          </button>
        </div>
      </div>
    </div>
  {/if}
</section>

<style>
  .history-view {
    flex: 1;
    min-height: 0;
    width: 100%;
    max-width: var(--komz-size-max-content-width-desktop);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
  }

  .history-view.is-empty {
    justify-content: center;
  }

  .list-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--komz-space-3);
  }

  .stack-xs {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .clear-btn {
    padding-right: 0;
  }

  .plain-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .history-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 14px;
    padding: 16px 18px;
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-surface-variant);
    transition: background-color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .history-row:hover {
    background: var(--komz-color-surface-pressed);
  }

  .history-main {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    padding: 0;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .history-meta {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .history-excerpt {
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    margin: 0;
    color: var(--komz-color-text-primary);
  }

  /* Detail view */
  .detail-view {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .detail-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
    margin-bottom: var(--komz-space-6);
  }

  .back-btn {
    padding-left: 0;
  }

  .detail-body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
    padding-bottom: var(--komz-space-6);
  }

  .corrected-block {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .detail-footer {
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
  }

  .detail-actions {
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

  /* Empty state & confirmation */
  .center-card {
    width: 100%;
    max-width: 460px;
    margin: auto;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
    text-align: center;
  }

  .center-actions {
    display: flex;
    justify-content: center;
  }

  .confirm-sheet {
    max-width: 460px;
  }
</style>
