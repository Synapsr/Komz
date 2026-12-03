import { getLocaleCode } from "./i18n";
import type { UiLanguage } from "./types";

export function formatNumber(
  value: number,
  lang: UiLanguage = "en",
  options?: Intl.NumberFormatOptions,
): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat(getLocaleCode(lang), options).format(safe);
}

export function formatBytes(bytes: number, lang: UiLanguage = "en"): string {
  const units =
    lang === "fr" ? ["o", "ko", "Mo", "Go", "To"] : ["B", "KB", "MB", "GB", "TB"];
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return `${formatNumber(0, lang)} ${units[0]}`;
  }
  let value = bytes;
  let idx = 0;
  while (value >= 1000 && idx < units.length - 1) {
    value /= 1000;
    idx += 1;
  }
  let maxFractionDigits = idx >= 2 ? (value >= 100 ? 0 : 1) : 0;
  const factor = 10 ** maxFractionDigits;
  if (Math.round(value * factor) / factor >= 1000 && idx < units.length - 1) {
    value /= 1000;
    idx += 1;
    maxFractionDigits = idx >= 2 ? (value >= 100 ? 0 : 1) : 0;
  }
  const formatted = formatNumber(value, lang, {
    maximumFractionDigits: maxFractionDigits,
  });
  return `${formatted} ${units[idx]}`;
}

export function formatPercent(
  percent: number,
  lang: UiLanguage = "en",
  maximumFractionDigits = 0,
): string {
  const clamped = Number.isFinite(percent)
    ? Math.max(0, Math.min(100, percent))
    : 0;
  return formatNumber(clamped, lang, { maximumFractionDigits });
}

export function formatDuration(ms: number, lang: UiLanguage = "en"): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const locale = getLocaleCode(lang);
  const twoDigits = new Intl.NumberFormat(locale, {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  if (hours > 0) {
    const hourFmt = new Intl.NumberFormat(locale, { useGrouping: false });
    return `${hourFmt.format(hours)}:${twoDigits.format(minutes)}:${twoDigits.format(seconds)}`;
  }
  return `${twoDigits.format(minutes)}:${twoDigits.format(seconds)}`;
}

export function formatDateTime(iso: string, lang: UiLanguage): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(getLocaleCode(lang), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}
