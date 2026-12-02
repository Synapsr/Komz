<script lang="ts">
  import { formatBytes } from "../lib/format";
  import { localizedPackName, type Translator } from "../lib/i18n";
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
    i18n: Translator;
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
    i18n,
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
  <h1 id="settings-heading">{i18n.t("settings.title")}</h1>

  <!-- Models -->
  <div class="card section-card">
    <div class="card-head">
      <div>
        <h2>{i18n.t("settings.section.models")}</h2>
        {#if availableDiskBytes > 0}
          <span class="muted">
            {i18n.t("packs.free_space", { space: formatBytes(availableDiskBytes) })}
          </span>
        {/if}
      </div>
      <div class="head-actions">
        <button type="button" class="btn btn-ghost" onclick={onRefreshCatalog}>
          {i18n.t("settings.packs.refresh")}
        </button>
      </div>
    </div>

    <p class="temp-banner">{i18n.t("packs.temp_banner")}</p>

    <div class="pack-list">
      {#each catalog.packs as pack (pack.id)}
        {@const installed = installedPacks.find((p) => p.id === pack.id)}
        {@const isActive = settings.activePackId === pack.id}
        {@const isDownloading = downloadingPackId === pack.id}
        {@const displayName = localizedPackName(pack, i18n.lang)}
        <article class="pack-item" class:pack-active={isActive}>
          <div class="pack-info">
            <div class="pack-title">
              <strong>{displayName}</strong>
              {#if isActive}
                <span class="badge badge-success">{i18n.t("packs.status.active")}</span>
              {:else if installed}
                <span class="badge">{i18n.t("packs.status.installed")}</span>
              {:else}
                <span class="badge">{i18n.t("packs.status.available")}</span>
              {/if}
              {#if pack.recommendedFor.includes("desktop")}
                <span class="badge badge-accent">{i18n.t("packs.pro.badge")}</span>
              {/if}
            </div>
            <div class="pack-meta">
              <span>{pack.id}</span>
              <span>·</span>
              <span>{formatBytes(installed ? installed.sizeBytes : pack.downloadSize)}</span>
              <span>·</span>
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
                {i18n.t("packs.action.cancel")}
              </button>
            {:else if installed}
              {#if !isActive}
                <button
                  type="button"
                  class="btn btn-primary"
                  disabled={switchingPackId !== null}
                  onclick={() => onSetActivePack(pack.id)}
                >
                  {switchingPackId === pack.id
                    ? i18n.t("common.loading")
                    : i18n.t("packs.action.set_active")}
                </button>
              {/if}
              <button
                type="button"
                class="btn btn-danger"
                onclick={() => onDeletePack(pack.id)}
              >
                {i18n.t("packs.action.delete")}
              </button>
            {:else}
              <button
                type="button"
                class="btn btn-primary"
                disabled={downloadingPackId !== null}
                onclick={() => onDownloadPack(pack.id)}
              >
                {i18n.t("packs.action.download", { size: formatBytes(pack.downloadSize) })}
              </button>
            {/if}
          </div>

          {#if isDownloading && downloadProgress && downloadProgress.packId === pack.id}
            {@const pct = Math.round(downloadProgress.percent)}
            <div class="progress-wrap">
              <div class="progress-meta">
                <span>{downloadProgress.currentFile}</span>
                <span>{i18n.t("packs.status.downloading", { percent: pct })}</span>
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
        <article class="pack-item" class:pack-active={isActive}>
          <div class="pack-info">
            <div class="pack-title">
              <strong>{localizedPackName(pack, i18n.lang)}</strong>
              {#if isActive}
                <span class="badge badge-success">{i18n.t("packs.status.active")}</span>
              {:else}
                <span class="badge">{i18n.t("packs.status.installed")}</span>
              {/if}
            </div>
            <div class="pack-meta">
              <span>{pack.id}</span>
              <span>·</span>
              <span>{formatBytes(pack.sizeBytes)}</span>
              <span>·</span>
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
                {i18n.t("packs.action.set_active")}
              </button>
            {/if}
            <button
              type="button"
              class="btn btn-danger"
              onclick={() => onDeletePack(pack.id)}
            >
              {i18n.t("packs.action.delete")}
            </button>
          </div>
        </article>
      {/each}
    </div>

    <div class="import-folder-box">
      <button type="button" class="btn btn-secondary" onclick={onImportModelFolder}>
        {i18n.t("packs.import_folder.title")}
      </button>
      <p class="muted">{i18n.t("packs.import_folder.description")}</p>
    </div>
  </div>

  <!-- Microphone -->
  <div class="card section-card">
    <div class="card-head">
      <h2>{i18n.t("settings.audio.section")}</h2>
      <button type="button" class="btn btn-ghost" onclick={onRefreshDevices}>
        {i18n.t("settings.audio.refresh")}
      </button>
    </div>

    <div class="field">
      <label for="mic-select">{i18n.t("settings.audio.input_device")}</label>
      <select
        id="mic-select"
        value={settings.inputDevice ?? ""}
        onchange={(e) => {
          const v = (e.currentTarget as HTMLSelectElement).value;
          onChangeInputDevice(v ? v : null);
        }}
      >
        <option value="">{i18n.t("settings.audio.system_default")}</option>
        {#each devices as dev (dev.name)}
          <option value={dev.name}>
            {dev.name}{dev.isDefault ? " ★" : ""}
          </option>
        {/each}
      </select>
      {#if devices.length === 0}
        <span class="muted">{i18n.t("settings.audio.no_mic")}</span>
      {/if}
    </div>
  </div>

  <!-- Preferences -->
  <div class="card section-card">
    <h2>{i18n.t("settings.section.preferences")}</h2>
    <div class="two-col">
      <div class="field">
        <label for="lang-select">{i18n.t("settings.language.label")}</label>
        <select
          id="lang-select"
          value={settings.uiLanguage}
          onchange={(e) =>
            onChangeLanguage((e.currentTarget as HTMLSelectElement).value as UiLanguage)}
        >
          <option value="fr">{i18n.t("settings.language.fr")}</option>
          <option value="en">{i18n.t("settings.language.en")}</option>
        </select>
      </div>

      <div class="field">
        <label for="theme-select">{i18n.t("settings.appearance.label")}</label>
        <select
          id="theme-select"
          value={settings.theme}
          onchange={(e) =>
            onChangeTheme((e.currentTarget as HTMLSelectElement).value as ThemeMode)}
        >
          <option value="system">{i18n.t("settings.appearance.system")}</option>
          <option value="light">{i18n.t("settings.appearance.light")}</option>
          <option value="dark">{i18n.t("settings.appearance.dark")}</option>
        </select>
      </div>
    </div>
  </div>

  <!-- Feedback & Advanced -->
  <div class="card section-card">
    <h2>{i18n.t("settings.section.feedback")}</h2>

    <div class="field">
      <label for="feedback-url">{i18n.t("settings.feedback_url.label")}</label>
      <div class="input-row">
        <input
          id="feedback-url"
          type="url"
          placeholder={i18n.t("settings.feedback_url.placeholder")}
          bind:value={feedbackUrlInput}
        />
        <button
          type="button"
          class="btn btn-secondary"
          disabled={!feedbackUrlInput.trim() || healthState === "checking"}
          onclick={handleTestHealth}
        >
          {healthState === "checking"
            ? i18n.t("common.loading")
            : i18n.t("settings.feedback_url.test")}
        </button>
      </div>
      <span class="muted">{i18n.t("settings.feedback_url.helper")}</span>
      {#if healthState === "ok"}
        <span class="status-ok">{i18n.t("settings.feedback_url.test_ok")}</span>
      {:else if healthState === "fail"}
        <span class="status-fail">{i18n.t("settings.feedback_url.test_fail")}</span>
      {/if}
    </div>

    {#if pendingFeedbackCount > 0}
      <div class="queue-row">
        <span>{i18n.tp("feedback.queue.pending", pendingFeedbackCount)}</span>
        <button type="button" class="btn btn-secondary" onclick={onRetryFeedbackQueue}>
          {i18n.t("settings.feedback_queue.retry")}
        </button>
      </div>
    {/if}

    <div class="field">
      <label for="catalog-url">{i18n.t("settings.catalog_url.label")}</label>
      <input
        id="catalog-url"
        type="url"
        placeholder={i18n.t("settings.catalog_url.placeholder")}
        bind:value={catalogUrlInput}
      />
    </div>

    <div class="save-row">
      <button
        type="button"
        class="btn btn-primary"
        onclick={() => onSaveAdvanced(feedbackUrlInput, catalogUrlInput)}
      >
        {i18n.t("settings.feedback_url.save")}
      </button>
    </div>
  </div>

  <!-- Privacy & About -->
  <div class="card section-card">
    <h2>{i18n.t("settings.section.privacy_about")}</h2>
    <p class="muted">{i18n.t("settings.about.body")}</p>
    <div class="about-row">
      <span class="muted">{i18n.t("settings.about.version", { version: appVersion })}</span>
      <button type="button" class="btn btn-secondary" onclick={onOpenPrivacy}>
        {i18n.t("settings.privacy.link")} &amp; {i18n.t("settings.licenses.link")}
      </button>
    </div>
  </div>
</section>

<style>
  .settings-view {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
    max-width: var(--komz-size-max-content-width-desktop);
    width: 100%;
    margin: 0 auto;
    padding-bottom: var(--komz-space-6);
  }

  .settings-view h1 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-title-size);
    line-height: var(--komz-text-title-line-height);
    font-weight: var(--komz-text-title-weight);
  }

  .section-card {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .section-card h2 {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-headline-size);
    line-height: var(--komz-text-headline-line-height);
    font-weight: var(--komz-text-headline-weight);
  }

  .card-head {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .muted {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-caption-size);
    line-height: var(--komz-text-caption-line-height);
    color: var(--komz-color-text-secondary);
  }

  .temp-banner {
    margin: var(--komz-space-0);
    padding: var(--komz-space-3) var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-accent-subtle);
    color: var(--komz-color-text-on-accent-subtle);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
  }

  .pack-list {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .pack-item {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--komz-space-3);
    padding: var(--komz-space-4);
    border-radius: var(--komz-radius-md);
    background: var(--komz-color-background);
    border: 1px solid var(--komz-color-border);
  }

  .pack-item.pack-active {
    border: 2px solid var(--komz-color-accent);
  }

  .pack-info {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-1);
  }

  .pack-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--komz-space-2);
  }

  .pack-meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--komz-space-2);
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-text-secondary);
  }

  .pack-btns {
    display: flex;
    flex-wrap: wrap;
    gap: var(--komz-space-2);
  }

  .progress-wrap {
    flex-basis: 100%;
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
  }

  .progress-meta {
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
  }

  .import-folder-box {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--komz-space-2);
    padding-top: var(--komz-space-3);
    border-top: 1px solid var(--komz-color-border);
  }

  .two-col {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--komz-space-4);
  }

  .field {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
  }

  .field label {
    font-weight: var(--komz-text-headline-weight);
    font-size: var(--komz-text-callout-size);
  }

  .field input,
  .field select {
    min-height: var(--komz-size-min-touch-target);
    padding: var(--komz-space-2) var(--komz-space-3);
    border-radius: var(--komz-radius-md);
    border: 1.5px solid var(--komz-color-control-border);
    background: var(--komz-color-background);
    width: 100%;
  }

  .input-row {
    display: flex;
    gap: var(--komz-space-2);
  }

  .queue-row,
  .about-row {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: var(--komz-space-3);
  }

  .save-row {
    display: flex;
    justify-content: flex-end;
  }

  .status-ok {
    font-size: var(--komz-text-caption-size);
    font-weight: var(--komz-text-headline-weight);
    color: var(--komz-color-success);
  }

  .status-fail {
    font-size: var(--komz-text-caption-size);
    font-weight: var(--komz-text-headline-weight);
    color: var(--komz-color-danger);
  }
</style>
