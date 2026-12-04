import type { TranslationKey } from '../i18n/translations';
import type { DetectedPlatform } from './platform';

export const RELEASE_DOWNLOAD_BASE =
  'https://github.com/Synapsr/Komz/releases/latest/download';

export const DOWNLOAD_URLS = {
  macosDmg: `${RELEASE_DOWNLOAD_BASE}/Komz-macOS-universal.dmg`,
  linuxDeb: `${RELEASE_DOWNLOAD_BASE}/Komz-Linux-x64.deb`,
  linuxAppImage: `${RELEASE_DOWNLOAD_BASE}/Komz-Linux-x64.AppImage`,
  windowsExe: `${RELEASE_DOWNLOAD_BASE}/Komz-Windows-x64-setup.exe`,
  sha256Sums: `${RELEASE_DOWNLOAD_BASE}/SHA256SUMS.txt`,
  androidGooglePlay: 'https://play.google.com/store/apps/details?id=io.synapsr.komz',
} as const;

export type DesktopPlatform = 'macos' | 'windows' | 'linux';

export interface DesktopDownloadOption {
  id: 'macos-dmg' | 'windows-exe' | 'linux-deb' | 'linux-appimage';
  platform: DesktopPlatform;
  labelKey: TranslationKey;
  url: string;
  filename: string;
}

export const DESKTOP_DOWNLOAD_OPTIONS: readonly DesktopDownloadOption[] = [
  {
    id: 'macos-dmg',
    platform: 'macos',
    labelKey: 'download.desktop.macDmg',
    url: DOWNLOAD_URLS.macosDmg,
    filename: 'Komz-macOS-universal.dmg',
  },
  {
    id: 'windows-exe',
    platform: 'windows',
    labelKey: 'download.desktop.windowsExe',
    url: DOWNLOAD_URLS.windowsExe,
    filename: 'Komz-Windows-x64-setup.exe',
  },
  {
    id: 'linux-deb',
    platform: 'linux',
    labelKey: 'download.desktop.linuxDeb',
    url: DOWNLOAD_URLS.linuxDeb,
    filename: 'Komz-Linux-x64.deb',
  },
  {
    id: 'linux-appimage',
    platform: 'linux',
    labelKey: 'download.desktop.linuxAppImage',
    url: DOWNLOAD_URLS.linuxAppImage,
    filename: 'Komz-Linux-x64.AppImage',
  },
] as const;

/**
 * Returns the primary direct desktop download for a detected desktop OS,
 * or null on mobile / unknown platforms (where the Hero CTA scrolls to #download).
 */
export function getDirectDesktopDownload(
  platform: DetectedPlatform
): DesktopDownloadOption | null {
  if (platform === 'macos') return DESKTOP_DOWNLOAD_OPTIONS[0];
  if (platform === 'windows') return DESKTOP_DOWNLOAD_OPTIONS[1];
  if (platform === 'linux') return DESKTOP_DOWNLOAD_OPTIONS[2];
  return null;
}

/**
 * Returns the direct desktop download matching the detected desktop OS,
 * defaulting to macOS Universal (.dmg) when visiting from mobile or unknown OS.
 */
export function getDefaultDesktopDownload(platform: DetectedPlatform): DesktopDownloadOption {
  return getDirectDesktopDownload(platform) ?? DESKTOP_DOWNLOAD_OPTIONS[0];
}
