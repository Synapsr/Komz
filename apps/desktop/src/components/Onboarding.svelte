<script lang="ts">
  import type { Dictionary } from "../lib/i18n";
  import { formatBytes } from "../lib/format";
  import type { Catalog, DownloadProgress, InstalledPack, ModelPack } from "../lib/types";

  interface Props {
    t: Dictionary;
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
    t,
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

  let hasInstalled = $derived(installedPacks.length > 0);

  function phaseLabel(phase: DownloadProgress["phase"]): string {
    switch (phase) {
      case "downloading":
        return t.onboarding.downloadingPhase;
      case "verifying":
        return t.onboarding.verifyingPhase;
      case "extracting":
        return t.onboarding.extractingPhase;
      case "finalizing":
        return t.onboarding.finalizingPhase;
    }
  }

  function packDescription(pack: ModelPack): string {
    if (pack.id.includes("parakeet") || pack.recommendedFor.includes("desktop")) {
      return t.onboarding.proDesc;
    }
    return t.onboarding.lightDesc;
  }

  function isLowDisk(pack: ModelPack): boolean {
    if (availableDiskBytes <= 0) return false;
    const multiplier = pack.archive ? 2.5 : 1.2;
    return availableDiskBytes < pack.downloadSize * multiplier;
  }
</script>

<section class="onboarding" aria-labelledby="onboarding-title">
  <div class="hero">
    <div class="logo-mark" aria-hidden="true">
      <svg viewBox="0 0 48 48" width="44" height="44" fill="none">
        <rect width="48" height="48" rx="12" fill="var(--accent)" />
        <rect x="11" y="19" width="4" height="10" rx="2" fill="white" />
        <rect x="17" y="14" width="4" height="20" rx="2" fill="white" />
        <rect x="23" y="9" width="4" height="30" rx="2" fill="white" />
        <rect x="29" y="14" width="4" height="20" rx="2" fill="white" />
        <rect x="35" y="19" width="4" height="10" rx="2" fill="white" />
      </svg>
    </div>
    <h1 id="onboarding-title">{t.onboarding.welcomeTitle}</h1>
    <p class="lead">{t.onboarding.welcomeBody}</p>
    <span class="badge badge-accent">{t.common.offlineBadge}</span>
  </div>

  <div class="card packs-card">
    <div class="card-head">
      <div>
        <h2>{t.onboarding.chooseModelTitle}</h2>
        <p class="muted">{t.onboarding.chooseModelHint}</p>
      </div>
      {#if availableDiskBytes > 0}
        <span class="badge">{t.common.freeSpace}: {formatBytes(availableDiskBytes)}</span>
      {/if}
    </div>

    <p class="temp-notice">{t.onboarding.temporaryNotice}</p>

    {#if errorMessage}
      <div class="alert-error" role="alert">{errorMessage}</div>
    {/if}

    <div class="pack-list">
      {#each catalog.packs as pack (pack.id)}
        {@const installed = installedPacks.some((p) => p.id === pack.id)}
        {@const isDownloading = downloadingPackId === pack.id}
        {@const recommended = pack.recommendedFor.includes("desktop")}
        {@const lowDisk = isLowDisk(pack)}
        <article class="pack-row" class:pack-recommended={recommended}>
          <div class="pack-info">
            <div class="pack-title-line">
              <strong>{pack.name}</strong>
              {#if recommended}
                <span class="badge badge-accent">{t.common.recommended}</span>
              {/if}
              {#if installed}
                <span class="badge badge-success">{t.common.installed}</span>
              {/if}
            </div>
            <p class="pack-desc">{packDescription(pack)}</p>
            <div class="pack-meta">
              <span>{formatBytes(pack.downloadSize)}</span>
              <span>•</span>
              <span>{pack.language.toUpperCase()}</span>
            </div>
            {#if lowDisk && !installed}
              <p class="low-disk">{t.onboarding.lowDiskWarning}</p>
            {/if}
          </div>

          <div class="pack-actions">
            {#if isDownloading}
              <button
                type="button"
                class="btn btn-secondary"
                onclick={() => onCancelDownload(pack.id)}
              >
                {t.common.cancel}
              </button>
            {:else if !installed}
              <button
                type="button"
                class="btn"
                class:btn-primary={recommended}
                class:btn-secondary={!recommended}
                disabled={downloadingPackId !== null}
                onclick={() => onDownload(pack.id)}
              >
                {t.common.download}
              </button>
            {/if}
          </div>

          {#if isDownloading && downloadProgress && downloadProgress.packId === pack.id}
            <div class="progress-wrap" aria-live="polite">
              <div class="progress-text">
                <span>{phaseLabel(downloadProgress.phase)}</span>
                <span>
                  {formatBytes(downloadProgress.downloadedBytes)} /
                  {formatBytes(downloadProgress.totalBytes)} ({Math.round(downloadProgress.percent)}%)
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
        </article>
      {/each}
    </div>

    <div class="footer-actions">
      <button
        type="button"
        class="btn btn-ghost"
        disabled={downloadingPackId !== null}
        onclick={onImportFolder}
      >
        {t.onboarding.importLocal}
      </button>

      {#if hasInstalled}
        <button type="button" class="btn btn-primary" onclick={onContinue}>
          {t.onboarding.continueBtn}
        </button>
      {/if}
    </div>
  </div>
</section>

<style>
  .onboarding {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
    max-width: 680px;
    width: 100%;
    margin: 0 auto;
    padding: 0.75rem 0 1.5rem;
  }

  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 0.55rem;
  }

  .hero h1 {
    margin: 0.25rem 0 0;
    font-size: 1.65rem;
    line-height: 1.2;
  }

  .lead {
    margin: 0;
    max-width: 34rem;
    color: var(--text-muted);
    font-size: 0.98rem;
  }

  .packs-card {
    display: flex;
    flex-direction: column;
    gap: 1rem;
  }

  .card-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.65rem;
  }

  .card-head h2 {
    margin: 0;
    font-size: 1.15rem;
  }

  .muted {
    margin: 0.2rem 0 0;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .temp-notice {
    margin: 0;
    padding: 0.65rem 0.85rem;
    border-radius: var(--radius-sm);
    background: var(--accent-soft);
    color: var(--accent-text);
    font-size: 0.88rem;
  }

  .alert-error {
    padding: 0.75rem 0.9rem;
    border-radius: var(--radius-sm);
    background: var(--danger-soft);
    color: var(--danger);
    font-size: 0.9rem;
  }

  .pack-list {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
  }

  .pack-row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 0.75rem 1rem;
    align-items: center;
    padding: 0.95rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border);
    background: var(--bg);
  }

  .pack-recommended {
    border-color: var(--accent);
  }

  .pack-title-line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
  }

  .pack-desc {
    margin: 0.3rem 0 0.25rem;
    font-size: 0.9rem;
    color: var(--text-muted);
  }

  .pack-meta {
    display: flex;
    gap: 0.4rem;
    font-size: 0.82rem;
    color: var(--text-muted);
  }

  .low-disk {
    margin: 0.35rem 0 0;
    font-size: 0.84rem;
    color: var(--warning);
    font-weight: 600;
  }

  .progress-wrap {
    grid-column: 1 / -1;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .progress-text {
    display: flex;
    justify-content: space-between;
    font-size: 0.84rem;
    color: var(--text-muted);
  }

  .progress-track {
    height: 8px;
    border-radius: 999px;
    background: var(--surface-alt);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--accent);
    border-radius: 999px;
    transition: width 150ms ease;
  }

  .footer-actions {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    padding-top: 0.4rem;
    border-top: 1px solid var(--border);
  }

  @media (max-width: 520px) {
    .pack-row {
      grid-template-columns: 1fr;
    }

    .pack-actions {
      justify-self: stretch;
    }

    .pack-actions .btn {
      width: 100%;
    }
  }
</style>
