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
  packApproxSizeLabel,
  packDescription,
  packDisplayName,
  packExactSizeLabel,
  packGenerationLabel,
  packLanguageLabel,
  selectDefaultPack,
} from "./models";
import type { Catalog, InstalledPack } from "./types";

describe("Breton v3 model helpers", () => {
  it("selects komz-mini-v3 by default and aligns fallback catalog", () => {
    expect(DEFAULT_PACK_ID).toBe("komz-mini-v3");
    expect(DEFAULT_FEEDBACK_URL).toBe("https://feedback.komz.synapsr.io");
    const chosen = selectDefaultPack(FALLBACK_CATALOG.packs);
    expect(chosen?.id).toBe("komz-mini-v3");
    expect(chosen?.featureDim).toBe(80);
    expect(chosen?.tier).toBe("mini");
    expect(chosen?.huggingfaceUrl).toBe("https://huggingface.co/Synapsr/komz-mini-v3");

    const pro = FALLBACK_CATALOG.packs.find((p) => p.id === "komz-pro-v3");
    expect(pro?.featureDim).toBe(128);
    expect(pro?.tier).toBe("pro");
    expect(pro?.huggingfaceUrl).toBe("https://huggingface.co/Synapsr/komz-pro-v3");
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

    expect(packApproxSizeLabel(mini.downloadSize, "fr")).toBe("~136 Mo");
    expect(packApproxSizeLabel(mini.downloadSize, "br")).toBe("~136 Mo");
    expect(packApproxSizeLabel(pro.downloadSize, "fr")).toBe("~670 Mo");
    expect(packApproxSizeLabel(pro.downloadSize, "br")).toBe("~670 Mo");
    expect(packApproxSizeLabel(mini.downloadSize, "en")).toBe("~136 MB");
    expect(packApproxSizeLabel(pro.downloadSize, "en")).toBe("~670 MB");

    expect(packExactSizeLabel(mini.downloadSize, "fr")).toBe("136,5 Mo");
    expect(packExactSizeLabel(mini.downloadSize, "br")).toBe("136,5 Mo");
    expect(packExactSizeLabel(pro.downloadSize, "fr")).toBe("670,6 Mo");
    expect(packExactSizeLabel(pro.downloadSize, "br")).toBe("670,6 Mo");
    expect(packExactSizeLabel(mini.downloadSize, "en")).toBe("136.5 MB");
    expect(packExactSizeLabel(pro.downloadSize, "en")).toBe("670.6 MB");

    expect(packGenerationLabel(mini)).toBe("v3");
    expect(packGenerationLabel(pro)).toBe("v3");
    expect(packLanguageLabel(mini, fr)).toBe("Breton (br)");
    expect(packLanguageLabel(mini, br)).toBe("Brezhoneg (br)");
    expect(packLanguageLabel(pro, fr)).toBe("Breton + 25 langues (br)");
    expect(packLanguageLabel(pro, br)).toBe("Brezhoneg + 25 yezh (br)");
    expect(packLanguageLabel(pro, en)).toBe("Breton + 25 languages (br)");
  });

  it("detects unknown legacy packs absent from the catalog and offers gentle migration to komz-mini-v3", () => {
    expect(isUnknownLegacyPackId("legacy-pack-v1")).toBe(true);
    expect(isUnknownLegacyPackId("komz-mini-v3")).toBe(false);
    expect(isUnknownLegacyPackId("komz-pro-v3")).toBe(false);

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
    expect(update?.targetPack.id).toBe("komz-mini-v3");
  });

  it("detects OTA voice updates for same-id bumps and future v4 generations", () => {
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

    // No update when catalog matches installed v3.0
    expect(findAvailableVoiceUpdate(FALLBACK_CATALOG, [installedMiniV3], installedMiniV3)).toBeNull();
    expect(isCatalogPackUpdateForInstalled(FALLBACK_CATALOG.packs[0], [installedMiniV3])).toBe(
      false,
    );

    // Future v4 generation in same tier
    const v4Catalog: Catalog = {
      ...FALLBACK_CATALOG,
      packs: [
        {
          ...FALLBACK_CATALOG.packs[0],
          id: "komz-mini-v4",
          name: "Komz Mini v4 — Breton",
          version: "4.0",
        },
        FALLBACK_CATALOG.packs[1],
      ],
    };

    expect(comparePackVersions({ id: "komz-mini-v4", version: "4.0" }, installedMiniV3)).toBeGreaterThan(
      0,
    );
    expect(inferPackTier(v4Catalog.packs[0])).toBe("mini");
    expect(isCatalogPackUpdateForInstalled(v4Catalog.packs[0], [installedMiniV3])).toBe(true);

    const otaUpdate = findAvailableVoiceUpdate(v4Catalog, [installedMiniV3], installedMiniV3);
    expect(otaUpdate).not.toBeNull();
    expect(otaUpdate?.isLegacyMigration).toBe(false);
    expect(otaUpdate?.targetPack.id).toBe("komz-mini-v4");

    // In-place minor version bump (3.0 -> 3.1)
    const minorCatalog: Catalog = {
      ...FALLBACK_CATALOG,
      packs: [
        {
          ...FALLBACK_CATALOG.packs[0],
          version: "3.1",
        },
        FALLBACK_CATALOG.packs[1],
      ],
    };
    const minorUpdate = findAvailableVoiceUpdate(minorCatalog, [installedMiniV3], installedMiniV3);
    expect(minorUpdate?.targetPack.version).toBe("3.1");
    expect(isCatalogPackUpdateForInstalled(minorCatalog.packs[0], [installedMiniV3])).toBe(true);
  });
});
