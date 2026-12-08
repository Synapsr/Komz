/// <reference types="vite/client" />
import { cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { computeParetoPermanentLabelBoxes } from '../components/ModelComparisonCharts';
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
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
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
    expect(container.textContent).toContain('Komz Max v5');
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

  it('renders single segmented pillar selector, narrative stages (with 3 real TTS 24 kHz MP3 demos), verified STT/TTS/Troer figures, and collapsible technical details on /models', async () => {
    window.history.replaceState(null, '', '/fr/models/');
    const { container } = render(<App />);

    // Three Sondine-inspired animated grainy concept cards (STT, TTS, Translator) rendered before the stage
    const conceptSection = container.querySelector('[data-models-concept-cards]');
    const stageSection = container.querySelector('#models-stage-top');
    expect(conceptSection).not.toBeNull();
    expect(stageSection).not.toBeNull();
    expect(
      Boolean(
        conceptSection &&
          stageSection &&
          conceptSection.compareDocumentPosition(stageSection) & Node.DOCUMENT_POSITION_FOLLOWING
      )
    ).toBe(true);

    const conceptCards = Array.from(container.querySelectorAll('[data-concept-card]'));
    expect(conceptCards.map((el) => el.getAttribute('data-concept-card'))).toEqual([
      'stt',
      'tts',
      'troer',
    ]);
    expect(conceptCards[0]?.getAttribute('aria-pressed')).toBe('true');
    const cardPalettes = Array.from(
      conceptSection?.querySelectorAll('[data-sky-palette]') ?? []
    ).map((el) => el.getAttribute('data-sky-palette'));
    expect(cardPalettes).toEqual(['cobalt', 'sunset', 'twilight']);

    // Clicking a concept card switches the active pillar cleanly
    fireEvent.click(conceptCards[1]!);
    expect(container.querySelector('[data-active-pillar="tts"]')).not.toBeNull();
    expect(conceptCards[1]?.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(conceptCards[0]!);
    expect(container.querySelector('[data-active-pillar="stt"]')).not.toBeNull();

    // Single segmented control (zero duplicate sync bar)
    expect(container.querySelector('[data-pillar-selector]')).not.toBeNull();
    expect(container.querySelector('[data-pillar-sync-bar]')).toBeNull();
    const pillarTabs = container.querySelectorAll('[data-pillar-tab]');
    expect(pillarTabs).toHaveLength(3);
    expect(container.textContent).toContain('L’IA bretonne, simple, rapide et libre.');
    expect(container.textContent).toContain('Parler → Écrire');
    expect(container.textContent).toContain('Écrire → Parler');
    expect(container.textContent).toContain('Traduire');

    // Pillar 1 (default): STT — Active narrative stage, Layer A, proportional bars, Model Cards, and Layer C Technical Details
    expect(container.querySelector('[data-pillar-stage="stt"]')).not.toBeNull();
    expect(container.querySelector('[data-active-pillar="stt"]')).not.toBeNull();
    expect(container.querySelector('[data-tech-details="stt"]')).not.toBeNull();
    expect(container.querySelector('[data-pillar-relay]')).not.toBeNull();

    const sttText = container.textContent ?? '';
    expect(sttText).toContain('Komz Mini v4');
    expect(sttText).toContain('177,8 Mo');
    expect(sttText).toContain('125,5× RT');
    expect(sttText).toContain('1 377× RT');
    expect(sttText).toContain('Komz Pro v4');
    expect(sttText).toContain('922,7 Mo');
    expect(sttText).toContain('49× RT');
    expect(sttText).toContain('610× RT');
    expect(sttText).toContain('10,71 %');
    // Komz Max v5 (model card figures: INT8 primary, FP16 secondary, beam=5)
    expect(sttText).toContain('Komz Max v5');
    expect(sttText).toContain('819 Mo');
    expect(sttText).toContain('1,62 Go');
    expect(sttText).toContain('65,8× RT');
    expect(sttText).toContain('72,2× RT');
    expect(sttText).toContain('809M');
    expect(sttText).toContain('14,42 %');
    expect(sttText).toContain('14,11 %');
    expect(sttText).toContain('39,44 %');
    expect(sttText).toContain('-12,77 pts');
    expect(sttText).toContain('12,62 %');
    expect(sttText).toContain('6,30 %');
    expect(sttText).toContain('11,47 %');
    expect(sttText).not.toContain('3,5× moins d’erreurs');
    // Komz Max v4 is archived with its original v4 figures
    expect(sttText).toContain('Komz Max v4');
    expect(sttText).toContain('14,48 %');
    expect(sttText).toContain('45,53 %');
    expect(sttText).toContain('4,91 % / 1,10 %');
    expect(sttText).toContain('bretagne-whisper-ct2');
    expect(sttText).toContain('18,26 %');
    expect(sttText).toContain('9,84 %');
    expect(sttText).toContain('44,48 %');
    expect(sttText).toContain('18,47 % / 7,79 %');
    expect(sttText).toContain('10,33 %');
    expect(sttText).toContain('18,15 %');
    expect(sttText).toContain('9,47 %');
    expect(sttText).toContain('46,25 %');
    expect(sttText).toContain('23,79 %');
    expect(sttText).toContain('20,25 % / 8,50 %');
    expect(sttText).toContain('15,10 %');
    expect(sttText).toContain('52,21 %');
    expect(sttText).toContain('Komz Mini v3');
    expect(sttText).toContain('Komz Pro v3');
    expect(sttText).toContain('Komz Mini v1');
    expect(sttText).toContain('Komz Pro v2');
    for (const dialect of [
      'Léon',
      'Cornouaille',
      'Trégor',
      'Vannetais',
      'Centre-Bretagne',
      'Pays Nantais',
    ]) {
      expect(sttText).toContain(dialect);
    }

    const sttHrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(sttHrefs).toContain(HUGGINGFACE_COLLECTION_URL);
    expect(sttHrefs).toContain('https://huggingface.co/Synapsr/komz-mini-v4');
    expect(sttHrefs).toContain('https://huggingface.co/Synapsr/komz-pro-v4');
    expect(sttHrefs).toContain('https://huggingface.co/Synapsr/komz-max-v5');
    expect(sttHrefs).toContain('https://huggingface.co/Synapsr/komz-max-v4');
    expect(sttHrefs).toContain('https://huggingface.co/Synapsr/komz-mini-v3');
    expect(sttHrefs).toContain('https://huggingface.co/Synapsr/komz-pro-v3');
    expect(sttHrefs).toContain(LINKS.selaou);
    expect(sttHrefs).toContain(LINKS.github);
    expect(sttHrefs).toContain(LINKS.modelContract);

    // Switch to Pillar 2: TTS
    const ttsTab = container.querySelector('[data-pillar-tab="tts"]');
    expect(ttsTab).not.toBeNull();
    fireEvent.click(ttsTab!);

    expect(container.querySelector('[data-pillar-stage="tts"]')).not.toBeNull();
    expect(container.querySelector('[data-active-pillar="tts"]')).not.toBeNull();
    expect(container.querySelector('[data-tts-comparison-module]')).not.toBeNull();
    expect(container.querySelector('[data-tech-details="tts"]')).not.toBeNull();

    // Real <audio> player with 3 dialect clips (Kerneveg, Leoneg, Tregerieg)
    const ttsAudio = container.querySelector('[data-tts-audio]') as HTMLAudioElement | null;
    expect(ttsAudio).not.toBeNull();
    expect(ttsAudio?.getAttribute('src')).toBe('/audio/demos/kerneveg.mp3');
    fireEvent.click(container.querySelector('[data-tts-dialect="leoneg"]')!);
    expect(ttsAudio?.getAttribute('src')).toBe('/audio/demos/leoneg.mp3');
    fireEvent.click(container.querySelector('[data-tts-dialect="tregerieg"]')!);
    expect(ttsAudio?.getAttribute('src')).toBe('/audio/demos/tregerieg.mp3');

    // TTS verified metrics + 60 phrases fix (zero "28 phrases") + exact proportional widths
    const ttsText = container.textContent ?? '';
    expect(ttsText).toContain('60 phrases');
    expect(ttsText).not.toContain('28 phrases');
    expect(ttsText).toContain('Komz-TTS Max v1');
    expect(ttsText).toContain('86,3 / 100');
    expect(ttsText).toContain('10,29 %');
    expect(ttsText).toContain('3,85 %');
    expect(ttsText).toContain('0,826');
    expect(ttsText).toContain('Komz-TTS Mini v1');
    expect(ttsText).toContain('418 Mo');
    expect(ttsText).toContain('2,15× RT');
    expect(ttsText).toContain('96× RT');
    expect(ttsText).toContain('81,8 / 100');
    expect(container.querySelector('[data-tts-bar="komz-tts-max-v1-icl"]')?.getAttribute('data-bar-pct')).toBe('86.3');
    expect(container.querySelector('[data-tts-bar="tts-baseline"]')?.getAttribute('data-bar-pct')).toBe('69.2');

    const ttsHrefs = Array.from(container.querySelectorAll('a')).map((a) => a.getAttribute('href'));
    expect(ttsHrefs).toContain('https://huggingface.co/Synapsr/komz-tts-max-v1');
    expect(ttsHrefs).toContain('https://huggingface.co/Synapsr/komz-tts-mini-v1');

    // Switch to Pillar 3: Troer via bottom relay button
    const troerRelay = container.querySelector('[data-pillar-relay-btn="troer"]');
    expect(troerRelay).not.toBeNull();
    fireEvent.click(troerRelay!);

    expect(container.querySelector('[data-pillar-stage="troer"]')).not.toBeNull();
    expect(container.querySelector('[data-public-translator]')).not.toBeNull();
    expect(container.querySelector('[data-translator-fullscreen]')?.getAttribute('href')).toBe(
      '/fr/translate/'
    );
    expect(container.querySelector('[data-active-pillar="troer"]')).not.toBeNull();
    expect(container.querySelector('[data-troer-comparison-module]')).not.toBeNull();
    expect(container.querySelector('[data-tech-details="troer"]')).not.toBeNull();

    // 3 Troer model cards (Mini v2, Pro v1, Max v4)
    const troerCardIds = Array.from(container.querySelectorAll('[data-model-card]')).map((el) =>
      el.getAttribute('data-model-card')
    );
    expect(troerCardIds).toEqual(['troer-mini', 'troer-pro', 'troer-max']);

    const troerText = container.textContent ?? '';
    expect(troerText).toContain('Troer Max v4');
    expect(troerText).toContain('63,73');
    expect(troerText).toContain('68,74');
    expect(troerText).toContain('99,52 %');
    expect(troerText).toContain('Troer Pro v1');
    expect(troerText).toContain('49,30');
    expect(troerText).toContain('75,01');
    expect(troerText).toContain('Apache-2.0');
    expect(troerText).toContain('Troer Mini v2');
    expect(troerText).toContain('48,44');
    expect(troerText).toContain('0,04 s');
    expect(troerText).toContain('Portail OPAB (éd. 2026)');
    expect(troerText).toContain('Google Translate');
    expect(troerText).toContain('Google MADLAD-400 3B');
    expect(troerText).toContain('DeepL / Meta NLLB-200');
    expect(troerText).toContain('Troer Max v3');
    expect(troerText).not.toContain('Bientôt disponible');

    const troerHrefs = Array.from(container.querySelectorAll('a')).map((a) =>
      a.getAttribute('href')
    );
    expect(troerHrefs).toContain('https://huggingface.co/Synapsr/troer-max-v4');
    expect(troerHrefs).toContain('https://huggingface.co/Synapsr/troer-pro-v1');
    expect(troerHrefs).toContain('https://huggingface.co/Synapsr/troer-mini-v2');
    expect(troerHrefs).toContain('https://huggingface.co/Synapsr/troer-max-v3');
  });

  it('auto-selects the matching pillar from URL hashes (#stt, #tts, #troer)', async () => {
    window.history.replaceState(null, '', '/fr/models/#tts');
    const { container } = render(<App />);

    await waitFor(() => {
      expect(container.querySelector('[data-active-pillar="tts"]')).not.toBeNull();
    });

    window.history.replaceState(null, '', '/fr/models/#troer');
    window.dispatchEvent(new Event('hashchange'));

    await waitFor(() => {
      expect(container.querySelector('[data-active-pillar="troer"]')).not.toBeNull();
    });

    window.history.replaceState(null, '', '/fr/models/#stt');
    window.dispatchEvent(new Event('hashchange'));

    await waitFor(() => {
      expect(container.querySelector('[data-active-pillar="stt"]')).not.toBeNull();
    });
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

    expect(container.textContent).toContain('Breton AI, simple, fast and open.');
    expect(container.textContent).toContain('Speak → Write');
    expect(container.textContent).toContain('Write → Speak');
    expect(container.textContent).toContain('Translate');
    expect(container.textContent).toContain('177.8 MB');
    expect(container.textContent).toContain('125.5× RT');
    expect(container.textContent).toContain('922.7 MB');
    expect(container.textContent).toContain('49× RT');
    expect(container.textContent).toContain('10.71%');
    expect(container.textContent).toContain('44.48%');

    // Switch to Troer pillar in EN
    fireEvent.click(container.querySelector('[data-pillar-tab="troer"]')!);
    expect(container.textContent).toContain('Troer Max v4');
    expect(container.textContent).toContain('Troer Pro v1');
    expect(container.textContent).toContain('63.73');
    expect(container.textContent).toContain('49.30');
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
    expect(modelsText).toContain('An IA vrezhonek, eeun, buan ha frank.');
    expect(modelsText).toContain('Komz → Skrivañ');
    expect(modelsText).toContain('Skrivañ → Komz');
    expect(modelsText).toContain('Treiñ');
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

  it('renders proportional STT comparison bars across 4 tabs plus collision-free 2D Size/Accuracy scatter labels', () => {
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
      'komz-max-v5',
      'bretagne-whisper-ct2',
      'whisper-small-br',
    ]);
    expect(getDialectModels().map((m) => m.id)).toEqual([
      'komz-max-v5',
      'komz-mini-v4',
      'komz-pro-v4',
      'bretagne-whisper-ct2',
    ]);
    expect(getParetoFrontierModels().map((m) => m.id)).toEqual([
      'vosk-br',
      'komz-mini-v4',
      'komz-max-v5',
    ]);

    // Default tab: Précision · Radio réelle shows all 8 models with Komz Max v5 #1 and strictly proportional bar widths
    const selaouBars = Array.from(moduleEl?.querySelectorAll('[data-comparison-bar]') ?? []);
    expect(selaouBars.map((el) => el.getAttribute('data-comparison-bar'))).toHaveLength(8);
    expect(selaouBars[0].getAttribute('data-comparison-bar')).toBe('komz-max-v5');
    expect(selaouBars[0].getAttribute('data-bar-pct')).toBe(((14.42 / 60) * 100).toFixed(1));
    expect(selaouBars[2].getAttribute('data-comparison-bar')).toBe('komz-pro-v4');
    expect(moduleEl?.textContent).toContain('Vosk Breton');
    expect(moduleEl?.textContent).toContain('Whisper Small BR');
    expect(moduleEl?.textContent).toContain('W2V-BERT 2.0 BR');
    expect(moduleEl?.textContent).toContain('Wav2Vec2 XLS-R BR');

    // Inspector defaults to Komz Max v5 with HF repo link and "Non mesuré" CPU
    const inspector = moduleEl?.querySelector('[data-model-inspector]');
    expect(inspector?.textContent).toContain('Komz Max v5');
    expect(inspector?.textContent).toContain('Synapsr/komz-max-v5');
    expect(inspector?.textContent).toContain('14,42 %');
    expect(inspector?.textContent).toContain('Non mesuré');
    expect(inspector?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/Synapsr/komz-max-v5'
    );

    // Switch WER -> CER
    fireEvent.click(getByRole('button', { name: 'Caractères (CER)' }));
    expect(moduleEl?.textContent).toContain('7,7 %');
    expect(moduleEl?.textContent).toContain('9,5 %');
    expect(moduleEl?.textContent).toContain('9,8 %');

    // Click Vosk bar and verify inspector updates
    const voskBar = moduleEl?.querySelector('[data-comparison-bar="vosk-br"]');
    expect(voskBar).not.toBeNull();
    fireEvent.click(voskBar!);
    expect(inspector?.textContent).toContain('Vosk Breton');
    expect(inspector?.textContent).toContain('gweltou/vosk-model-br-26.01');
    expect(inspector?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/gweltou/vosk-model-br-26.01'
    );

    // Tab 2: Vitesse sans GPU (only the 4 CPU-measured models — zero fabricated bars)
    fireEvent.click(getByRole('tab', { name: 'Vitesse sans GPU' }));
    const cpuBars = Array.from(moduleEl?.querySelectorAll('[data-comparison-bar]') ?? []).map(
      (el) => el.getAttribute('data-comparison-bar')
    );
    expect(cpuBars).toEqual(['komz-mini-v4', 'komz-pro-v4', 'vosk-br', 'bretagne-whisper-ct2']);
    expect(cpuBars).not.toContain('komz-max-v5');
    expect(moduleEl?.textContent).toContain('125,5× RT');
    expect(moduleEl?.textContent).toContain('49× RT');

    // Tab 3: Taille sur l'appareil (all 8 models sorted smallest -> largest)
    fireEvent.click(getByRole('tab', { name: 'Taille sur l’appareil' }));
    const sizeBars = Array.from(moduleEl?.querySelectorAll('[data-comparison-bar]') ?? []).map(
      (el) => el.getAttribute('data-comparison-bar')
    );
    expect(sizeBars).toHaveLength(8);
    expect(sizeBars[0]).toBe('vosk-br');
    expect(sizeBars[1]).toBe('komz-mini-v4');
    expect(sizeBars[sizeBars.length - 1]).toBe('bretagne-whisper-ct2');

    // Tab 4: Taille / Précision scatter plot (8 points, max 5 permanent non-colliding labels)
    fireEvent.click(getByRole('tab', { name: 'Taille / Précision' }));
    expect(moduleEl?.querySelector('[data-pareto-chart]')).not.toBeNull();
    expect(moduleEl?.querySelectorAll('[data-pareto-point]')).toHaveLength(8);
    const permanentLabels = moduleEl?.querySelectorAll('[data-pareto-label][data-permanent="true"]');
    expect(permanentLabels?.length).toBeLessThanOrEqual(5);

    const boxes = computeParetoPermanentLabelBoxes();
    expect(boxes.length).toBeLessThanOrEqual(5);
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const a = boxes[i];
        const b = boxes[j];
        const overlaps = a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
        expect(overlaps, `Pareto label collision between ${a.id} and ${b.id}`).toBe(false);
      }
    }
  });

  it('renders proportional BrezhBench v1 Troer horizontal bars across 3 filters with neutral Unsupported badges, 6 tracks, and legacy Troer Max v3 archive in details', () => {
    window.history.replaceState(null, '', '/fr/models/#troer');
    const { container, getByRole } = render(<App />);

    const troerModule = container.querySelector('[data-troer-comparison-module]');
    expect(troerModule).not.toBeNull();

    // Default tab: Global Breton + Gallo shows all 10 systems with proportional widths on 0-100 scale
    const globalBars = Array.from(troerModule?.querySelectorAll('[data-troer-bar]') ?? []);
    expect(globalBars).toHaveLength(10);
    expect(globalBars[0].getAttribute('data-troer-bar')).toBe('troer-max-v4-peak');
    expect(globalBars[0].getAttribute('data-bar-pct')).toBe('63.7');
    expect(globalBars[1].getAttribute('data-troer-bar')).toBe('troer-max-v4-fast');
    expect(globalBars[2].getAttribute('data-troer-bar')).toBe('opab-2026');
    expect(globalBars[3].getAttribute('data-troer-bar')).toBe('google-translate');
    expect(globalBars[4].getAttribute('data-troer-bar')).toBe('troer-pro-v1');
    expect(globalBars[5].getAttribute('data-troer-bar')).toBe('troer-mini-v2');
    expect(troerModule?.querySelector('[data-unsupported-badge]')).not.toBeNull();

    // Inspector defaults to Troer Max v4 Peak with HF repo link
    const inspector = troerModule?.querySelector('[data-troer-inspector]');
    expect(inspector?.textContent).toContain('Synapsr Troer Max v4 (Peak)');
    expect(inspector?.textContent).toContain('63,73');
    expect(inspector?.textContent).toContain('68,74');
    expect(inspector?.querySelector('a')?.getAttribute('href')).toBe(
      'https://huggingface.co/Synapsr/troer-max-v4'
    );

    // Switch to Breton -> Français tab
    fireEvent.click(getByRole('tab', { name: 'Breton → Français' }));
    expect(troerModule?.textContent).toContain('72,4');
    expect(troerModule?.textContent).toContain('72,5');

    // Switch to Gallo tab
    fireEvent.click(getByRole('tab', { name: 'Gallo' }));
    const galloBars = Array.from(troerModule?.querySelectorAll('[data-troer-bar]') ?? []).map(
      (el) => el.getAttribute('data-troer-bar')
    );
    expect(galloBars.slice(0, 4)).toEqual([
      'troer-max-v4-fast',
      'troer-max-v4-peak',
      'troer-pro-v1',
      'troer-mini-v2',
    ]);
    expect(troerModule?.querySelectorAll('[data-unsupported-badge]').length).toBeGreaterThanOrEqual(4);

    // 6 BrezhBench tracks + Troer Max v3 archive preserved inside researcher accordion
    const details = container.querySelector('[data-tech-details="troer"]');
    expect(details?.querySelector('[data-troer-tracks]')).not.toBeNull();
    expect(details?.textContent).toContain('78,11');
    expect(details?.textContent).toContain('76,53');
    expect(details?.textContent).toContain('76,50');
    expect(details?.textContent).toContain('58,31');
    expect(details?.textContent).toContain('53,94');
    expect(details?.textContent).toContain('36,40');
    expect(details?.textContent).toContain('75,01');

    const archives = details?.querySelector('[data-troer-archives]');
    expect(archives).not.toBeNull();
    expect(archives?.textContent).toContain('Troer Max v3');
    expect(archives?.textContent).toContain('61,91');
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
