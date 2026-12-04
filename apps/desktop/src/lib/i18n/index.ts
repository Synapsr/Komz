import brDesign from "@design/i18n/br.json";
import enDesign from "@design/i18n/en.json";
import frDesign from "@design/i18n/fr.json";
import type { Locale, UiLanguage } from "../types";
import { desktopOverrides, type DesktopOverrideKey } from "./desktop-overrides";

export type { Locale };

type DesignStrings = typeof frDesign;
export type DesignStringKey = {
  [K in keyof DesignStrings]: DesignStrings[K] extends string ? K : never;
}[keyof DesignStrings];

export type DesignPluralKey = {
  [K in keyof DesignStrings]: DesignStrings[K] extends { one: string; other: string } ? K : never;
}[keyof DesignStrings];

export type StringKey = DesignStringKey | DesktopOverrideKey;
export type FormatParams = Record<string, string | number>;

type EntryValue = string | { one: string; other: string };

const catalogs: Record<UiLanguage, Record<string, EntryValue>> = {
  fr: { ...(frDesign as Record<string, EntryValue>), ...desktopOverrides.fr },
  br: { ...(brDesign as Record<string, EntryValue>), ...desktopOverrides.br },
  en: { ...(enDesign as Record<string, EntryValue>), ...desktopOverrides.en },
};

function interpolate(template: string, lang: UiLanguage, params?: FormatParams): string {
  if (!params) return template;
  const numberFmt = new Intl.NumberFormat(getLocaleCode(lang));
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name: string) => {
    if (!Object.prototype.hasOwnProperty.call(params, name)) return match;
    const raw = params[name];
    return typeof raw === "number" ? numberFmt.format(raw) : String(raw);
  });
}

export interface Translator {
  lang: UiLanguage;
  t: (key: StringKey, params?: FormatParams) => string;
  tp: (key: DesignPluralKey, count: number, params?: FormatParams) => string;
}

export function createTranslator(lang: UiLanguage): Translator {
  const table = catalogs[lang] ?? catalogs.fr;
  return {
    lang,
    t(key: StringKey, params?: FormatParams): string {
      const value = table[key];
      if (typeof value !== "string") return key;
      return interpolate(value, lang, params);
    },
    tp(key: DesignPluralKey, count: number, params?: FormatParams): string {
      const value = table[key];
      if (!value || typeof value === "string") return key;
      const template = count === 1 ? value.one : value.other;
      return interpolate(template, lang, { count, ...params });
    },
  };
}

/**
 * Detect initial UI language from OS/browser locale string(s):
 * `br*` -> `"br"`, `fr*` -> `"fr"`, otherwise `"en"`.
 */
export function detectInitialLanguage(
  locale?: string | readonly string[] | null,
): UiLanguage {
  const candidates =
    typeof locale === "string"
      ? [locale]
      : Array.isArray(locale)
        ? locale
        : [];
  const primary = candidates.find((c) => typeof c === "string" && c.trim().length > 0) ?? "";
  const lower = primary.trim().toLowerCase();
  if (lower === "br" || lower.startsWith("br-") || lower.startsWith("br_")) {
    return "br";
  }
  if (lower === "fr" || lower.startsWith("fr-") || lower.startsWith("fr_")) {
    return "fr";
  }
  return "en";
}

export function getLocaleCode(lang: UiLanguage): string {
  if (lang === "br") return "br-FR";
  if (lang === "en") return "en-US";
  return "fr-FR";
}

export function localizedPackName(
  pack: { name: string; names?: Record<string, string> | null },
  lang: UiLanguage,
): string {
  const localized = pack.names?.[lang]?.trim();
  return localized && localized.length > 0 ? localized : pack.name;
}
