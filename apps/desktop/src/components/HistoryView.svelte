<script lang="ts">
  import { formatDateTime, formatDuration } from "../lib/format";
  import type { Translator } from "../lib/i18n";
  import type { HistoryItem } from "../lib/types";

  interface Props {
    i18n: Translator;
    history: HistoryItem[];
    onCopy: (text: string) => void;
    onExportTxt: (text: string) => void;
    onDeleteItem: (id: string) => void;
    onClearAll: () => void;
    onGoRecord: () => void;
  }

  let { i18n, history, onCopy, onExportTxt, onDeleteItem, onClearAll, onGoRecord }: Props =
    $props();

  let selectedId = $state<string | null>(null);
  let confirmingClear = $state(false);

  let selectedItem = $derived(history.find((i) => i.id === selectedId) ?? null);

  function statusBadge(item: HistoryItem): { label: string; cls: string } | null {
    switch (item.feedbackStatus) {
      case "sent":
        return { label: i18n.t("history.status.sent"), cls: "badge-success" };
      case "queued":
        return { label: i18n.t("history.pending_feedback"), cls: "badge-warning" };
      case "unconfigured":
        return { label: i18n.t("history.status.unconfigured"), cls: "badge-warning" };
      case "local_only":
        return { label: i18n.t("history.status.local"), cls: "" };
      case "failed":
        return { label: i18n.t("history.status.failed"), cls: "badge-danger" };
      default:
        return null;
    }
  }
</script>

<section class="history-view" aria-labelledby="history-heading">
  <div class="section-head">
    <div class="head-title">
      <h1 id="history-heading">{i18n.t("history.title")}</h1>
      {#if history.length > 0}
        <span class="badge">{i18n.tp("history.count", history.length)}</span>
      {/if}
    </div>
    {#if history.length > 0 && !selectedItem}
      {#if confirmingClear}
        <div class="confirm-row">
          <span class="confirm-text">{i18n.t("history.delete_all.confirm_title")}</span>
          <div class="confirm-actions">
            <button
              type="button"
              class="btn btn-secondary"
              onclick={() => (confirmingClear = false)}
            >
              {i18n.t("history.delete_all.cancel")}
            </button>
            <button
              type="button"
              class="btn btn-danger"
              onclick={() => {
                confirmingClear = false;
                onClearAll();
              }}
            >
              {i18n.t("history.delete_all.confirm_cta")}
            </button>
          </div>
        </div>
      {:else}
        <button
          type="button"
          class="btn btn-danger"
          onclick={() => (confirmingClear = true)}
        >
          {i18n.t("history.delete_all")}
        </button>
      {/if}
    {/if}
  </div>

  {#if selectedItem}
    {@const badge = statusBadge(selectedItem)}
    <article class="card detail-card">
      <div class="detail-top">
        <button
          type="button"
          class="btn btn-ghost"
          aria-label={i18n.t("a11y.back")}
          onclick={() => (selectedId = null)}
        >
          ← {i18n.t("a11y.back")}
        </button>
        <button
          type="button"
          class="btn btn-danger"
          aria-label={i18n.t("a11y.delete_item")}
          onclick={() => {
            const id = selectedItem.id;
            selectedId = null;
            onDeleteItem(id);
          }}
        >
          {i18n.t("history.action.delete")}
        </button>
      </div>

      <div class="meta-row">
        <span>{formatDateTime(selectedItem.createdAt, i18n.lang)}</span>
        <span class="badge">
          {selectedItem.source === "mic"
            ? i18n.t("history.source.mic")
            : (selectedItem.sourceFilename ?? i18n.t("history.source.import"))}
        </span>
        <span class="badge">{formatDuration(selectedItem.durationMs, i18n.lang)}</span>
        <span class="badge">{selectedItem.modelId}</span>
        {#if selectedItem.rating}
          <span class="badge">{selectedItem.rating === "good" ? "👍" : "👎"}</span>
        {/if}
        {#if badge}
          <span class={`badge ${badge.cls}`}>{badge.label}</span>
        {/if}
      </div>

      <div class="transcript-body">
        {selectedItem.transcript || i18n.t("result.empty_speech")}
      </div>

      {#if selectedItem.correctedText}
        <div class="corrected-block">
          <strong>{i18n.t("history.corrected_label")}</strong>
          <p>{selectedItem.correctedText}</p>
        </div>
      {/if}

      <div class="detail-actions">
        <button
          type="button"
          class="btn btn-primary"
          disabled={!selectedItem.transcript}
          aria-label={i18n.t("a11y.copy_transcript")}
          onclick={() => onCopy(selectedItem.transcript)}
        >
          {i18n.t("history.action.copy")}
        </button>
        <button
          type="button"
          class="btn btn-secondary"
          disabled={!selectedItem.transcript}
          aria-label={i18n.t("a11y.share_transcript")}
          onclick={() => onExportTxt(selectedItem.transcript)}
        >
          {i18n.t("result.export_txt")}
        </button>
      </div>
    </article>
  {:else if history.length === 0}
    <div class="card empty-state">
      <h2>{i18n.t("history.empty.title")}</h2>
      <p>{i18n.t("history.empty.body")}</p>
      <button type="button" class="btn btn-primary" onclick={onGoRecord}>
        {i18n.t("history.empty.cta")}
      </button>
    </div>
  {:else}
    <div class="history-list">
      {#each history as item (item.id)}
        {@const badge = statusBadge(item)}
        <article class="card history-item">
          <button
            type="button"
            class="item-main"
            onclick={() => (selectedId = item.id)}
          >
            <div class="item-meta">
              <span class="item-date">{formatDateTime(item.createdAt, i18n.lang)}</span>
              <span class="badge">
                {item.source === "mic"
                  ? i18n.t("history.source.mic")
                  : (item.sourceFilename ?? i18n.t("history.source.import"))}
              </span>
              <span class="badge">{formatDuration(item.durationMs, i18n.lang)}</span>
              {#if item.rating}
                <span class="badge">{item.rating === "good" ? "👍" : "👎"}</span>
              {/if}
              {#if badge}
                <span class={`badge ${badge.cls}`}>{badge.label}</span>
              {/if}
            </div>
            <p class="item-preview">
              {item.transcript || i18n.t("result.empty_speech")}
            </p>
          </button>

          <div class="item-actions">
            <button
              type="button"
              class="btn btn-secondary"
              disabled={!item.transcript}
              aria-label={i18n.t("a11y.copy_transcript")}
              onclick={() => onCopy(item.transcript)}
            >
              {i18n.t("history.action.copy")}
            </button>
            <button
              type="button"
              class="btn btn-ghost"
              aria-label={i18n.t("a11y.delete_item")}
              onclick={() => onDeleteItem(item.id)}
            >
              {i18n.t("history.action.delete")}
            </button>
          </div>
        </article>
      {/each}
    </div>
  {/if}
</section>

<style>
  .history-view {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
    max-width: var(--komz-size-max-content-width-desktop);
    width: 100%;
    margin: 0 auto;
    padding-bottom: var(--komz-space-6);
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--komz-space-3);
  }

  .head-title {
    display: flex;
    align-items: center;
    gap: var(--komz-space-3);
  }

  .section-head h1 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-title-size);
    line-height: var(--komz-text-title-line-height);
    font-weight: var(--komz-text-title-weight);
  }

  .confirm-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .confirm-actions {
    display: flex;
    gap: var(--komz-space-2);
  }

  @media (max-width: 719px) {
    .confirm-row {
      width: 100%;
      flex-direction: column;
      align-items: stretch;
    }

    .confirm-actions {
      flex-direction: column-reverse;
      width: 100%;
    }

    .confirm-actions > .btn {
      width: 100%;
    }
  }

  .confirm-text {
    font-size: var(--komz-text-callout-size);
    color: var(--komz-color-danger);
    font-weight: var(--komz-text-headline-weight);
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--komz-space-3);
    padding: var(--komz-space-8) var(--komz-space-5);
  }

  .empty-state h2 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-headline-size);
  }

  .empty-state p {
    margin: var(--komz-space-0);
    color: var(--komz-color-text-secondary);
    max-width: 30rem;
  }

  .history-list {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .history-item {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .item-main {
    text-align: left;
    background: none;
    border: none;
    padding: var(--komz-space-0);
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
    width: 100%;
  }

  .item-meta,
  .meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--komz-space-2);
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-text-secondary);
  }

  .item-preview {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
    color: var(--komz-color-text-primary);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .item-actions {
    display: flex;
    gap: var(--komz-space-2);
    justify-content: flex-end;
    border-top: 1px solid var(--komz-color-border);
    padding-top: var(--komz-space-3);
  }

  .detail-card {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .detail-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .transcript-body {
    padding: var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-background);
    border: 1px solid var(--komz-color-border);
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
    -webkit-user-select: text;
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
  }

  .corrected-block {
    padding: var(--komz-space-3) var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-accent-subtle);
    color: var(--komz-color-text-on-accent-subtle);
  }

  .corrected-block p {
    margin: var(--komz-space-1) var(--komz-space-0) var(--komz-space-0);
    white-space: pre-wrap;
  }

  .detail-actions {
    display: flex;
    flex-wrap: wrap;
    gap: var(--komz-space-3);
  }
</style>
