<script lang="ts">
  import { formatBytes, formatPercent } from "../lib/format";
  import type { Translator } from "../lib/i18n";
  import {
    isRecommendedPack,
    packApproxSizeLabel,
    packDescription,
    packDisplayName,
    selectDefaultPack,
  } from "../lib/models";
  import type { Catalog, DownloadProgress, InstalledPack, ModelPack } from "../lib/types";
  import Icon from "./Icon.svelte";
  import KomzSky from "./KomzSky.svelte";
  import ModelInfoModal from "./ModelInfoModal.svelte";

  interface Props {
    i18n: Translator;
    skyTheme: "light" | "dark" | "auto";
    catalog: Catalog;
    installedPacks: InstalledPack[];
    availableDiskBytes: number;
    downloadProgress: DownloadProgress | null;
    downloadingPackId: string | null;
    errorMessage: string | null;
    onDownload: (packId: string) => void;
    onCancelDownload: (packId: string) => void;
    onContinue: () => void;
    onRefreshDiskSpace?: () => Promise<number>;
    onClearError?: () => void;
  }

  let {
    i18n,
    skyTheme,
    catalog,
    installedPacks,
    availableDiskBytes,
    downloadProgress,
    downloadingPackId,
    errorMessage,
    onDownload,
    onCancelDownload,
    onContinue,
    onRefreshDiskSpace,
    onClearError,
  }: Props = $props();

  let selectedPackId = $state<string>("");
  let showOtherModelSheet = $state(false);
  let infoPack = $state<ModelPack | null>(null);
  let pausedPackId = $state<string | null>(null);
  let pausedProgress = $state<DownloadProgress | null>(null);
  let storageErrorPack = $state<ModelPack | null>(null);

  $effect(() => {
    if (!selectedPackId || !catalog.packs.some((p) => p.id === selectedPackId)) {
      selectedPackId = selectDefaultPack(catalog.packs)?.id ?? "";
    }
  });

  let selectedPack = $derived(
    catalog.packs.find((p) => p.id === selectedPackId) ?? selectDefaultPack(catalog.packs),
  );
  let installedPack = $derived(installedPacks[0] ?? null);
  let hasInstalled = $derived(installedPacks.length > 0);
  let activeDownloadPack = $derived(
    catalog.packs.find((p) => p.id === (downloadingPackId ?? pausedPackId)) ?? selectedPack,
  );

  function phaseLabel(phase: DownloadProgress["phase"]): string {
    switch (phase) {
      case "downloading":
        return i18n.t("onboarding.downloading.title");
      case "verifying":
      case "finalizing":
        return i18n.t("onboarding.downloading.verifying");
      case "extracting":
        return i18n.t("onboarding.downloading.extracting");
    }
  }

  function lowDiskNeeded(pack: ModelPack, freeBytes = availableDiskBytes): number | null {
    if (freeBytes <= 0) return null;
    const multiplier = pack.archive ? 2.5 : 1.2;
    const needed = Math.round(pack.downloadSize * multiplier);
    return freeBytes < needed ? needed : null;
  }

  async function startInstall(pack: ModelPack | null) {
    if (!pack) return;
    storageErrorPack = null;
    let freeBytes = availableDiskBytes;
    if (onRefreshDiskSpace) {
      try {
        freeBytes = await onRefreshDiskSpace();
      } catch {
        freeBytes = availableDiskBytes;
      }
    }
    if (lowDiskNeeded(pack, freeBytes) !== null) {
      storageErrorPack = pack;
      showOtherModelSheet = false;
      return;
    }
    pausedPackId = null;
    pausedProgress = null;
    showOtherModelSheet = false;
    onClearError?.();
    onDownload(pack.id);
  }

  function handlePauseDownload() {
    if (!downloadingPackId) return;
    pausedPackId = downloadingPackId;
    pausedProgress = downloadProgress ? { ...downloadProgress } : null;
    onCancelDownload(downloadingPackId);
  }

  function handleAbortDownload() {
    const id = downloadingPackId ?? pausedPackId;
    pausedPackId = null;
    pausedProgress = null;
    if (id && downloadingPackId) {
      onCancelDownload(id);
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (infoPack) {
        infoPack = null;
      } else if (showOtherModelSheet) {
        showOtherModelSheet = false;
      }
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<section class="onboarding-shell" aria-labelledby="onboarding-title">
  {#if downloadingPackId && downloadProgress}
    <!-- Downloading state -->
    {@const pct = formatPercent(downloadProgress.percent, i18n.lang)}
    <div class="onboarding-scroll centered">
      <div class="center-card">
        <div class="icon-circle sea">
          <Icon name="download-simple" size={26} />
        </div>
        <div class="stack-sm">
          <h1 id="onboarding-title" class="t-title">
            {phaseLabel(downloadProgress.phase)}
          </h1>
          <p class="t-body text-secondary">
            {i18n.t("onboarding.downloading.subtitle", {
              packName: activeDownloadPack ? packDisplayName(activeDownloadPack, i18n.lang) : "",
            })}
          </p>
        </div>

        <div
          class="progress-block"
          aria-live="polite"
          aria-label={i18n.t("a11y.download_progress", { percent: pct })}
        >
          <div class="progress-track">
            <div
              class="progress-fill"
              style:width={`${Math.max(2, Math.min(100, downloadProgress.percent))}%`}
            ></div>
          </div>
          <p class="t-caption text-secondary">
            {i18n.t("onboarding.downloading.progress", {
              downloaded: formatBytes(downloadProgress.downloadedBytes, i18n.lang),
              total: formatBytes(downloadProgress.totalBytes, i18n.lang),
              percent: pct,
            })}
          </p>
        </div>

        <div class="btn-row">
          <button type="button" class="btn btn-secondary" onclick={handleAbortDownload}>
            {i18n.t("onboarding.downloading.cancel")}
          </button>
          <button type="button" class="btn btn-primary" onclick={handlePauseDownload}>
            <Icon name="pause" size={18} />
            <span>{i18n.t("onboarding.downloading.pause")}</span>
          </button>
        </div>
      </div>
    </div>
  {:else if pausedPackId && pausedProgress && !hasInstalled}
    <!-- Paused state -->
    {@const pct = formatPercent(pausedProgress.percent, i18n.lang)}
    <div class="onboarding-scroll centered">
      <div class="center-card">
        <div class="icon-circle neutral">
          <Icon name="pause" size={26} />
        </div>
        <div class="stack-sm">
          <h1 id="onboarding-title" class="t-title">
            {i18n.t("onboarding.downloading.paused")}
          </h1>
          <p class="t-body text-secondary">
            {i18n.t("onboarding.downloading.subtitle", {
              packName: activeDownloadPack ? packDisplayName(activeDownloadPack, i18n.lang) : "",
            })}
          </p>
        </div>

        <div class="progress-block">
          <div class="progress-track">
            <div
              class="progress-fill paused"
              style:width={`${Math.max(2, Math.min(100, pausedProgress.percent))}%`}
            ></div>
          </div>
          <p class="t-caption text-secondary">
            {i18n.t("onboarding.downloading.progress", {
              downloaded: formatBytes(pausedProgress.downloadedBytes, i18n.lang),
              total: formatBytes(pausedProgress.totalBytes, i18n.lang),
              percent: pct,
            })}
          </p>
        </div>

        <div class="btn-row">
          <button type="button" class="btn btn-secondary" onclick={handleAbortDownload}>
            {i18n.t("onboarding.downloading.cancel")}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            onclick={() => startInstall(activeDownloadPack)}
          >
            <Icon name="play" size={18} />
            <span>{i18n.t("onboarding.downloading.resume")}</span>
          </button>
        </div>
      </div>
    </div>
  {:else if hasInstalled && installedPack}
    <!-- Onboarding Done state -->
    <div class="onboarding-scroll centered">
      <div class="center-card">
        <div class="icon-circle success">
          <Icon name="check" size={28} />
        </div>
        <div class="stack-sm">
          <h1 id="onboarding-title" class="t-display">
            {i18n.t("onboarding.done.title")}
          </h1>
          <p class="t-body text-secondary">
            {i18n.t("onboarding.done.subtitle", {
              packName: packDisplayName(installedPack, i18n.lang),
            })}
          </p>
        </div>
        <div class="done-cta">
          <button type="button" class="btn btn-primary btn-done" onclick={onContinue}>
            {i18n.t("onboarding.done.start_cta")}
          </button>
        </div>
      </div>
    </div>
  {:else if storageErrorPack}
    <!-- Storage Full calm error state -->
    {@const needed = lowDiskNeeded(storageErrorPack) ?? storageErrorPack.downloadSize}
    <div class="onboarding-scroll centered">
      <div class="center-card" role="alert">
        <div class="icon-circle danger">
          <Icon name="hard-drive" size={26} />
        </div>
        <div class="stack-sm">
          <h1 id="onboarding-title" class="t-title">
            {i18n.t("errors.storage_full.title")}
          </h1>
          <p class="t-body text-secondary">
            {i18n.t("errors.storage_full.body", {
              needed: formatBytes(needed, i18n.lang),
              available: formatBytes(availableDiskBytes, i18n.lang),
            })}
          </p>
        </div>
        <div class="btn-row">
          <button
            type="button"
            class="btn btn-secondary"
            onclick={() => {
              storageErrorPack = null;
              showOtherModelSheet = true;
            }}
          >
            {i18n.t("models.choose_voice")}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            onclick={() => startInstall(storageErrorPack)}
          >
            {i18n.t("errors.storage_full.action")}
          </button>
        </div>
      </div>
    </div>
  {:else if errorMessage}
    <!-- Download failed calm error state -->
    <div class="onboarding-scroll centered">
      <div class="center-card" role="alert">
        <div class="icon-circle danger">
          <Icon name="warning-circle" size={26} />
        </div>
        <div class="stack-sm">
          <h1 id="onboarding-title" class="t-title">
            {i18n.t("errors.download_failed.title")}
          </h1>
          <p class="t-body text-secondary">
            {i18n.t("errors.download_failed.body")}
          </p>
        </div>
        <div class="btn-row">
          <button
            type="button"
            class="btn btn-secondary"
            onclick={() => onClearError?.()}
          >
            {i18n.t("errors.dismiss")}
          </button>
          <button
            type="button"
            class="btn btn-primary"
            onclick={() => startInstall(selectedPack)}
          >
            {i18n.t("errors.download_failed.action")}
          </button>
        </div>
      </div>
    </div>
  {:else}
    <!-- Default Breton v3 Onboarding screen -->
    <div class="onboarding-scroll centered">
      <div class="onboarding-layout">
        <div class="hero-card">
          <KomzSky theme={skyTheme} variant="hero" />
          <div class="hero-mark" aria-hidden="true">
            <span class="hero-bar" style:height="28px"></span>
            <span class="hero-bar" style:height="58px"></span>
            <span class="hero-bar" style:height="82px"></span>
            <span class="hero-bar" style:height="58px"></span>
            <span class="hero-bar" style:height="28px"></span>
          </div>
        </div>

        <div class="hero-copy">
          <div class="stack-sm">
            <h1 id="onboarding-title" class="t-display">
              {i18n.t("onboarding.welcome.title")}
            </h1>
            <p class="t-body text-secondary">
              {i18n.t("onboarding.welcome.subtitle")}
            </p>
          </div>

          <div>
            <span class="pill pill-sea">
              {i18n.t("models.breton_offline_pill")}
            </span>
          </div>

          {#if selectedPack}
            <div class="desktop-cta">
              <button
                type="button"
                class="btn btn-primary cta-install"
                onclick={() => startInstall(selectedPack)}
              >
                <Icon name="download-simple" size={19} />
                <span>
                  {i18n.t("models.install_cta", {
                    packName: packDisplayName(selectedPack, i18n.lang),
                  })}
                </span>
              </button>
              <div class="cta-subrow">
                <span class="size-hint">
                  {packApproxSizeLabel(selectedPack.downloadSize, i18n.lang)}
                </span>
                <span class="size-dot" aria-hidden="true">·</span>
                <button
                  type="button"
                  class="btn btn-quiet other-model-btn"
                  onclick={() => (showOtherModelSheet = true)}
                >
                  {i18n.t("models.choose_voice")}
                </button>
              </div>
            </div>
          {/if}
        </div>
      </div>
    </div>

    <!-- Phone-only sticky footer -->
    {#if selectedPack}
      <footer class="sticky-footer phone-only">
        <div class="sticky-footer-inner">
          <button
            type="button"
            class="btn btn-primary btn-full"
            onclick={() => startInstall(selectedPack)}
          >
            <Icon name="download-simple" size={19} />
            <span>
              {i18n.t("models.install_cta", {
                packName: packDisplayName(selectedPack, i18n.lang),
              })}
            </span>
          </button>
          <button
            type="button"
            class="btn btn-quiet"
            onclick={() => (showOtherModelSheet = true)}
          >
            {i18n.t("models.choose_voice")}
          </button>
          <p class="size-hint">
            {packApproxSizeLabel(selectedPack.downloadSize, i18n.lang)} · {i18n.t(
              "onboarding.choose_pack.wifi_hint",
            )}
          </p>
        </div>
      </footer>
    {/if}
  {/if}

  {#if showOtherModelSheet}
    <div
      class="sheet-backdrop"
      role="presentation"
      onclick={(e) => {
        if (e.target === e.currentTarget) showOtherModelSheet = false;
      }}
    >
      <div
        class="sheet-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="other-model-title"
      >
        <div class="sheet-handle" aria-hidden="true"></div>
        <div class="sheet-header">
          <h2 id="other-model-title" class="t-title">
            {i18n.t("models.choose_voice_title")}
          </h2>
          <button
            type="button"
            class="icon-btn-sm"
            aria-label={i18n.t("a11y.close_sheet")}
            onclick={() => (showOtherModelSheet = false)}
          >
            <Icon name="x" size={19} />
          </button>
        </div>

        <p class="t-callout text-secondary">
          {i18n.t("onboarding.choose_pack.subtitle")}
        </p>

        <div class="model-options" role="radiogroup" aria-labelledby="other-model-title">
          {#each catalog.packs as pack (pack.id)}
            {@const isSelected = selectedPackId === pack.id}
            {@const recommended = isRecommendedPack(pack)}
            {@const name = packDisplayName(pack, i18n.lang)}
            <div class="model-option-card surface-block" class:surface-selected={isSelected}>
              <button
                type="button"
                role="radio"
                aria-checked={isSelected}
                class="model-option-select"
                onclick={() => (selectedPackId = pack.id)}
              >
                <div class="model-option-main">
                  <div class="model-option-top">
                    <span class="t-headline model-option-name">{name}</span>
                    {#if recommended}
                      <span class={isSelected ? "pill pill-ink" : "pill pill-surface"}>
                        {i18n.t("models.mini.badge")}
                      </span>
                    {/if}
                  </div>
                  <p class="t-callout text-secondary">{packDescription(pack, i18n)}</p>
                  <span class="size-hint">{packApproxSizeLabel(pack.downloadSize, i18n.lang)}</span>
                </div>
                <span class="radio-dot" class:selected={isSelected} aria-hidden="true"></span>
              </button>
              <button
                type="button"
                class="info-trigger"
                aria-label={i18n.t("models.info.button_a11y", { packName: name })}
                onclick={() => (infoPack = pack)}
              >
                <Icon name="info" size={17} />
              </button>
            </div>
          {/each}
        </div>

        {#if selectedPack}
          <button
            type="button"
            class="btn btn-primary btn-full"
            onclick={() => startInstall(selectedPack)}
          >
            <Icon name="download-simple" size={19} />
            <span>
              {i18n.t("models.install_cta", {
                packName: packDisplayName(selectedPack, i18n.lang),
              })}
            </span>
          </button>
        {/if}
      </div>
    </div>
  {/if}

  {#if infoPack}
    <ModelInfoModal {i18n} pack={infoPack} onClose={() => (infoPack = null)} />
  {/if}
</section>

<style>
  .onboarding-shell {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    background: var(--komz-color-background);
  }

  .onboarding-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--komz-space-6);
    display: flex;
    flex-direction: column;
  }

  .onboarding-scroll.centered {
    justify-content: center;
  }

  .onboarding-layout {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-6);
    width: 100%;
    max-width: 440px;
    margin: auto;
  }

  .hero-card {
    position: relative;
    width: 100%;
    height: 256px;
    border-radius: var(--komz-radius-lg);
    overflow: hidden;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: var(--komz-shadow-md);
    background: var(--komz-brand-700);
  }

  .hero-mark {
    position: relative;
    z-index: 2;
    display: flex;
    align-items: center;
    gap: 11px;
  }

  .hero-bar {
    width: 11px;
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-text-on-signature);
    box-shadow: var(--komz-shadow-md);
  }

  :global([data-theme="dark"]) .hero-bar {
    background: var(--komz-color-text-primary);
  }

  @media (prefers-color-scheme: dark) {
    :global(:root:not([data-theme="light"])) .hero-bar {
      background: var(--komz-color-text-primary);
    }
  }

  .hero-copy {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .desktop-cta {
    display: none;
  }

  .cta-subrow {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px;
  }

  .size-hint {
    font-size: 12px;
    line-height: 16px;
    color: var(--komz-color-text-secondary);
    opacity: 0.8;
    margin: 0;
  }

  .size-dot {
    font-size: 12px;
    color: var(--komz-color-text-secondary);
    opacity: 0.5;
  }

  .sticky-footer {
    flex-shrink: 0;
    padding: var(--komz-space-3) var(--komz-space-6) var(--komz-space-6);
    background: var(--komz-color-background);
  }

  .sticky-footer-inner {
    width: 100%;
    max-width: 440px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .center-card {
    width: 100%;
    max-width: 460px;
    margin: auto;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
    text-align: center;
  }

  .progress-block {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .done-cta {
    display: flex;
    justify-content: center;
  }

  .btn-done {
    min-width: 220px;
  }

  .sheet-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
  }

  .model-options {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .model-option-card {
    position: relative;
    padding: 0;
    display: flex;
    align-items: stretch;
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      box-shadow var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .model-option-card:hover {
    background: var(--komz-color-surface-pressed);
  }

  .model-option-select {
    flex: 1;
    min-width: 0;
    border: none;
    background: transparent;
    padding: var(--komz-size-card-padding);
    padding-right: 12px;
    text-align: left;
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--komz-space-3);
  }

  .model-option-main {
    display: flex;
    flex-direction: column;
    gap: 5px;
    min-width: 0;
  }

  .model-option-top {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 8px;
  }

  .model-option-name {
    white-space: nowrap;
  }

  .info-trigger {
    align-self: flex-start;
    margin: 12px 12px 0 0;
    width: 32px;
    height: 32px;
    min-width: 32px;
    border-radius: var(--komz-radius-full);
    border: none;
    background: transparent;
    color: var(--komz-color-text-secondary);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    opacity: 0.78;
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      color var(--komz-duration-fast) var(--komz-easing-standard),
      opacity var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .info-trigger:hover {
    background: var(--komz-color-background);
    color: var(--komz-color-text-primary);
    opacity: 1;
  }

  @media (min-width: 720px) {
    .onboarding-scroll {
      padding: 36px 48px;
    }

    .onboarding-layout {
      display: grid;
      grid-template-columns: 1.05fr 1fr;
      gap: 48px;
      align-items: center;
      max-width: 840px;
    }

    .hero-card {
      height: 440px;
      border-radius: 32px;
    }

    .desktop-cta {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 8px;
      margin-top: var(--komz-space-2);
    }

    .cta-install {
      min-width: 260px;
    }

    .other-model-btn {
      padding-left: 0;
      padding-right: 0;
      min-height: 36px;
    }

    .phone-only {
      display: none;
    }
  }
</style>
