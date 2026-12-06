import brDesign from "@design/i18n/br.json";
import enDesign from "@design/i18n/en.json";
import frDesign from "@design/i18n/fr.json";
import { describe, expect, it } from "vitest";
import { desktopOverrides } from "./desktop-overrides";
import {
  createTranslator,
  detectInitialLanguage,
  getLocaleCode,
  localizedPackName,
} from "./index";

function extractPlaceholders(text: string): string[] {
  return [...text.matchAll(/\{([a-zA-Z0-9_]+)\}/g)].map((m) => m[1]).sort();
}

describe("shared design i18n integration", () => {
  it("keeps desktop overrides and design catalogs in full key and placeholder parity across FR, BR, and EN", () => {
    const frKeys = Object.keys(desktopOverrides.fr).sort();
    const brKeys = Object.keys(desktopOverrides.br).sort();
    const enKeys = Object.keys(desktopOverrides.en).sort();
    expect(brKeys).toEqual(frKeys);
    expect(enKeys).toEqual(frKeys);

    const designKeys = new Set(Object.keys(frDesign));
    for (const key of frKeys) {
      expect(designKeys.has(key)).toBe(false);
      const frVal = desktopOverrides.fr[key as keyof typeof desktopOverrides.fr];
      const brVal = desktopOverrides.br[key as keyof typeof desktopOverrides.br];
      const enVal = desktopOverrides.en[key as keyof typeof desktopOverrides.en];
      expect(brVal.trim().length).toBeGreaterThan(0);
      expect(extractPlaceholders(brVal)).toEqual(extractPlaceholders(frVal));
      expect(extractPlaceholders(enVal)).toEqual(extractPlaceholders(frVal));
    }

    const designFrKeys = Object.keys(frDesign).sort();
    expect(Object.keys(brDesign).sort()).toEqual(designFrKeys);
    expect(Object.keys(enDesign).sort()).toEqual(designFrKeys);

    for (const key of designFrKeys) {
      const frEntry = (frDesign as Record<string, unknown>)[key];
      const brEntry = (brDesign as Record<string, unknown>)[key];
      if (typeof frEntry === "string") {
        expect(typeof brEntry).toBe("string");
        expect((brEntry as string).trim().length).toBeGreaterThan(0);
        expect(extractPlaceholders(brEntry as string)).toEqual(extractPlaceholders(frEntry));
      } else if (frEntry && typeof frEntry === "object") {
        const frPlural = frEntry as { one: string; other: string };
        const brPlural = brEntry as { one: string; other: string };
        expect(extractPlaceholders(brPlural.one)).toEqual(extractPlaceholders(frPlural.one));
        expect(extractPlaceholders(brPlural.other)).toEqual(extractPlaceholders(frPlural.other));
      }
    }
  });

  it("exposes language autonyms and switches cleanly between FR, BR, and EN", () => {
    const fr = createTranslator("fr");
    const br = createTranslator("br");
    const en = createTranslator("en");

    for (const tr of [fr, br, en]) {
      expect(tr.t("settings.language.fr")).toBe("Français");
      expect(tr.t("settings.language.br")).toBe("Brezhoneg");
      expect(tr.t("settings.language.en")).toBe("English");
    }

    expect(fr.t("main.nav.record")).toBe("Enregistrer");
    expect(br.t("main.nav.record")).toBe("Enrollañ");
    expect(en.t("main.nav.record")).toBe("Record");

    expect(br.t("main.nav.history")).toBe("Roll istor");
    expect(br.t("main.nav.settings")).toBe("Arventennoù");
    expect(br.t("onboarding.welcome.title")).toBe("Komzit, skrivet eo.");
    expect(br.t("models.mini.badge")).toBe("Erbedet");
    expect(br.t("packs.status.active")).toBe("Oberiant");
    expect(br.t("models.update_available_badge")).toBe("Hizivadenn hegerz");
    expect(br.t("feedback.consent_once.accept")).toBe("Asantiñ ha kas");
    expect(br.t("feedback.consent_once.later")).toBe("N’eo ket bremañ");
    expect(br.t("feedback.thanks")).toBe("Trugarez !");
    expect(br.t("settings.about.team_body")).toContain("Synapsr & Lumy");

    expect(br.tp("history.count", 1)).toBe("1 treuzskrivadur");
    expect(br.tp("history.count", 3)).toBe("3 treuzskrivadur");
    expect(br.t("packs.status.downloading", { percent: 42.5 })).toBe("O pellgargañ… 42,5 %");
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
    expect(getLocaleCode("br")).toBe("br-FR");
    expect(getLocaleCode("en")).toBe("en-US");
  });

  it("detects initial UI language from OS/browser locales (br* -> br, fr* -> fr, else en)", () => {
    expect(detectInitialLanguage("br")).toBe("br");
    expect(detectInitialLanguage("br-FR")).toBe("br");
    expect(detectInitialLanguage("BR_FR")).toBe("br");
    expect(detectInitialLanguage(["br-FR", "fr-FR"])).toBe("br");

    expect(detectInitialLanguage("fr")).toBe("fr");
    expect(detectInitialLanguage("fr-FR")).toBe("fr");
    expect(detectInitialLanguage("fr-CA")).toBe("fr");
    expect(detectInitialLanguage(["fr-BE", "en-US"])).toBe("fr");

    expect(detectInitialLanguage("en")).toBe("en");
    expect(detectInitialLanguage("en-US")).toBe("en");
    expect(detectInitialLanguage("de-DE")).toBe("en");
    expect(detectInitialLanguage(["es-ES", "fr-FR"])).toBe("en");
    expect(detectInitialLanguage("")).toBe("en");
    expect(detectInitialLanguage(null)).toBe("en");
  });

  it("resolves localized pack names with fallback to English name", () => {
    const pack = {
      name: "Komz Mini v3 — Breton (Recommended)",
      names: {
        fr: "Komz Mini v3 — Breton (Recommandé)",
        br: "Komz Mini v3 — Brezhoneg (Erbedet)",
        en: "Komz Mini v3 — Breton (Recommended)",
      },
    };
    expect(localizedPackName(pack, "fr")).toBe("Komz Mini v3 — Breton (Recommandé)");
    expect(localizedPackName(pack, "br")).toBe("Komz Mini v3 — Brezhoneg (Erbedet)");
    expect(localizedPackName(pack, "en")).toBe("Komz Mini v3 — Breton (Recommended)");
    expect(localizedPackName({ name: "Custom Pack" }, "br")).toBe("Custom Pack");
  });

  it("provides Breton v3 UX and 1-tap feedback copy without technical jargon", () => {
    const fr = createTranslator("fr");
    const br = createTranslator("br");
    const en = createTranslator("en");

    expect(fr.t("models.mini.badge")).toBe("Recommandé");
    expect(br.t("models.mini.badge")).toBe("Erbedet");
    expect(en.t("models.mini.badge")).toBe("Recommended");
    expect(fr.t("feedback.consent_once.accept")).toBe("Accepter et envoyer");
    expect(fr.t("feedback.consent_once.later")).toBe("Pas maintenant");
    expect(fr.t("feedback.bad_followup")).toContain("corriger le texte");
    expect(br.t("feedback.bad_followup")).toContain("reizhañ an destenn");
    expect(fr.t("settings.about.team_body")).toContain("Synapsr & Lumy");
    expect(br.t("settings.about.team_body")).toContain("Synapsr & Lumy");
    expect(en.t("settings.about.team_body")).toContain("Synapsr & Lumy");

    expect(fr.t("settings.telemetry.toggle_label")).toBe("Statistiques d’utilisation anonymes");
    expect(fr.t("settings.telemetry.helper")).toBe(
      "Envoie anonymement les téléchargements de modèles et la durée des transcriptions pour améliorer Komz. Aucun audio, texte ni identifiant n’est transmis.",
    );
    expect(br.t("settings.telemetry.toggle_label")).toBe("Statistikoù implij dizanv");
    expect(br.t("settings.telemetry.helper")).toBe(
      "Kas a ra en un doare dizanv pellgargadurioù ar patromoù ha padelezh an treuzskrivadurioù evit gwellaat Komz. Son, testenn na heñvelder ebet ne vez kaset.",
    );
    expect(en.t("settings.telemetry.toggle_label")).toBe("Anonymous usage telemetry");
    expect(en.t("settings.telemetry.helper")).toBe(
      "Anonymously sends model downloads and transcription durations to help improve Komz. No audio, text, or device identifiers are ever sent.",
    );
  });
});
