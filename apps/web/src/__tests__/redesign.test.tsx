import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { AppPreview } from '../components/AppPreview';
import { EditorialStatement } from '../components/EditorialStatement';
import { HomeModelComparator } from '../components/HomeModelComparator';
import { MomentsSection } from '../components/MomentsSection';
import { CATALOG_METRICS } from '../data/modelsData';

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem('komz-web-locale', 'fr');
  window.history.replaceState(null, '', '/fr/');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Sondine-inspired interactive redesign', () => {
  it('reveals the floating NavPill after scrolling past the Hero and keeps exact link order parity with SiteHeader plus 1-tap mobile /about', () => {
    const { container } = render(<App />);
    const navPill = container.querySelector('[data-nav-pill]');
    expect(navPill).not.toBeNull();
    expect(navPill?.getAttribute('data-visible')).toBe('false');

    Object.defineProperty(window, 'scrollY', { value: 520, configurable: true, writable: true });
    fireEvent.scroll(window);

    expect(navPill?.getAttribute('data-visible')).toBe('true');
    expect(navPill?.querySelector('a[href="https://console.komz.bzh"]')).not.toBeNull();

    // Exact link order parity between SiteHeader desktop nav and NavPill
    const headerOrder = Array.from(container.querySelectorAll('header nav a[data-nav-link]')).map(
      (el) => el.getAttribute('data-nav-link')
    );
    const pillOrder = Array.from(navPill?.querySelectorAll('a[data-pill-link]') ?? []).map((el) =>
      el.getAttribute('data-pill-link')
    );
    expect(headerOrder).toEqual(['download', 'translate', 'models', 'cloud', 'about', 'console']);
    expect(pillOrder).toEqual(headerOrder);

    // 1-tap mobile navigation strip exposes /translate and /about directly at 390px
    const mobileTranslate = container.querySelector('[data-mobile-nav] a[href="/fr/translate/"]');
    expect(mobileTranslate).not.toBeNull();
    const mobileAbout = container.querySelector('[data-mobile-nav] a[href="/fr/about/"]');
    expect(mobileAbout).not.toBeNull();
  });

  it('switches AppPreview between Voice Keyboard, Mobile App, and Computer and lets visitors pick Breton samples', () => {
    const { container, getByRole, getByTestId } = render(<AppPreview locale="fr" />);

    expect(getByTestId('keyboard-preview')).toBeTruthy();
    expect(container.textContent).toContain('Clavier Komz');

    // Switch to Mobile App tab
    fireEvent.click(getByRole('tab', { name: 'Application' }));
    expect(getByTestId('app-preview')).toBeTruthy();

    // Switch to Computer tab and pick the 3rd sample (Brezhoneg)
    fireEvent.click(getByRole('tab', { name: 'Ordinateur' }));
    expect(getByTestId('desktop-preview')).toBeTruthy();

    const sample3Btn = container.querySelector('[data-preview-sample="sample3"]');
    expect(sample3Btn).not.toBeNull();
    fireEvent.click(sample3Btn!);
    expect(sample3Btn?.getAttribute('aria-pressed')).toBe('true');
    expect(getByTestId('preview-transcript').textContent).toContain('Demat');
  });

  it('auto-advances MomentsSection every 6s and pauses when a visitor clicks a tab', () => {
    vi.useFakeTimers();
    const { container } = render(<MomentsSection locale="fr" />);

    expect(container.querySelector('[data-moment-panel="field"]')).not.toBeNull();

    // Auto-advances after 6000ms
    act(() => {
      vi.advanceTimersByTime(6050);
    });
    expect(container.querySelector('[data-moment-panel="radio"]')).not.toBeNull();

    // Click "Pour vos apps" (cloud) -> locks auto-advance
    const cloudTab = container.querySelector('[data-moment-tab="cloud"]');
    expect(cloudTab).not.toBeNull();
    fireEvent.click(cloudTab!);
    expect(container.querySelector('[data-moment-panel="cloud"]')).not.toBeNull();

    // Stays on cloud even after another 12s
    act(() => {
      vi.advanceTimersByTime(12000);
    });
    expect(container.querySelector('[data-moment-panel="cloud"]')).not.toBeNull();
  });

  it('renders 3 device-oriented model cards (zero hardcoded fake bars) and the full Breton AI suite in HomeModelComparator', () => {
    const { container } = render(<HomeModelComparator locale="fr" />);

    const deviceCards = Array.from(container.querySelectorAll('[data-comparator-card]')).map(
      (el) => el.getAttribute('data-comparator-card')
    );
    expect(deviceCards).toEqual(['mini', 'pro', 'max']);
    expect(container.textContent).toContain(CATALOG_METRICS.miniSize.fr);
    expect(container.textContent).toContain(CATALOG_METRICS.proCpuSpeed.fr);
    expect(container.textContent).toContain('Komz Max v1.0');

    expect(container.querySelector('[data-ai-suite]')).not.toBeNull();
    expect(container.querySelectorAll('[data-suite-pillar]')).toHaveLength(3);
    expect(container.textContent).toContain('Komz STT v1 & v0.5');
    expect(container.textContent).toContain('Komz-TTS v1 & v0.2');
    expect(container.textContent).toContain('Troer Max v0.5, Pro & Mini v0.2');
    expect(container.textContent).toContain('N° 1 Open-Weights · Essayer');
    expect(container.textContent).not.toContain('Bientôt disponible');
    expect(container.querySelector('[data-home-cloud-cta]')?.getAttribute('href')).toBe('/fr/cloud/');
  });

  it('displays Apple-style marketing proof figures (48× faster, 9× lighter, N° 1, 0 €) in EditorialStatement', () => {
    const { container } = render(<EditorialStatement locale="fr" />);
    const stats = container.querySelector('[data-apple-stats]');
    expect(stats).not.toBeNull();
    expect(stats?.textContent).toContain(`${CATALOG_METRICS.cpuRatio}×`);
    expect(stats?.textContent).toContain('plus rapide');
    expect(stats?.textContent).toContain(`${CATALOG_METRICS.sizeRatio}×`);
    expect(stats?.textContent).toContain('plus léger');
    expect(stats?.textContent).toContain('N° 1');
    expect(stats?.textContent).toContain('0 €');
  });
});
