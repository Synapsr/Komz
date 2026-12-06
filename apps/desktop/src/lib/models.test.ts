import { describe, expect, it } from "vitest";
import { createTranslator } from "./i18n";
import {
  comparePackVersions,
  DEFAULT_FEEDBACK_URL,
  DEFAULT_PACK_ID,
  FALLBACK_CATALOG,
  findAvailableVoiceUpdate,
  inferPackTier,
  isCatalogPackUpdateForInstalled,
  isRecommendedPack,
  isUnknownLegacyPackId,
  MODELS_PAGE_URL,
  packApproxSizeLabel,
  packDescription,
  packDisplayName,
  packExactSizeLabel,
  packGenerationLabel,
  packLanguageLabel,
  selectDefaultPack,
} from "./models";
import type { Catalog, InstalledPack } from "./types";

describe("Breton model helpers", () => {
  it("selects komz-mini-v4 by default and aligns fallback catalog", () => {
    expect(DEFAULT_PACK_ID).toBe("komz-mini-v4");
    expect(DEFAULT_FEEDBACK_URL).toBe("https://feedback.komz.bzh");
    expect(MODELS_PAGE_URL).toBe("https://komz.bzh/models");
    const chosen = selectDefaultPack(FALLBACK_CATALOG.packs);
    expect(chosen?.id).toBe("komz-mini-v4");
    expect(chosen?.featureDim).toBe(80);
    expect(chosen?.tier).toBe("mini");
    expect(chosen?.huggingfaceUrl).toBe("https://huggingface.co/Synapsr/komz-mini-v4");

    const pro = FALLBACK_CATALOG.packs.find((p) => p.id === "komz-pro-v4");
    expect(pro?.featureDim).toBe(128);
    expect(pro?.tier).toBe("pro");
    expect(pro?.version).toBe("4.0");
    expect(pro?.downloadSize).toBe(922657650);
    expect(pro?.huggingfaceUrl).toBe("https://huggingface.co/Synapsr/komz-pro-v4");
  });

  it("exposes jargon-free names, descriptions, and discreet sizes", () => {
    const fr = createTranslator("fr");
    const br = createTranslator("br");
    const en = createTranslator("en");
    const mini = FALLBACK_CATALOG.packs[0];
    const pro = FALLBACK_CATALOG.packs[1];

    expect(packDisplayName(mini, "fr")).toBe("Komz Mini");
    expect(packDisplayName(mini, "br")).toBe("Komz Mini");
    expect(packDisplayName(pro, "fr")).toBe("Komz Pro");
    expect(packDisplayName(pro, "br")).toBe("Komz Pro");
    expect(packDisplayName(pro, "en")).toBe("Komz Pro");

    // Ensure no technical jargon leaks into displayed names or descriptions
    for (const text of [
      packDisplayName(mini, "fr"),
      packDisplayName(mini, "br"),
      packDisplayName(pro, "fr"),
      packDisplayName(pro, "br"),
      packDescription(mini, fr),
      packDescription(pro, fr),
      packDescription(mini, br),
      packDescription(pro, br),
      packDescription(mini, en),
      packDescription(pro, en),
    ]) {
      expect(text).not.toMatch(/parakeet|fastconformer|int8|featuredim|sherpa|temporaire|temporary/i);
    }

    expect(packDescription(mini, fr)).toBe("Rapide et léger, idéal au quotidien");
    expect(packDescription(mini, br)).toBe("Buan ha skañv, mat-tre evit bemdez");
    expect(packDescription(pro, fr)).toBe("Version avancée, breton + 25 langues");
    expect(packDescription(pro, br)).toBe("Handelv araokaet, brezhoneg + 25 yezh");
    expect(isRecommendedPack(mini)).toBe(true);
    expect(isRecommendedPack(pro)).toBe(false);

    expect(packApproxSizeLabel(mini.downloadSize, "fr")).toBe("~177 Mo");
    expect(packApproxSizeLabel(mini.downloadSize, "br")).toBe("~177 Mo");
    expect(packApproxSizeLabel(pro.downloadSize, "fr")).toBe("~922 Mo");
    expect(packApproxSizeLabel(pro.downloadSize, "br")).toBe("~922 Mo");
    expect(packApproxSizeLabel(mini.downloadSize, "en")).toBe("~177 MB");
    expect(packApproxSizeLabel(pro.downloadSize, "en")).toBe("~922 MB");

    expect(packExactSizeLabel(mini.downloadSize, "fr")).toBe("177,8 Mo");
    expect(packExactSizeLabel(mini.downloadSize, "br")).toBe("177,8 Mo");
    expect(packExactSizeLabel(pro.downloadSize, "fr")).toBe("922,7 Mo");
    expect(packExactSizeLabel(pro.downloadSize, "br")).toBe("922,7 Mo");
    expect(packExactSizeLabel(mini.downloadSize, "en")).toBe("177.8 MB");
    expect(packExactSizeLabel(pro.downloadSize, "en")).toBe("922.7 MB");

    expect(packGenerationLabel(mini)).toBe("v4");
    expect(packGenerationLabel(pro)).toBe("v4");
    expect(packLanguageLabel(mini, fr)).toBe("Breton (br)");
    expect(packLanguageLabel(mini, br)).toBe("Brezhoneg (br)");
    expect(packLanguageLabel(pro, fr)).toBe("Breton + 25 langues (br)");
    expect(packLanguageLabel(pro, br)).toBe("Brezhoneg + 25 yezh (br)");
    expect(packLanguageLabel(pro, en)).toBe("Breton + 25 languages (br)");
  });

  it("detects unknown legacy packs absent from the catalog and offers gentle migration to komz-mini-v4", () => {
    expect(isUnknownLegacyPackId("legacy-pack-v1")).toBe(true);
    expect(isUnknownLegacyPackId("komz-mini-v4")).toBe(false);
    expect(isUnknownLegacyPackId("komz-pro-v4")).toBe(false);

    const legacyInstalled: InstalledPack = {
      id: "legacy-pack-v1",
      name: "Legacy Pack",
      language: "br",
      featureDim: 80,
      sampleRate: 16000,
      modelType: "nemo_transducer",
      sizeBytes: 106_000_000,
      path: "/models/legacy-pack-v1",
    };

    const update = findAvailableVoiceUpdate(FALLBACK_CATALOG, [legacyInstalled], legacyInstalled);
    expect(update).not.toBeNull();
    expect(update?.isLegacyMigration).toBe(true);
    expect(update?.targetPack.id).toBe("komz-mini-v4");
  });

  it("detects OTA voice updates for v3->v4, same-id bumps, and future v5 generations", () => {
    const installedMiniV3: InstalledPack = {
      id: "komz-mini-v3",
      name: "Komz Mini v3",
      language: "br",
      tier: "mini",
      version: "3.0",
      featureDim: 80,
      sampleRate: 16000,
      modelType: "nemo_transducer",
      sizeBytes: 136_487_451,
      path: "/models/komz-mini-v3",
    };
    const installedMiniV4: InstalledPack = {
      id: "komz-mini-v4",
      name: "Komz Mini v4",
      language: "br",
      tier: "mini",
      version: "4.0",
      featureDim: 80,
      sampleRate: 16000,
      modelType: "nemo_transducer",
      sizeBytes: 177_807_530,
      path: "/models/komz-mini-v4",
    };
    const installedProV3: InstalledPack = {
      id: "komz-pro-v3",
      name: "Komz Pro v3",
      language: "br",
      tier: "pro",
      version: "3.0",
      featureDim: 128,
      sampleRate: 16000,
      modelType: "nemo_transducer",
      sizeBytes: 670_576_822,
      path: "/models/komz-pro-v3",
    };
    const installedProV4: InstalledPack = {
      id: "komz-pro-v4",
      name: "Komz Pro v4",
      language: "br",
      tier: "pro",
      version: "4.0",
      featureDim: 128,
      sampleRate: 16000,
      modelType: "nemo_transducer",
      sizeBytes: 922_657_650,
      path: "/models/komz-pro-v4",
    };

    // Existing komz-mini-v3 user automatically gets OTA upgrade prompt to komz-mini-v4
    expect(isCatalogPackUpdateForInstalled(FALLBACK_CATALOG.packs[0], [installedMiniV3])).toBe(
      true,
    );
    const v3ToV4Update = findAvailableVoiceUpdate(
      FALLBACK_CATALOG,
      [installedMiniV3],
      installedMiniV3,
    );
    expect(v3ToV4Update).not.toBeNull();
    expect(v3ToV4Update?.isLegacyMigration).toBe(false);
    expect(v3ToV4Update?.targetPack.id).toBe("komz-mini-v4");

    // Existing komz-pro-v3 user automatically gets OTA upgrade prompt to komz-pro-v4
    expect(isCatalogPackUpdateForInstalled(FALLBACK_CATALOG.packs[1], [installedProV3])).toBe(
      true,
    );
    const proV3ToV4Update = findAvailableVoiceUpdate(
      FALLBACK_CATALOG,
      [installedProV3],
      installedProV3,
    );
    expect(proV3ToV4Update).not.toBeNull();
    expect(proV3ToV4Update?.isLegacyMigration).toBe(false);
    expect(proV3ToV4Update?.targetPack.id).toBe("komz-pro-v4");

    // No update when catalog matches installed v4.0
    expect(findAvailableVoiceUpdate(FALLBACK_CATALOG, [installedMiniV4], installedMiniV4)).toBeNull();
    expect(isCatalogPackUpdateForInstalled(FALLBACK_CATALOG.packs[0], [installedMiniV4])).toBe(
      false,
    );
    expect(findAvailableVoiceUpdate(FALLBACK_CATALOG, [installedProV4], installedProV4)).toBeNull();
    expect(isCatalogPackUpdateForInstalled(FALLBACK_CATALOG.packs[1], [installedProV4])).toBe(
      false,
    );

    // Future v5 generation in same tier
    const v5Catalog: Catalog = {
      ...FALLBACK_CATALOG,
      packs: [
        {
          ...FALLBACK_CATALOG.packs[0],
          id: "komz-mini-v5",
          name: "Komz Mini v5 — Breton",
          version: "5.0",
        },
        {
          ...FALLBACK_CATALOG.packs[1],
          id: "komz-pro-v5",
          name: "Komz Pro v5 — Breton (Parakeet-TDT)",
          version: "5.0",
        },
      ],
    };

    expect(comparePackVersions({ id: "komz-mini-v5", version: "5.0" }, installedMiniV4)).toBeGreaterThan(
      0,
    );
    expect(inferPackTier(v5Catalog.packs[0])).toBe("mini");
    expect(isCatalogPackUpdateForInstalled(v5Catalog.packs[0], [installedMiniV4])).toBe(true);

    const otaUpdate = findAvailableVoiceUpdate(v5Catalog, [installedMiniV4], installedMiniV4);
    expect(otaUpdate).not.toBeNull();
    expect(otaUpdate?.isLegacyMigration).toBe(false);
    expect(otaUpdate?.targetPack.id).toBe("komz-mini-v5");

    expect(inferPackTier(v5Catalog.packs[1])).toBe("pro");
    expect(isCatalogPackUpdateForInstalled(v5Catalog.packs[1], [installedProV4])).toBe(true);

    const proOtaUpdate = findAvailableVoiceUpdate(v5Catalog, [installedProV4], installedProV4);
    expect(proOtaUpdate).not.toBeNull();
    expect(proOtaUpdate?.isLegacyMigration).toBe(false);
    expect(proOtaUpdate?.targetPack.id).toBe("komz-pro-v5");

    // In-place minor version bump (4.0 -> 4.1)
    const minorCatalog: Catalog = {
      ...FALLBACK_CATALOG,
      packs: [
        {
          ...FALLBACK_CATALOG.packs[0],
          version: "4.1",
        },
        FALLBACK_CATALOG.packs[1],
      ],
    };
    const minorUpdate = findAvailableVoiceUpdate(minorCatalog, [installedMiniV4], installedMiniV4);
    expect(minorUpdate?.targetPack.version).toBe("4.1");
    expect(isCatalogPackUpdateForInstalled(minorCatalog.packs[0], [installedMiniV4])).toBe(true);
  });
});
