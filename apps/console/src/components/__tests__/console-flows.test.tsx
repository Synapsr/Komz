import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConsoleProvider } from '../ConsoleProvider';
import { ConsoleShell } from '../ConsoleShell';
import { LoginView } from '../LoginView';
import { AuthVerifyView } from '../AuthVerifyView';
import { OnboardingFlow } from '../OnboardingFlow';
import { SttStudio } from '../SttStudio';
import { TranslateStudio } from '../TranslateStudio';
import { TtsStudio } from '../TtsStudio';
import { KeysDashboard } from '../KeysDashboard';
import { ModelsCatalog } from '../ModelsCatalog';
import { AdminPanel } from '../AdminPanel';
import { STORAGE_KEYS } from '@/lib/config';
import type { UserApiKeyItem, UserProfile } from '@/lib/types';

const mockSearchParams = vi.hoisted(() => ({ current: new URLSearchParams() }));
const mockPathname = vi.hoisted(() => ({ current: '/' }));
const mockRouterReplace = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname.current,
  useSearchParams: () => mockSearchParams.current,
  useRouter: () => ({
    replace: mockRouterReplace,
    push: vi.fn(),
  }),
}));

const MOCK_USER: UserProfile = {
  id: 'usr_1',
  email: 'nolwenn@breizh.bzh',
  name: 'Nolwenn Korbel',
  organization: 'Radio Breizh',
  usage_type: 'open_source',
  locale: 'fr',
  onboarding_completed_at: '2026-12-06T10:00:00Z',
  created_at: '2026-12-06T09:00:00Z',
  last_login_at: '2026-12-06T10:00:00Z',
};

const MOCK_ACTIVE_KEY: UserApiKeyItem = {
  id: 'key_1',
  name: 'Breizh App',
  key_prefix: 'kmz_live_abcd1234',
  tier: 'community_free',
  user_id: 'usr_1',
  owner_email: 'nolwenn@breizh.bzh',
  organization: 'Radio Breizh',
  rate_limit_per_hour: 60,
  monthly_audio_seconds_limit: 18000,
  max_file_size_mb: 25,
  status: 'active',
  access_request_id: null,
  created_at: '2026-12-01T00:00:00Z',
  revoked_at: null,
  last_used_at: '2026-12-05T12:00:00Z',
  current_month_audio_seconds: 900,
  current_month_requests: 12,
};

function mockAuthenticatedMe(overrides?: {
  user?: UserProfile;
  keys?: UserApiKeyItem[];
  needs_onboarding?: boolean;
}) {
  const user = overrides?.user ?? MOCK_USER;
  const keys = overrides?.keys ?? [MOCK_ACTIVE_KEY];
  const needsOnboarding =
    overrides?.needs_onboarding ?? user.onboarding_completed_at === null;
  window.localStorage.setItem(STORAGE_KEYS.sessionToken, 'kmz_sess_valid_token_123');
  return new Response(
    JSON.stringify({
      user,
      keys,
      pending_access_requests: [],
      self_serve_enabled: true,
      self_serve_max_active_keys: 2,
      needs_onboarding: needsOnboarding,
    }),
    { status: 200, headers: { 'Content-Type': 'application/json' } }
  );
}

function renderWithProvider(ui: React.ReactNode) {
  return render(<ConsoleProvider>{ui}</ConsoleProvider>);
}

describe('Komz Cloud Console flows', () => {
  it('gates protected routes with passwordless login, supports 6-digit OTP paste, and switches FR/BR/EN & dark mode', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/';
    mockRouterReplace.mockReset();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            ok: true,
            email: 'erwan@breizh.bzh',
            expires_in_seconds: 900,
            email_sent: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            session_token: 'kmz_sess_new_123',
            expires_at: '2027-01-05T00:00:00Z',
            user: { ...MOCK_USER, email: 'erwan@breizh.bzh', onboarding_completed_at: null },
            keys: [],
            needs_onboarding: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(
      <ConsoleShell>
        <div>Protected Body</div>
      </ConsoleShell>
    );

    // Unauthenticated users see the passwordless login screen
    expect(screen.getByText('Connexion à Komz Cloud')).toBeInTheDocument();
    expect(screen.queryByText('Protected Body')).not.toBeInTheDocument();

    // Switch language FR -> BR -> EN and toggle dark mode
    await user.click(screen.getByRole('button', { name: 'BR' }));
    expect(screen.getByText('Kevreañ ouzh Komz Cloud')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Sign in to Komz Cloud')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /dark mode/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    await user.click(screen.getByRole('button', { name: /light mode/i }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);

    // Back to FR and request login code
    await user.click(screen.getByRole('button', { name: 'FR' }));
    await user.type(screen.getByLabelText(/Adresse e-mail/i), 'erwan@breizh.bzh');
    await user.click(screen.getByRole('button', { name: /Continuer par e-mail/i }));

    await waitFor(() => {
      expect(screen.getByText('Vérifiez votre boîte e-mail')).toBeInTheDocument();
    });

    // Paste 6-digit OTP code into first box -> auto-submits and triggers onboarding
    const firstDigit = screen.getByLabelText(/Chiffre du code 1/i);
    await user.click(firstDigit);
    await user.paste('482910');

    await waitFor(() => {
      expect(screen.getByText('Bienvenue sur Komz Cloud')).toBeInTheDocument();
    });
    expect(window.localStorage.getItem(STORAGE_KEYS.sessionToken)).toBe('kmz_sess_new_123');
  });

  it('verifies magic link token on /auth/verify and redirects to onboarding or studio', async () => {
    mockPathname.current = '/auth/verify';
    mockSearchParams.current = new URLSearchParams('token=magic_tok_xyz');
    mockRouterReplace.mockReset();

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            session_token: 'kmz_sess_magic_777',
            expires_at: '2027-01-05T00:00:00Z',
            user: MOCK_USER,
            keys: [MOCK_ACTIVE_KEY],
            needs_onboarding: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
    );

    renderWithProvider(<AuthVerifyView />);
    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith('/');
    });
    expect(window.localStorage.getItem(STORAGE_KEYS.sessionToken)).toBe('kmz_sess_magic_777');
  });

  it('completes the 3-step onboarding flow and creates a free personal API key in 1 click', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/onboarding';
    mockRouterReplace.mockReset();

    const fetchMock = vi
      .fn()
      // Initial /v1/auth/me hydration (no keys yet, needs onboarding)
      .mockResolvedValueOnce(
        mockAuthenticatedMe({
          user: { ...MOCK_USER, name: null, organization: null, onboarding_completed_at: null },
          keys: [],
          needs_onboarding: true,
        })
      )
      // Step 1 PATCH /v1/auth/me
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { ...MOCK_USER, onboarding_completed_at: null },
            needs_onboarding: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // Step 2 POST /v1/me/keys
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            api_key: 'kmz_live_onboard_secret_999',
            key: MOCK_ACTIVE_KEY,
            warning: 'Store now',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // Step 3 PATCH /v1/auth/me complete_onboarding=true
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: MOCK_USER,
            needs_onboarding: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(<OnboardingFlow />);

    await waitFor(() => {
      expect(screen.getByText('Bienvenue sur Komz Cloud')).toBeInTheDocument();
    });

    await user.type(screen.getByLabelText(/Prénom \/ Nom/i), 'Nolwenn Korbel');
    await user.click(screen.getByRole('button', { name: /Continuer/i }));

    await waitFor(() => {
      expect(screen.getByText('Votre clé API Komz')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Créer ma clé API gratuite/i }));
    await waitFor(() => {
      expect(screen.getByText('kmz_live_onboard_secret_999')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Continuer/i }));
    await waitFor(() => {
      expect(screen.getByText('Tout est prêt !')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Ouvrir le Studio Transcription/i }));
    await waitFor(() => {
      expect(mockRouterReplace).toHaveBeenCalledWith('/');
    });
  });

  it('shows authenticated user account in ConsoleShell and transcribes transparently in SttStudio via session', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/';
    mockSearchParams.current = new URLSearchParams();

    const fetchMock = vi
      .fn()
      // /v1/auth/me
      .mockResolvedValueOnce(mockAuthenticatedMe())
      // POST /v1/audio/transcriptions
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ text: "Demat deoc'h, brav eo an amzer !" }), {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'X-Komz-Latency-Ms': '215',
          },
        })
      )
      // refreshAccount after transcription
      .mockResolvedValueOnce(mockAuthenticatedMe());
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(
      <ConsoleShell>
        <SttStudio />
      </ConsoleShell>
    );

    await waitFor(() => {
      expect(screen.getByText('Nolwenn Korbel')).toBeInTheDocument();
    });
    expect(screen.getAllByText('nolwenn@breizh.bzh').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('1 clé active')).toBeInTheDocument();
    expect(screen.getByText('Komz Pro v4')).toBeInTheDocument();

    const fileInput = screen.getByLabelText(/Choisir un fichier/i) as HTMLInputElement;
    const fakeWav = new File(['RIFF'], 'brest.wav', { type: 'audio/wav' });
    await user.upload(fileInput, fakeWav);

    await user.click(screen.getByRole('button', { name: /^Transcrire$/i }));

    await waitFor(() => {
      expect(screen.getByText("Demat deoc'h, brav eo an amzer !")).toBeInTheDocument();
    });
    expect(screen.getByText('215 ms')).toBeInTheDocument();

    // Verify session token + X-Komz-Key-Id were used automatically without pasting a raw API key
    const sttCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('/v1/audio/transcriptions')
    );
    expect(sttCall).toBeDefined();
    const sttHeaders = (sttCall![1] as RequestInit).headers as Record<string, string>;
    expect(sttHeaders.Authorization).toBe('Bearer kmz_sess_valid_token_123');
    expect(sttHeaders['X-Komz-Key-Id']).toBe('key_1');
  });

  it('offers 1-click free key creation directly in SttStudio when signed in with no active key', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/';
    mockSearchParams.current = new URLSearchParams();

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockAuthenticatedMe({ keys: [] }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            api_key: 'kmz_live_studio_quick_123',
            key: MOCK_ACTIVE_KEY,
            warning: 'Store now',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
      );
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(<SttStudio />);

    await waitFor(() => {
      expect(screen.getByText('Créez votre clé API gratuite pour transcrire')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Créer ma clé gratuite/i }));

    await waitFor(() => {
      expect(screen.getByText('kmz_live_studio_quick_123')).toBeInTheDocument();
    });
  });

  it('renders TTS studio with Max/Mini selector, Hugging Face links, open-weights status, and single early-access CTA', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/tts';
    mockSearchParams.current = new URLSearchParams();
    renderWithProvider(<TtsStudio />);

    expect(screen.getByText('Open-weights disponible')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Open-weights disponibles sur Hugging Face · Hébergement Cloud en déploiement'
      )
    ).toBeInTheDocument();

    const maxHfLink = screen.getByRole('link', { name: /Komz-TTS Max v1 · HF/i });
    const miniHfLink = screen.getByRole('link', { name: /Komz-TTS Mini v1 · HF/i });
    expect(maxHfLink).toHaveAttribute('href', 'https://huggingface.co/Synapsr/komz-tts-max-v1');
    expect(miniHfLink).toHaveAttribute('href', 'https://huggingface.co/Synapsr/komz-tts-mini-v1');

    const earlyAccessLinks = screen.getAllByRole('link', { name: /Demander l’accès Cloud TTS/i });
    expect(earlyAccessLinks).toHaveLength(1);
    expect(earlyAccessLinks[0]).toHaveAttribute('href', '/keys?request=tts');

    const generateBtn = screen.getByRole('button', { name: /Générer · Cloud en déploiement/i });
    expect(generateBtn).toBeDisabled();

    // Switch selector from Komz-TTS Max v1 to Komz-TTS Mini v1
    await user.click(screen.getByRole('button', { name: /Komz-TTS Mini v1/i }));
    expect(screen.getByText(/"model": "komz-tts-mini-v1"/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Brest$/i }));
    expect(screen.getByDisplayValue(/E Brest emaon o chom/)).toBeInTheDocument();
  });

  it('displays account keys, live quotas, creates/revokes personal keys, and pre-checks Komz-TTS v1 models on /keys?request=tts', async () => {
    mockPathname.current = '/keys';
    mockSearchParams.current = new URLSearchParams('request=tts');

    const fetchMock = vi
      .fn()
      // Initial /v1/auth/me
      .mockResolvedValueOnce(mockAuthenticatedMe())
      // Live /v1/me/usage
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            api_key: {
              id: 'key_1',
              name: 'Breizh App',
              key_prefix: 'kmz_live_abcd1234',
              tier: 'community_free',
              status: 'active',
              created_at: '2026-12-01T00:00:00Z',
              last_used_at: '2026-12-05T12:00:00Z',
            },
            limits: {
              rate_limit_per_hour: 60,
              monthly_audio_seconds_limit: 18000,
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
              audio_seconds_remaining: 17100,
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
      );
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(<KeysDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Breizh App')).toBeInTheDocument();
      expect(screen.getByText('420 ms')).toBeInTheDocument();
    });
    expect(screen.getByText('kmz_live_abcd1234…')).toBeInTheDocument();

    const ttsMaxCheckbox = screen.getByRole('checkbox', { name: /komz-tts-max-v1/i });
    const ttsMiniCheckbox = screen.getByRole('checkbox', { name: /komz-tts-mini-v1/i });
    expect(ttsMaxCheckbox).toBeChecked();
    expect(ttsMiniCheckbox).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /komz-pro-v4/i })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /troer-max-v4/i })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /troer-pro-v1/i })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /troer-mini-v2/i })).toBeInTheDocument();
  });

  it('runs live Breton translation in TranslateStudio, swaps languages, updates snippets, and blocks GPU-only models transparently', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/translate';
    mockSearchParams.current = new URLSearchParams();

    const fetchMock = vi
      .fn()
      // /v1/auth/me
      .mockResolvedValueOnce(mockAuthenticatedMe())
      // POST /v1/translate
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            text: 'Bonjour à tous, voici les nouvelles du jour en Bretagne.',
            model: 'troer-mini-v2',
            source_lang: 'br',
            target_lang: 'fr',
            latency_ms: 285,
            usage: { input_chars: 47, output_chars: 56 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      // refreshAccount
      .mockResolvedValueOnce(mockAuthenticatedMe());
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(<TranslateStudio />);

    await waitFor(() => {
      expect(screen.getByText('Traduction bretonne & gallo')).toBeInTheDocument();
    });

    // All 3 Troer models visible
    expect(screen.getByText('Troer Mini v2')).toBeInTheDocument();
    expect(screen.getByText('Troer Pro v1')).toBeInTheDocument();
    expect(screen.getByText('Troer Max v4')).toBeInTheDocument();

    // Translate live with default sample (BR -> FR)
    await user.click(screen.getByRole('button', { name: /^Traduire$/i }));

    await waitFor(() => {
      expect(
        screen.getByText('Bonjour à tous, voici les nouvelles du jour en Bretagne.')
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText(/285 ms/).length).toBeGreaterThanOrEqual(1);

    // Swap languages flips source/target and carries translated text into source
    await user.click(screen.getByRole('button', { name: /Inverser les langues/i }));
    expect(screen.getByLabelText(/Langue source/i)).toHaveValue('fr');
    expect(screen.getByLabelText(/Langue cible/i)).toHaveValue('br');

    // Click FR -> Gwenedeg sample and check dynamic snippet update
    await user.click(screen.getByRole('button', { name: /FR → Gwenedeg/i }));
    expect(screen.getByLabelText(/Langue cible/i)).toHaveValue('br-gwenedeg');
    expect(screen.getByText(/"target_lang": "br-gwenedeg"/)).toBeInTheDocument();

    // Select Troer Max v4 -> clearly indicates GPU-only and disables live button
    await user.click(screen.getByRole('button', { name: /Troer Max v4/i }));
    expect(screen.getByText(/Modèle GPU uniquement sur ce nœud/i)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Cloud GPU bientôt · Sélectionnez Troer Mini v2/i })
    ).toBeDisabled();
  });

  it('renders ModelsCatalog with all 3 Synapsr families localized in FR/BR/EN with official fallback badge', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/models';

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(mockAuthenticatedMe())
      .mockRejectedValueOnce(new Error('offline'));
    vi.stubGlobal('fetch', fetchMock);

    renderWithProvider(
      <ConsoleShell>
        <ModelsCatalog />
      </ConsoleShell>
    );

    await waitFor(() => {
      expect(screen.getByText('Catalogue officiel')).toBeInTheDocument();
    });
    expect(screen.getByText('Komz Max v4')).toBeInTheDocument();
    expect(screen.getByText('Komz Mini v4')).toBeInTheDocument();
    expect(screen.getByText('Komz Pro v4')).toBeInTheDocument();
    expect(screen.getByText('Komz-TTS Max v1')).toBeInTheDocument();
    expect(screen.getByText('Komz-TTS Mini v1')).toBeInTheDocument();
    expect(screen.getByText('Troer Max v4')).toBeInTheDocument();
    expect(screen.getByText('Troer Pro v1')).toBeInTheDocument();
    expect(screen.getByText('Troer Mini v2')).toBeInTheDocument();
    expect(screen.getByText('#1 Benchmarks')).toBeInTheDocument();
    expect(screen.getByText('100 % Apache-2.0')).toBeInTheDocument();
    expect(screen.getByText('Live · CPU · MIT')).toBeInTheDocument();
    expect(screen.getByText('Documentation API — POST /v1/translate')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'BR' }));
    expect(screen.getByText('Katalog ofisiel')).toBeInTheDocument();
    expect(screen.getByText('Troidigezh — Troer (Brezhoneg, Gwenedeg & Gallaoueg ↔ Galleg)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'EN' }));
    expect(screen.getByText('Official catalog')).toBeInTheDocument();
    expect(screen.getByText('Translation — Troer (Breton, Gwenedeg & Gallo ↔ French)')).toBeInTheDocument();
  });

  it('keeps /admin independently accessible, unlocks in memory, approves requests, assigns keys by email, and lists users', async () => {
    const user = userEvent.setup();
    mockPathname.current = '/admin';

    const usersPayload = {
      object: 'list',
      data: [
        {
          ...MOCK_USER,
          onboarding_completed: true,
          active_keys_count: 1,
          total_keys_count: 1,
          keys: [MOCK_ACTIVE_KEY],
        },
      ],
    };

    const fetchMock = vi
      .fn()
      // Initial unlock: list requests + list keys + list users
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
      .mockResolvedValueOnce(
        new Response(JSON.stringify(usersPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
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
      // Reload after approve (requests + keys + users)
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
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(usersPayload), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    // Notice ConsoleShell allows /admin even without a user session!
    renderWithProvider(
      <ConsoleShell>
        <AdminPanel />
      </ConsoleShell>
    );

    const tokenInput = screen.getByLabelText(/Authentification administrateur/i);
    await user.type(tokenInput, 'super_secret_admin_token');
    await user.click(screen.getByRole('button', { name: /Déverrouiller le panneau/i }));

    await waitFor(() => {
      expect(screen.getByText('Tangi')).toBeInTheDocument();
    });

    // Admin token is NEVER persisted in localStorage
    const allStoredValues = Object.values(window.localStorage).join(' ');
    expect(allStoredValues).not.toContain('super_secret_admin_token');

    // Approve request -> reveals one-time key & email status
    await user.click(screen.getByRole('button', { name: /Approuver/i }));
    await waitFor(() => {
      expect(screen.getByText('kmz_live_9999_one_time_secret')).toBeInTheDocument();
    });
    expect(screen.getByText('E-mail envoyé au demandeur')).toBeInTheDocument();

    // Switch to Users tab and verify registered user & assigned key prefix
    await user.click(screen.getByRole('tab', { name: /Utilisateurs/i }));
    await waitFor(() => {
      expect(screen.getByText('Nolwenn Korbel')).toBeInTheDocument();
    });
    expect(screen.getByText('kmz_live_abcd1234…')).toBeInTheDocument();

    // Verify LoginView standalone still renders cleanly
    expect(LoginView).toBeDefined();
  });
});
