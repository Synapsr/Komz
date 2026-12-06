import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { CATALOG_METRICS } from '../data/modelsData';
import { LINKS, t } from '../i18n/translations';
import { resolveRoute } from '../lib/router';

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem('komz-web-locale', 'fr');
  window.history.replaceState(null, '', '/');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('CloudPage routing, localized copy, code tabs, and access request form', () => {
  it('resolves /cloud, /api, and localized /fr/cloud, /br/cloud, /en/cloud cleanly', () => {
    expect(resolveRoute('/cloud')).toEqual({
      route: 'cloud',
      locale: null,
      canonicalPath: '/fr/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/api/')).toEqual({
      route: 'cloud',
      locale: null,
      canonicalPath: '/fr/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/fr/cloud')).toEqual({
      route: 'cloud',
      locale: 'fr',
      canonicalPath: '/fr/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/br/cloud/')).toEqual({
      route: 'cloud',
      locale: 'br',
      canonicalPath: '/br/cloud/',
      isRoot: false,
    });
    expect(resolveRoute('/en/cloud/')).toEqual({
      route: 'cloud',
      locale: 'en',
      canonicalPath: '/en/cloud/',
      isRoot: false,
    });
  });

  it('navigates from home, models, and open-source entry points to /cloud and updates SEO title', async () => {
    window.history.replaceState(null, '', '/fr/');
    const { container } = render(<App />);

    // OpenSourceSection includes a link to /fr/cloud/
    const openSourceCloudLink = container.querySelector('#open-source a[href="/fr/cloud/"]');
    expect(openSourceCloudLink).not.toBeNull();

    // Header includes a link to /fr/cloud/
    const headerCloudLink = container.querySelector('header a[href="/fr/cloud/"]');
    expect(headerCloudLink).not.toBeNull();
    fireEvent.click(headerCloudLink!);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/fr/cloud/');
      expect(document.title).toBe(t('fr', 'cloud.meta.title'));
    });

    expect(
      container.querySelector('header a[href="/fr/cloud/"]')?.getAttribute('aria-current')
    ).toBe('page');

    // Footer includes links to /fr/cloud/ and console.komz.bzh
    expect(container.querySelector('footer a[href="/fr/cloud/"]')).not.toBeNull();
    expect(LINKS.cloudConsole).toBe('https://console.komz.bzh');
    expect(LINKS.cloudApi).toBe('https://api.komz.bzh');
    expect(container.querySelector(`footer a[href="${LINKS.cloudConsole}"]`)).not.toBeNull();

    // Navigate to /fr/models/ and verify Cloud API callout banner links back to /fr/cloud/
    const headerModelsLink = container.querySelector('header a[href="/fr/models/"]');
    expect(headerModelsLink).not.toBeNull();
    fireEvent.click(headerModelsLink!);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/fr/models/');
    });
    expect(container.querySelector('#lineup a[href="/fr/cloud/"]')).not.toBeNull();
  });

  it('renders verified catalog metrics, Komz TTS roadmap, and switches FR -> BR -> EN cleanly', async () => {
    window.history.replaceState(null, '', '/fr/cloud/');
    const { container, getAllByRole } = render(<App />);

    const frText = container.textContent ?? '';
    expect(frText).toContain('api.komz.bzh');
    expect(frText).toContain('Komz Max v4');
    expect(frText).toContain('Komz Mini v4');
    expect(frText).toContain('Komz Pro v4');
    expect(frText).toContain('komz-pro-v4');
    expect(frText).not.toContain('komz-pro-v3');
    expect(frText).toContain('Komz TTS');
    expect(frText).toContain('/v1/audio/speech');
    expect(frText).toContain(CATALOG_METRICS.maxGpuFp16Speed.fr);
    expect(frText).toContain(CATALOG_METRICS.maxSelaouWer.fr);
    expect(frText).toContain(CATALOG_METRICS.maxCv22Wer.fr);
    expect(frText).toContain(CATALOG_METRICS.miniCpuSpeed.fr);
    expect(frText).toContain(CATALOG_METRICS.miniPublicGoldWer.fr);
    expect(frText).toContain(CATALOG_METRICS.proSelaouWer.fr);
    expect(frText).toContain(CATALOG_METRICS.proGpuSpeed.fr);
    expect(frText).toContain(CATALOG_METRICS.proCpuSpeed.fr);

    // Switch to Breton
    fireEvent.click(getAllByRole('link', { name: 'BR' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/br/cloud/');
      expect(document.documentElement.lang).toBe('br');
      expect(document.title).toBe(t('br', 'cloud.meta.title'));
    });
    expect(container.textContent).toContain('Ar vouezh vrezhonek er produiñ');
    expect(container.textContent).toContain('A-benn nebeut');

    // Switch to English
    fireEvent.click(getAllByRole('link', { name: 'EN' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/en/cloud/');
      expect(document.documentElement.lang).toBe('en');
      expect(document.title).toBe(t('en', 'cloud.meta.title'));
    });
    expect(container.textContent).toContain('Breton speech AI in production');
    expect(container.textContent).toContain(CATALOG_METRICS.maxSelaouWer.en);
    expect(container.textContent).toContain('Coming soon');
  });

  it('switches curl / Python / JavaScript code tabs and copies snippets with visual feedback', async () => {
    window.history.replaceState(null, '', '/fr/cloud/');
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const { container, getByRole } = render(<App />);

    // Default curl tab
    const tabpanel = container.querySelector('[role="tabpanel"]');
    expect(tabpanel?.textContent).toContain('curl -X POST https://api.komz.bzh/v1/audio/transcriptions');

    // Switch to Python (OpenAI SDK)
    fireEvent.click(getByRole('tab', { name: 'Python (OpenAI SDK)' }));
    expect(container.querySelector('[role="tabpanel"]')?.textContent).toContain(
      'from openai import OpenAI'
    );
    expect(container.querySelector('[role="tabpanel"]')?.textContent).toContain(
      'https://api.komz.bzh/v1'
    );

    // Switch to JavaScript
    fireEvent.click(getByRole('tab', { name: 'JavaScript' }));
    expect(container.querySelector('[role="tabpanel"]')?.textContent).toContain(
      'fetch("https://api.komz.bzh/v1/audio/transcriptions"'
    );

    // Copy snippet
    const copyButton = getByRole('button', { name: t('fr', 'cloud.code.copy') });
    fireEvent.click(copyButton);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(copyButton.textContent).toContain(t('fr', 'cloud.code.copied'));
    });
  });

  it('submits access request via POST /v1/access-requests and shows confirmation on success', async () => {
    window.history.replaceState(null, '', '/fr/cloud/');
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 201 });
    vi.stubGlobal('fetch', fetchMock);

    const { container, getByLabelText, getByRole } = render(<App />);

    fireEvent.click(getByRole('radio', { name: /Commercial \/ Entreprise/i }));
    fireEvent.change(getByLabelText(/Nom complet/i), { target: { value: 'Yannick Morvan' } });
    fireEvent.change(getByLabelText(/Adresse e-mail/i), {
      target: { value: 'yannick@radio.bzh' },
    });
    fireEvent.change(getByLabelText(/Organisation/i), { target: { value: 'Radio Breizh' } });
    fireEvent.change(getByLabelText(/Volume estimé/i), {
      target: { value: '50 h / mois pour sous-titrage' },
    });

    fireEvent.click(getByRole('button', { name: t('fr', 'cloud.form.submit') }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(container.querySelector('[data-cloud-form-status="success"]')).not.toBeNull();
    });

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/v1\/access-requests$/);
    expect(init.method).toBe('POST');
    const payload = JSON.parse(String(init.body)) as {
      profile: string;
      name: string;
      email: string;
      organization: string;
      models: string[];
    };
    expect(payload.profile).toBe('commercial');
    expect(payload.name).toBe('Yannick Morvan');
    expect(payload.email).toBe('yannick@radio.bzh');
    expect(payload.organization).toBe('Radio Breizh');
    expect(payload.models).toContain('komz-max-v4');
  });

  it('shows a pre-filled mailto:contact@synapsr.io fallback if the API server is unreachable', async () => {
    window.history.replaceState(null, '', '/fr/cloud/');
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'));
    vi.stubGlobal('fetch', fetchMock);

    const { container, getByLabelText, getByRole } = render(<App />);

    fireEvent.change(getByLabelText(/Nom complet/i), { target: { value: 'Maëlle Kerjean' } });
    fireEvent.change(getByLabelText(/Adresse e-mail/i), {
      target: { value: 'maelle@univ-brest.fr' },
    });
    fireEvent.change(getByLabelText(/Organisation/i), { target: { value: 'Labo Breton' } });

    fireEvent.click(getByRole('button', { name: t('fr', 'cloud.form.submit') }));

    await waitFor(() => {
      expect(container.querySelector('[data-cloud-form-status="fallback"]')).not.toBeNull();
    });

    const mailtoLink = container.querySelector(
      '[data-cloud-form-status="fallback"] a[href^="mailto:contact@synapsr.io"]'
    );
    expect(mailtoLink).not.toBeNull();
    const href = mailtoLink!.getAttribute('href') ?? '';
    expect(decodeURIComponent(href)).toContain('Maëlle Kerjean');
    expect(decodeURIComponent(href)).toContain('Labo Breton');
    expect(decodeURIComponent(href)).toContain('maelle@univ-brest.fr');
  });
});
