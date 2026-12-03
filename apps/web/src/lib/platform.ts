export type DetectedPlatform = 'ios' | 'android' | 'macos' | 'windows' | 'linux' | 'unknown';

export interface PlatformNavigatorLike {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  userAgentData?: {
    platform?: string;
  };
}

/**
 * Detects the visitor's platform from browser navigator metadata.
 * Kept pure so unit tests can verify every platform deterministically.
 */
export function detectPlatform(nav?: PlatformNavigatorLike | null): DetectedPlatform {
  const source: PlatformNavigatorLike | undefined =
    nav === undefined
      ? typeof navigator !== 'undefined'
        ? (navigator as PlatformNavigatorLike)
        : undefined
      : (nav ?? undefined);

  if (!source) return 'unknown';

  const ua = (source.userAgent ?? '').toLowerCase();
  const plat = (source.userAgentData?.platform ?? source.platform ?? '').toLowerCase();
  const touchPoints = source.maxTouchPoints ?? 0;

  // iPhone / iPod / iPad (including iPadOS reporting MacIntel with touch points)
  if (/iphone|ipod|ipad/.test(ua) || /iphone|ipod|ipad/.test(plat)) {
    return 'ios';
  }
  if ((plat.includes('mac') || ua.includes('macintosh')) && touchPoints > 1) {
    return 'ios';
  }

  // Android
  if (ua.includes('android') || plat.includes('android')) {
    return 'android';
  }

  // macOS
  if (plat.includes('mac') || ua.includes('mac os x') || ua.includes('macintosh')) {
    return 'macos';
  }

  // Windows
  if (plat.includes('win') || ua.includes('windows')) {
    return 'windows';
  }

  // Linux (checked after Android)
  if (plat.includes('linux') || ua.includes('linux') || ua.includes('x11')) {
    return 'linux';
  }

  return 'unknown';
}

export type DownloadCardGroup = 'ios' | 'android' | 'desktop';

export function platformToDownloadGroup(platform: DetectedPlatform): DownloadCardGroup | null {
  if (platform === 'ios') return 'ios';
  if (platform === 'android') return 'android';
  if (platform === 'macos' || platform === 'windows' || platform === 'linux') return 'desktop';
  return null;
}
