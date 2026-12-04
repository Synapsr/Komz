import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DownloadSection } from '../components/DownloadSection';
import { Hero } from '../components/Hero';
import {
  DESKTOP_DOWNLOAD_OPTIONS,
  DOWNLOAD_URLS,
  getDefaultDesktopDownload,
  getDirectDesktopDownload,
} from '../lib/downloads';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('direct downloads', () => {
  it('exposes stable direct release asset URLs and Google Play URL', () => {
    expect(DOWNLOAD_URLS.macosDmg).toBe(
      'https://github.com/Synapsr/Komz/releases/latest/download/Komz-macOS-universal.dmg'
    );
    expect(DOWNLOAD_URLS.linuxDeb).toBe(
      'https://github.com/Synapsr/Komz/releases/latest/download/Komz-Linux-x64.deb'
    );
    expect(DOWNLOAD_URLS.linuxAppImage).toBe(
      'https://github.com/Synapsr/Komz/releases/latest/download/Komz-Linux-x64.AppImage'
    );
    expect(DOWNLOAD_URLS.windowsExe).toBe(
      'https://github.com/Synapsr/Komz/releases/latest/download/Komz-Windows-x64-setup.exe'
    );
    expect(DOWNLOAD_URLS.sha256Sums).toBe(
      'https://github.com/Synapsr/Komz/releases/latest/download/SHA256SUMS.txt'
    );
    expect(DOWNLOAD_URLS.androidGooglePlay).toBe(
      'https://play.google.com/store/apps/details?id=io.synapsr.komz'
    );

    for (const option of DESKTOP_DOWNLOAD_OPTIONS) {
      expect(option.url).toMatch(
        /^https:\/\/github\.com\/Synapsr\/Komz\/releases\/latest\/download\/Komz-/
      );
    }
  });

  it('resolves direct desktop download by platform with macOS default', () => {
    expect(getDirectDesktopDownload('macos')?.url).toBe(DOWNLOAD_URLS.macosDmg);
    expect(getDirectDesktopDownload('linux')?.url).toBe(DOWNLOAD_URLS.linuxDeb);
    expect(getDirectDesktopDownload('windows')?.url).toBe(DOWNLOAD_URLS.windowsExe);
    expect(getDirectDesktopDownload('ios')).toBeNull();
    expect(getDirectDesktopDownload('android')).toBeNull();
    expect(getDirectDesktopDownload('unknown')).toBeNull();

    expect(getDefaultDesktopDownload('android').url).toBe(DOWNLOAD_URLS.macosDmg);
    expect(getDefaultDesktopDownload('unknown').url).toBe(DOWNLOAD_URLS.macosDmg);
    expect(getDefaultDesktopDownload('linux').url).toBe(DOWNLOAD_URLS.linuxDeb);
  });

  it('triggers direct file downloads from Hero primary CTA on desktop OSes and scrolls to #download on mobile/unknown', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

    const desktopCases = [
      { platform: 'macos' as const, url: DOWNLOAD_URLS.macosDmg, label: 'Pellgargañ evit macOS' },
      { platform: 'linux' as const, url: DOWNLOAD_URLS.linuxDeb, label: 'Pellgargañ evit Linux' },
      {
        platform: 'windows' as const,
        url: DOWNLOAD_URLS.windowsExe,
        label: 'Pellgargañ evit Windows',
      },
    ];

    for (const testCase of desktopCases) {
      const { container } = render(
        <Hero
          locale="br"
          setLocale={() => {}}
          theme="light"
          toggleTheme={() => {}}
          platform={testCase.platform}
          route="home"
          onNavigate={() => {}}
        />
      );
      const cta = container.querySelector('[data-hero-download-cta]');
      expect(cta?.getAttribute('href')).toBe(testCase.url);
      expect(cta?.hasAttribute('download')).toBe(true);
      expect(cta?.textContent).toContain(testCase.label);
      cleanup();
    }

    for (const mobilePlatform of ['ios', 'android', 'unknown'] as const) {
      const { container } = render(
        <Hero
          locale="fr"
          setLocale={() => {}}
          theme="light"
          toggleTheme={() => {}}
          platform={mobilePlatform}
          route="home"
          onNavigate={() => {}}
        />
      );
      const cta = container.querySelector('[data-hero-download-cta]');
      expect(cta?.getAttribute('href')).toBe('#download');
      expect(cta?.hasAttribute('download')).toBe(false);
      cleanup();
    }
  });

  it('renders 1-click direct desktop downloads, Google Play for Android, and zero GitHub links in download cards', () => {
    const { container } = render(<DownloadSection locale="br" platform="linux" />);

    const desktopPrimary = container.querySelector('[data-desktop-primary-download]');
    expect(desktopPrimary?.getAttribute('href')).toBe(DOWNLOAD_URLS.linuxDeb);
    expect(desktopPrimary?.hasAttribute('download')).toBe(true);
    expect(desktopPrimary?.textContent).toContain('Pellgargañ evit Linux');

    const macPill = container.querySelector('[data-direct-download="macos-dmg"]');
    const winPill = container.querySelector('[data-direct-download="windows-exe"]');
    const debPill = container.querySelector('[data-direct-download="linux-deb"]');
    const appImagePill = container.querySelector('[data-direct-download="linux-appimage"]');

    expect(macPill?.getAttribute('href')).toBe(DOWNLOAD_URLS.macosDmg);
    expect(winPill?.getAttribute('href')).toBe(DOWNLOAD_URLS.windowsExe);
    expect(debPill?.getAttribute('href')).toBe(DOWNLOAD_URLS.linuxDeb);
    expect(appImagePill?.getAttribute('href')).toBe(DOWNLOAD_URLS.linuxAppImage);

    for (const pill of [macPill, winPill, debPill, appImagePill]) {
      expect(pill?.hasAttribute('download')).toBe(true);
    }

    const androidCard = container.querySelector('[data-platform-card="android"]');
    const androidLinks = Array.from(androidCard?.querySelectorAll('a') ?? []).map((a) =>
      a.getAttribute('href')
    );
    expect(androidLinks).toEqual([DOWNLOAD_URLS.androidGooglePlay]);

    const iosCard = container.querySelector('[data-platform-card="ios"]');
    expect(iosCard?.querySelectorAll('a')).toHaveLength(0);
    expect(iosCard?.textContent).toContain('TestFlight & App Store a-benn nebeut');

    // Ensure no consumer card redirects to the GitHub Releases web page or repo tree
    const cardLinks = Array.from(container.querySelectorAll('[data-platform-card] a')).map((a) =>
      a.getAttribute('href') ?? ''
    );
    for (const href of cardLinks) {
      expect(href).not.toMatch(/^https:\/\/github\.com\/Synapsr\/Komz\/releases\/?$/);
      expect(href).not.toContain('/tree/');
      expect(href).not.toContain('#building');
    }
  });
});
