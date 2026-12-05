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
  it('switches language FR -> BR -> EN and toggles dark mode in ConsoleShell', async () => {
    const user = userEvent.setup();
    renderWithProvider(
      <ConsoleShell>
        <div>Body</div>
      </ConsoleShell>
    );

    expect(screen.getByText('Transcription (STT)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'BR' }));
    expect(screen.getByText('Treuzskrivañ (STT)')).toBeInTheDocument();
    expect(screen.getByText('Kevrezañ mouezh (TTS)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Text-to-Speech (TTS)')).toBeInTheDocument();

    const themeButtons = screen.getAllByRole('button', { name: /dark mode/i });
    await user.click(themeButtons[0]!);
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('guides user to /keys when no API key is set and transcribes live when key is configured', async () => {
    const user = userEvent.setup();
    mockSearchParams.current = new URLSearchParams();

    // Without API key
    const { unmount } = renderWithProvider(<SttStudio />);
    expect(screen.getByText(/Connectez une clé API/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Voir le snippet/i }));
    expect(screen.getByText(/\/v1\/audio\/transcriptions/)).toBeInTheDocument();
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

    const submitBtn = screen.getByRole('button', { name: /Transcrire l’audio/i });
    await user.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText("Demat deoc'h, brav eo an amzer !")).toBeInTheDocument();
    });
    expect(screen.getByText('215 ms')).toBeInTheDocument();
  });

  it('renders TTS coming-soon studio without fake audio and links to /keys?request=tts', async () => {
    const user = userEvent.setup();
    renderWithProvider(<TtsStudio />);

    expect(screen.getByText(/aucun audio factice généré/i)).toBeInTheDocument();
    const generateBtn = screen.getByRole('button', { name: /Générer l’audio/i });
    expect(generateBtn).toBeDisabled();

    const earlyAccessLinks = screen.getAllByRole('link', { name: /accès anticipé TTS/i });
    expect(earlyAccessLinks[0]).toHaveAttribute('href', '/keys?request=tts');

    await user.click(screen.getByRole('button', { name: /Brest/i }));
    expect(screen.getByDisplayValue(/E Brest emaon o chom/)).toBeInTheDocument();
  });

  it('pre-checks komz-tts-v1 on /keys?request=tts and displays live quotas from /v1/me/usage', async () => {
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

    // komz-tts-v1 checkbox should be pre-checked via ?request=tts
    const ttsCheckbox = screen.getByRole('checkbox', { name: /komz-tts-v1/i });
    expect(ttsCheckbox).toBeChecked();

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

  it('renders ModelsCatalog with real benchmarks and fallback resilience', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    renderWithProvider(<ModelsCatalog />);

    expect(screen.getByText('Komz Max v4')).toBeInTheDocument();
    expect(screen.getByText('Komz Mini v4')).toBeInTheDocument();
    expect(screen.getByText('Komz Pro v3')).toBeInTheDocument();
    expect(screen.getByText('Komz TTS v1')).toBeInTheDocument();
    expect(screen.getAllByText(/14\.48%/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/44\.48%/).length).toBeGreaterThanOrEqual(1);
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
  });
});
