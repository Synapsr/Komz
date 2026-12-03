import enDesign from "@design/i18n/en.json";
import frDesign from "@design/i18n/fr.json";
import { describe, expect, it } from "vitest";
import { desktopOverrides } from "./desktop-overrides";
import { createTranslator, getLocaleCode, localizedPackName } from "./index";

describe("shared design i18n integration", () => {
  it("keeps desktop overrides in parity across French and English without duplicating design keys", () => {
    const frKeys = Object.keys(desktopOverrides.fr).sort();
    const enKeys = Object.keys(desktopOverrides.en).sort();
    expect(enKeys).toEqual(frKeys);

    const designKeys = new Set(Object.keys(frDesign));
    for (const key of frKeys) {
      expect(designKeys.has(key)).toBe(false);
    }
    expect(Object.keys(enDesign).sort()).toEqual(Object.keys(frDesign).sort());
  });

  it("interpolates placeholders and selects singular/plural forms", () => {
    const fr = createTranslator("fr");
    const en = createTranslator("en");

    expect(fr.t("main.app_name")).toBe("Komz");
    expect(fr.t("onboarding.welcome.title")).toBe("Parlez, c’est écrit.");
    expect(en.t("onboarding.welcome.title")).toBe("Speak, it’s written.");
    expect(fr.t("onboarding.choose_pack.download_cta", { packName: "Pro", size: "671 Mo" })).toBe(
      "Installer le pack Pro · 671 Mo",
    );
    expect(fr.t("main.idle.hint")).toBe("Appuyez pour parler");
    expect(fr.t("main.import_button")).toBe("Importer un fichier");
    expect(fr.t("feedback.prompt")).toBe("Bonne transcription ?");
    expect(fr.t("onboarding.choose_pack.other_model")).toBe("Choisir un autre modèle");
    expect(fr.t("main.active_pack", { packName: "Léger" })).toBe("Pack actif : Léger");
    expect(en.t("main.active_pack", { packName: "Light" })).toBe("Active pack: Light");

    expect(en.tp("history.count", 1)).toBe("1 transcript");
    expect(en.tp("history.count", 3)).toBe("3 transcripts");
    expect(en.tp("history.count", 1200)).toBe("1,200 transcripts");
    expect(fr.tp("history.count", 1)).toBe("1 transcription");
    expect(fr.tp("history.count", 2)).toBe("2 transcriptions");
    expect(fr.t("packs.status.downloading", { percent: 42.5 })).toBe("Téléchargement… 42,5 %");
    expect(en.t("packs.status.downloading", { percent: 42.5 })).toBe("Downloading… 42.5%");

    expect(getLocaleCode("fr")).toBe("fr-FR");
    expect(getLocaleCode("en")).toBe("en-US");
  });

  it("resolves localized pack names with fallback to English name", () => {
    const pack = {
      name: "Light — temporary French model",
      names: {
        fr: "Léger — modèle français temporaire",
        en: "Light — temporary French model",
      },
    };
    expect(localizedPackName(pack, "fr")).toBe("Léger — modèle français temporaire");
    expect(localizedPackName(pack, "en")).toBe("Light — temporary French model");
    expect(localizedPackName({ name: "Custom Pack" }, "fr")).toBe("Custom Pack");
  });
});
