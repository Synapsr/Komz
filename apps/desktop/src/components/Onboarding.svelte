<script lang="ts">
  import { formatBytes, formatPercent } from "../lib/format";
  import { localizedPackName, type Translator } from "../lib/i18n";
  import type { Catalog, DownloadProgress, InstalledPack, ModelPack } from "../lib/types";

  interface Props {
    i18n: Translator;
    catalog: Catalog;
    installedPacks: InstalledPack[];
    availableDiskBytes: number;
    downloadProgress: DownloadProgress | null;
    downloadingPackId: string | null;
    errorMessage: string | null;
    onDownload: (packId: string) => void;
    onCancelDownload: (packId: string) => void;
    onImportFolder: () => void;
    onContinue: () => void;
  }

  let {
    i18n,
    catalog,
    installedPacks,
    availableDiskBytes,
    downloadProgress,
    downloadingPackId,
    errorMessage,
    onDownload,
    onCancelDownload,
    onImportFolder,
    onContinue,
  }: Props = $props();

  let selectedPackId = $state<string>("");

  $effect(() => {
    if (!selectedPackId || !catalog.packs.some((p) => p.id === selectedPackId)) {
      const desktopDefault = catalog.packs.find((p) => p.recommendedFor.includes("desktop"));
      selectedPackId = desktopDefault?.id ?? catalog.packs[0]?.id ?? "";
    }
  });

  let selectedPack = $derived(
    catalog.packs.find((p) => p.id === selectedPackId) ?? catalog.packs[0] ?? null,
  );
  let hasInstalled = $derived(installedPacks.length > 0);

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

  function packDescription(pack: ModelPack): string {
    if (pack.id.includes("parakeet") || pack.recommendedFor.includes("desktop")) {
      return i18n.t("packs.pro.description");
    }
    return i18n.t("packs.light.description");
  }

  function packShortName(pack: ModelPack): string {
    if (pack.id.includes("parakeet")) return i18n.t("packs.pro.name");
    if (pack.id.includes("fastconformer")) return i18n.t("packs.light.name");
    return localizedPackName(pack, i18n.lang);
  }

  function packBadge(pack: ModelPack): string | null {
    if (pack.recommendedFor.includes("desktop")) {
      return i18n.t("packs.pro.badge");
    }
    if (pack.recommendedFor.includes("mobile")) {
      return i18n.t("packs.light.badge");
    }
    return null;
  }

  function lowDiskNeeded(pack: ModelPack): number | null {
    if (availableDiskBytes <= 0) return null;
    const multiplier = pack.archive ? 2.5 : 1.2;
    const needed = Math.round(pack.downloadSize * multiplier);
    return availableDiskBytes < needed ? needed : null;
  }
</script>

<section class="onboarding-layout" aria-labelledby="onboarding-title">
  <div class="onboarding-scroll">
    <div class="onboarding-content">
      <div class="hero">
        <div class="logo-mark" aria-hidden="true">
          <svg viewBox="0 0 48 48" width="44" height="44" fill="none">
            <rect width="48" height="48" rx="12" fill="var(--komz-color-accent)" />
            <rect
              x="11"
              y="19"
              width="4"
              height="10"
              rx="2"
              fill="var(--komz-color-text-on-accent)"
            />
            <rect
              x="17"
              y="14"
              width="4"
              height="20"
              rx="2"
              fill="var(--komz-color-text-on-accent)"
            />
            <rect
              x="23"
              y="9"
              width="4"
              height="30"
              rx="2"
              fill="var(--komz-color-text-on-accent)"
            />
            <rect
              x="29"
              y="14"
              width="4"
              height="20"
              rx="2"
              fill="var(--komz-color-text-on-accent)"
            />
            <rect
              x="35"
              y="19"
              width="4"
              height="10"
              rx="2"
              fill="var(--komz-color-text-on-accent)"
            />
          </svg>
        </div>
        <h1 id="onboarding-title">{i18n.t("onboarding.welcome.title")}</h1>
        <p class="lead">{i18n.t("onboarding.welcome.subtitle")}</p>
      </div>

      <div class="temp-notice">
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>{i18n.t("onboarding.welcome.temp_model_note")}</span>
      </div>

      <div class="section-head">
        <div>
          <h2>{i18n.t("onboarding.choose_pack.title")}</h2>
          <p class="muted">{i18n.t("onboarding.choose_pack.subtitle")}</p>
        </div>
        {#if availableDiskBytes > 0}
          <span class="badge">
            {i18n.t("packs.free_space", { space: formatBytes(availableDiskBytes, i18n.lang) })}
          </span>
        {/if}
      </div>

      {#if errorMessage}
        <div class="alert-error" role="alert">{errorMessage}</div>
      {/if}

      <div
        class="pack-grid"
        role="radiogroup"
        aria-label={i18n.t("onboarding.choose_pack.title")}
      >
        {#each catalog.packs as pack (pack.id)}
          {@const installed = installedPacks.some((p) => p.id === pack.id)}
          {@const isDownloading = downloadingPackId === pack.id}
          {@const isSelected = selectedPackId === pack.id}
          {@const badge = packBadge(pack)}
          {@const neededBytes = lowDiskNeeded(pack)}
          {@const displayName = localizedPackName(pack, i18n.lang)}
          <button
            type="button"
            role="radio"
            aria-checked={isSelected}
            class="pack-card"
            class:pack-selected={isSelected}
            disabled={downloadingPackId !== null}
            onclick={() => (selectedPackId = pack.id)}
          >
            <div class="pack-card-top">
              <strong class="pack-name">{displayName}</strong>
              <span class="radio-dot" class:checked={isSelected} aria-hidden="true"></span>
            </div>

            <div class="pack-badges">
              {#if badge}
                <span class="badge" class:badge-accent={isSelected}>{badge}</span>
              {/if}
              {#if installed}
                <span class="badge badge-success">{i18n.t("packs.status.installed")}</span>
              {/if}
            </div>

            <p class="pack-desc">{packDescription(pack)}</p>

            {#if neededBytes !== null && !installed}
              <p class="low-disk">
                {i18n.t("errors.storage_full.body", {
                  needed: formatBytes(neededBytes, i18n.lang),
                  available: formatBytes(availableDiskBytes, i18n.lang),
                })}
              </p>
            {/if}

            {#if isDownloading && downloadProgress && downloadProgress.packId === pack.id}
              {@const pct = formatPercent(downloadProgress.percent, i18n.lang)}
              <div
                class="progress-wrap"
                aria-live="polite"
                aria-label={i18n.t("a11y.download_progress", { percent: pct })}
              >
                <div class="progress-text">
                  <span>{phaseLabel(downloadProgress.phase)}</span>
                  <span>
                    {i18n.t("onboarding.downloading.progress", {
                      downloaded: formatBytes(downloadProgress.downloadedBytes, i18n.lang),
                      total: formatBytes(downloadProgress.totalBytes, i18n.lang),
                      percent: pct,
                    })}
                  </span>
                </div>
                <div class="progress-track">
                  <div
                    class="progress-fill"
                    style:width={`${Math.max(2, Math.min(100, downloadProgress.percent))}%`}
                  ></div>
                </div>
              </div>
            {/if}
          </button>
        {/each}
      </div>

      <div class="import-row">
        <button
          type="button"
          class="btn btn-ghost import-btn"
          disabled={downloadingPackId !== null}
          onclick={onImportFolder}
        >
          {i18n.t("packs.import_folder.title")}
        </button>
      </div>
    </div>
  </div>

  <!-- Sticky bottom primary progression CTA outside the scroll region -->
  <footer class="sticky-footer">
    <div class="sticky-footer-inner">
      {#if !hasInstalled}
        <p class="wifi-hint">
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12.55a11 11 0 0 1 14.08 0" />
            <path d="M1.42 9a16 16 0 0 1 21.16 0" />
            <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
            <line x1="12" y1="20" x2="12.01" y2="20" />
          </svg>
          <span>{i18n.t("onboarding.choose_pack.wifi_hint")}</span>
        </p>
      {/if}

      {#if hasInstalled}
        <button type="button" class="btn btn-primary btn-lg sticky-cta" onclick={onContinue}>
          {i18n.t("onboarding.done.start_cta")}
        </button>
      {:else if downloadingPackId !== null}
        <button
          type="button"
          class="btn btn-secondary btn-lg sticky-cta"
          onclick={() => downloadingPackId && onCancelDownload(downloadingPackId)}
        >
          {i18n.t("onboarding.downloading.cancel")}
        </button>
      {:else if selectedPack}
        <button
          type="button"
          class="btn btn-primary btn-lg sticky-cta"
          onclick={() => onDownload(selectedPack.id)}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          <span>
            {i18n.t("onboarding.choose_pack.download_cta", {
              packName: packShortName(selectedPack),
              size: formatBytes(selectedPack.downloadSize, i18n.lang),
            })}
          </span>
        </button>
      {/if}
    </div>
  </footer>
</section>

<style>
  .onboarding-layout {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }

  .onboarding-scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: var(--komz-space-4) var(--komz-space-5) var(--komz-space-4);
  }

  .onboarding-content {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
    max-width: var(--komz-size-max-content-width-desktop);
    width: 100%;
    margin: 0 auto;
  }

  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: var(--komz-space-2);
  }

  .hero h1 {
    margin: var(--komz-space-1) var(--komz-space-0) var(--komz-space-0);
    font-size: var(--komz-text-title-size);
    line-height: var(--komz-text-title-line-height);
    font-weight: var(--komz-text-title-weight);
    letter-spacing: var(--komz-text-title-tracking);
  }

  .lead {
    margin: var(--komz-space-0);
    max-width: 34rem;
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
  }

  .temp-notice {
    display: flex;
    align-items: flex-start;
    gap: var(--komz-space-3);
    padding: var(--komz-space-3) var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-accent-subtle);
    color: var(--komz-color-text-on-accent-subtle);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
  }

  .temp-notice svg {
    flex-shrink: 0;
    margin-top: var(--komz-space-1);
  }

  .section-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: var(--komz-space-2);
  }

  .section-head h2 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-headline-weight);
  }

  .muted {
    margin: var(--komz-space-1) var(--komz-space-0) var(--komz-space-0);
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
  }

  .alert-error {
    padding: var(--komz-space-3) var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-danger-subtle);
    color: var(--komz-color-text-on-danger-subtle);
    font-size: var(--komz-text-callout-size);
  }

  .pack-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: var(--komz-space-3);
  }

  .pack-card {
    width: 100%;
    text-align: left;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
    padding: var(--komz-size-card-padding);
    border-radius: var(--komz-radius-lg);
    border: 1.5px solid var(--komz-color-border);
    background: var(--komz-color-surface);
    box-shadow: var(--komz-shadow-sm);
    transition:
      border-color var(--komz-duration-fast) var(--komz-easing-standard),
      background-color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .pack-card:hover:not(:disabled) {
    border-color: var(--komz-color-control-border);
  }

  .pack-selected {
    border: 2px solid var(--komz-color-accent);
  }

  .pack-card-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: var(--komz-space-3);
    width: 100%;
  }

  .pack-name {
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-headline-weight);
    color: var(--komz-color-text-primary);
  }

  .radio-dot {
    width: var(--komz-size-icon-md);
    height: var(--komz-size-icon-md);
    border-radius: var(--komz-radius-full);
    border: 2px solid var(--komz-color-control-border);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .radio-dot.checked {
    border-color: var(--komz-color-accent);
    background: var(--komz-color-accent);
    box-shadow: inset 0 0 0 4px var(--komz-color-surface);
  }

  .pack-badges {
    display: flex;
    flex-wrap: wrap;
    gap: var(--komz-space-2);
  }

  .pack-desc {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
    color: var(--komz-color-text-secondary);
  }

  .low-disk {
    margin: var(--komz-space-1) var(--komz-space-0) var(--komz-space-0);
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-warning);
    font-weight: var(--komz-text-headline-weight);
  }

  .progress-wrap {
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
    padding-top: var(--komz-space-2);
  }

  .progress-text {
    display: flex;
    justify-content: space-between;
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-text-secondary);
  }

  .progress-track {
    height: var(--komz-size-progress-bar-height);
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-surface-variant);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--komz-color-accent);
    border-radius: var(--komz-radius-full);
    transition: width var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .import-row {
    display: flex;
    justify-content: center;
  }

  .import-btn {
    min-height: var(--komz-space-8);
    padding: var(--komz-space-1) var(--komz-space-3);
    font-size: var(--komz-text-caption-size);
  }

  .sticky-footer {
    flex-shrink: 0;
    background: var(--komz-color-surface);
    border-top: 1px solid var(--komz-color-border);
    padding: var(--komz-space-3) var(--komz-space-5) var(--komz-space-4);
    box-shadow: var(--komz-shadow-sm);
  }

  .sticky-footer-inner {
    width: 100%;
    max-width: var(--komz-size-max-content-width-desktop);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .wifi-hint {
    margin: var(--komz-space-0);
    display: flex;
    align-items: center;
    gap: var(--komz-space-2);
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
    color: var(--komz-color-text-secondary);
  }

  .wifi-hint svg {
    flex-shrink: 0;
  }

  .sticky-cta {
    width: 100%;
  }

  @media (min-width: 720px) {
    .onboarding-scroll {
      padding: var(--komz-space-4) var(--komz-space-8) var(--komz-space-4);
    }

    .pack-grid {
      grid-template-columns: 1fr 1fr;
    }

    .sticky-footer {
      background: var(--komz-color-background);
      padding: var(--komz-space-3) var(--komz-space-8) var(--komz-space-4);
      box-shadow: var(--komz-shadow-none);
    }
  }
</style>
