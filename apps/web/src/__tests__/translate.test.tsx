import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { PublicTranslator, resolveLanguagePair } from '../components/PublicTranslator';
import { t } from '../i18n/translations';

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem('komz-web-locale', 'fr');
  window.history.replaceState(null, '', '/fr/translate/');
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PublicTranslator and /translate route', () => {
  it('enforces valid FR <-> Breton/Gallo language pairs with zero invalid combinations', () => {
    // Switching source to br-gwenedeg forces target to fr
    expect(resolveLanguagePair('source', 'br-gwenedeg', 'fr', 'br', 'br')).toEqual({
      sourceLang: 'br-gwenedeg',
      targetLang: 'fr',
      nextLastNonFrench: 'br-gwenedeg',
    });

    // Switching source back to fr restores last non-French on target
    expect(resolveLanguagePair('source', 'fr', 'br-gwenedeg', 'fr', 'br-gwenedeg')).toEqual({
      sourceLang: 'fr',
      targetLang: 'br-gwenedeg',
      nextLastNonFrench: 'br-gwenedeg',
    });

    // Switching target to fr-gallo forces source to fr
    expect(resolveLanguagePair('target', 'fr-gallo', 'br', 'fr', 'br')).toEqual({
      sourceLang: 'fr',
      targetLang: 'fr-gallo',
      nextLastNonFrench: 'fr-gallo',
    });

    // Switching target to fr when source is already fr sets source to last non-French
    expect(resolveLanguagePair('target', 'fr', 'fr', 'fr-gallo', 'fr-gallo')).toEqual({
      sourceLang: 'fr-gallo',
      targetLang: 'fr',
      nextLastNonFrench: 'fr-gallo',
    });
  });

  it('renders model selector with Troer Mini v0.2 live by default (API ID troer-mini-v2), Pro v0.2 & Max v0.5 selectable with info card and switch-back CTA', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError('offline'));
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(<PublicTranslator locale="fr" />);

    const miniBtn = container.querySelector('[data-translator-model="troer-mini-v2"]');
    const proBtn = container.querySelector('[data-translator-model="troer-pro-v1"]');
    const maxBtn = container.querySelector('[data-translator-model="troer-max-v4"]');

    expect(miniBtn?.textContent).toContain('Troer Mini v0.2');
    expect(proBtn?.textContent).toContain('Troer Pro v0.2');
    expect(maxBtn?.textContent).toContain('Troer Max v0.5');
    expect(miniBtn?.getAttribute('aria-checked')).toBe('true');
    expect(miniBtn?.getAttribute('data-model-available')).toBe('true');
    expect(proBtn?.getAttribute('data-model-available')).toBe('false');
    expect(maxBtn?.getAttribute('data-model-available')).toBe('false');

    // Select Troer Pro v0.2 -> shows Apache-2.0 info panel with HF link and "Utiliser Troer Mini v0.2" CTA
    fireEvent.click(proBtn!);
    expect(proBtn?.getAttribute('aria-checked')).toBe('true');
    const proCard = container.querySelector('[data-translator-unavailable="troer-pro-v1"]');
    expect(proCard).not.toBeNull();
    expect(proCard?.textContent).toContain('Apache-2.0');
    expect(proCard?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/Synapsr/troer-pro-v0.2'
    );

    // Select Troer Max v0.5 -> shows #1 BOUQuET-200 info panel with HF link
    fireEvent.click(maxBtn!);
    const maxCard = container.querySelector('[data-translator-unavailable="troer-max-v4"]');
    expect(maxCard).not.toBeNull();
    expect(maxCard?.textContent).toContain('44,86');
    expect(maxCard?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/Synapsr/troer-max-v0.5'
    );

    // Click "Utiliser Troer Mini v0.2" -> switches back to live Mini v0.2
    const useMiniBtn = container.querySelector('[data-translator-use-mini]');
    expect(useMiniBtn).not.toBeNull();
    fireEvent.click(useMiniBtn!);
    expect(miniBtn?.getAttribute('aria-checked')).toBe('true');
  });

  it('auto-enables Pro v1 and Max v4 when GET /v1/public/translate/models returns available: true', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        models: [
          { id: 'troer-mini-v2', available: true },
          { id: 'troer-pro-v1', available: true },
          { id: 'troer-max-v4', available: true },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(<PublicTranslator locale="fr" />);

    await waitFor(() => {
      expect(
        container
          .querySelector('[data-translator-model="troer-pro-v1"]')
          ?.getAttribute('data-model-available')
      ).toBe('true');
      expect(
        container
          .querySelector('[data-translator-model="troer-max-v4"]')
          ?.getAttribute('data-model-available')
      ).toBe('true');
    });

    // Selecting Troer Max v0.5 (API ID troer-max-v4) now allows direct translation without unavailable card
    fireEvent.click(container.querySelector('[data-translator-model="troer-max-v4"]')!);
    expect(container.querySelector('[data-translator-unavailable]')).toBeNull();
  });

  it('calls POST /v1/public/translate with exact payload, renders output + latency, swaps languages, and copies result', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/v1/public/translate/models')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ models: [{ id: 'troer-mini-v2', available: true }] }),
        } as Response;
      }
      if (url.endsWith('/v1/public/translate') && init?.method === 'POST') {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            text: 'Demat, brav eo an amzer hiziv e Brest.',
            model: 'troer-mini-v2',
            source_lang: 'fr',
            target_lang: 'br',
            latency_ms: 340,
            usage: { input_chars: 41, output_chars: 38 },
          }),
        } as Response;
      }
      throw new Error(`Unexpected fetch: ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(<PublicTranslator locale="fr" />);

    const textarea = container.querySelector('[data-translator-input]') as HTMLTextAreaElement;
    const submitBtn = container.querySelector('[data-translator-submit]') as HTMLButtonElement;
    expect(submitBtn.disabled).toBe(true);

    fireEvent.change(textarea, {
      target: { value: "Bonjour, il fait beau aujourd'hui à Brest." },
    });
    expect(container.querySelector('[data-translator-char-count]')?.textContent).toBe('42 / 400');
    expect(submitBtn.disabled).toBe(false);

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(container.querySelector('[data-translator-output]')?.textContent).toBe(
        'Demat, brav eo an amzer hiziv e Brest.'
      );
    });

    expect(container.querySelector('[data-translator-latency]')?.textContent).toBe('0,34 s');

    const postCall = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/v1/public/translate'));
    expect(postCall).toBeDefined();
    expect(JSON.parse(String(postCall?.[1]?.body))).toEqual({
      text: "Bonjour, il fait beau aujourd'hui à Brest.",
      source_lang: 'fr',
      target_lang: 'br',
      model: 'troer-mini-v2',
    });

    // Copy translated text
    const copyBtn = container.querySelector('[data-translator-copy]') as HTMLButtonElement;
    fireEvent.click(copyBtn);
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('Demat, brav eo an amzer hiziv e Brest.');
      expect(copyBtn.textContent).toContain(t('fr', 'translate.copied'));
    });

    // Swap languages: FR -> BR becomes BR -> FR and moves translated text into source textarea
    const sourceSelect = container.querySelector(
      '[data-translator-source-lang]'
    ) as HTMLSelectElement;
    const targetSelect = container.querySelector(
      '[data-translator-target-lang]'
    ) as HTMLSelectElement;
    expect(sourceSelect.value).toBe('fr');
    expect(targetSelect.value).toBe('br');

    fireEvent.click(container.querySelector('[data-translator-swap]')!);
    expect(sourceSelect.value).toBe('br');
    expect(targetSelect.value).toBe('fr');
    expect(textarea.value).toBe('Demat, brav eo an amzer hiziv e Brest.');
  });

  it('fills and immediately translates when clicking a quick-try example chip and handles HTTP 429 cleanly', async () => {
    let callCount = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/v1/public/translate/models')) {
        return { ok: false, status: 503, json: async () => ({}) } as Response;
      }
      callCount += 1;
      if (callCount === 1) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            text: 'Boune journée tertous, il fait biau en Haute-Bertègne.',
            model: 'troer-mini-v2',
            source_lang: 'fr',
            target_lang: 'fr-gallo',
            latency_ms: 190,
          }),
        } as Response;
      }
      return {
        ok: false,
        status: 429,
        json: async () => ({ error: { message: 'Rate limit exceeded' } }),
      } as Response;
    });
    vi.stubGlobal('fetch', fetchMock);

    const { container } = render(<PublicTranslator locale="fr" />);

    // Click FR -> Gallo example chip
    fireEvent.click(container.querySelector('[data-translator-example="fr-gallo"]')!);

    await waitFor(() => {
      expect(container.querySelector('[data-translator-output]')?.textContent).toContain(
        'Haute-Bertègne'
      );
    });

    const sourceSelect = container.querySelector(
      '[data-translator-source-lang]'
    ) as HTMLSelectElement;
    const targetSelect = container.querySelector(
      '[data-translator-target-lang]'
    ) as HTMLSelectElement;
    expect(sourceSelect.value).toBe('fr');
    expect(targetSelect.value).toBe('fr-gallo');

    // Second translation triggers HTTP 429 -> displays human-friendly hourly limit message
    fireEvent.click(container.querySelector('[data-translator-submit]')!);
    await waitFor(() => {
      const errorEl = container.querySelector('[data-translator-error]');
      expect(errorEl).not.toBeNull();
      expect(errorEl?.textContent).toBe(t('fr', 'translate.error.rateLimit'));
    });
  });

  it('renders dedicated /translate route across FR, BR, and EN with localized title and 3 Troer model cards', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    window.history.replaceState(null, '', '/traduire');

    const { container, getAllByRole } = render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/fr/translate/');
      expect(document.title).toBe(t('fr', 'translate.meta.title'));
    });

    expect(container.querySelector('[data-translate-page]')).not.toBeNull();
    expect(container.querySelector('[data-public-translator]')).not.toBeNull();
    expect(container.querySelectorAll('[data-translate-model-card]')).toHaveLength(3);
    expect(container.querySelector('footer')?.getAttribute('data-footer-mode')).toBe('compact');
    expect(
      container.querySelector('header a[href="/fr/translate/"]')?.getAttribute('aria-current')
    ).toBe('page');

    // Switch to BR
    fireEvent.click(getAllByRole('link', { name: 'BR' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/br/translate/');
      expect(document.title).toBe(t('br', 'translate.meta.title'));
      expect(container.textContent).toContain('Esaeit Troer war-eeun');
    });

    // Switch to EN
    fireEvent.click(getAllByRole('link', { name: 'EN' })[0]);
    await waitFor(() => {
      expect(window.location.pathname).toBe('/en/translate/');
      expect(document.title).toBe(t('en', 'translate.meta.title'));
      expect(container.textContent).toContain('Try Troer live');
    });
  });
});
