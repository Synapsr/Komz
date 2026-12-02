<script lang="ts">
  import type { Dictionary } from "../lib/i18n";
  import { formatBytes } from "../lib/format";
  import type {
    AppSettings,
    AudioDeviceInfo,
    Catalog,
    DownloadProgress,
    InstalledPack,
    ThemeMode,
    UiLanguage,
  } from "../lib/types";

  interface Props {
    t: Dictionary;
    settings: AppSettings;
    catalog: Catalog;
    installedPacks: InstalledPack[];
    devices: AudioDeviceInfo[];
    pendingFeedbackCount: number;
    availableDiskBytes: number;
    appVersion: string;
    downloadProgress: DownloadProgress | null;
    downloadingPackId: string | null;
    switchingPackId: string | null;
    onDownloadPack: (packId: string) => void;
    onCancelDownload: (packId: string) => void;
    onDeletePack: (packId: string) => void;
    onSetActivePack: (packId: string) => void;
    onImportModelFolder: () => void;
    onRefreshCatalog: () => void;
    onRefreshDevices: () => void;
    onChangeLanguage: (lang: UiLanguage) => void;
    onChangeTheme: (theme: ThemeMode) => void;
    onChangeInputDevice: (device: string | null) => void;
    onSaveAdvanced: (feedbackUrl: string, catalogUrl: string) => void;
    onTestFeedbackUrl: (url: string) => Promise<boolean>;
    onRetryFeedbackQueue: () => void;
    onOpenPrivacy: () => void;
  }

  let {
    t,
    settings,
    catalog,
    installedPacks,
    devices,
    pendingFeedbackCount,
    availableDiskBytes,
    appVersion,
    downloadProgress,
    downloadingPackId,
    switchingPackId,
    onDownloadPack,
    onCancelDownload,
    onDeletePack,
    onSetActivePack,
    onImportModelFolder,
    onRefreshCatalog,
    onRefreshDevices,
    onChangeLanguage,
    onChangeTheme,
    onChangeInputDevice,
    onSaveAdvanced,
    onTestFeedbackUrl,
    onRetryFeedbackQueue,
    onOpenPrivacy,
  }: Props = $props();

  let feedbackUrlInput = $state("");
  let catalogUrlInput = $state("");
  let healthState = $state<"idle" | "checking" | "ok" | "fail">("idle");

  $effect(() => {
    feedbackUrlInput = settings.feedbackUrl;
    catalogUrlInput = settings.catalogUrl;
  });

  // Installed packs that are NOT in the current catalog (e.g. custom imported folders).
  let customPacks = $derived(
    installedPacks.filter((inst) => !catalog.packs.some((cp) => cp.id === inst.id)),
  );

  async function handleTestHealth() {
    if (!feedbackUrlInput.trim()) return;
    healthState = "checking";
    try {
      const ok = await onTestFeedbackUrl(feedbackUrlInput.trim());
      healthState = ok ? "ok" : "fail";
    } catch {
      healthState = "fail";
    }
  }
</script>

<section class="settings-view" aria-labelledby="settings-heading">
  <h1 id="settings-heading">{t.settings.title}</h1>

  <!-- Models -->
  <div class="card section-card">
    <div class="card-head">
      <div>
        <h2>{t.settings.modelsSection}</h2>
        {#if availableDiskBytes > 0}
          <span class="muted">{t.common.freeSpace}: {formatBytes(availableDiskBytes)}</span>
        {/if}
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-ghost" onclick={onRefreshCatalog}>
          {t.settings.refreshCatalog}
        </button>
      </div>
    </div>

    <div class="pack-list">
      {#each catalog.packs as pack (pack.id)}
        {@const installed = installedPacks.find((p) => p.id === pack.id)}
        {@const isActive = settings.activePackId === pack.id}
        {@const isDownloading = downloadingPackId === pack.id}
        <article class="pack-item">
          <div class="pack-info">
            <div class="pack-title">
              <strong>{pack.name}</strong>
              {#if isActive}
                <span class="badge badge-success">{t.common.active}</span>
              {:else if installed}
                <span class="badge">{t.common.installed}</span>
              {/if}
              {#if pack.recommendedFor.includes("desktop")}
                <span class="badge badge-accent">{t.common.recommended}</span>
              {/if}
            </div>
            <div class="pack-meta">
              <span>{pack.id}</span>
              <span>•</span>
              <span>{formatBytes(installed ? installed.sizeBytes : pack.downloadSize)}</span>
              <span>•</span>
              <span>dim {pack.featureDim}</span>
            </div>
          </div>

          <div class="pack-btns">
            {#if isDownloading}
              <button
                type="button"
                class="btn btn-secondary"
                onclick={() => onCancelDownload(pack.id)}
              >
                {t.common.cancel}
              </button>
            {:else if installed}
              {#if !isActive}
                <button
                  type="button"
                  class="btn btn-primary"
                  disabled={switchingPackId !== null}
                  onclick={() => onSetActivePack(pack.id)}
                >
                  {switchingPackId === pack.id ? t.common.loading : t.common.useModel}
                </button>
              {/if}
              <button
                type="button"
                class="btn btn-danger"
                onclick={() => onDeletePack(pack.id)}
              >
                {t.common.delete}
              </button>
            {:else}
              <button
                type="button"
                class="btn btn-primary"
                disabled={downloadingPackId !== null}
                onclick={() => onDownloadPack(pack.id)}
              >
                {t.common.download}
              </button>
            {/if}
          </div>

          {#if isDownloading && downloadProgress && downloadProgress.packId === pack.id}
            <div class="progress-wrap">
              <div class="progress-meta">
                <span>{downloadProgress.currentFile}</span>
                <span>{Math.round(downloadProgress.percent)}%</span>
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

      {#each customPacks as pack (pack.id)}
        {@const isActive = settings.activePackId === pack.id}
        <article class="pack-item">
          <div class="pack-info">
            <div class="pack-title">
              <strong>{pack.name}</strong>
              {#if isActive}
                <span class="badge badge-success">{t.common.active}</span>
              {:else}
                <span class="badge">{t.common.installed}</span>
              {/if}
            </div>
            <div class="pack-meta">
              <span>{pack.id}</span>
              <span>•</span>
              <span>{formatBytes(pack.sizeBytes)}</span>
              <span>•</span>
              <span>dim {pack.featureDim}</span>
            </div>
          </div>

          <div class="pack-btns">
            {#if !isActive}
              <button
                type="button"
                class="btn btn-primary"
                disabled={switchingPackId !== null}
                onclick={() => onSetActivePack(pack.id)}
              >
                {t.common.useModel}
              </button>
            {/if}
            <button
              type="button"
              class="btn btn-danger"
              onclick={() => onDeletePack(pack.id)}
            >
              {t.common.delete}
            </button>
          </div>
        </article>
      {/each}
    </div>

    <div class="import-folder-box">
      <button type="button" class="btn btn-secondary" onclick={onImportModelFolder}>
        {t.settings.importModelFolder}
      </button>
      <p class="muted">{t.settings.importModelHint}</p>
    </div>
  </div>

  <!-- Microphone -->
  <div class="card section-card">
    <div class="card-head">
      <h2>{t.settings.audioSection}</h2>
      <button type="button" class="btn btn-ghost" onclick={onRefreshDevices}>
        {t.settings.refreshDevices}
      </button>
    </div>

    <div class="field">
      <label for="mic-select">{t.settings.inputDeviceLabel}</label>
      <select
        id="mic-select"
        value={settings.inputDevice ?? ""}
        onchange={(e) => {
          const v = (e.currentTarget as HTMLSelectElement).value;
          onChangeInputDevice(v ? v : null);
        }}
      >
        <option value="">{t.settings.systemDefaultDevice}</option>
        {#each devices as dev (dev.name)}
          <option value={dev.name}>
            {dev.name}{dev.isDefault ? " ★" : ""}
          </option>
        {/each}
      </select>
      {#if devices.length === 0}
        <span class="muted">{t.settings.noMicFound}</span>
      {/if}
    </div>
  </div>

  <!-- Appearance & Language -->
  <div class="card section-card">
    <h2>{t.settings.appearanceSection}</h2>
    <div class="two-col">
      <div class="field">
        <label for="lang-select">{t.settings.languageLabel}</label>
        <select
          id="lang-select"
          value={settings.uiLanguage}
          onchange={(e) =>
            onChangeLanguage((e.currentTarget as HTMLSelectElement).value as UiLanguage)}
        >
          <option value="fr">{t.settings.languageFr}</option>
          <option value="en">{t.settings.languageEn}</option>
        </select>
      </div>

      <div class="field">
        <label for="theme-select">{t.settings.themeLabel}</label>
        <select
          id="theme-select"
          value={settings.theme}
          onchange={(e) =>
            onChangeTheme((e.currentTarget as HTMLSelectElement).value as ThemeMode)}
        >
          <option value="system">{t.settings.themeSystem}</option>
          <option value="light">{t.settings.themeLight}</option>
          <option value="dark">{t.settings.themeDark}</option>
        </select>
      </div>
    </div>
  </div>

  <!-- Advanced -->
  <div class="card section-card">
    <h2>{t.settings.advancedSection}</h2>

    <div class="field">
      <label for="feedback-url">{t.settings.feedbackUrlLabel}</label>
      <div class="input-row">
        <input
          id="feedback-url"
          type="url"
          placeholder={t.settings.feedbackUrlPlaceholder}
          bind:value={feedbackUrlInput}
        />
        <button
          type="button"
          class="btn btn-secondary"
          disabled={!feedbackUrlInput.trim() || healthState === "checking"}
          onclick={handleTestHealth}
        >
          {healthState === "checking" ? t.common.loading : t.settings.testConnection}
        </button>
      </div>
      {#if healthState === "ok"}
        <span class="status-ok">{t.settings.connectionOk}</span>
      {:else if healthState === "fail"}
        <span class="status-fail">{t.settings.connectionFail}</span>
      {/if}
    </div>

    <div class="queue-row">
      <span>{t.settings.pendingQueueLabel}: <strong>{pendingFeedbackCount}</strong></span>
      {#if pendingFeedbackCount > 0}
        <button type="button" class="btn btn-secondary" onclick={onRetryFeedbackQueue}>
          {t.settings.retryQueueBtn}
        </button>
      {/if}
    </div>

    <div class="field">
      <label for="catalog-url">{t.settings.catalogUrlLabel}</label>
      <input
        id="catalog-url"
        type="url"
        placeholder={t.settings.catalogUrlPlaceholder}
        bind:value={catalogUrlInput}
      />
    </div>

    <div class="save-row">
      <button
        type="button"
        class="btn btn-primary"
        onclick={() => onSaveAdvanced(feedbackUrlInput, catalogUrlInput)}
      >
        {t.common.save}
      </button>
    </div>
  </div>

  <!-- Privacy & About -->
  <div class="card section-card">
    <h2>{t.settings.privacySection}</h2>
    <div class="about-row">
      <span class="muted">{t.settings.versionLabel}: Komz {appVersion}</span>
      <button type="button" class="btn btn-secondary" onclick={onOpenPrivacy}>
        {t.settings.privacyBtn}
      </button>
    </div>
  </div>
</section>

<style>
  .settings-view {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    max-width: 680px;
    width: 100%;
    margin: 0 auto;
    padding-bottom: 1.5rem;
  }

  .settings-view h1 {
    margin: 0;
    font-size: 1.35rem;
  }

  .section-card {
    display: flex;
    flex-direction: column;
    gap: 0.9rem;
  }

  .section-card h2 {
    margin: 0;
    font-size: 1.05rem;
  }

  .card-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.5rem;
  }

  .muted {
    margin: 0;
    font-size: 0.86rem;
    color: var(--text-muted);
  }

  .pack-list {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
  }

  .pack-item {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.7rem;
    padding: 0.85rem;
    border-radius: var(--radius-sm);
    background: var(--bg);
    border: 1px solid var(--border);
  }

  .pack-info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .pack-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.4rem;
  }

  .pack-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
    font-size: 0.82rem;
    color: var(--text-muted);
  }

  .pack-btns {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
  }

  .progress-wrap {
    flex-basis: 100%;
    display: flex;
    flex-direction: column;
    gap: 0.3rem;
  }

  .progress-meta {
    display: flex;
    justify-content: space-between;
    font-size: 0.82rem;
    color: var(--text-muted);
  }

  .progress-track {
    height: 7px;
    border-radius: 999px;
    background: var(--surface-alt);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    background: var(--accent);
    border-radius: 999px;
  }

  .import-folder-box {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.4rem;
    padding-top: 0.5rem;
    border-top: 1px solid var(--border);
  }

  .two-col {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.85rem;
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
  }

  .field label {
    font-weight: 600;
    font-size: 0.9rem;
  }

  .field input,
  .field select {
    min-height: 44px;
    padding: 0.5rem 0.75rem;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-strong);
    background: var(--bg);
    width: 100%;
  }

  .input-row {
    display: flex;
    gap: 0.5rem;
  }

  .queue-row,
  .about-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.6rem;
  }

  .save-row {
    display: flex;
    justify-content: flex-end;
  }

  .status-ok {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--success);
  }

  .status-fail {
    font-size: 0.85rem;
    font-weight: 600;
    color: var(--danger);
  }
</style>
