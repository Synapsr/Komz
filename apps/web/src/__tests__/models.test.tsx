/// <reference types="vite/client" />
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import {
  COMPARISON_MODELS,
  getCpuSpeedModels,
  getDialectModels,
  getGpuSpeedModels,
  getParetoFrontierModels,
} from '../data/benchmarksComparison';
import { HUGGINGFACE_COLLECTION_URL } from '../data/modelsData';
import { LINKS, t } from '../i18n/translations';
import { resolveRoute } from '../lib/router';

const allSourceFiles = import.meta.glob('/src/**/*.{ts,tsx,css}', {
  eager: true,
  query: '?raw',
  import: 'default',
}) as Record<string, string>;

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

describe('routing and ModelsPage', () => {
  it('resolves /, /fr/, /br/, /en/, /models, /modeles, and /br/patromou cleanly', () => {
    expect(resolveRoute('/')).toEqual({
      route: 'home',
      locale: null,
      canonicalPath: '/fr/',
      isRoot: true,
    });
    expect(resolveRoute('/models')).toEqual({
      route: 'models',
      locale: null,
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
    expect(resolveRoute('/models/')).toEqual({
      route: 'models',
      locale: null,
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
    expect(resolveRoute('/modeles')).toEqual({
      route: 'models',
      locale: null,
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
    expect(resolveRoute('/MODELES/')).toEqual({
      route: 'models',
      locale: null,
      canonicalPath: '/fr/models/',
      isRoot: false,
    });
    expect(resolveRoute('/br/patromou/')).toEqual({
      route: 'models',
      locale: 'br',
      canonicalPath: '/br/models/',
      isRoot: false,
    });
    expect(resolveRoute('/unknown')).toEqual({
      route: 'home',
      locale: null,
      canonicalPath: '/fr/',
      isRoot: false,
    });
  });

  it('normalizes /modeles to /fr/models/ and updates document title', async () => {
    window.history.replaceState(null, '', '/modeles');
    const { container } = render(<App />);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/fr/models/');
    });

    expect(document.title).toBe(t('fr', 'models.meta.title'));
    expect(container.textContent).toContain('Komz Mini v4');
    expect(container.textContent).toContain('Komz Pro v4');
    expect(container.textContent).toContain('Komz Max v4');
  });

  it('navigates between /fr/ and /fr/models/ via header links and updates document title', async () => {
    window.history.replaceState(null, '', '/fr/');
    const { container, getAllByRole } = render(<App />);

    expect(document.title).toBe(t('fr', 'meta.title'));

    const modelsLinks = getAllByRole('link', { name: /modèles/i });
    fireEvent.click(modelsLinks[0]);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/fr/models/');
      expect(document.title).toBe(t('fr', 'models.meta.title'));
    });

    const activeNavLink = container.querySelector('header a[href="/fr/models/"]');
    expect(activeNavLink?.getAttribute('aria-current')).toBe('page');

    const homeLogo = container.querySelector('header a[href="/fr/"]');
    expect(homeLogo).not.toBeNull();
    fireEvent.click(homeLogo!);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/fr/');
      expect(document.title).toBe(t('fr', 'meta.title'));
    });
  });

  it('renders verified lineup specs, benchmarks, archives, dialects, roadmap, and links on /models', () => {
    window.history.replaceState(null, '', '/models');
    const { container } = render(<App />);
    const text = container.textContent ?? '';

    // Lineup models & verified specs sourced from models-catalog.json
    expect(text).toContain('Komz Mini v4');
    expect(text).toContain('177,8 Mo');
    expect(text).toContain('125,5× RT');
    expect(text).toContain('1 377× RT');

    // Komz-TTS v1 audited figures & open-weights availability
    expect(text).toContain('Komz-TTS Max v1');
    expect(text).toContain('86,3 / 100');
    expect(text).toContain('10,29 %');
    expect(text).toContain('3,85 %');
    expect(text).toContain('0,826');
    expect(text).toContain('Komz-TTS Mini v1');
    expect(text).toContain('418 Mo');
    expect(text).toContain('2,15× RT');
    expect(text).toContain('96× RT');
    expect(text).toContain('81,8 / 100');

    // Troer #1 audited BrezhBench v1 figures
    expect(text).toContain('Troer Max v3');
    expect(text).toContain('61,91');
    expect(text).toContain('65,68');
    expect(text).toContain('99,16 %');
    expect(text).toContain('41,38');
    expect(text).toContain('Troer Mini v2');
    expect(text).toContain('48,44');
    expect(text).toContain('0,04 s');
    expect(text).toContain('Portail OPAB (éd. 2026)');
    expect(text).toContain('Google Translate');
    expect(text).toContain('Google MADLAD-400 3B');
    expect(text).toContain('DeepL / Meta NLLB-200');
    expect(text).not.toContain('Bientôt disponible');

    expect(text).toContain('Komz Pro v4');
    expect(text).toContain('922,7 Mo');
    expect(text).toContain('49× RT');
    expect(text).toContain('610× RT');
    expect(text).toContain('10,71 %');

    expect(text).toContain('Komz Max v4');
    expect(text).toContain('819 Mo');
    expect(text).toContain('1,62 Go');
    expect(text).toContain('66,2× RT');
    expect(text).toContain('50,2× RT');
    expect(text).toContain('809M');
    expect(text).toContain('14,48 %');
    expect(text).toContain('45,53 %');
    expect(text).toContain('4,91 % / 1,10 %');
    expect(text).not.toContain('En entraînement GPU');
    expect(text).not.toContain('Planifié');

    // Transparent benchmarks & external baseline
    expect(text).toContain('bretagne-whisper-ct2');
    expect(text).toContain('18,26 %');
    expect(text).toContain('9,84 %');
    expect(text).toContain('18,03 %');
    expect(text).toContain('44,48 %');
    expect(text).toContain('18,47 % / 7,79 %');
    expect(text).toContain('18,51 % / 7,82 %');
    expect(text).toContain('10,33 %');
    expect(text).toContain('18,15 %');
    expect(text).toContain('9,47 %');
    expect(text).toContain('17,82 %');
    expect(text).toContain('46,25 %');
    expect(text).toContain('23,79 %');
    expect(text).toContain('20,25 % / 8,50 %');
    expect(text).toContain('19,67 % / 8,13 %');
    expect(text).toContain('15,10 %');
    expect(text).toContain('52,21 %');
    expect(text).toContain('17,14 % / 11,79 %');

    // Archives (includes Komz Mini v3, Komz Pro v3, Komz Mini v1, and Komz Pro v2)
    expect(text).toContain('Komz Mini v3');
    expect(text).toContain('136,5 Mo');
    expect(text).toContain('86,3× RT');
    expect(text).toContain('46,00 %');
    expect(text).toContain('Komz Pro v3');
    expect(text).toContain('670,6 Mo');
    expect(text).toContain('25,2× RT');
    expect(text).toContain('21,11 %');
    expect(text).toContain('13,0 %');
    expect(text).toContain('Komz Mini v1');
    expect(text).toContain('75× RT');
    expect(text).toContain('21,70 %');
    expect(text).toContain('50,62 %');
    expect(text).toContain('Komz Pro v2');
    expect(text).toContain('18,8× RT');
    expect(text).toContain('26,60 %');
    expect(text).toContain('56,32 %');

    // 6 dialects & v4 roadmap
    for (const dialect of [
      'Léon',
      'Cornouaille',
      'Trégor',
      'Vannetais',
      'Centre-Bretagne',
      'Pays Nantais',
    ]) {
      expect(text).toContain(dialect);
    }
    expect(text).toContain('Komz Mini v4');
    expect(text).toContain('Komz Pro v4');

    // Contribution & Hugging Face links
    const hrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(hrefs).toContain(HUGGINGFACE_COLLECTION_URL);
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-mini-v4');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-pro-v4');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-max-v4');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-tts-max-v1');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-tts-mini-v1');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/troer-max-v3');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/troer-mini-v2');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-mini-v3');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-pro-v3');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-mini-v1');
    expect(hrefs).toContain('https://huggingface.co/Synapsr/komz-pro-v2');
    expect(hrefs).toContain(LINKS.selaou);
    expect(hrefs).toContain(LINKS.github);
    expect(hrefs).toContain(LINKS.modelContract);
  });

  it('switches /models copy and document title cleanly to EN', async () => {
    window.history.replaceState(null, '', '/fr/models/');
    const { container, getAllByRole } = render(<App />);

    const enLinks = getAllByRole('link', { name: 'EN' });
    fireEvent.click(enLinks[0]);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/en/models/');
      expect(document.title).toBe(t('en', 'models.meta.title'));
    });

    expect(container.textContent).toContain('Three open model families, built for Breton.');
    expect(container.textContent).toContain('Komz-TTS Max v1');
    expect(container.textContent).toContain('Troer Max v3');
    expect(container.textContent).toContain('61.91');
    expect(container.textContent).toContain('177.8 MB');
    expect(container.textContent).toContain('125.5× RT');
    expect(container.textContent).toContain('922.7 MB');
    expect(container.textContent).toContain('49× RT');
    expect(container.textContent).toContain('10.71%');
    expect(container.textContent).toContain('44.48%');
  });

  it('switches / and /models cleanly to Breton (BR) via crawlable FR · BR · EN links and updates <html lang>', async () => {
    window.history.replaceState(null, '', '/fr/');
    const { container, getAllByRole } = render(<App />);

    // Both header and footer expose crawlable FR, BR, EN switcher links
    const brLinks = getAllByRole('link', { name: 'BR' });
    const frLinks = getAllByRole('link', { name: 'FR' });
    const enLinks = getAllByRole('link', { name: 'EN' });
    expect(brLinks.length).toBeGreaterThanOrEqual(2);
    expect(frLinks.length).toBeGreaterThanOrEqual(2);
    expect(enLinks.length).toBeGreaterThanOrEqual(2);
    expect(brLinks[0].getAttribute('href')).toBe('/br/');

    fireEvent.click(brLinks[0]);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/br/');
      expect(document.documentElement.lang).toBe('br');
      expect(document.title).toBe(t('br', 'meta.title'));
    });

    expect(brLinks[0].getAttribute('aria-current')).toBe('page');
    expect(container.textContent).toContain('Komzit. Ho testenn a zeu war wel, ezlinenn.');
    expect(container.textContent).toContain('Douget gant Synapsr ha Lumy, e Brest.');
    expect(container.textContent).toContain(t('br', 'faq.q1'));

    // Navigate to /br/models/ in Breton
    const modelsLink = container.querySelector('header a[href="/br/models/"]');
    expect(modelsLink).not.toBeNull();
    fireEvent.click(modelsLink!);

    await waitFor(() => {
      expect(window.location.pathname).toBe('/br/models/');
      expect(document.title).toBe(t('br', 'models.meta.title'));
    });

    const modelsText = container.textContent ?? '';
    expect(modelsText).toContain('Teir familh digor, soñjet evit ar brezhoneg.');
    expect(modelsText).toContain('Komz-TTS Max v1');
    expect(modelsText).toContain('Troer Max v3');
    expect(modelsText).toContain('4 c’halon');
    expect(modelsText).toContain('e-keñver Whisper');
    expect(modelsText).toContain('(gwellañ)');
    for (const dialect of [
      'Leon',
      'Kernev',
      'Treger',
      'Gwened',
      'Kreiz-Breizh',
      'Bro-Naoned',
    ]) {
      expect(modelsText).toContain(dialect);
    }
  });

  it('reflects available Breton v4 models on the home page without outdated temporary-French copy', () => {
    const { container } = render(<App />);
    const text = container.textContent ?? '';

    expect(text).toContain('Komz Mini v4');
    expect(text).toContain('Komz Pro v4');
    expect(text).not.toContain('en cours d’apprentissage');
  });

  it('renders the interactive 8-model LLM comparison module across all 5 tabs with Komz Max v4, Pro v4 & Mini v4 leading and zero invented scores', () => {
    window.history.replaceState(null, '', '/fr/models/');
    const { container, getByRole } = render(<App />);

    const moduleEl = container.querySelector('[data-model-comparison-module]');
    expect(moduleEl).not.toBeNull();

    // Exact measured datasets invariants
    expect(COMPARISON_MODELS).toHaveLength(8);
    expect(getCpuSpeedModels().map((m) => m.id)).toEqual([
      'komz-mini-v4',
      'komz-pro-v4',
      'vosk-br',
      'bretagne-whisper-ct2',
    ]);
    expect(getGpuSpeedModels().map((m) => m.id)).toEqual([
      'komz-mini-v4',
      'komz-pro-v4',
      'wav2vec2-xlsr-br',
      'w2v-bert-br',
      'komz-max-v4',
      'bretagne-whisper-ct2',
      'whisper-small-br',
    ]);
    expect(getDialectModels().map((m) => m.id)).toEqual([
      'komz-max-v4',
      'komz-mini-v4',
      'komz-pro-v4',
      'bretagne-whisper-ct2',
    ]);
    expect(getParetoFrontierModels().map((m) => m.id)).toEqual([
      'vosk-br',
      'komz-mini-v4',
      'komz-max-v4',
    ]);

    // Default tab: Selaou Gold shows all 8 models with Komz Max v4 #1 and Komz Pro v4 #1 non-Whisper
    const selaouBars = Array.from(moduleEl?.querySelectorAll('[data-comparison-bar]') ?? []).map(
      (el) => el.getAttribute('data-comparison-bar')
    );
    expect(selaouBars).toHaveLength(8);
    expect(selaouBars[0]).toBe('komz-max-v4');
    expect(selaouBars[2]).toBe('komz-pro-v4');
    expect(moduleEl?.textContent).toContain('Komz Max v4');
    expect(moduleEl?.textContent).toContain('Komz Pro v4');
    expect(moduleEl?.textContent).toContain('Komz Mini v4');
    expect(moduleEl?.textContent).toContain('Vosk BR');
    expect(moduleEl?.textContent).toContain('Whisper Small');
    expect(moduleEl?.textContent).toContain('W2V-BERT 2.0');
    expect(moduleEl?.textContent).toContain('Wav2Vec2 XLS-R');

    // Default inspector shows Komz Max v4 with HF repo link and "Non mesuré" CPU
    const inspector = moduleEl?.querySelector('[data-model-inspector]');
    expect(inspector?.textContent).toContain('Komz Max v4');
    expect(inspector?.textContent).toContain('Synapsr/komz-max-v4');
    expect(inspector?.textContent).toContain('14,48 % WER');
    expect(inspector?.textContent).toContain('Non mesuré');
    expect(inspector?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/Synapsr/komz-max-v4'
    );

    // Switch WER -> CER on Selaou Gold
    fireEvent.click(getByRole('button', { name: 'CER (%)' }));
    expect(moduleEl?.textContent).toContain('7,7 %');
    expect(moduleEl?.textContent).toContain('9,5 %');
    expect(moduleEl?.textContent).toContain('9,8 %');

    // Click Vosk BR bar and verify inspector displays exact HF repo and "Non mesuré" for GPU
    const voskBar = moduleEl?.querySelector('[data-comparison-bar="vosk-br"]');
    expect(voskBar).not.toBeNull();
    fireEvent.click(voskBar!);
    expect(inspector?.textContent).toContain('Vosk Breton');
    expect(inspector?.textContent).toContain('gweltou/vosk-model-br-26.01');
    expect(inspector?.textContent).toContain('Non mesuré');
    expect(inspector?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/gweltou/vosk-model-br-26.01'
    );

    // Tab 2: Pareto scatter plot (all 8 points)
    fireEvent.click(getByRole('tab', { name: 'Qualité / Taille' }));
    expect(moduleEl?.querySelector('[data-pareto-chart]')).not.toBeNull();
    expect(moduleEl?.querySelectorAll('[data-pareto-point]')).toHaveLength(8);

    // Tab 3: CPU speed (only the 4 CPU-measured models, Komz Max v4 omitted — zero fabricated bars)
    fireEvent.click(getByRole('tab', { name: 'Vitesse CPU' }));
    const cpuBars = Array.from(moduleEl?.querySelectorAll('[data-comparison-bar]') ?? []).map(
      (el) => el.getAttribute('data-comparison-bar')
    );
    expect(cpuBars).toEqual(['komz-mini-v4', 'komz-pro-v4', 'vosk-br', 'bretagne-whisper-ct2']);
    expect(cpuBars).not.toContain('komz-max-v4');
    expect(moduleEl?.textContent).toContain('125,5×');
    expect(moduleEl?.textContent).toContain('49×');

    // Tab 4: GPU speed (7 GPU-measured models including Komz Pro v4 #2 and Komz Max v4 ahead of Whisper, Vosk omitted)
    fireEvent.click(getByRole('tab', { name: 'Vitesse GPU' }));
    const gpuBars = Array.from(moduleEl?.querySelectorAll('[data-comparison-bar]') ?? []).map(
      (el) => el.getAttribute('data-comparison-bar')
    );
    expect(gpuBars).toEqual([
      'komz-mini-v4',
      'komz-pro-v4',
      'wav2vec2-xlsr-br',
      'w2v-bert-br',
      'komz-max-v4',
      'bretagne-whisper-ct2',
      'whisper-small-br',
    ]);
    expect(gpuBars).not.toContain('vosk-br');

    // Tab 5: Dialects & CV22 (4 models evaluated on Public Gold & CV22; Mini v4 #1 Public Gold WER, Max v4 #1 CV22)
    fireEvent.click(getByRole('tab', { name: 'Dialectes & CV22' }));
    expect(moduleEl?.querySelector('[data-dialects-chart]')).not.toBeNull();
    expect(moduleEl?.querySelectorAll('[data-dialect-bar]')).toHaveLength(16); // 4 groups × 4 models
    expect(moduleEl?.textContent).toContain('44,5 %');
    expect(moduleEl?.textContent).toContain('45,5 %');
    expect(moduleEl?.textContent).toContain('46,3 %');
    expect(moduleEl?.textContent).toContain('52,2 %');
    expect(moduleEl?.textContent).toContain('4,9 %');
    expect(moduleEl?.textContent).toContain('1,1 %');
    expect(moduleEl?.textContent).toContain('7,8 %');
    expect(moduleEl?.textContent).toContain('8,5 %');
    expect(moduleEl?.textContent).toContain('11,8 %');
  });

  it('renders the interactive BrezhBench v1 Troer comparison charts across all 6 tabs with Troer Max v3 #1', () => {
    window.history.replaceState(null, '', '/fr/models/');
    const { container, getByRole } = render(<App />);

    const troerModule = container.querySelector('[data-troer-comparison-module]');
    expect(troerModule).not.toBeNull();

    // Default tab: Global (48) shows all 9 systems with Troer Max v3 Peak #1 (61,91)
    const globalBars = Array.from(troerModule?.querySelectorAll('[data-troer-bar]') ?? []).map(
      (el) => el.getAttribute('data-troer-bar')
    );
    expect(globalBars).toHaveLength(9);
    expect(globalBars[0]).toBe('troer-max-v3-peak');
    expect(globalBars[1]).toBe('troer-max-v3-fast');
    expect(globalBars[2]).toBe('opab-2026');
    expect(globalBars[3]).toBe('google-translate');
    expect(globalBars[4]).toBe('troer-mini-v2');

    // Inspector defaults to Troer Max v3 Peak with HF repo link
    const inspector = troerModule?.querySelector('[data-troer-inspector]');
    expect(inspector?.textContent).toContain('Synapsr Troer Max v3 (Peak)');
    expect(inspector?.textContent).toContain('61,91');
    expect(inspector?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/Synapsr/troer-max-v3'
    );

    // Switch to Gallo tab
    fireEvent.click(getByRole('tab', { name: 'Gallo (8)' }));
    const galloBars = Array.from(troerModule?.querySelectorAll('[data-troer-bar]') ?? []).map(
      (el) => el.getAttribute('data-troer-bar')
    );
    expect(galloBars.slice(0, 3)).toEqual([
      'troer-max-v3-peak',
      'troer-max-v3-fast',
      'troer-mini-v2',
    ]);

    // Switch to 6 tracks tab
    fireEvent.click(getByRole('tab', { name: '6 pistes' }));
    expect(troerModule?.querySelector('[data-troer-tracks]')).not.toBeNull();
    expect(troerModule?.textContent).toContain('81,52');
    expect(troerModule?.textContent).toContain('73,57');
    expect(troerModule?.textContent).toContain('71,66');
    expect(troerModule?.textContent).toContain('62,86');
    expect(troerModule?.textContent).toContain('42,54');
    expect(troerModule?.textContent).toContain('41,38');
  });

  it('contains zero legacy non-Komz model names and zero private local paths across apps/web/src', () => {
    const legacyPattern = new RegExp(['lumy', 'br'].join('-?'), 'i');
    const privatePathPattern = /\/home\/[a-zA-Z0-9._-]+/;
    const entries = Object.entries(allSourceFiles);

    expect(entries.length).toBeGreaterThan(10);

    for (const [filePath, content] of entries) {
      expect(legacyPattern.test(content), `legacy naming found in ${filePath}`).toBe(false);
      expect(privatePathPattern.test(content), `private local path found in ${filePath}`).toBe(
        false
      );
    }
  });
});
