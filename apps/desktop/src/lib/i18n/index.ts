import type { UiLanguage } from "../types";
import { en } from "./en";
import { fr } from "./fr";

export type Dictionary = typeof en;

const dictionaries: Record<UiLanguage, Dictionary> = {
  fr,
  en,
};

export function getTranslations(lang: UiLanguage): Dictionary {
  return dictionaries[lang] ?? fr;
}

export function getLocaleCode(lang: UiLanguage): string {
  return lang === "en" ? "en-US" : "fr-FR";
}
