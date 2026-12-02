<script lang="ts">
  import type { Dictionary } from "../lib/i18n";
  import { formatDateTime, formatDuration } from "../lib/format";
  import type { HistoryItem, UiLanguage } from "../lib/types";

  interface Props {
    t: Dictionary;
    lang: UiLanguage;
    history: HistoryItem[];
    onCopy: (text: string) => void;
    onExportTxt: (text: string) => void;
    onDeleteItem: (id: string) => void;
    onClearAll: () => void;
  }

  let { t, lang, history, onCopy, onExportTxt, onDeleteItem, onClearAll }: Props = $props();

  let selectedId = $state<string | null>(null);
  let confirmingClear = $state(false);

  let selectedItem = $derived(history.find((i) => i.id === selectedId) ?? null);

  function statusBadge(item: HistoryItem): { label: string; cls: string } | null {
    switch (item.feedbackStatus) {
      case "sent":
        return { label: t.history.badgeSent, cls: "badge-success" };
      case "queued":
        return { label: t.history.badgeQueued, cls: "badge-warning" };
      case "unconfigured":
        return { label: t.history.badgeUnconfigured, cls: "badge-warning" };
      case "local_only":
        return { label: t.history.badgeLocal, cls: "" };
      case "failed":
        return { label: t.history.badgeFailed, cls: "badge-danger" };
      default:
        return null;
    }
  }
</script>

<section class="history-view" aria-labelledby="history-heading">
  <div class="section-head">
    <h1 id="history-heading">{t.history.title}</h1>
    {#if history.length > 0 && !selectedItem}
      {#if confirmingClear}
        <div class="confirm-row">
          <span class="confirm-text">{t.history.confirmDeleteAll}</span>
          <button
            type="button"
            class="btn btn-secondary"
            onclick={() => (confirmingClear = false)}
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            class="btn btn-danger"
            onclick={() => {
              confirmingClear = false;
              onClearAll();
            }}
          >
            {t.history.confirmYes}
          </button>
        </div>
      {:else}
        <button
          type="button"
          class="btn btn-danger"
          onclick={() => (confirmingClear = true)}
        >
          {t.history.deleteAll}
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
          onclick={() => (selectedId = null)}
        >
          ← {t.history.backToList}
        </button>
        <button
          type="button"
          class="btn btn-danger"
          onclick={() => {
            const id = selectedItem.id;
            selectedId = null;
            onDeleteItem(id);
          }}
        >
          {t.common.delete}
        </button>
      </div>

      <div class="meta-row">
        <span>{formatDateTime(selectedItem.createdAt, lang)}</span>
        <span class="badge">
          {selectedItem.source === "mic"
            ? t.transcribe.sourceMic
            : (selectedItem.sourceFilename ?? t.transcribe.sourceImport)}
        </span>
        <span class="badge">{formatDuration(selectedItem.durationMs)}</span>
        <span class="badge">{selectedItem.modelId}</span>
        {#if selectedItem.rating}
          <span class="badge">{selectedItem.rating === "good" ? "👍" : "👎"}</span>
        {/if}
        {#if badge}
          <span class={`badge ${badge.cls}`}>{badge.label}</span>
        {/if}
      </div>

      <div class="transcript-body">
        {selectedItem.transcript || t.transcribe.emptyTranscript}
      </div>

      {#if selectedItem.correctedText}
        <div class="corrected-block">
          <strong>{t.history.correctedLabel}</strong>
          <p>{selectedItem.correctedText}</p>
        </div>
      {/if}

      <div class="detail-actions">
        <button
          type="button"
          class="btn btn-primary"
          disabled={!selectedItem.transcript}
          onclick={() => onCopy(selectedItem.transcript)}
        >
          {t.common.copy}
        </button>
        <button
          type="button"
          class="btn btn-secondary"
          disabled={!selectedItem.transcript}
          onclick={() => onExportTxt(selectedItem.transcript)}
        >
          {t.transcribe.exportTxt}
        </button>
      </div>
    </article>
  {:else if history.length === 0}
    <div class="card empty-state">
      <h2>{t.history.emptyTitle}</h2>
      <p>{t.history.emptyBody}</p>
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
              <span class="item-date">{formatDateTime(item.createdAt, lang)}</span>
              <span class="badge">
                {item.source === "mic"
                  ? t.transcribe.sourceMic
                  : (item.sourceFilename ?? t.transcribe.sourceImport)}
              </span>
              <span class="badge">{formatDuration(item.durationMs)}</span>
              {#if item.rating}
                <span class="badge">{item.rating === "good" ? "👍" : "👎"}</span>
              {/if}
              {#if badge}
                <span class={`badge ${badge.cls}`}>{badge.label}</span>
              {/if}
            </div>
            <p class="item-preview">
              {item.transcript || t.transcribe.emptyTranscript}
            </p>
          </button>

          <div class="item-actions">
            <button
              type="button"
              class="btn btn-secondary"
              disabled={!item.transcript}
              onclick={() => onCopy(item.transcript)}
            >
              {t.common.copy}
            </button>
            <button
              type="button"
              class="btn btn-ghost"
              aria-label={t.common.delete}
              onclick={() => onDeleteItem(item.id)}
            >
              {t.common.delete}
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
    gap: 1rem;
    max-width: 680px;
    width: 100%;
    margin: 0 auto;
    padding-bottom: 1.5rem;
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.65rem;
  }

  .section-head h1 {
    margin: 0;
    font-size: 1.35rem;
  }

  .confirm-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
  }

  .confirm-text {
    font-size: 0.88rem;
    color: var(--danger);
    font-weight: 600;
  }

  .empty-state {
    text-align: center;
    padding: 2rem 1.25rem;
  }

  .empty-state h2 {
    margin: 0 0 0.4rem;
    font-size: 1.1rem;
  }

  .empty-state p {
    margin: 0;
    color: var(--text-muted);
  }

  .history-list {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }

  .history-item {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 0.9rem 1rem;
  }

  .item-main {
    text-align: left;
    background: none;
    border: none;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    width: 100%;
  }

  .item-meta,
  .meta-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
    font-size: 0.84rem;
    color: var(--text-muted);
  }

  .item-preview {
    margin: 0;
    font-size: 0.98rem;
    color: var(--text);
    display: -webkit-box;
    -webkit-line-clamp: 3;
    line-clamp: 3;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .item-actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
    border-top: 1px solid var(--border);
    padding-top: 0.6rem;
  }

  .detail-card {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .detail-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .transcript-body {
    padding: 0.95rem 1rem;
    border-radius: var(--radius-sm);
    background: var(--bg);
    border: 1px solid var(--border);
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
    -webkit-user-select: text;
    font-size: 1.05rem;
    line-height: 1.65;
  }

  .corrected-block {
    padding: 0.75rem 0.9rem;
    border-radius: var(--radius-sm);
    background: var(--accent-soft);
    color: var(--accent-text);
  }

  .corrected-block p {
    margin: 0.25rem 0 0;
    white-space: pre-wrap;
  }

  .detail-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }
</style>
