<script lang="ts">
  import type { Translator } from "../lib/i18n";
  import Icon from "./Icon.svelte";

  interface Props {
    i18n: Translator;
    busy?: boolean;
    onAccept: () => void;
    onDecline: () => void;
    onOpenPrivacy: () => void;
  }

  let { i18n, busy = false, onAccept, onDecline, onOpenPrivacy }: Props = $props();

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && !busy) {
      onDecline();
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<div
  class="sheet-backdrop"
  role="presentation"
  onclick={(e) => {
    if (e.target === e.currentTarget && !busy) onDecline();
  }}
>
  <div
    class="sheet-panel consent-panel"
    role="dialog"
    aria-modal="true"
    aria-labelledby="consent-once-title"
  >
    <div class="sheet-handle" aria-hidden="true"></div>

    <div class="consent-top">
      <div class="icon-circle sea">
        <Icon name="shield-check" size={26} />
      </div>
      <div class="stack-sm">
        <h2 id="consent-once-title" class="t-title">
          {i18n.t("feedback.consent_once.title")}
        </h2>
        <p class="t-body text-secondary">
          {i18n.t("feedback.consent_once.body")}
        </p>
      </div>
      <button type="button" class="privacy-link" onclick={onOpenPrivacy}>
        {i18n.t("feedback.consent.privacy_link")}
      </button>
    </div>

    <div class="consent-actions">
      <button
        type="button"
        class="btn btn-primary btn-full"
        disabled={busy}
        onclick={onAccept}
      >
        {i18n.t("feedback.consent_once.accept")}
      </button>
      <button
        type="button"
        class="btn btn-quiet btn-full"
        disabled={busy}
        onclick={onDecline}
      >
        {i18n.t("feedback.consent_once.later")}
      </button>
    </div>
  </div>
</div>

<style>
  .consent-panel {
    max-width: 440px;
  }

  .consent-top {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 14px;
  }

  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .privacy-link {
    border: none;
    background: transparent;
    padding: 0;
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-caption-size);
    font-weight: 500;
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  .privacy-link:hover {
    color: var(--komz-color-text-primary);
  }

  .consent-actions {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 4px;
  }
</style>
