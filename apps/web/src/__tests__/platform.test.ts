import { describe, expect, it } from 'vitest';
import { detectPlatform, platformToDownloadGroup } from '../lib/platform';

describe('detectPlatform', () => {
  it('detects iPhone as ios', () => {
    expect(
      detectPlatform({
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15',
        platform: 'iPhone',
      })
    ).toBe('ios');
  });

  it('detects iPadOS reporting MacIntel with multi-touch as ios', () => {
    expect(
      detectPlatform({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
        platform: 'MacIntel',
        maxTouchPoints: 5,
      })
    ).toBe('ios');
  });

  it('detects Android before Linux', () => {
    expect(
      detectPlatform({
        userAgent:
          'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0',
        platform: 'Linux armv8l',
      })
    ).toBe('android');
  });

  it('detects macOS desktops', () => {
    expect(
      detectPlatform({
        userAgent:
          'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        platform: 'MacIntel',
        maxTouchPoints: 0,
      })
    ).toBe('macos');
  });

  it('detects Windows', () => {
    expect(
      detectPlatform({
        userAgent:
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        platform: 'Win32',
      })
    ).toBe('windows');
  });

  it('detects Linux desktops', () => {
    expect(
      detectPlatform({
        userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36',
        platform: 'Linux x86_64',
      })
    ).toBe('linux');
  });

  it('returns unknown when navigator metadata is missing', () => {
    expect(detectPlatform(null)).toBe('unknown');
    expect(detectPlatform({ userAgent: '', platform: '' })).toBe('unknown');
  });

  it('maps detected platforms to download card groups', () => {
    expect(platformToDownloadGroup('ios')).toBe('ios');
    expect(platformToDownloadGroup('android')).toBe('android');
    expect(platformToDownloadGroup('macos')).toBe('desktop');
    expect(platformToDownloadGroup('windows')).toBe('desktop');
    expect(platformToDownloadGroup('linux')).toBe('desktop');
    expect(platformToDownloadGroup('unknown')).toBeNull();
  });
});
