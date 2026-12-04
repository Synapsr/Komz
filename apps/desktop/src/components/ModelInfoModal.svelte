<script lang="ts">
  import { openExternalUrl } from "../lib/api";
  import type { Translator } from "../lib/i18n";
  import {
    MODELS_PAGE_URL,
    packDisplayName,
    packExactSizeLabel,
    packGenerationLabel,
    packLanguageLabel,
  } from "../lib/models";
  import type { ModelPack } from "../lib/types";
  import Icon from "./Icon.svelte";

  interface Props {
    i18n: Translator;
    pack: ModelPack;
    onClose: () => void;
  }

  let { i18n, pack, onClose }: Props = $props();

  let displayName = $derived(packDisplayName(pack, i18n.lang));
  let generation = $derived(packGenerationLabel(pack));
  let exactSize = $derived(packExactSizeLabel(pack.downloadSize, i18n.lang));
  let language = $derived(packLanguageLabel(pack, i18n));

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      event.stopPropagation();
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class="sheet-backdrop info-backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}
>
  <div
    class="sheet-panel info-panel"
    role="dialog"
    aria-modal="true"
    aria-labelledby="model-info-title"
  >
    <div class="sheet-handle" aria-hidden="true"></div>
    <div class="info-head">
      <div class="info-title-row">
        <h2 id="model-info-title" class="t-title">{displayName}</h2>
        <span class="pill pill-neutral">{generation}</span>
      </div>
      <button
        type="button"
        class="icon-btn-sm"
        aria-label={i18n.t("a11y.close_sheet")}
        onclick={onClose}
      >
        <Icon name="x" size={19} />
      </button>
    </div>

    <dl class="info-grid">
      <div class="info-row">
        <dt class="t-caption text-secondary">{i18n.t("models.info.generation")}</dt>
        <dd class="t-callout">{generation}</dd>
      </div>
      <div class="info-row">
        <dt class="t-caption text-secondary">{i18n.t("models.info.id")}</dt>
        <dd class="t-caption mono">{pack.id}</dd>
      </div>
      <div class="info-row">
        <dt class="t-caption text-secondary">{i18n.t("models.info.size")}</dt>
        <dd class="t-callout">{exactSize}</dd>
      </div>
      <div class="info-row">
        <dt class="t-caption text-secondary">{i18n.t("models.info.language")}</dt>
        <dd class="t-callout">{language}</dd>
      </div>
    </dl>

    <div class="info-links">
      {#if pack.huggingfaceUrl}
        <button
          type="button"
          class="btn btn-secondary btn-sm btn-full"
          onclick={() => void openExternalUrl(pack.huggingfaceUrl!)}
        >
          <Icon name="export" size={17} />
          <span>{i18n.t("models.info.model_card")}</span>
        </button>
      {/if}
      <button
        type="button"
        class="btn btn-quiet btn-full"
        onclick={() => void openExternalUrl(MODELS_PAGE_URL)}
      >
        {i18n.t("models.info.all_models")}
      </button>
    </div>
  </div>
</div>

<style>
  .info-backdrop {
    z-index: 65;
  }

  .info-panel {
    max-width: 400px;
  }

  .info-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
  }

  .info-title-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 10px;
    min-width: 0;
  }

  .info-grid {
    margin: 0;
    background: var(--komz-color-surface-variant);
    border-radius: var(--komz-radius-md);
    padding: 4px 16px;
    display: flex;
    flex-direction: column;
  }

  .info-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
    padding: 11px 0;
  }

  .info-row + .info-row {
    border-top: 1px solid var(--komz-color-border);
  }

  .info-row dt,
  .info-row dd {
    margin: 0;
  }

  .info-row dt {
    flex-shrink: 0;
    white-space: nowrap;
  }

  .info-row dd {
    min-width: 0;
    text-align: right;
    color: var(--komz-color-text-primary);
    font-weight: 500;
    word-break: break-word;
  }

  .mono {
    font-family: var(--komz-font-mono);
    font-size: 12.5px;
  }

  .info-links {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
</style>
