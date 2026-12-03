<script lang="ts">
  import type { Translator } from "../lib/i18n";
  import Icon from "./Icon.svelte";

  interface Props {
    i18n: Translator;
    onClose: () => void;
  }

  let { i18n, onClose }: Props = $props();

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class="sheet-backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}
>
  <div
    class="sheet-panel privacy-modal"
    role="dialog"
    aria-modal="true"
    aria-labelledby="privacy-modal-title"
    tabindex="-1"
  >
    <div class="sheet-handle" aria-hidden="true"></div>
    <div class="modal-head">
      <h2 id="privacy-modal-title" class="t-title">{i18n.t("privacy.title")}</h2>
      <button
        type="button"
        class="icon-btn-sm"
        onclick={onClose}
        aria-label={i18n.t("a11y.close_sheet")}
      >
        <Icon name="x" size={19} />
      </button>
    </div>

    <div>
      <span class="pill pill-sea">
        <Icon name="shield-check" size={15} />
        <span>{i18n.t("privacy.point_offline.title")}</span>
      </span>
    </div>

    <div class="pledge-list">
      <div class="surface-block pledge-item">
        <h3 class="t-headline">{i18n.t("privacy.point_offline.title")}</h3>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_offline.body")}</p>
      </div>
      <div class="surface-block pledge-item">
        <h3 class="t-headline">{i18n.t("privacy.point_no_tracking.title")}</h3>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_no_tracking.body")}</p>
      </div>
      <div class="surface-block pledge-item">
        <h3 class="t-headline">{i18n.t("privacy.point_network.title")}</h3>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_network.body")}</p>
      </div>
      <div class="surface-block pledge-item">
        <h3 class="t-headline">{i18n.t("privacy.point_dataset.title")}</h3>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_dataset.body")}</p>
      </div>
    </div>

    <button type="button" class="btn btn-primary btn-full" onclick={onClose}>
      {i18n.t("privacy.close")}
    </button>
  </div>
</div>

<style>
  .privacy-modal {
    max-height: 88vh;
  }

  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-2);
  }

  .pledge-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    overflow-y: auto;
  }

  .pledge-item {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
</style>
