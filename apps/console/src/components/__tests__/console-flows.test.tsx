import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConsoleProvider } from '../ConsoleProvider';
import { ConsoleShell } from '../ConsoleShell';
import { SttStudio } from '../SttStudio';
import { TtsStudio } from '../TtsStudio';
import { KeysDashboard } from '../KeysDashboard';
import { ModelsCatalog } from '../ModelsCatalog';
import { AdminPanel } from '../AdminPanel';
import { STORAGE_KEYS } from '@/lib/config';

const mockSearchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useSearchParams: () => mockSearchParams.current,
}));

function renderWithProvider(ui: React.ReactNode) {
  return render(<ConsoleProvider>{ui}</ConsoleProvider>);
}

describe('Komz Cloud Console flows', () => {
  it('switches language FR -> BR -> EN and toggles dark mode (both data-theme and .dark class)', async () => {
    const user = userEvent.setup();
    renderWithProvider(
      <ConsoleShell>
        <div>Body</div>
      </ConsoleShell>
    );

    expect(screen.getByText('Transcription')).toBeInTheDocument();
    expect(screen.getByText('Synthèse vocale')).toBeInTheDocument();
    expect(screen.getByText('Connecter une clé')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'BR' }));
    expect(screen.getByText('Treuzskrivañ')).toBeInTheDocument();
    expect(screen.getByText('Kevrezañ mouezh')).toBeInTheDocument();
    expect(screen.getByText('Kevreañ un alc’hwez')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Text-to-Speech')).toBeInTheDocument();
    expect(screen.getByText('Connect API key')).toBeInTheDocument();

    const themeButtons = screen.getAllByRole('button', { name: /dark mode/i });
    await user.click(themeButtons[0]!);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const lightButtons = screen.getAllByRole('button', { name: /light mode/i });
    await user.click(lightButtons[0]!);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('shows compact key status + collapsible API code in SttStudio and transcribes live when key is set', async () => {
    const user = userEvent.setup();
    mockSearchParams.current = new URLSearchParams();

    // Without API key: compact status link + collapsible Code API button + Komz Pro v4 / Mini v4 cards
    const { unmount } = renderWithProvider(<SttStudio />);
    expect(screen.getByRole('link', { name: /Clé API requise/i })).toHaveAttribute('href', '/keys');
    expect(screen.getByText('Komz Pro v4')).toBeInTheDocument();
    expect(screen.getByText('#1 non-Whisper')).toBeInTheDocument();
    expect(screen.getByText('CPU · 49× RT · 18,15 % WER')).toBeInTheDocument();
    expect(screen.getByText('CPU · 44,48 % WER')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Code API/i }));
    expect(screen.getAllByText(/\/v1\/audio\/transcriptions/).length).toBeGreaterThanOrEqual(1);
    unmount();

    // With API key
    window.localStorage.setItem(STORAGE_KEYS.apiKey, 'kmz_live_demo1234567890');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ text: "Demat deoc'h, brav eo an amzer !" }), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'X-Komz-Latency-Ms': '215',
          },
        })
      )
    );

    renderWithProvider(<SttStudio />);
    const fileInput = screen.getByLabelText(/Choisir un fichier/i) as HTMLInputElement;
    const fakeWav = new File(['RIFF'], 'brest.wav', { type: 'audio/wav' });
    await user.upload(fileInput, fakeWav);

    const submitBtn = screen.getByRole('button', { name: /^Transcrire$/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Demat deoc'h, brav eo an amzer !")).toBeInTheDocument();
    });
    expect(screen.getByText('215 ms')).toBeInTheDocument();
  });

  it('renders TTS coming-soon studio without repetitive banners and with a single early-access CTA', async () => {
    const user = userEvent.setup();
    renderWithProvider(<TtsStudio />);

    // Exactly one "Bientôt disponible" badge and one early-access CTA
    expect(screen.getAllByText('Bientôt disponible')).toHaveLength(1);
    const earlyAccessLinks = screen.getAllByRole('link', { name: /Demander l’accès anticipé/i });
    expect(earlyAccessLinks).toHaveLength(1);
    expect(earlyAccessLinks[0]).toHaveAttribute('href', '/keys?request=tts');

    const generateBtn = screen.getByRole('button', { name: /Générer · Bientôt/i });
    expect(generateBtn).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /^Brest$/i }));
    expect(screen.getByDisplayValue(/E Brest emaon o chom/)).toBeInTheDocument();
  });

  it('pre-checks komz-tts-v1 on /keys?request=tts, renders aligned usage cards, and displays live quotas', async () => {
    const user = userEvent.setup();
    mockSearchParams.current = new URLSearchParams('request=tts');

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            api_key: {
              id: 'k1',
              name: 'Breizh App',
              key_prefix: 'kmz_live_abcd1234',
              tier: 'community_free',
              status: 'active',
              created_at: '2026-01-01T00:00:00Z',
              last_used_at: null,
            },
            limits: {
              rate_limit_per_hour: 60,
              monthly_audio_seconds_limit: 36000,
              max_file_size_mb: 25,
            },
            current_hour: {
              requests_used: 4,
              requests_remaining: 56,
              reset_at: '2026-12-05T16:00:00Z',
            },
            current_month: {
              billing_month: '2026-12',
              requests_count: 12,
              audio_seconds_used: 900,
              audio_seconds_remaining: 35100,
              total_file_bytes: 1024000,
            },
            by_model: [
              {
                model_id: 'komz-max-v4',
                requests_count: 12,
                audio_seconds: 900,
                avg_processing_ms: 420,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    renderWithProvider(<KeysDashboard />);

    // Harmonized usage-type cards
    expect(screen.getByText('Open Source')).toBeInTheDocument();
    expect(screen.getByText('Recherche & Asso')).toBeInTheDocument();
    expect(screen.getByText('Commercial')).toBeInTheDocument();
    expect(screen.getAllByText('Gratuit · fair-use')).toHaveLength(2);
    expect(screen.getByText('Scalable · sur devis')).toBeInTheDocument();

    // komz-tts-v1 checkbox should be pre-checked via ?request=tts and komz-pro-v4 should be offered
    const ttsCheckbox = screen.getByRole('checkbox', { name: /komz-tts-v1/i });
    expect(ttsCheckbox).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /komz-pro-v4/i })).toBeInTheDocument();

    // Save & test API key
    const keyField = screen.getByLabelText(/Ma clé API/i);
    await user.type(keyField, 'kmz_live_abcd1234secret');
    await user.click(screen.getByRole('button', { name: /Enregistrer & Tester/i }));

    await waitFor(() => {
      expect(screen.getByText('Open Source Gratuit')).toBeInTheDocument();
    });
    expect(screen.getByText('kmz_live_abcd1234…')).toBeInTheDocument();
    expect(screen.getByText('420 ms')).toBeInTheDocument();
  });

  it('renders ModelsCatalog 100% localized in FR/BR/EN with non-truncated throughput and official fallback badge', async () => {
    const user = userEvent.setup();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    renderWithProvider(
      <ConsoleShell>
        <ModelsCatalog />
      </ConsoleShell>
    );

    expect(screen.getByText('Catalogue officiel')).toBeInTheDocument();
    expect(screen.getByText('Komz Max v4')).toBeInTheDocument();
    expect(screen.getByText('Komz Mini v4')).toBeInTheDocument();
    expect(screen.getByText('Komz Pro v4')).toBeInTheDocument();
    expect(screen.getByText('Komz TTS v1')).toBeInTheDocument();
    expect(screen.getByText(/Modèle phare de reconnaissance du breton/i)).toBeInTheDocument();
    expect(screen.getByText(/922,7 Mo.*49,0× RT CPU.*610× RT GPU/i)).toBeInTheDocument();
    expect(screen.getByText('66,2× RT GPU')).toBeInTheDocument();
    expect(screen.getByText('125,5× RT CPU')).toBeInTheDocument();
    expect(screen.getByText('49,0× RT CPU')).toBeInTheDocument();
    expect(screen.getAllByText(/14\.48%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/44\.48%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/18\.15%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/9\.47%/).length).toBeGreaterThanOrEqual(1);

    const hfLinks = screen.getAllByRole('link', { name: /Hugging Face/i });
    expect(hfLinks.some((link) => link.getAttribute('href') === 'https://huggingface.co/Synapsr/komz-pro-v4')).toBe(true);

    // Switch to BR and verify descriptions localize
    await user.click(screen.getByRole('button', { name: 'BR' }));
    expect(screen.getByText('Katalog ofisiel')).toBeInTheDocument();
    expect(screen.getByText(/Patrom penn evit anaout ar brezhoneg/i)).toBeInTheDocument();
    expect(screen.getByText(/Patrom Parakeet-TDT 627M \(922,7 Mo\)/i)).toBeInTheDocument();

    // Switch to EN and verify descriptions localize
    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Official catalog')).toBeInTheDocument();
    expect(screen.getByText(/Flagship Breton speech-to-text model/i)).toBeInTheDocument();
    expect(screen.getByText(/Parakeet-TDT 627M \(922\.7 MB\)/i)).toBeInTheDocument();
    expect(screen.getByText('66.2× RT GPU')).toBeInTheDocument();
    expect(screen.getByText('49.0× RT CPU')).toBeInTheDocument();
  });

  it('unlocks AdminPanel in memory only and reveals issued key once upon approval', async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      // Initial unlock: list requests + list keys
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            object: 'list',
            data: [
              {
                id: 'req_99',
                name: 'Tangi',
                email: 'tangi@radio.bzh',
                organization: 'Radio Breizh',
                project_url: 'https://radio.bzh',
                usage_type: 'open_source',
                models: ['komz-max-v4'],
                expected_monthly_minutes: 120,
                notes: 'Sous-titrage breton',
                status: 'pending',
                review_note: null,
                issued_key_id: null,
                created_at: '2026-12-05T10:00:00Z',
                reviewed_at: null,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ object: 'list', billing_month: '2026-12', data: [] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // Approve call
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_request: { id: 'req_99', status: 'approved' },
            key: { id: 'k_99', name: 'Tangi (Radio Breizh)', key_prefix: 'kmz_live_9999' },
            api_key: 'kmz_live_9999_one_time_secret',
            warning: 'Store now',
            email_sent: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // Reload after approve
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ object: 'list', data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ object: 'list', billing_month: '2026-12', data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(<AdminPanel />);
    const tokenInput = screen.getByLabelText(/Authentification administrateur/i);
    await user.type(tokenInput, 'super_secret_admin_token');
    await user.click(screen.getByRole('button', { name: /Déverrouiller le panneau/i }));

    await waitFor(() => {
      expect(screen.getByText('Tangi')).toBeInTheDocument();
    });

    // Verify admin token was NEVER persisted in localStorage
    const allStoredValues = Object.values(window.localStorage).join(' ');
    expect(allStoredValues).not.toContain('super_secret_admin_token');

    await user.click(screen.getByRole('button', { name: /Approuver/i }));
    await waitFor(() => {
      expect(screen.getByText('kmz_live_9999_one_time_secret')).toBeInTheDocument();
    });
    expect(screen.getByText('E-mail envoyé au demandeur')).toBeInTheDocument();
  });
});
