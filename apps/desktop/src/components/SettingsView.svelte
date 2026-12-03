<script lang="ts">
  import { formatBytes, formatPercent } from "../lib/format";
  import { localizedPackName, type Translator } from "../lib/i18n";
  import type {
    AppSettings,
    AudioDeviceInfo,
    Catalog,
    DownloadProgress,
    InstalledPack,
    ModelPack,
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

  let customPacks = $derived(
    installedPacks.filter((inst) => !catalog.packs.some((cp) => cp.id === inst.id)),
  );

  function packDescription(pack: ModelPack): string {
    if (pack.id.includes("parakeet") || pack.recommendedFor.includes("desktop")) {
      return i18n.t("packs.pro.description");
    }
    return i18n.t("packs.light.description");
  }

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
  <div class="section-group">
    <div class="card-head">
      <div>
        <h2>{i18n.t("settings.section.models")}</h2>
        {#if availableDiskBytes > 0}
          <span class="muted">
            {i18n.t("packs.free_space", { space: formatBytes(availableDiskBytes, i18n.lang) })}
          </span>
        {/if}
      </div>
      <button type="button" class="btn btn-ghost" onclick={onRefreshCatalog}>
        {i18n.t("settings.packs.refresh")}
      </button>
    </div>

    <div class="temp-banner">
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
      <span>{i18n.t("packs.temp_banner")}</span>
    </div>

    <div class="pack-list">
      {#each catalog.packs as pack (pack.id)}
        {@const installed = installedPacks.find((p) => p.id === pack.id)}
        {@const isActive = settings.activePackId === pack.id}
        {@const isDownloading = downloadingPackId === pack.id}
        {@const displayName = localizedPackName(pack, i18n.lang)}
        <article class="card pack-card" class:pack-active={isActive}>
          <div class="pack-title">
            <strong>{displayName}</strong>
            {#if isActive}
              <span class="badge badge-success">✓ {i18n.t("packs.status.active")}</span>
            {:else if installed}
              <span class="badge badge-accent">{i18n.t("packs.status.installed")}</span>
            {:else}
              <span class="badge">{i18n.t("packs.status.available")}</span>
            {/if}
          </div>

          <p class="pack-desc">{packDescription(pack)}</p>

          {#if isDownloading && downloadProgress && downloadProgress.packId === pack.id}
            {@const pct = formatPercent(downloadProgress.percent, i18n.lang)}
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
                  class="btn btn-secondary"
                  disabled={switchingPackId !== null}
                  onclick={() => onSetActivePack(pack.id)}
                >
                  {switchingPackId === pack.id
                    ? i18n.t("common.loading")
                    : i18n.t("packs.action.set_active")}
                </button>
                <button
                  type="button"
                  class="btn btn-danger-outline"
                  onclick={() => onDeletePack(pack.id)}
                >
                  {i18n.t("packs.action.delete")}
                </button>
              {/if}
            {:else}
              <button
                type="button"
                class="btn btn-primary"
                disabled={downloadingPackId !== null}
                onclick={() => onDownloadPack(pack.id)}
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
                  {i18n.t("packs.action.download", {
                    size: formatBytes(pack.downloadSize, i18n.lang),
                  })}
                </span>
              </button>
            {/if}
          </div>
        </article>
      {/each}

      {#each customPacks as pack (pack.id)}
        {@const isActive = settings.activePackId === pack.id}
        <article class="card pack-card" class:pack-active={isActive}>
          <div class="pack-title">
            <strong>{localizedPackName(pack, i18n.lang)}</strong>
            {#if isActive}
              <span class="badge badge-success">✓ {i18n.t("packs.status.active")}</span>
            {:else}
              <span class="badge badge-accent">{i18n.t("packs.status.installed")}</span>
            {/if}
          </div>

          <div class="pack-meta">
            <span>{pack.id}</span>
            <span>·</span>
            <span>{formatBytes(pack.sizeBytes, i18n.lang)}</span>
          </div>

          <div class="pack-btns">
            {#if !isActive}
              <button
                type="button"
                class="btn btn-secondary"
                disabled={switchingPackId !== null}
                onclick={() => onSetActivePack(pack.id)}
              >
                {i18n.t("packs.action.set_active")}
              </button>
            {/if}
            <button
              type="button"
              class="btn btn-danger-outline"
              onclick={() => onDeletePack(pack.id)}
            >
              {i18n.t("packs.action.delete")}
            </button>
          </div>
        </article>
      {/each}

      <article class="card pack-card">
        <strong>{i18n.t("packs.import_folder.title")}</strong>
        <p class="pack-desc">{i18n.t("packs.import_folder.description")}</p>
        <div class="pack-btns">
          <button type="button" class="btn btn-secondary" onclick={onImportModelFolder}>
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
              <path
                d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2Z"
              />
            </svg>
            <span>{i18n.t("packs.import_folder.cta")}</span>
          </button>
        </div>
      </article>
    </div>
  </div>

  <!-- Preferences -->
  <div class="card section-card">
    <h2>{i18n.t("settings.section.preferences")}</h2>

    <div class="field">
      <span class="field-label">{i18n.t("settings.appearance.label")}</span>
      <div class="segmented" role="group" aria-label={i18n.t("settings.appearance.label")}>
        {#each ["system", "light", "dark"] as ThemeMode[] as mode}
          <button
            type="button"
            class="seg-btn"
            class:selected={settings.theme === mode}
            aria-pressed={settings.theme === mode}
            onclick={() => onChangeTheme(mode)}
          >
            {mode === "system"
              ? i18n.t("settings.appearance.system")
              : mode === "light"
                ? i18n.t("settings.appearance.light")
                : i18n.t("settings.appearance.dark")}
          </button>
        {/each}
      </div>
    </div>

    <div class="field">
      <span class="field-label">{i18n.t("settings.language.label")}</span>
      <div class="segmented" role="group" aria-label={i18n.t("settings.language.label")}>
        <button
          type="button"
          class="seg-btn"
          class:selected={settings.uiLanguage === "fr"}
          aria-pressed={settings.uiLanguage === "fr"}
          onclick={() => onChangeLanguage("fr")}
        >
          {i18n.t("settings.language.fr")}
        </button>
        <button
          type="button"
          class="seg-btn"
          class:selected={settings.uiLanguage === "en"}
          aria-pressed={settings.uiLanguage === "en"}
          onclick={() => onChangeLanguage("en")}
        >
          {i18n.t("settings.language.en")}
        </button>
      </div>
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
  <div class="card about-card">
    <button type="button" class="link-row" onclick={onOpenPrivacy}>
      <span>{i18n.t("settings.privacy.link")}</span>
      <span aria-hidden="true">›</span>
    </button>
    <button type="button" class="link-row" onclick={onOpenPrivacy}>
      <span>{i18n.t("settings.licenses.link")}</span>
      <span aria-hidden="true">›</span>
    </button>
    <div class="version-row">
      <span>{i18n.t("settings.about.version", { version: appVersion })}</span>
      <span class="muted">Apache-2.0 · Synapsr</span>
    </div>
  </div>
</section>

<style>
  .settings-view {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-5);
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

  .section-group {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .section-card {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-4);
  }

  .section-group h2,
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

  .temp-banner svg {
    flex-shrink: 0;
    margin-top: var(--komz-space-1);
  }

  .pack-list {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-3);
  }

  .pack-card {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
  }

  .pack-card.pack-active {
    border: 2px solid var(--komz-color-accent);
  }

  .pack-title {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--komz-space-2);
    font-size: var(--komz-text-headline-size);
  }

  .pack-desc {
    margin: var(--komz-space-0);
    font-size: var(--komz-text-callout-size);
    line-height: var(--komz-text-callout-line-height);
    color: var(--komz-color-text-secondary);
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
    margin-top: var(--komz-space-1);
  }

  .pack-btns:empty {
    display: none;
  }

  .btn-danger-outline {
    background: var(--komz-color-surface);
    border: 1.5px solid var(--komz-color-danger);
    color: var(--komz-color-danger);
  }

  .btn-danger-outline:hover:not(:disabled) {
    background: var(--komz-color-danger-subtle);
  }

  .progress-wrap {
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

  .field {
    display: flex;
    flex-direction: column;
    gap: var(--komz-space-2);
  }

  .field label,
  .field-label {
    font-weight: var(--komz-text-callout-weight);
    font-size: var(--komz-text-callout-size);
    color: var(--komz-color-text-secondary);
  }

  .segmented {
    display: flex;
    background: var(--komz-color-surface-variant);
    padding: var(--komz-space-1);
    border-radius: var(--komz-radius-md);
    gap: var(--komz-space-1);
  }

  .seg-btn {
    flex: 1;
    min-height: var(--komz-size-min-touch-target);
    border: none;
    border-radius: var(--komz-radius-sm);
    background: transparent;
    color: var(--komz-color-text-secondary);
    font-size: var(--komz-text-callout-size);
    font-weight: var(--komz-text-callout-weight);
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .seg-btn.selected {
    background: var(--komz-color-surface);
    color: var(--komz-color-text-primary);
    font-weight: var(--komz-text-headline-weight);
    box-shadow: var(--komz-shadow-sm);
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

  .queue-row {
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

  .about-card {
    padding: var(--komz-space-0);
    overflow: hidden;
  }

  .link-row {
    width: 100%;
    min-height: var(--komz-size-min-touch-target);
    padding: var(--komz-space-3) var(--komz-size-card-padding);
    background: transparent;
    border: none;
    border-bottom: 1px solid var(--komz-color-border);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: var(--komz-text-callout-size);
    color: var(--komz-color-text-primary);
  }

  .link-row:hover {
    background: var(--komz-color-surface-variant);
  }

  .version-row {
    padding: var(--komz-space-3) var(--komz-size-card-padding);
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: var(--komz-text-caption-size);
    color: var(--komz-color-text-secondary);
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
