<script lang="ts">
  import oflLicenseText from "@design-fonts/OFL.txt?raw";
  import phosphorLicenseText from "@design-icons/LICENSE?raw";
  import brandIconUrl from "@design-icon/tauri/128x128@2x.png";
  import { formatBytes, formatPercent } from "../lib/format";
  import type { Translator } from "../lib/i18n";
  import {
    isCatalogPackUpdateForInstalled,
    isRecommendedPack,
    packApproxSizeLabel,
    packDescription,
    packDisplayName,
    type AvailableVoiceUpdate,
  } from "../lib/models";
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
  import Icon from "./Icon.svelte";
  import ModelInfoModal from "./ModelInfoModal.svelte";

  type SettingsSubView = "main" | "packs" | "privacy" | "about";

  interface Props {
    i18n: Translator;
    settings: AppSettings;
    catalog: Catalog;
    installedPacks: InstalledPack[];
    availableUpdate: AvailableVoiceUpdate | null;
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
    onRefreshCatalog: () => void;
    onRefreshDevices: () => void;
    onChangeLanguage: (lang: UiLanguage) => void;
    onChangeTheme: (theme: ThemeMode) => void;
    onChangeInputDevice: (device: string | null) => void;
    onToggleFeedbackConsent: (accepted: boolean) => void;
    onToggleTelemetry: (enabled: boolean) => void;
    onCopyClientId: (clientId: string) => void;
    onRetryFeedbackQueue: () => void;
  }

  let {
    i18n,
    settings,
    catalog,
    installedPacks,
    availableUpdate,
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
    onRefreshCatalog,
    onRefreshDevices,
    onChangeLanguage,
    onChangeTheme,
    onChangeInputDevice,
    onToggleFeedbackConsent,
    onToggleTelemetry,
    onCopyClientId,
    onRetryFeedbackQueue,
  }: Props = $props();

  let subView = $state<SettingsSubView>("main");
  let infoPack = $state<ModelPack | null>(null);
  let confirmingDeletePack = $state<{ id: string; name: string; sizeBytes: number } | null>(null);
  let showFullLicenses = $state(false);

  let activePack = $derived(
    installedPacks.find((p) => p.id === settings.activePackId) ?? installedPacks[0] ?? null,
  );
  let legacyInstalledPacks = $derived(
    installedPacks.filter((p) => !catalog.packs.some((c) => c.id === p.id)),
  );

  function isInstalled(packId: string): InstalledPack | undefined {
    return installedPacks.find((p) => p.id === packId);
  }

  function activePackDisplaySize(pack: InstalledPack): number {
    const catalogMatch = catalog.packs.find((c) => c.id === pack.id);
    return catalogMatch ? catalogMatch.downloadSize : pack.sizeBytes;
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (infoPack) {
        infoPack = null;
      } else if (confirmingDeletePack) {
        confirmingDeletePack = null;
      }
    }
  }
</script>

<svelte:window onkeydown={handleKeydown} />

<section class="settings-view" aria-labelledby="settings-heading">
  {#if subView === "packs"}
    <!-- Breton Voice Models Sub-view -->
    <div class="subview-top">
      <button
        type="button"
        class="btn btn-quiet-ink back-btn"
        aria-label={i18n.t("a11y.back")}
        onclick={() => (subView = "main")}
      >
        <Icon name="arrow-left" size={19} />
        <span>{i18n.t("settings.title")}</span>
      </button>
      <button type="button" class="btn btn-quiet" onclick={onRefreshCatalog}>
        {i18n.t("settings.packs.refresh")}
      </button>
    </div>

    <div class="stack-xs">
      <h1 id="settings-heading" class="t-title">{i18n.t("settings.section.voice")}</h1>
      <p class="t-caption text-secondary">
        {i18n.t("models.subtitle")}{#if availableDiskBytes > 0}{" · "}<span class="nowrap"
            >{i18n.t("packs.free_space", { space: formatBytes(availableDiskBytes, i18n.lang) })}</span
          >{/if}
      </p>
    </div>

    <div class="pack-list">
      {#each catalog.packs as pack (pack.id)}
        {@const installed = isInstalled(pack.id)}
        {@const active = settings.activePackId === pack.id}
        {@const isDownloading = downloadingPackId === pack.id}
        {@const hasUpdate = isCatalogPackUpdateForInstalled(pack, installedPacks)}
        {@const recommended = isRecommendedPack(pack)}
        {@const name = packDisplayName(pack, i18n.lang)}

        <div class="surface-block pack-row" class:surface-selected={active}>
          <div class="pack-row-head">
            <div class="pack-title-group">
              <span class="t-headline pack-name">{name}</span>
              {#if recommended}
                <span class="pill pill-ink">{i18n.t("models.mini.badge")}</span>
              {/if}
              {#if hasUpdate}
                <span class="pill pill-sea">{i18n.t("models.update_available_badge")}</span>
              {:else if active}
                <span class="pill pill-success">
                  <Icon name="check" size={14} />
                  <span>{i18n.t("packs.status.active")}</span>
                </span>
              {:else if installed}
                <span class="pill pill-surface">{i18n.t("packs.status.installed")}</span>
              {:else}
                <span class="pill pill-surface">{i18n.t("packs.status.available")}</span>
              {/if}
            </div>
            <button
              type="button"
              class="info-trigger"
              aria-label={i18n.t("models.info.button_a11y", { packName: name })}
              onclick={() => (infoPack = pack)}
            >
              <Icon name="info" size={17} />
            </button>
          </div>

          <div class="pack-desc-group">
            <p class="t-callout text-secondary">{packDescription(pack, i18n)}</p>
            <span class="size-hint">{packApproxSizeLabel(pack.downloadSize, i18n.lang)}</span>
          </div>

          {#if isDownloading && downloadProgress && downloadProgress.packId === pack.id}
            {@const pct = formatPercent(downloadProgress.percent, i18n.lang)}
            <div class="progress-wrap">
              <div class="progress-track">
                <div
                  class="progress-fill"
                  style:width={`${Math.max(2, Math.min(100, downloadProgress.percent))}%`}
                ></div>
              </div>
              <div class="progress-meta">
                <span class="t-caption text-secondary">
                  {i18n.t("packs.status.downloading", { percent: pct })}
                </span>
                <button
                  type="button"
                  class="btn btn-quiet btn-compact"
                  onclick={() => onCancelDownload(pack.id)}
                >
                  {i18n.t("packs.action.cancel")}
                </button>
              </div>
            </div>
          {:else if hasUpdate}
            <div class="pack-actions">
              <button
                type="button"
                class="btn btn-primary btn-sm"
                disabled={downloadingPackId !== null}
                onclick={() => onDownloadPack(pack.id)}
              >
                <Icon name="download-simple" size={17} />
                <span>{i18n.t("models.update_cta")}</span>
              </button>
            </div>
          {:else if !active}
            <div class="pack-actions">
              {#if installed}
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  disabled={switchingPackId !== null}
                  onclick={() => onSetActivePack(pack.id)}
                >
                  {i18n.t("packs.action.set_active")}
                </button>
                <button
                  type="button"
                  class="btn btn-danger-subtle btn-sm"
                  onclick={() =>
                    (confirmingDeletePack = {
                      id: pack.id,
                      name,
                      sizeBytes: installed.sizeBytes,
                    })}
                >
                  <Icon name="trash" size={17} />
                  <span>{i18n.t("packs.action.delete")}</span>
                </button>
              {:else}
                <button
                  type="button"
                  class="btn btn-primary btn-sm"
                  disabled={downloadingPackId !== null}
                  onclick={() => onDownloadPack(pack.id)}
                >
                  <Icon name="download-simple" size={17} />
                  <span>{i18n.t("models.install_short")}</span>
                </button>
              {/if}
            </div>
          {/if}
        </div>
      {/each}

      {#each legacyInstalledPacks as pack (pack.id)}
        {@const active = settings.activePackId === pack.id}
        {@const name = packDisplayName(pack, i18n.lang)}
        <div class="surface-block pack-row" class:surface-selected={active}>
          <div class="pack-row-head">
            <span class="t-headline">{name}</span>
            {#if active}
              <span class="pill pill-success">
                <Icon name="check" size={14} />
                <span>{i18n.t("packs.status.active")}</span>
              </span>
            {:else}
              <span class="pill pill-surface">{i18n.t("packs.status.installed")}</span>
            {/if}
          </div>
          <span class="size-hint">{packApproxSizeLabel(pack.sizeBytes, i18n.lang)}</span>

          {#if !active}
            <div class="pack-actions">
              <button
                type="button"
                class="btn btn-danger-subtle btn-sm"
                onclick={() =>
                  (confirmingDeletePack = {
                    id: pack.id,
                    name,
                    sizeBytes: pack.sizeBytes,
                  })}
              >
                <Icon name="trash" size={17} />
                <span>{i18n.t("packs.action.delete")}</span>
              </button>
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {:else if subView === "privacy"}
    <!-- Privacy Sub-view -->
    <div class="subview-top">
      <button
        type="button"
        class="btn btn-quiet-ink back-btn"
        aria-label={i18n.t("a11y.back")}
        onclick={() => (subView = "main")}
      >
        <Icon name="arrow-left" size={19} />
        <span>{i18n.t("settings.title")}</span>
      </button>
    </div>

    <div class="stack-sm">
      <h1 id="settings-heading" class="t-title">{i18n.t("privacy.title")}</h1>
      <div>
        <span class="pill pill-sea">
          <Icon name="shield-check" size={15} />
          <span>{i18n.t("privacy.point_offline.title")}</span>
        </span>
      </div>
    </div>

    <div class="pack-list">
      <div class="surface-block pledge-block">
        <h2 class="t-headline">{i18n.t("privacy.point_offline.title")}</h2>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_offline.body")}</p>
      </div>
      <div class="surface-block pledge-block">
        <h2 class="t-headline">{i18n.t("privacy.point_no_tracking.title")}</h2>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_no_tracking.body")}</p>
      </div>
      <div class="surface-block pledge-block">
        <h2 class="t-headline">{i18n.t("privacy.point_network.title")}</h2>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_network_v3")}</p>
      </div>
      <div class="surface-block pledge-block">
        <h2 class="t-headline">{i18n.t("privacy.point_dataset.title")}</h2>
        <p class="t-callout text-secondary">{i18n.t("privacy.point_dataset.body")}</p>
      </div>
    </div>
  {:else if subView === "about"}
    <!-- About & Licenses Sub-view -->
    <div class="subview-top">
      <button
        type="button"
        class="btn btn-quiet-ink back-btn"
        aria-label={i18n.t("a11y.back")}
        onclick={() => (subView = "main")}
      >
        <Icon name="arrow-left" size={19} />
        <span>{i18n.t("settings.title")}</span>
      </button>
    </div>

    <div class="about-hero">
      <img class="about-icon" src={brandIconUrl} alt="" width="64" height="64" />
      <div class="stack-xs">
        <h1 id="settings-heading" class="t-title">{i18n.t("main.app_name")}</h1>
        <p class="t-callout text-secondary">
          {i18n.t("settings.about.version", { version: appVersion })} · Apache-2.0
        </p>
      </div>
    </div>

    <p class="t-body text-secondary">{i18n.t("settings.about.team_body")}</p>

    <div class="section-group">
      <h2 class="t-caption text-secondary section-label">{i18n.t("settings.licenses.link")}</h2>
      <div class="settings-group">
        <div class="settings-row">
          <span class="t-callout strong">Silero VAD &amp; ONNX Runtime</span>
          <span class="t-caption text-secondary">Apache-2.0 / MIT</span>
        </div>
        <div class="settings-row">
          <span class="t-callout strong">Allo (Josh Puckett / Inter)</span>
          <span class="t-caption text-secondary">SIL OFL-1.1</span>
        </div>
        <div class="settings-row">
          <span class="t-callout strong">Phosphor Icons</span>
          <span class="t-caption text-secondary">MIT</span>
        </div>
        <div class="settings-row">
          <span class="t-callout strong">Tauri · Svelte · Symphonia · Rubato</span>
          <span class="t-caption text-secondary">Apache-2.0 / MIT / MPL-2.0</span>
        </div>
      </div>

      <button
        type="button"
        class="btn btn-quiet license-toggle"
        onclick={() => (showFullLicenses = !showFullLicenses)}
      >
        {showFullLicenses ? i18n.t("privacy.close") : i18n.t("settings.licenses.link")}
      </button>

      {#if showFullLicenses}
        <div class="surface-block license-texts">
          <pre class="license-pre">{oflLicenseText.trim()}</pre>
          <pre class="license-pre">{phosphorLicenseText.trim()}</pre>
        </div>
      {/if}
    </div>
  {:else}
    <!-- Main Settings Screen: clean, simple, zero technical URLs -->
    <h1 id="settings-heading" class="t-title">{i18n.t("settings.title")}</h1>

    <!-- 1. Breton Voice -->
    <div class="section-group">
      <h2 class="t-caption text-secondary section-label">{i18n.t("settings.section.voice")}</h2>
      <button
        type="button"
        class="surface-block pack-summary-btn"
        onclick={() => (subView = "packs")}
      >
        <div class="pack-summary-info">
          {#if activePack}
            <span class="t-callout strong">{packDisplayName(activePack, i18n.lang)}</span>
            <span class="t-caption text-secondary">
              {i18n.t("main.offline_badge")} · {packApproxSizeLabel(
                activePackDisplaySize(activePack),
                i18n.lang,
              )}
            </span>
          {:else}
            <span class="t-callout strong">{i18n.t("settings.no_model.title")}</span>
            <span class="t-caption text-secondary">{i18n.t("settings.no_model.body")}</span>
          {/if}
        </div>
        <div class="pack-summary-right">
          {#if availableUpdate}
            <span class="pill pill-sea">{i18n.t("models.update_available_badge")}</span>
          {:else if activePack}
            <span class="pill pill-success">{i18n.t("packs.status.active")}</span>
          {/if}
          <Icon name="caret-right" size={18} class="text-secondary" />
        </div>
      </button>
    </div>

    <!-- 2. Voice feedback sharing (consent toggle + discreet RGPD ID) -->
    <div class="section-group">
      <h2 class="t-caption text-secondary section-label">
        {i18n.t("settings.section.feedback_sharing")}
      </h2>
      <div class="surface-block feedback-block">
        <div class="toggle-row">
          <div class="toggle-copy">
            <span class="t-callout strong">
              {i18n.t("settings.feedback_sharing.toggle_label")}
            </span>
            <p class="t-caption text-secondary">
              {settings.feedbackConsentAccepted
                ? i18n.t("settings.feedback_sharing.helper")
                : i18n.t("settings.feedback_sharing.disabled_note")}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.feedbackConsentAccepted}
            aria-label={i18n.t("settings.feedback_sharing.toggle_label")}
            class="toggle-switch"
            class:checked={settings.feedbackConsentAccepted}
            onclick={() => onToggleFeedbackConsent(!settings.feedbackConsentAccepted)}
          >
            <span class="toggle-knob" aria-hidden="true"></span>
          </button>
        </div>

        {#if settings.feedbackConsentAccepted && pendingFeedbackCount > 0}
          <div class="feedback-actions">
            <span class="pill pill-warning">
              {i18n.tp("feedback.queue.pending", pendingFeedbackCount)}
            </span>
            <button
              type="button"
              class="btn btn-surface btn-sm"
              onclick={onRetryFeedbackQueue}
            >
              {i18n.t("settings.feedback_queue.retry")}
            </button>
          </div>
        {/if}

        {#if settings.clientId}
          <div class="gdpr-row">
            <div class="gdpr-meta">
              <span class="gdpr-label">{i18n.t("settings.feedback_sharing.gdpr_id")}</span>
              <code class="gdpr-id">{settings.clientId}</code>
            </div>
            <button
              type="button"
              class="gdpr-copy-btn"
              title={i18n.t("settings.feedback_sharing.copy_id")}
              aria-label={i18n.t("settings.feedback_sharing.copy_id")}
              onclick={() => onCopyClientId(settings.clientId)}
            >
              <Icon name="copy" size={15} />
            </button>
          </div>
        {/if}
      </div>
    </div>

    <!-- 2b. Anonymous usage telemetry (opt-out toggle) -->
    <div class="section-group">
      <div class="surface-block telemetry-block">
        <div class="toggle-row">
          <div class="toggle-copy">
            <span class="t-callout strong">
              {i18n.t("settings.telemetry.toggle_label")}
            </span>
            <p class="t-caption text-secondary">
              {i18n.t("settings.telemetry.helper")}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.telemetryEnabled}
            aria-label={i18n.t("settings.telemetry.toggle_label")}
            class="toggle-switch"
            class:checked={settings.telemetryEnabled}
            onclick={() => onToggleTelemetry(!settings.telemetryEnabled)}
          >
            <span class="toggle-knob" aria-hidden="true"></span>
          </button>
        </div>
      </div>
    </div>

    <!-- 3. Preferences -->
    <div class="section-group">
      <h2 class="t-caption text-secondary section-label">
        {i18n.t("settings.section.preferences")}
      </h2>
      <div class="surface-block prefs-block">
        <div class="pref-item">
          <span class="t-callout strong">{i18n.t("settings.appearance.label")}</span>
          <div class="segmented" role="radiogroup" aria-label={i18n.t("settings.appearance.label")}>
            {#each ["system", "light", "dark"] as ThemeMode[] as mode}
              <button
                type="button"
                role="radio"
                aria-checked={settings.theme === mode}
                class="segmented-item"
                class:active={settings.theme === mode}
                onclick={() => onChangeTheme(mode)}
              >
                {i18n.t(
                  mode === "system"
                    ? "settings.appearance.system"
                    : mode === "light"
                      ? "settings.appearance.light"
                      : "settings.appearance.dark",
                )}
              </button>
            {/each}
          </div>
        </div>

        <div class="pref-item">
          <span class="t-callout strong">{i18n.t("settings.language.label")}</span>
          <div
            class="segmented"
            role="radiogroup"
            aria-label={i18n.t("settings.language.label")}
          >
            <button
              type="button"
              role="radio"
              aria-checked={settings.uiLanguage === "fr"}
              class="segmented-item"
              class:active={settings.uiLanguage === "fr"}
              onclick={() => onChangeLanguage("fr")}
            >
              {i18n.t("settings.language.fr")}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={settings.uiLanguage === "br"}
              class="segmented-item"
              class:active={settings.uiLanguage === "br"}
              onclick={() => onChangeLanguage("br")}
            >
              {i18n.t("settings.language.br")}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={settings.uiLanguage === "en"}
              class="segmented-item"
              class:active={settings.uiLanguage === "en"}
              onclick={() => onChangeLanguage("en")}
            >
              {i18n.t("settings.language.en")}
            </button>
          </div>
        </div>
      </div>
    </div>

    {#if devices.length > 0}
      <div class="section-group">
        <div class="mic-head">
          <h2 class="t-caption text-secondary section-label">{i18n.t("settings.audio.section")}</h2>
          <button type="button" class="btn btn-quiet btn-compact" onclick={onRefreshDevices}>
            {i18n.t("settings.audio.refresh")}
          </button>
        </div>
        <div class="surface-block mic-block">
          <label class="sr-only" for="input-device-select">
            {i18n.t("settings.audio.input_device")}
          </label>
          <select
            id="input-device-select"
            class="text-input"
            value={settings.inputDevice ?? ""}
            onchange={(e) => {
              const v = e.currentTarget.value;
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
        </div>
      </div>
    {/if}

    <!-- 4. Privacy & About -->
    <div class="settings-group">
      <button type="button" class="settings-row row-btn" onclick={() => (subView = "privacy")}>
        <span class="t-callout strong">{i18n.t("settings.privacy.link")}</span>
        <Icon name="caret-right" size={18} class="text-secondary" />
      </button>
      <button type="button" class="settings-row row-btn" onclick={() => (subView = "about")}>
        <span class="t-callout strong">
          {i18n.t("settings.about.title")} · {i18n.t("settings.licenses.link")}
        </span>
        <Icon name="caret-right" size={18} class="text-secondary" />
      </button>
    </div>
  {/if}

  {#if infoPack}
    <ModelInfoModal {i18n} pack={infoPack} onClose={() => (infoPack = null)} />
  {/if}

  {#if confirmingDeletePack}
    <div
      class="sheet-backdrop"
      role="presentation"
      onclick={(e) => {
        if (e.target === e.currentTarget) confirmingDeletePack = null;
      }}
    >
      <div
        class="sheet-panel confirm-sheet"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-pack-title"
      >
        <div class="sheet-handle" aria-hidden="true"></div>
        <h2 id="delete-pack-title" class="t-title">
          {i18n.t("packs.delete.confirm_title", { packName: confirmingDeletePack.name })}
        </h2>
        <p class="t-body text-secondary">
          {i18n.t("packs.delete.confirm_body", {
            size: formatBytes(confirmingDeletePack.sizeBytes, i18n.lang),
          })}
        </p>
        <div class="btn-row">
          <button
            type="button"
            class="btn btn-secondary"
            onclick={() => (confirmingDeletePack = null)}
          >
            {i18n.t("packs.delete.cancel")}
          </button>
          <button
            type="button"
            class="btn btn-danger"
            onclick={() => {
              const id = confirmingDeletePack?.id;
              confirmingDeletePack = null;
              if (id) onDeletePack(id);
            }}
          >
            {i18n.t("packs.delete.confirm_cta")}
          </button>
        </div>
      </div>
    </div>
  {/if}
</section>

<style>
  .settings-view {
    width: 100%;
    max-width: var(--komz-size-max-content-width-desktop);
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding-bottom: var(--komz-space-6);
  }

  .subview-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 4px var(--komz-space-3);
  }

  .back-btn {
    padding-left: 0;
  }

  .stack-xs {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .stack-sm {
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .section-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .section-label {
    margin: 0;
  }

  .strong {
    font-weight: 600;
  }

  .nowrap {
    white-space: nowrap;
  }

  .size-hint {
    font-size: 12px;
    line-height: 16px;
    color: var(--komz-color-text-secondary);
    opacity: 0.8;
  }

  .pack-summary-btn {
    width: 100%;
    border: none;
    text-align: left;
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 10px var(--komz-space-3);
    transition: background-color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .pack-summary-btn:hover {
    background: var(--komz-color-surface-pressed);
  }

  .pack-summary-info {
    display: flex;
    flex-direction: column;
    gap: 4px;
    flex: 1 1 140px;
    min-width: 0;
  }

  .pack-summary-right {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-shrink: 0;
    margin-left: auto;
  }

  .prefs-block {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .pref-item {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .segmented {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    background: var(--komz-color-surface-pressed);
    padding: 3px;
    border-radius: var(--komz-radius-full);
    gap: 3px;
  }

  .segmented-item {
    min-height: 36px;
    min-width: 0;
    padding: 0 8px;
    border: none;
    background: transparent;
    border-radius: var(--komz-radius-full);
    font-size: 14px;
    font-weight: 500;
    color: var(--komz-color-text-secondary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    transition:
      background-color var(--komz-duration-fast) var(--komz-easing-standard),
      color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .segmented-item.active {
    background: var(--komz-color-background);
    color: var(--komz-color-text-primary);
    font-weight: 600;
    box-shadow: var(--komz-shadow-sm);
  }

  .feedback-block,
  .telemetry-block,
  .mic-block {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .toggle-row {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
  }

  .toggle-copy {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }

  .toggle-switch {
    position: relative;
    width: 48px;
    height: 28px;
    min-width: 48px;
    border: none;
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-control-border);
    padding: 3px;
    flex-shrink: 0;
    transition: background-color var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .toggle-switch.checked {
    background: var(--komz-color-accent);
  }

  .toggle-knob {
    display: block;
    width: 22px;
    height: 22px;
    border-radius: var(--komz-radius-full);
    background: var(--komz-color-background);
    box-shadow: var(--komz-shadow-sm);
    transition: transform var(--komz-duration-fast) var(--komz-easing-standard);
  }

  .toggle-switch.checked .toggle-knob {
    transform: translateX(20px);
    background: var(--komz-color-text-on-accent);
  }

  .gdpr-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 10px;
    border-top: 1px solid var(--komz-color-border);
  }

  .gdpr-meta {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .gdpr-label {
    font-size: 11.5px;
    line-height: 15px;
    color: var(--komz-color-text-secondary);
    opacity: 0.85;
  }

  .gdpr-id {
    font-family: var(--komz-font-mono);
    font-size: 11.5px;
    line-height: 16px;
    color: var(--komz-color-text-secondary);
    word-break: break-all;
  }

  .gdpr-copy-btn {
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
    flex-shrink: 0;
  }

  .gdpr-copy-btn:hover {
    background: var(--komz-color-surface-pressed);
    color: var(--komz-color-text-primary);
  }

  .text-input {
    width: 100%;
    background: var(--komz-color-surface-variant);
    color: var(--komz-color-text-primary);
    border: 1.5px solid var(--komz-color-control-border);
    border-radius: var(--komz-radius-md);
    padding: 13px 16px;
    font-family: var(--komz-font-sans);
    font-size: var(--komz-text-body-size);
    line-height: var(--komz-text-body-line-height);
  }

  .feedback-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }

  .settings-group {
    background: var(--komz-color-surface-variant);
    border-radius: var(--komz-radius-md);
    padding: 6px 18px;
    display: flex;
    flex-direction: column;
  }

  .settings-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-3);
    min-height: 52px;
    padding: 10px 0;
  }

  .settings-row + .settings-row {
    border-top: 1px solid var(--komz-color-border);
  }

  .row-btn {
    width: 100%;
    border: none;
    background: transparent;
    text-align: left;
  }

  .row-btn:hover {
    opacity: 0.78;
  }

  /* Packs sub-view */
  .pack-list {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .pack-row {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .pack-row-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: var(--komz-space-2);
  }

  .pack-title-group {
    flex: 1;
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px 8px;
    min-width: 0;
  }

  .pack-name {
    white-space: nowrap;
  }

  .pack-desc-group {
    display: flex;
    flex-direction: column;
    gap: 3px;
  }

  .info-trigger {
    width: 30px;
    height: 30px;
    min-width: 30px;
    flex-shrink: 0;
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

  .pack-actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
    margin-top: 4px;
  }

  .progress-wrap {
    display: flex;
    flex-direction: column;
    gap: 8px;
    margin-top: 4px;
  }

  .progress-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--komz-space-2);
  }

  .btn-compact {
    min-height: 36px;
    padding: 0 8px;
  }

  .pledge-block {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .about-hero {
    display: flex;
    align-items: center;
    gap: 16px;
  }

  .about-icon {
    width: 64px;
    height: 64px;
    border-radius: 16px;
    box-shadow: var(--komz-shadow-sm);
    flex-shrink: 0;
  }

  .license-toggle {
    align-self: flex-start;
    padding-left: 0;
  }

  .license-texts {
    display: flex;
    flex-direction: column;
    gap: 16px;
    max-height: 280px;
    overflow-y: auto;
  }

  .license-pre {
    margin: 0;
    white-space: pre-wrap;
    font-family: var(--komz-font-mono);
    font-size: 12px;
    line-height: 18px;
    color: var(--komz-color-text-secondary);
  }

  .mic-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .confirm-sheet {
    max-width: 460px;
  }
</style>
