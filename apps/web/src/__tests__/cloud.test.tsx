import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { normalizeProjectUrl } from '../components/CloudPage';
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

  it('normalizes project_url cleanly and rejects invalid schemes or malformed URLs', () => {
    expect(normalizeProjectUrl('')).toEqual({ value: null, valid: true });
    expect(normalizeProjectUrl('   ')).toEqual({ value: null, valid: true });
    expect(normalizeProjectUrl('github.com/Synapsr/Komz')).toEqual({
      value: 'https://github.com/Synapsr/Komz',
      valid: true,
    });
    expect(normalizeProjectUrl('https://radios.bzh/projet')).toEqual({
      value: 'https://radios.bzh/projet',
      valid: true,
    });
    expect(normalizeProjectUrl('http://localhost.local/test')).toEqual({
      value: 'http://localhost.local/test',
      valid: true,
    });
    expect(normalizeProjectUrl('ftp://example.com/file')).toEqual({ value: null, valid: false });
    expect(normalizeProjectUrl('javascript:alert(1)')).toEqual({ value: null, valid: false });
    expect(normalizeProjectUrl('not a valid url')).toEqual({ value: null, valid: false });
    expect(normalizeProjectUrl('justaword')).toEqual({ value: null, valid: false });
  });

  it('navigates from home, models, and open-source entry points to /cloud and updates SEO title', async () => {
    window.history.replaceState(null, '', '/fr/');
    const { container } = render(<App />);

    // Home exposes one strong Cloud API CTA inside #models-overview
    const homeCloudLink = container.querySelector('[data-home-cloud-cta]');
    expect(homeCloudLink?.getAttribute('href')).toBe('/fr/cloud/');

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
    expect(frText).toContain('Komz Max v1.0');
    expect(frText).toContain('Komz Mini v0.5');
    expect(frText).toContain('Komz Pro v0.5');
    expect(frText).toContain('komz-pro');
    expect(frText).not.toContain('komz-pro-v3');
    expect(frText).toContain('Komz-TTS Max v1 & Mini v0.2');
    expect(frText).toContain('komz-tts-v1');
    expect(frText).toContain('/v1/audio/speech');
    expect(frText).toContain('POST /v1/translate');
    expect(frText).toContain('Troer Mini v0.2');
    expect(frText).toContain('Troer Max v0.5 & Pro v0.2');
    expect(frText).toContain('44,86');
    expect(frText).toContain('59,42');
    expect(frText).toContain('50,02');
    expect(frText).toContain('85,2 / 100');
    expect(frText).not.toContain('Bientôt disponible');
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-max-v1');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-pro-v0.5');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-mini-v0.5');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-tts-max-v1');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-tts-mini-v0.2');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/troer-max-v0.5');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/troer-pro-v0.2');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/troer-mini-v0.2');
    expect(frText).toContain(CATALOG_METRICS.maxGpuSpeed.fr);
    expect(frText).toContain(CATALOG_METRICS.maxSelaouExpertWer.fr);
    expect(frText).toContain(CATALOG_METRICS.miniCpuSpeed.fr);
    expect(frText).toContain(CATALOG_METRICS.miniPublicGoldWer.fr);
    expect(frText).toContain(CATALOG_METRICS.proSelaouExpertWer.fr);
    expect(frText).toContain(CATALOG_METRICS.proGpuSpeed.fr);
    expect(container.querySelector('[data-cloud-models-table]')).not.toBeNull();
    expect(container.querySelectorAll('[data-cloud-model]')).toHaveLength(6);
    expect(container.querySelector('footer')?.getAttribute('data-footer-mode')).toBe('compact');
    expect(container.querySelector('[role="radiogroup"]')).not.toBeNull();

    // Switch to Breton
    fireEvent.click(getAllByRole('link', { name: 'BR' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/br/cloud/');
      expect(document.documentElement.lang).toBe('br');
      expect(document.title).toBe(t('br', 'cloud.meta.title'));
    });
    expect(container.textContent).toContain('Ar vouezh vrezhonek er produiñ');
    expect(container.textContent).toContain('Open-weights · N° 1');

    // Switch to English
    fireEvent.click(getAllByRole('link', { name: 'EN' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/en/cloud/');
      expect(document.documentElement.lang).toBe('en');
      expect(document.title).toBe(t('en', 'cloud.meta.title'));
    });
    expect(container.textContent).toContain('Breton speech AI in production');
    expect(container.textContent).toContain(CATALOG_METRICS.maxSelaouExpertWer.en);
    expect(container.textContent).toContain('Open weights · #1');
    expect(container.textContent).toContain('Troer Max v0.5 & Pro v0.2');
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

  it('submits the exact /v1/access-requests API contract (including komz-tts-v1, normalized project_url, expected_monthly_minutes) and shows confirmation with console link on 201', async () => {
    window.history.replaceState(null, '', '/fr/cloud/');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: 'req_123', status: 'pending' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container, getByLabelText, getByRole } = render(<App />);

    fireEvent.click(getByRole('radio', { name: /Commercial \/ Entreprise/i }));
    fireEvent.change(getByLabelText(/Nom complet/i), { target: { value: 'Yannick Morvan' } });
    fireEvent.change(getByLabelText(/Adresse e-mail/i), {
      target: { value: 'Yannick@Radio.BZH' },
    });
    fireEvent.change(getByLabelText(/Organisation/i), { target: { value: 'Radio Breizh' } });
    fireEvent.change(getByLabelText(/URL du dépôt/i), {
      target: { value: 'github.com/radio-breizh/transcriber' },
    });
    fireEvent.change(getByLabelText(/Volume mensuel estimé/i), {
      target: { value: '1200' },
    });
    fireEvent.click(getByRole('checkbox', { name: /Komz-TTS v1/i }));
    fireEvent.click(getByRole('checkbox', { name: /Troer Mini v0\.2/i }));
    fireEvent.click(getByRole('checkbox', { name: /Troer Pro v0\.2/i }));
    fireEvent.click(getByRole('checkbox', { name: /Troer Max v0\.5/i }));
    fireEvent.change(getByLabelText(/Volume estimé & message/i), {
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

    const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(payload).toEqual({
      name: 'Yannick Morvan',
      email: 'yannick@radio.bzh',
      organization: 'Radio Breizh',
      project_url: 'https://github.com/radio-breizh/transcriber',
      usage_type: 'commercial',
      models: [
        'komz-max',
        'komz-mini',
        'komz-tts-v1',
        'troer-mini-v2',
        'troer-pro-v1',
        'troer-max-v4',
      ],
      expected_monthly_minutes: 1200,
      notes: '50 h / mois pour sous-titrage',
    });

    // Legacy broken keys must never be sent
    expect(payload).not.toHaveProperty('profile');
    expect(payload).not.toHaveProperty('projectUrl');
    expect(payload).not.toHaveProperty('message');
    expect(payload).not.toHaveProperty('locale');

    // Confirmation card mentions acknowledgement email and links directly to console.komz.bzh
    const successCard = container.querySelector('[data-cloud-form-status="success"]');
    expect(successCard?.textContent).toContain('accusé de réception');
    const consoleLink = successCard?.querySelector(`a[href="${LINKS.cloudConsole}"]`);
    expect(consoleLink).not.toBeNull();
  });

  it('allows individual open-source contributors to submit without an organization', async () => {
    window.history.replaceState(null, '', '/fr/cloud/');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ id: 'req_oss', status: 'pending' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container, getByLabelText, getByRole } = render(<App />);

    fireEvent.change(getByLabelText(/Nom complet/i), { target: { value: 'Nolwenn Le Gall' } });
    fireEvent.change(getByLabelText(/Adresse e-mail/i), {
      target: { value: 'nolwenn@libre.bzh' },
    });

    fireEvent.click(getByRole('button', { name: t('fr', 'cloud.form.submit') }));

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
      expect(container.querySelector('[data-cloud-form-status="success"]')).not.toBeNull();
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const payload = JSON.parse(String(init.body)) as Record<string, unknown>;
    expect(payload).toEqual({
      name: 'Nolwenn Le Gall',
      email: 'nolwenn@libre.bzh',
      organization: null,
      project_url: null,
      usage_type: 'open_source',
      models: ['komz-max', 'komz-mini'],
      expected_monthly_minutes: null,
      notes: null,
    });
  });

  it('displays the exact API validation error on HTTP 422 without clearing fields or falling back to mailto', async () => {
    window.history.replaceState(null, '', '/fr/cloud/');
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 422,
      json: async () => ({
        error: {
          message: 'project_url: project_url must start with https:// or http://',
          type: 'invalid_request_error',
          code: 'validation_error',
          param: 'project_url',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container, getByLabelText, getByRole } = render(<App />);

    const nameInput = getByLabelText(/Nom complet/i) as HTMLInputElement;
    const emailInput = getByLabelText(/Adresse e-mail/i) as HTMLInputElement;
    const notesInput = getByLabelText(/Volume estimé & message/i) as HTMLTextAreaElement;

    fireEvent.change(nameInput, { target: { value: 'Gwenola Riou' } });
    fireEvent.change(emailInput, { target: { value: 'gwenola@breizh.org' } });
    fireEvent.change(notesInput, { target: { value: 'Mon projet associatif' } });

    fireEvent.click(getByRole('button', { name: t('fr', 'cloud.form.submit') }));

    await waitFor(() => {
      const errorBanner = container.querySelector('[data-cloud-form-status="error"]');
      expect(errorBanner).not.toBeNull();
      expect(errorBanner?.textContent).toContain(
        'project_url: project_url must start with https:// or http://'
      );
    });

    // Must NOT fall back to mailto on 422
    expect(container.querySelector('[data-cloud-form-status="fallback"]')).toBeNull();
    // Must preserve all user input values
    expect(nameInput.value).toBe('Gwenola Riou');
    expect(emailInput.value).toBe('gwenola@breizh.org');
    expect(notesInput.value).toBe('Mon projet associatif');
  });

  it('shows a pre-filled mailto:contact@synapsr.io fallback on network error or HTTP 500', async () => {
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
