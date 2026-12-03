<script lang="ts">
  import { formatBytes } from "../lib/format";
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
          <svg viewBox="0 0 48 48" width="48" height="48" fill="none">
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
        <span class="badge badge-accent">{i18n.t("main.offline_badge")}</span>
      </div>

      <div class="card packs-card">
        <div class="card-head">
          <div>
            <h2>{i18n.t("onboarding.choose_pack.title")}</h2>
            <p class="muted">{i18n.t("onboarding.choose_pack.subtitle")}</p>
          </div>
          {#if availableDiskBytes > 0}
            <span class="badge">
              {i18n.t("packs.free_space", { space: formatBytes(availableDiskBytes) })}
            </span>
          {/if}
        </div>

        <p class="temp-notice">{i18n.t("onboarding.welcome.temp_model_note")}</p>

        {#if errorMessage}
          <div class="alert-error" role="alert">{errorMessage}</div>
        {/if}

        <div
          class="pack-list"
          role="radiogroup"
          aria-label={i18n.t("onboarding.choose_pack.title")}
        >
          {#each catalog.packs as pack (pack.id)}
            {@const installed = installedPacks.some((p) => p.id === pack.id)}
            {@const isDownloading = downloadingPackId === pack.id}
            {@const isSelected = selectedPackId === pack.id}
            {@const recommended = pack.recommendedFor.includes("desktop")}
            {@const badge = packBadge(pack)}
            {@const neededBytes = lowDiskNeeded(pack)}
            {@const displayName = localizedPackName(pack, i18n.lang)}
            <button
              type="button"
              role="radio"
              aria-checked={isSelected}
              class="pack-row"
              class:pack-selected={isSelected}
              disabled={downloadingPackId !== null}
              onclick={() => (selectedPackId = pack.id)}
            >
              <span class="radio-dot" class:checked={isSelected} aria-hidden="true"></span>
              <div class="pack-info">
                <div class="pack-title-line">
                  <strong>{displayName}</strong>
                  {#if badge}
                    <span class="badge" class:badge-accent={recommended}>{badge}</span>
                  {/if}
                  {#if installed}
                    <span class="badge badge-success">{i18n.t("packs.status.installed")}</span>
                  {/if}
                </div>
                <p class="pack-desc">{packDescription(pack)}</p>
                <div class="pack-meta">
                  <span>{formatBytes(pack.downloadSize)}</span>
                  <span>·</span>
                  <span>{pack.language.toUpperCase()}</span>
                </div>
                {#if neededBytes !== null && !installed}
                  <p class="low-disk">
                    {i18n.t("errors.storage_full.body", {
                      needed: formatBytes(neededBytes),
                      available: formatBytes(availableDiskBytes),
                    })}
                  </p>
                {/if}
              </div>

              {#if isDownloading && downloadProgress && downloadProgress.packId === pack.id}
                {@const pct = Math.round(downloadProgress.percent)}
                <div
                  class="progress-wrap"
                  aria-live="polite"
                  aria-label={i18n.t("a11y.download_progress", { percent: pct })}
                >
                  <div class="progress-text">
                    <span>{phaseLabel(downloadProgress.phase)}</span>
                    <span>
                      {i18n.t("onboarding.downloading.progress", {
                        downloaded: formatBytes(downloadProgress.downloadedBytes),
                        total: formatBytes(downloadProgress.totalBytes),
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
            class="btn btn-ghost"
            disabled={downloadingPackId !== null}
            onclick={onImportFolder}
          >
            {i18n.t("packs.import_folder.title")}
          </button>
        </div>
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
          {i18n.t("onboarding.choose_pack.download_cta", {
            packName: localizedPackName(selectedPack, i18n.lang),
            size: formatBytes(selectedPack.downloadSize),
          })}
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
    padding: var(--komz-space-4) var(--komz-space-5) var(--komz-space-6);
  }

  .onboarding-content {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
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
    margin: var(--komz-space-2) var(--komz-space-0) var(--komz-space-0);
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

  .packs-card {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .card-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: var(--komz-space-3);
  }

  .card-head h2 {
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

  .temp-notice {
    margin: var(--komz-space-0);
    padding: var(--komz-space-3) var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-accent-subtle);
    color: var(--komz-color-text-on-accent-subtle);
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

  .pack-list {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .pack-row {
    width: 100%;
    text-align: left;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: var(--komz-space-3) var(--komz-space-4);
    align-items: start;
    padding: var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    border: 1.5px solid var(--komz-color-control-border);
    background: var(--komz-color-background);
    transition:
      border-color var(--komz-duration-fast) var(--komz-easing-standard),
      background-color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .pack-row:hover:not(:disabled) {
    background: var(--komz-color-surface-variant);
  }

  .pack-selected {
    border: 2px solid var(--komz-color-accent);
    background: var(--komz-color-surface);
  }

  .radio-dot {
    width: var(--komz-size-icon-md);
    height: var(--komz-size-icon-md);
    border-radius: var(--komz-radius-full);
    border: 2px solid var(--komz-color-control-border);
    margin-top: var(--komz-space-1);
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

  .pack-title-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .pack-desc {
    margin: var(--komz-space-1) var(--komz-space-0);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
    color: var(--komz-color-text-secondary);
  }

  .pack-meta {
    display: flex;
    gap: var(--komz-space-2);
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
    color: var(--komz-color-text-secondary);
  }

  .low-disk {
    margin: var(--komz-space-2) var(--komz-space-0) var(--komz-space-0);
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-warning);
    font-weight: var(--komz-text-headline-weight);
  }

  .progress-wrap {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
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
    justify-content: flex-start;
    padding-top: var(--komz-space-2);
    border-top: 1px solid var(--komz-color-border);
  }

  .sticky-footer {
    flex-shrink: 0;
    background: var(--komz-color-surface);
    border-top: 1px solid var(--komz-color-border);
    padding: var(--komz-space-3) var(--komz-space-5) var(--komz-space-5);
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
      padding: var(--komz-space-5) var(--komz-space-8) var(--komz-space-6);
    }

    .sticky-footer {
      background: var(--komz-color-background);
      padding: var(--komz-space-3) var(--komz-space-8) var(--komz-space-4);
      box-shadow: var(--komz-shadow-none);
    }
  }
</style>
