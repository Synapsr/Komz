import { formatBytes, formatNumber } from "./format";
import { localizedPackName, type Translator } from "./i18n";
import type { Catalog, InstalledPack, ModelPack, UiLanguage } from "./types";

export const DEFAULT_PACK_ID = "komz-mini-v4";
export const DEFAULT_FEEDBACK_URL = "https://feedback.komz.synapsr.io";
export const MODELS_PAGE_URL = "https://komz.synapsr.io/models";

export const FALLBACK_CATALOG: Catalog = {
  version: 1,
  vad: {
    name: "silero_vad.onnx",
    url: "https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/silero_vad.onnx",
    size: 643854,
  },
  packs: [
    {
      id: "komz-mini-v4",
      name: "Komz Mini v4 — Breton (Recommended)",
      names: {
        fr: "Komz Mini v4 — Breton (Recommandé)",
        en: "Komz Mini v4 — Breton (Recommended)",
        br: "Komz Mini v4 — Brezhoneg (Erbedet)",
      },
      language: "br",
      tier: "mini",
      version: "4.0",
      featureDim: 80,
      sampleRate: 16000,
      modelType: "nemo_transducer",
      downloadSize: 177807530,
      recommendedFor: ["mobile", "desktop"],
      huggingfaceUrl: "https://huggingface.co/Synapsr/komz-mini-v4",
    },
    {
      id: "komz-pro-v3",
      name: "Komz Pro v3 — Breton (Parakeet-TDT)",
      names: {
        fr: "Komz Pro v3 — Breton (Parakeet-TDT)",
        en: "Komz Pro v3 — Breton (Parakeet-TDT)",
        br: "Komz Pro v3 — Brezhoneg (Parakeet-TDT)",
      },
      language: "br",
      tier: "pro",
      version: "3.0",
      featureDim: 128,
      sampleRate: 16000,
      modelType: "nemo_transducer",
      downloadSize: 670576822,
      recommendedFor: ["desktop"],
      huggingfaceUrl: "https://huggingface.co/Synapsr/komz-pro-v3",
    },
  ],
};

export type PackTier = "mini" | "pro" | null;

export function isUnknownLegacyPackId(
  packId: string,
  catalog: Catalog = FALLBACK_CATALOG,
): boolean {
  return !catalog.packs.some((p) => p.id === packId);
}

export function inferPackTier(pack: { id: string; tier?: string | null }): PackTier {
  const normalizedTier = pack.tier?.trim().toLowerCase();
  if (normalizedTier === "mini") return "mini";
  if (normalizedTier === "pro") return "pro";
  const lowerId = pack.id.toLowerCase();
  if (lowerId.includes("mini")) return "mini";
  if (lowerId.includes("pro")) return "pro";
  return null;
}

export function selectDefaultPack(packs: ModelPack[]): ModelPack | null {
  return (
    packs.find((p) => p.id === DEFAULT_PACK_ID) ??
    packs.find((p) => inferPackTier(p) === "mini") ??
    packs.find((p) => p.recommendedFor.includes("desktop")) ??
    packs[0] ??
    null
  );
}

/**
 * Clean, jargon-free voice display name for everyday users.
 * Never exposes Parakeet-TDT, FastConformer, INT8, featureDim, or sherpa-onnx.
 */
export function packDisplayName(
  pack: { id: string; name: string; names?: Record<string, string> | null; tier?: string | null },
  lang: UiLanguage,
): string {
  const tier = inferPackTier(pack);
  if (tier === "mini") return "Komz Mini";
  if (tier === "pro") return "Komz Pro";
  return localizedPackName(pack, lang)
    .replace(/\s*\((?:Parakeet-TDT|FastConformer|INT8)[^)]*\)/gi, "")
    .trim();
}

export function packDescription(pack: ModelPack, i18n: Translator): string {
  const tier = inferPackTier(pack);
  if (tier === "pro") return i18n.t("models.pro.description");
  return i18n.t("models.mini.description");
}

export function isRecommendedPack(pack: ModelPack): boolean {
  return pack.id === DEFAULT_PACK_ID || inferPackTier(pack) === "mini";
}

/**
 * Discreet approximate size label (e.g. `~136 Mo`, `~670 Mo`).
 */
export function packApproxSizeLabel(bytes: number, lang: UiLanguage): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return formatBytes(0, lang);
  }
  const unit = lang === "en" ? "MB" : "Mo";
  if (bytes >= 100_000_000 && bytes < 1_000_000_000) {
    const mb = Math.floor(bytes / 1_000_000);
    return `~${formatNumber(mb, lang, { maximumFractionDigits: 0 })} ${unit}`;
  }
  return `~${formatBytes(bytes, lang)}`;
}

/**
 * Exact size label for the technical info popover (e.g. `136,5 Mo`, `670,6 Mo`).
 */
export function packExactSizeLabel(bytes: number, lang: UiLanguage): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return formatBytes(0, lang);
  }
  if (bytes >= 1_000_000 && bytes < 1_000_000_000) {
    const mb = bytes / 1_000_000;
    const unit = lang === "en" ? "MB" : "Mo";
    return `${formatNumber(mb, lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${unit}`;
  }
  return formatBytes(bytes, lang);
}

/**
 * Generation badge for the info popover (e.g. `v3`, `v4`).
 */
export function packGenerationLabel(pack: { id: string; version?: string | null }): string {
  const idMatch = pack.id.match(/-v(\d+(?:\.\d+)?)/i);
  if (idMatch) {
    return `v${idMatch[1]}`;
  }
  const version = pack.version?.trim();
  if (version) {
    const major = version.split(".")[0];
    return `v${major}`;
  }
  return "v3";
}

export function packLanguageLabel(
  pack: { id: string; language: string; tier?: string | null },
  i18n: Translator,
): string {
  if (inferPackTier(pack) === "pro" && pack.language === "br") {
    return i18n.t("models.info.lang_br_multi");
  }
  if (pack.language === "br") {
    return i18n.t("models.info.lang_br");
  }
  if (pack.language === "fr") {
    return i18n.t("models.info.lang_fr");
  }
  return pack.language;
}

function parseVersionParts(raw: string | null | undefined, fallbackId: string): number[] {
  const candidate = raw?.trim();
  if (candidate) {
    const parts = candidate
      .replace(/^v/i, "")
      .split(".")
      .map((s) => Number.parseInt(s, 10))
      .filter((n) => Number.isFinite(n));
    if (parts.length > 0) return parts;
  }
  const match = fallbackId.match(/-v(\d+(?:\.\d+)*)/i);
  if (match) {
    return match[1].split(".").map((s) => Number.parseInt(s, 10));
  }
  return [0];
}

export function comparePackVersions(
  a: { id: string; version?: string | null },
  b: { id: string; version?: string | null },
): number {
  const pa = parseVersionParts(a.version, a.id);
  const pb = parseVersionParts(b.version, b.id);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va !== vb) return va - vb;
  }
  return 0;
}

export interface AvailableVoiceUpdate {
  targetPack: ModelPack;
  currentPack: InstalledPack;
  isLegacyMigration: boolean;
}

/**
 * Checks whether a newer catalog pack exists for a given catalog entry compared to installed packs.
 * Detects both in-place version bumps (same id, higher version) and new generations (e.g. v3 -> v4 in same tier).
 */
export function isCatalogPackUpdateForInstalled(
  catalogPack: ModelPack,
  installedPacks: InstalledPack[],
): boolean {
  const exact = installedPacks.find((p) => p.id === catalogPack.id);
  if (exact) {
    return comparePackVersions(catalogPack, exact) > 0;
  }
  const tier = inferPackTier(catalogPack);
  if (!tier) return false;
  return installedPacks.some(
    (inst) =>
      inferPackTier(inst) === tier &&
      comparePackVersions(catalogPack, inst) > 0,
  );
}

/**
 * Detects an available 1-click update for the currently active voice (OTA v4+, in-place bump,
 * or gentle migration from an unknown legacy pack absent from the current OTA catalog).
 */
export function findAvailableVoiceUpdate(
  catalog: Catalog,
  installedPacks: InstalledPack[],
  activePack: InstalledPack | null,
): AvailableVoiceUpdate | null {
  if (!activePack) return null;

  // 1. Same pack ID with a newer version string
  const sameId = catalog.packs.find((c) => c.id === activePack.id);
  if (sameId) {
    if (comparePackVersions(sameId, activePack) > 0) {
      return {
        targetPack: sameId,
        currentPack: activePack,
        isLegacyMigration: false,
      };
    }
    return null;
  }

  // 2. Newer generation in the same tier (e.g. komz-mini-v3 -> komz-mini-v4)
  const activeTier = inferPackTier(activePack);
  if (activeTier) {
    const newerInTier = catalog.packs
      .filter(
        (c) =>
          inferPackTier(c) === activeTier &&
          c.id !== activePack.id &&
          !installedPacks.some((inst) => inst.id === c.id) &&
          comparePackVersions(c, activePack) > 0,
      )
      .sort((a, b) => comparePackVersions(b, a))[0];
    if (newerInTier) {
      return {
        targetPack: newerInTier,
        currentPack: activePack,
        isLegacyMigration: false,
      };
    }
    return null;
  }

  // 3. Unknown / retired legacy pack absent from the current OTA catalog
  if (isUnknownLegacyPackId(activePack.id, catalog)) {
    const defaultPack = selectDefaultPack(catalog.packs);
    if (defaultPack && !installedPacks.some((inst) => inst.id === defaultPack.id)) {
      return {
        targetPack: defaultPack,
        currentPack: activePack,
        isLegacyMigration: true,
      };
    }
  }

  return null;
}
