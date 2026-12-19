/// <reference types="vite/client" />
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import indexHtmlRaw from '../../index.html?raw';
import llmsFullTxtRaw from '../../public/llms-full.txt?raw';
import llmsTxtRaw from '../../public/llms.txt?raw';
import robotsTxtRaw from '../../public/robots.txt?raw';
import { App } from '../App';
import { renderPage } from '../entry-server';
import { SUPPORTED_LOCALES } from '../i18n/translations';
import { DEFAULT_PUBLIC_TRANSCRIBE_MODELS, DEFAULT_STUDY_CONFIG } from '../lib/api';
import { resolveRoute } from '../lib/router';

const EXACT_DRAFT_BANNER_TEXT =
  'Document interne de travail très intermédiaire - proposition de présentation';

describe('CNRS Study STT-only landing page', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/fr/');
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('supports strictly FR and EN UI locales with zero Breton UI and zero legacy features', () => {
    expect(SUPPORTED_LOCALES).toEqual(['fr', 'en']);

    const frHome = renderPage('fr', 'home');
    const enHome = renderPage('en', 'home');

    for (const rendered of [frHome, enHome]) {
      expect(rendered.headTags).toContain('hreflang="fr"');
      expect(rendered.headTags).toContain('hreflang="en"');
      expect(rendered.headTags).toContain('hreflang="x-default"');
      expect(rendered.headTags).not.toContain('hreflang="br"');

      // Ensure zero mention of Troer, translation, TTS, Cloud/API console, benchmarks, or team
      const visibleText = `${rendered.seo.title}\n${rendered.seo.description}\n${rendered.html.replace(/<[^>]+>/g, ' ')}`;
      expect(visibleText).not.toMatch(/troer/i);
      expect(visibleText).not.toMatch(/console\.komz\.bzh/i);
      expect(visibleText).not.toMatch(/synth[èe]se vocale/i);
      expect(visibleText).not.toMatch(/\bTTS\b/);
      expect(visibleText).not.toMatch(/komz-max|komz-mini|komz-pro/i);
      expect(visibleText).not.toMatch(/\bWER\b|\bCER\b|\bbenchmark/i);
      expect(visibleText).not.toMatch(/traduction|\btranslate\b|\btranslation\b/i);
      expect(rendered.html).not.toMatch(/href="[^"]*\/(models|modeles|cloud|about|translate|traduire|troer|br)\b/i);
    }

    expect(frHome.html).toContain('Testez la transcription vocale du breton');
    expect(frHome.html).toContain('Komz Max');
    expect(frHome.html).toContain('Komz Pro');
    expect(frHome.html).toContain('Komz Mini');
    expect(frHome.html).toContain('Vous voulez aller plus loin ?');
    expect(frHome.html).toContain(EXACT_DRAFT_BANNER_TEXT);
    expect(enHome.html).toContain('Try Breton speech-to-text');
    expect(enHome.html).toContain('Want to go further?');
    expect(enHome.html).toContain(EXACT_DRAFT_BANNER_TEXT);
  });

  it('displays the exact internal working draft banner and noindex meta on every prerendered route', () => {
    const routes = [
      renderPage('fr', 'home'),
      renderPage('en', 'home'),
      renderPage('fr', 'study'),
      renderPage('en', 'study'),
      renderPage('fr', 'study-admin'),
      renderPage('en', 'study-admin'),
    ];

    for (const rendered of routes) {
      expect(rendered.html).toContain(EXACT_DRAFT_BANNER_TEXT);
      expect(rendered.html).toContain('data-testid="draft-work-banner"');
      expect(rendered.headTags).toContain(
        '<meta name="robots" content="noindex, nofollow, noarchive" />'
      );
      expect(rendered.headTags).not.toContain('content="index, follow');

      // Banner must appear above the site header
      expect(rendered.html.indexOf('data-testid="draft-work-banner"')).toBeLessThan(
        rendered.html.indexOf('<header')
      );

      // No unvalidated attribution to Mélanie Jouitteau or CNRS in rendered copy or SEO tags
      expect(rendered.headTags).not.toMatch(/M[ée]lanie Jouitteau|\bCNRS\b/i);
      expect(rendered.html).not.toMatch(/M[ée]lanie Jouitteau|\bCNRS\b/i);
    }

    // Also verify index.html template, robots.txt, and llms*.txt
    expect(indexHtmlRaw).toContain('<meta name="robots" content="noindex, nofollow, noarchive" />');
    expect(indexHtmlRaw).not.toMatch(/M[ée]lanie Jouitteau|\bCNRS\b/i);

    expect(robotsTxtRaw).toContain('User-agent: *');
    expect(robotsTxtRaw).toContain('Allow: /catalog.json');
    expect(robotsTxtRaw).toContain('Disallow: /');

    for (const llmsFile of [llmsTxtRaw, llmsFullTxtRaw]) {
      expect(llmsFile).toContain(EXACT_DRAFT_BANNER_TEXT);
      expect(llmsFile).not.toMatch(/M[ée]lanie Jouitteau|\bCNRS\b/i);
    }
  });

  it('redirects all legacy routes cleanly to home and resolves study & admin routes', () => {
    const legacyPaths = [
      '/models',
      '/modeles',
      '/fr/models',
      '/en/models',
      '/cloud',
      '/api',
      '/about',
      '/qui-sommes-nous',
      '/translate',
      '/traduire',
      '/troer',
      '/br',
      '/br/models',
      '/br/translate',
    ];
    for (const legacy of legacyPaths) {
      expect(resolveRoute(legacy).route, `expected ${legacy} -> home`).toBe('home');
    }
    expect(resolveRoute('/en/models').locale).toBe('en');
    expect(resolveRoute('/br/models').locale).toBe('fr');

    expect(resolveRoute('/etude').route).toBe('study');
    expect(resolveRoute('/fr/etude/').route).toBe('study');
    expect(resolveRoute('/en/study/')).toMatchObject({ route: 'study', locale: 'en' });
    expect(resolveRoute('/etude/admin').route).toBe('study-admin');
    expect(resolveRoute('/fr/etude/admin/')).toMatchObject({ route: 'study-admin', locale: 'fr' });
    expect(resolveRoute('/en/study/admin/')).toMatchObject({ route: 'study-admin', locale: 'en' });
  });

  it('transcribes an uploaded audio file and submits the CNRS study questionnaire', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/v1/public/study') && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ ...DEFAULT_STUDY_CONFIG, response_count: 3 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (
        url.endsWith('/v1/public/transcribe/models') &&
        (!init?.method || init.method === 'GET')
      ) {
        return new Response(
          JSON.stringify({
            default_model: 'komz-max-v1',
            gpu_ready: true,
            models: DEFAULT_PUBLIC_TRANSCRIBE_MODELS,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/v1/public/transcribe') && init?.method === 'POST') {
        const form = init.body as FormData;
        expect(form.get('model')).toBe('komz-max-v1');
        expect(form.get('language')).toBe('br');
        return new Response(
          JSON.stringify({
            text: "Demat deoc'h holl, setu un taol-esa e brezhoneg.",
            model: 'komz-max-v1',
            language: 'br',
            duration_seconds: 3.4,
            latency_ms: 420,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/v1/public/study/responses') && init?.method === 'POST') {
        const body = JSON.parse(String(init.body));
        expect(body.tested_stt).toBe(true);
        expect(body.consent_accepted).toBe(true);
        expect(body.answers.role).toBe('teacher');
        expect(body.answers.tested_tool).toBe('file_web');
        return new Response(
          JSON.stringify({ id: 'resp-123', created_at: '2026-12-18T10:00:00Z', status: 'recorded' }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App initialLocale="fr" initialRoute="home" />);

    // Switch tester to file upload tab and upload a small audio file
    fireEvent.click(screen.getByRole('tab', { name: /Envoyer un fichier audio/i }));
    const fileInput = screen.getByLabelText(/Choisir un fichier/i);
    const wavFile = new File([new Uint8Array([82, 73, 70, 70])], 'test.wav', { type: 'audio/wav' });
    fireEvent.change(fileInput, { target: { files: [wavFile] } });

    await waitFor(() => {
      expect(
        screen.getByText(/Demat deoc'h holl, setu un taol-esa e brezhoneg\./i)
      ).toBeTruthy();
    });
    expect(
      screen.getByText(/Vous avez testé \? Voir la maquette de questionnaire/i)
    ).toBeTruthy();

    // Fill required qualitative study fields and submit
    fireEvent.click(screen.getByLabelText(/Enseignant·e de breton/i));
    fireEvent.click(screen.getByLabelText(/Locuteur·rice natif·ve ou quotidien·ne/i));

    const positiveInput = document.getElementById('study-q-positive_impacts') as HTMLTextAreaElement;
    const negativeInput = document.getElementById('study-q-negative_risks') as HTMLTextAreaElement;
    fireEvent.change(positiveInput, { target: { value: 'Gain de temps pour la classe.' } });
    fireEvent.change(negativeInput, { target: { value: 'Attention à la diversité dialectale.' } });

    fireEvent.click(screen.getByLabelText(/Je comprends que ce formulaire est une maquette provisoire/i));
    fireEvent.click(screen.getByRole('button', { name: /Envoyer mes réponses/i }));

    await waitFor(() => {
      expect(screen.getByText(/Merci beaucoup pour votre contribution/i)).toBeTruthy();
    });
  });

  it('switches between Max, Pro, and Mini and locks Mini strictly to Breton', async () => {
    const sentRequests: Array<{ model: string | null; language: string | null }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/v1/public/study') && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ ...DEFAULT_STUDY_CONFIG, response_count: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (
        url.endsWith('/v1/public/transcribe/models') &&
        (!init?.method || init.method === 'GET')
      ) {
        return new Response(
          JSON.stringify({
            default_model: 'komz-max-v1',
            gpu_ready: true,
            models: DEFAULT_PUBLIC_TRANSCRIBE_MODELS,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.endsWith('/v1/public/transcribe') && init?.method === 'POST') {
        const form = init.body as FormData;
        const model = form.get('model') as string | null;
        const language = form.get('language') as string | null;
        sentRequests.push({ model, language });
        return new Response(
          JSON.stringify({
            text: `Transcrit avec ${model} (${language})`,
            model: model ?? 'komz-max-v1',
            language: (language ?? 'br') as 'br' | 'fr',
            duration_seconds: 1.5,
            latency_ms: 180,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('Not Found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App initialLocale="fr" initialRoute="home" />);

    const maxRadio = screen.getByRole('radio', { name: /Komz Max/i });
    const proRadio = screen.getByRole('radio', { name: /Komz Pro/i });
    const miniRadio = screen.getByRole('radio', { name: /Komz Mini/i });

    expect(maxRadio.getAttribute('aria-checked')).toBe('true');

    // On Komz Max, both Breton and Français buttons are available; select Français
    const frBtn = screen.getByRole('button', { name: /^Français$/i });
    fireEvent.click(frBtn);
    expect(frBtn.getAttribute('aria-pressed')).toBe('true');

    // Switch to Komz Pro: Français remains selectable and is sent on upload
    fireEvent.click(proRadio);
    expect(proRadio.getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('button', { name: /^Français$/i }).getAttribute('aria-pressed')).toBe(
      'true'
    );

    fireEvent.click(screen.getByRole('tab', { name: /Envoyer un fichier audio/i }));
    const wavFile = new File([new Uint8Array([82, 73, 70, 70])], 'clip.wav', { type: 'audio/wav' });
    fireEvent.change(screen.getByLabelText(/Choisir un fichier/i), {
      target: { files: [wavFile] },
    });

    await waitFor(() => {
      expect(screen.getByText(/Transcrit avec komz-pro-v0\.5 \(fr\)/i)).toBeTruthy();
    });

    // Reset to try Komz Mini
    fireEvent.click(screen.getByRole('button', { name: /Nouvel essai/i }));

    // Switch to Komz Mini: Français button disappears and badge shows Breton uniquement
    fireEvent.click(miniRadio);
    expect(miniRadio.getAttribute('aria-checked')).toBe('true');
    expect(screen.queryByRole('button', { name: /^Français$/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Breton$/i })).toBeNull();
    expect(screen.getByTestId('language-locked-badge').textContent).toBe('Breton uniquement');

    // Upload again on Komz Mini -> language MUST be forced to 'br'
    fireEvent.change(screen.getByLabelText(/Choisir un fichier/i), {
      target: { files: [wavFile] },
    });

    await waitFor(() => {
      expect(screen.getByText(/Transcrit avec komz-mini-v0\.5 \(br\)/i)).toBeTruthy();
    });

    expect(sentRequests).toEqual([
      { model: 'komz-pro-v0.5', language: 'fr' },
      { model: 'komz-mini-v0.5', language: 'br' },
    ]);

    // Switching back to Komz Max restores the Breton / Français toggle
    fireEvent.click(maxRadio);
    expect(screen.getByRole('button', { name: /^Français$/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Breton$/i })).toBeTruthy();
  });

  it('lets the researcher sign in, edit & save study config, and view/delete responses', async () => {
    const sampleResponses = [
      {
        id: 'r-1',
        created_at: '2026-12-18T11:00:00Z',
        locale: 'fr',
        answers: {
          role: 'teacher',
          positive_impacts: 'Très utile pour transcrire les échanges.',
        },
        tested_stt: true,
        consent_accepted: true,
        contact_email: 'prof@diwan.bzh',
      },
    ];

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const headers = new Headers(init?.headers);
      if (headers.get('X-Study-Token') !== 'secret-melanie-key') {
        return new Response(JSON.stringify({ error: { code: 'invalid_study_admin_token' } }), {
          status: 403,
        });
      }
      if (url.endsWith('/v1/admin/study/config') && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ ...DEFAULT_STUDY_CONFIG, response_count: 1 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/v1/admin/study/config') && init?.method === 'PUT') {
        const body = JSON.parse(String(init.body));
        return new Response(JSON.stringify({ ...body, updated_at: '2026-12-18T12:00:00Z' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/v1/admin/study/responses') && (!init?.method || init.method === 'GET')) {
        return new Response(JSON.stringify({ total: 1, responses: sampleResponses }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (url.endsWith('/v1/admin/study/responses/r-1') && init?.method === 'DELETE') {
        return new Response(JSON.stringify({ id: 'r-1', deleted: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not Found', { status: 404 });
    });
    vi.stubGlobal('fetch', fetchMock);
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    window.history.replaceState(null, '', '/fr/etude/admin/');
    render(<App initialLocale="fr" initialRoute="study-admin" />);

    fireEvent.change(screen.getByLabelText(/Clé d’accès/i), {
      target: { value: 'secret-melanie-key' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Se connecter/i }));

    await waitFor(() => {
      expect(screen.getByText(/Questions du questionnaire/i)).toBeTruthy();
    });

    // Token is stored in sessionStorage only
    expect(window.sessionStorage.getItem('komz-study-admin-token')).toBe('secret-melanie-key');

    // Add a question and save
    fireEvent.click(screen.getByRole('button', { name: /Ajouter une question/i }));
    fireEvent.click(screen.getByRole('button', { name: /Enregistrer les modifications/i }));
    await waitFor(() => {
      expect(screen.getByText(/Configuration enregistrée/i)).toBeTruthy();
    });

    // Switch to responses tab and delete the sample response
    fireEvent.click(screen.getByRole('button', { name: /Réponses \(1\)/i }));
    expect(screen.getByText(/Très utile pour transcrire les échanges\./i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Exporter en CSV/i })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Exporter en JSON/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Supprimer cette réponse/i }));
    await waitFor(() => {
      expect(screen.getByText(/Aucune réponse enregistrée pour le moment\./i)).toBeTruthy();
    });
  });
});
