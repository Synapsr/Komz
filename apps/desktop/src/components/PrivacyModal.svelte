<script lang="ts">
  import type { Translator } from "../lib/i18n";

  interface Props {
    i18n: Translator;
    appVersion: string;
    onClose: () => void;
  }

  let { i18n, appVersion, onClose }: Props = $props();

  const depsList = [
    "sherpa-onnx (Apache-2.0) — k2-fsa",
    "ONNX Runtime (MIT) — Microsoft",
    "Silero VAD (MIT) — Silero Team",
    "Tauri (Apache-2.0 / MIT)",
    "Symphonia (MPL-2.0) · Rubato (MIT) · cpal (Apache-2.0)",
    "Svelte (MIT)",
  ];

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      onClose();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class="backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget) onClose();
  }}
>
  <div
    class="modal card"
    role="dialog"
    aria-modal="true"
    aria-labelledby="privacy-modal-title"
    tabindex="-1"
  >
    <div class="modal-head">
      <h2 id="privacy-modal-title">{i18n.t("privacy.title")}</h2>
      <button
        type="button"
        class="btn btn-ghost"
        onclick={onClose}
        aria-label={i18n.t("a11y.close_sheet")}
      >
        ✕
      </button>
    </div>

    <div class="modal-body">
      <div class="pledge-list">
        <div class="pledge-item">
          <h3>{i18n.t("privacy.point_offline.title")}</h3>
          <p>{i18n.t("privacy.point_offline.body")}</p>
        </div>
        <div class="pledge-item">
          <h3>{i18n.t("privacy.point_no_tracking.title")}</h3>
          <p>{i18n.t("privacy.point_no_tracking.body")}</p>
        </div>
        <div class="pledge-item">
          <h3>{i18n.t("privacy.point_network.title")}</h3>
          <p>{i18n.t("privacy.point_network.body")}</p>
        </div>
        <div class="pledge-item">
          <h3>{i18n.t("privacy.point_dataset.title")}</h3>
          <p>{i18n.t("privacy.point_dataset.body")}</p>
        </div>
      </div>

      <div class="licenses-section">
        <h3>{i18n.t("settings.licenses.link")}</h3>
        <p class="about-body">
          {i18n.t("settings.about.body")} ({i18n.t("settings.about.version", {
            version: appVersion,
          })})
        </p>
        <ul>
          {#each depsList as dep}
            <li>{dep}</li>
          {/each}
        </ul>
      </div>
    </div>

    <div class="modal-foot">
      <button type="button" class="btn btn-primary" onclick={onClose}>
        {i18n.t("privacy.close")}
      </button>
    </div>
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
    z-index: 60;
  }

  .modal {
    width: 100%;
    max-width: var(--komz-size-sheet-max-width);
    max-height: 85vh;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
    box-shadow: var(--komz-shadow-lg);
  }

  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-2);
  }

  .modal-head h2 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-headline-weight);
  }

  .modal-body {
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
    padding-right: var(--komz-space-1);
  }

  .pledge-list {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .pledge-item h3,
  .licenses-section h3 {
    margin: var(--komz-space-0) var(--komz-space-0) var(--komz-space-1);
    font-size: var(--komz-text-callout-size);
    font-weight: var(--komz-text-headline-weight);
  }

  .pledge-item p,
  .about-body {
    margin: var(--komz-space-0);
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
  }

  .licenses-section {
    padding-top: var(--komz-space-3);
    border-top: 1px solid var(--komz-color-border);
  }

  .licenses-section ul {
    margin: var(--komz-space-2) var(--komz-space-0) var(--komz-space-0);
    padding-left: var(--komz-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-1);
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
  }

  .modal-foot {
    display: flex;
    justify-content: flex-end;
    padding-top: var(--komz-space-3);
    border-top: 1px solid var(--komz-color-border);
  }

  @media (max-width: 719px) {
    .modal-foot > .btn {
      width: 100%;
    }
  }
</style>
