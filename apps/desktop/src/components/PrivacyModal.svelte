<script lang="ts">
  import type { Dictionary } from "../lib/i18n";

  interface Props {
    t: Dictionary;
    appVersion: string;
    onClose: () => void;
  }

  let { t, appVersion, onClose }: Props = $props();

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
      <h2 id="privacy-modal-title">{t.privacy.title}</h2>
      <button type="button" class="btn btn-ghost" onclick={onClose} aria-label={t.common.close}>
        ✕
      </button>
    </div>

    <div class="modal-body">
      <h3>{t.privacy.pledgeTitle}</h3>
      <ul>
        {#each t.privacy.pledgePoints as point}
          <li>{point}</li>
        {/each}
      </ul>

      <h3>{t.privacy.licensesTitle}</h3>
      <p class="app-license">{t.privacy.appLicense} (v{appVersion})</p>
      <ul>
        {#each t.privacy.depsList as dep}
          <li>{dep}</li>
        {/each}
      </ul>
    </div>

    <div class="modal-foot">
      <button type="button" class="btn btn-primary" onclick={onClose}>
        {t.common.close}
      </button>
    </div>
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
    z-index: 60;
  }

  .modal {
    width: 100%;
    max-width: 540px;
    max-height: 85vh;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    box-shadow: var(--shadow-md);
  }

  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
  }

  .modal-head h2 {
    margin: 0;
    font-size: 1.2rem;
  }

  .modal-body {
    overflow-y: auto;
    padding-right: 0.25rem;
  }

  .modal-body h3 {
    margin: 0.9rem 0 0.4rem;
    font-size: 1rem;
  }

  .modal-body h3:first-child {
    margin-top: 0;
  }

  .modal-body ul {
    margin: 0.25rem 0 0;
    padding-left: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 0.45rem;
    color: var(--text-muted);
    font-size: 0.92rem;
  }

  .app-license {
    margin: 0 0 0.4rem;
    font-weight: 600;
    font-size: 0.92rem;
  }

  .modal-foot {
    display: flex;
    justify-content: flex-end;
    padding-top: 0.5rem;
    border-top: 1px solid var(--border);
  }
</style>
